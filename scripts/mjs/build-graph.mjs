#!/usr/bin/env node
/**
 * @name build-graph
 * @purpose Граф внутренних зависимостей TS/JS (без node_modules, dist, archive)
 * @input argv: --out <path> | --force
 * @output JSON: { version, root, builtAt, tsconfigMtime, dirs, mtimes, graph }
 * @exit 0 — успех
 * @exit 1 — ошибка конфигурации/сборки
 * @tool false
 * @example node scripts/mjs/build-graph.mjs
 *
 * @summary
 * Строит граф импортов проекта и кэш для `dep.mjs`.
 * Узлы — только внутренние файлы; `node_modules`, `*.d.ts` и билд-артефакты исключены.
 *
 * @description
 * Используется классический API TypeScript 5 через алиас `typescript5`
 * (`package.json`), потому что установленный TypeScript 7 — нативный порт
 * без `createProgram`/`readConfigFile`.
 *
 * Кэш (`<root>/.cache/dep-graph.json`) содержит:
 *   - `mtimes` — подпись `size:mtimeMs` каждого узла;
 *   - `dirs` — mtime каждого каталога с исходниками (ловит новые/удалённые файлы);
 *   - `tsconfigMtime` — mtime конфига;
 * Это позволяет `dep.mjs` пересобирать граф только при реальных изменениях.
 *
 * @example Импорт
 *   import { buildGraph, collectCache } from "./build-graph.mjs"
 *   const graph = buildGraph()            // { "src/main/main.ts": ["src/main/ipc.ts", ...] }
 *   const cache = collectCache()          // готовый объект кэша
 */
import ts from "typescript"
import path from "node:path"
import fs from "node:fs"
import { fileURLToPath } from "node:url"
import { PROJECT_ROOT, CACHE_PATH, CACHE_VERSION } from "./dep-config.mjs"

export { PROJECT_ROOT, CACHE_PATH, CACHE_VERSION }

/**
 * Сегменты пути, которые никогда не попадают в граф.
 * `dist` встречается и вложенно (`src/renderer/dist/**`), поэтому фильтр по сегменту.
 */
const EXCLUDED_SEGMENTS = new Set([
  "node_modules",
  ".git",
  "dist",
  ".cache",
  "captures",
  "recon-out",
  "recon-output",
  "md-recon",
])

/** Префиксы путей, исключаемых целиком. */
const EXCLUDED_PREFIXES = ["docs/archive/", "scripts/_backup/", "scripts/mjs/__fixtures__/"]

function isExcluded(rel) {
  for (const segment of rel.split("/")) {
    if (EXCLUDED_SEGMENTS.has(segment)) return true
  }
  return EXCLUDED_PREFIXES.some((prefix) => rel.startsWith(prefix))
}

function relOf(root, absPath) {
  return path.relative(root, absPath).replaceAll("\\", "/")
}

function formatDiagnostics(diagnostics) {
  return diagnostics
    .slice(0, 5)
    .map((d) => {
      const message = ts.flattenDiagnosticMessageText(d.messageText, "\n")
      if (!d.file || d.start === undefined) return message
      const { line, character } = d.file.getLineAndCharacterOfPosition(d.start)
      return `${path.relative(PROJECT_ROOT, d.file.fileName)}:${line + 1}:${character + 1} ${message}`
    })
    .join("\n")
}

/**
 * Загружает файлы проекта из `tsconfig.json`.
 * @param {string} root
 * @returns {{ fileNames: string[], options: import("typescript5").CompilerOptions }}
 */
function loadConfig(root) {
  const configPath = path.join(root, "tsconfig.json")
  if (!fs.existsSync(configPath)) {
    return { fileNames: walkSources(root), options: {} }
  }

  const { config, error } = ts.readConfigFile(configPath, ts.sys.readFile)
  if (error) throw new Error(`tsconfig.json: ${formatDiagnostics([error])}`)

  const parsed = ts.parseJsonConfigFileContent(config, ts.sys, root)
  if (parsed.errors?.length) {
    throw new Error(`tsconfig.json: ${formatDiagnostics(parsed.errors)}`)
  }
  return parsed
}

/** Резервный обход дерева, если tsconfig отсутствует. */
function walkSources(root) {
  const files = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      const rel = relOf(root, full)
      if (isExcluded(rel)) continue
      if (entry.isDirectory()) walk(full)
      else if (/\.(m?[jt]sx?)$/.test(entry.name)) files.push(full)
    }
  }
  walk(root)
  return files
}

/**
 * Собирает программу и возвращает:
 *  - `graph` — `{ [file]: deps[] }`;
 *  - `nodeRels` — все узлы графа;
 *  - `program`/`host` — для повторного использования в `collectCache`.
 * @param {string} root
 */
function createGraphProgram(root) {
  const parsed = loadConfig(root)
  const options = {
    ...parsed.options,
    noEmit: true,
    allowJs: true,
    skipLibCheck: true,
  }

  const host = ts.createCompilerHost(options)
  const program = ts.createProgram(parsed.fileNames, options, host)
  const moduleCache = ts.createModuleResolutionCache(root, (file) => file, options)

  const sourceFiles = program
    .getSourceFiles()
    .filter((file) => !file.isDeclarationFile)
    .filter((file) => file.fileName.startsWith(root))
    .filter((file) => !file.fileName.includes(`${path.sep}node_modules${path.sep}`))

  const nodeRels = new Set(
    sourceFiles.map((file) => relOf(root, file.fileName)).filter((rel) => !isExcluded(rel)),
  )

  /** @type {Record<string, string[]>} */
  const graph = {}

  for (const file of sourceFiles) {
    const rel = relOf(root, file.fileName)
    if (!nodeRels.has(rel)) continue

    /** @type {Set<string>} */
    const deps = new Set()
    for (const spec of file.imports ?? []) {
      const resolved = ts.resolveModuleName(
        spec.text,
        file.fileName,
        options,
        host,
        moduleCache,
      ).resolvedModule
      if (!resolved) continue

      const target = resolved.resolvedFileName
      if (target.includes(`${path.sep}node_modules${path.sep}`)) continue
      if (!target.startsWith(root)) continue

      const targetRel = relOf(root, target)
      // Только реальные узлы графа: это гарантирует отсутствие висячих рёбер.
      if (targetRel === rel || !nodeRels.has(targetRel)) continue
      deps.add(targetRel)
    }

    graph[rel] = [...deps].sort()
  }

  return { graph, nodeRels }
}

/**
 * Строит граф зависимостей.
 * @param {string} [root=PROJECT_ROOT]
 * @returns {Record<string, string[]>}
 */
export function buildGraph(root = PROJECT_ROOT) {
  return createGraphProgram(root).graph
}

/** Подпись файла для инвалидации кэша. */
function fileSignature(absPath) {
  const stat = fs.statSync(absPath)
  return `${stat.size}:${Math.round(stat.mtimeMs)}`
}

/**
 * Собирает объект кэша: граф + подписи файлов и каталогов.
 * @param {string} [root=PROJECT_ROOT]
 */
export function collectCache(root = PROJECT_ROOT) {
  const { graph, nodeRels } = createGraphProgram(root)

  /** @type {Record<string, string>} */
  const mtimes = {}
  /** @type {Record<string, number>} */
  const dirs = {}

  for (const rel of nodeRels) {
    mtimes[rel] = fileSignature(path.join(root, rel))
    const dir = path.posix.dirname(rel)
    if (!(dir in dirs)) {
      dirs[dir] = Math.round(fs.statSync(path.join(root, dir)).mtimeMs)
    }
  }

  const tsconfigPath = path.join(root, "tsconfig.json")
  const tsconfigMtime = fs.existsSync(tsconfigPath)
    ? Math.round(fs.statSync(tsconfigPath).mtimeMs)
    : 0

  const edges = Object.values(graph).reduce((sum, deps) => sum + deps.length, 0)

  return {
    version: CACHE_VERSION,
    root,
    builtAt: Date.now(),
    tsconfigMtime,
    dirs,
    mtimes,
    stats: { files: Object.keys(graph).length, edges },
    graph,
  }
}

// ── CLI ────────────────────────────────────────────────────────────────────
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2)
    const outIndex = args.indexOf("--out")
    let out = CACHE_PATH
    if (outIndex >= 0) {
      const value = args[outIndex + 1]
      if (!value || value.startsWith("--")) {
        throw new Error("--out требует путь: --out <path>")
      }
      out = path.resolve(value)
    }

    const started = Date.now()
    const cache = collectCache()
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, JSON.stringify(cache))

    console.log(
      `✓ ${cache.stats.files} файлов, ${cache.stats.edges} рёбер за ${Date.now() - started} мс → ${path.relative(process.cwd(), out)}`,
    )
  } catch (error) {
    console.error(`✗ ${error.message}`)
    process.exit(1)
  }
}
