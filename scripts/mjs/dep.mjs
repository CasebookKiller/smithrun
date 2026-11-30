#!/usr/bin/env node
/**
 * @name dep
 * @purpose Навигация по графу зависимостей: кто импортирует файл, что импортирует, карта файлов
 * @input argv: <reverse|deps|affected|changed|layers|list|refresh|stats> [file] [--depth N|all] [--filter <s>] [--limit N]
 * @output JSON в stdout; служебные сообщения — в stderr
 * @args { "type": "object", "properties": { "command": {"type":"string","enum":["reverse","deps","affected","changed","layers","list","refresh","stats"]}, "file": {"type":"string"}, "depth": {"type":"integer","default":3}, "filter": {"type":"string"}, "limit": {"type":"integer","default":120} }, "required": ["command"] }
 * @result { "type": "object", "properties": { "file": {"type":"string"}, "importers": {"type":"array","items":{"type":"string"}}, "deps": {"type":"array","items":{"type":"string"}}, "changed": {"type":"array","items":{"type":"string"}}, "ok": {"type":"boolean"}, "violations": {"type":"array","items":{"type":"object"}}, "total": {"type":"integer"}, "byDepth": {"type":"object"}, "byTop": {"type":"object"}, "files": {"type":"array","items":{"type":"string"}} } }
 * @exit 0 — успех
 * @exit 2 — файл не найден в графе; для `layers` — есть нарушения слоёв
 * @exit 3 — ошибка сборки графа
 * @tool true
 * @example node scripts/mjs/dep.mjs reverse src/renderer/App.tsx
 * @example node scripts/mjs/dep.mjs deps src/main/main.ts
 * @example node scripts/mjs/dep.mjs affected src/shared/types.ts --depth 2 --limit 30
 * @example node scripts/mjs/dep.mjs changed --depth 3 --limit 40
 * @example node scripts/mjs/dep.mjs layers
 * @example node scripts/mjs/dep.mjs list --filter navigator --limit 40
 * @example node scripts/mjs/dep.mjs refresh
 *
 * @summary
 * CLI-фасад над `build-graph.mjs`: граф берётся из кэша `.cache/dep-graph.json`
 * и пересобирается только если изменились файлы, каталоги или `tsconfig.json`.
 * Вывод — компактный JSON (без отступов). `typescript5` грузится лениво,
 * поэтому тёплый вызов не платит за парсинг TypeScript.
 */
import fs from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { PROJECT_ROOT, CACHE_PATH, CACHE_VERSION } from "./dep-config.mjs"

const EXIT_OK = 0
const EXIT_USAGE = 1
const EXIT_NOT_FOUND = 2
const EXIT_BUILD = 3
const EXIT_VIOLATION = 2

const DEFAULT_LIMIT = 120
const MAX_LIMIT = 1000

let rebuiltThisRun = false

function fail(code, message) {
  console.error(`✗ ${message}`)
  process.exit(code)
}

function readCache() {
  try {
    return JSON.parse(fs.readFileSync(CACHE_PATH, "utf8"))
  } catch {
    return null
  }
}

function tsconfigMtime(root = PROJECT_ROOT) {
  const configPath = path.join(root, "tsconfig.json")
  return fs.existsSync(configPath) ? Math.round(fs.statSync(configPath).mtimeMs) : 0
}

/** Устарел ли кэш: версия, корень, tsconfig, подписи файлов и mtime каталогов. */
export function isStale(cache, root = PROJECT_ROOT) {
  if (!cache || cache.version !== CACHE_VERSION || cache.root !== root) return true
  if (cache.tsconfigMtime !== tsconfigMtime(root)) return true

  for (const [rel, signature] of Object.entries(cache.mtimes ?? {})) {
    try {
      const stat = fs.statSync(path.join(root, rel))
      if (`${stat.size}:${Math.round(stat.mtimeMs)}` !== signature) return true
    } catch {
      return true
    }
  }

  for (const [dir, mtime] of Object.entries(cache.dirs ?? {})) {
    try {
      if (Math.round(fs.statSync(path.join(root, dir)).mtimeMs) !== mtime) return true
    } catch {
      return true
    }
  }

  return false
}

/** Возвращает актуальный кэш; пересобирает граф только при необходимости. */
async function loadCache() {
  const cached = readCache()
  if (cached && !isStale(cached)) return cached

  process.stderr.write("dep: кэш устарел или отсутствует — пересобираю граф…\n")

  let collectCache
  try {
    ;({ collectCache } = await import("./build-graph.mjs"))
  } catch (error) {
    fail(EXIT_BUILD, `не удалось загрузить сборщик графа: ${error.message}`)
  }

  let cache
  try {
    cache = collectCache(PROJECT_ROOT)
  } catch (error) {
    fail(EXIT_BUILD, `не удалось построить граф: ${error.message}`)
  }

  rebuiltThisRun = true
  fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true })
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache))
  return cache
}

/** Нормализует путь: `./x`, обратные слеши, абсолютный путь внутри проекта. */
export function normalizeFile(input) {
  let file = input.trim().replaceAll("\\", "/")

  if (path.isAbsolute(file)) {
    const rel = path.relative(PROJECT_ROOT, file).replaceAll("\\", "/")
    if (rel.startsWith("..")) fail(EXIT_USAGE, `файл вне проекта: ${input}`)
    file = rel
  }

  file = file.replace(/^\.\//, "").replace(/^\/+/, "")

  if (file.split("/").includes("..")) {
    fail(EXIT_USAGE, `путь не должен содержать "..": ${input}`)
  }
  return file
}

export function buildReverse(graph) {
  /** @type {Map<string, string[]>} */
  const reverse = new Map()
  for (const [file, deps] of Object.entries(graph)) {
    for (const dep of deps) {
      const list = reverse.get(dep)
      if (list) list.push(file)
      else reverse.set(dep, [file])
    }
  }
  for (const list of reverse.values()) list.sort()
  return reverse
}

/** Верхний уровень пути для сводки: `src/main/...` → `src/main`, иначе первый сегмент. */
export function topOf(rel) {
  const parts = rel.split("/")
  return parts.length > 1 && parts[0] === "src" ? `${parts[0]}/${parts[1]}` : parts[0]
}

/**
 * Транзитивные импортёры файла (BFS по обратному графу).
 * Циклы безопасны: каждый файл посещается один раз.
 * Принимает один файл или массив стартовых узлов (для `changed`).
 * @param {Record<string, string[]>} graph
 * @param {string | string[]} file
 * @param {{ depth?: number | "all", limit?: number }} [options]
 */
export function computeAffected(graph, file, options = {}) {
  const { depth = 3, limit = 50 } = options
  const maxDepth = depth === "all" ? Number.POSITIVE_INFINITY : depth
  const seeds = Array.isArray(file) ? file : [file]

  const reverse = buildReverse(graph)
  const visited = new Set(seeds)
  /** @type {string[]} */
  const ordered = []
  /** @type {Record<string, number>} */
  const byDepth = {}

  let frontier = seeds
  for (let level = 1; level <= maxDepth && frontier.length > 0; level += 1) {
    /** @type {string[]} */
    const next = []
    for (const current of frontier) {
      for (const importer of reverse.get(current) ?? []) {
        if (visited.has(importer)) continue
        visited.add(importer)
        next.push(importer)
      }
    }
    if (next.length === 0) break
    next.sort()
    byDepth[level] = next.length
    ordered.push(...next)
    frontier = next
  }

  /** @type {Record<string, number>} */
  const byTop = {}
  for (const rel of ordered) {
    const top = topOf(rel)
    byTop[top] = (byTop[top] ?? 0) + 1
  }
  const sortedByTop = Object.fromEntries(
    Object.entries(byTop).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
  )

  const shown = ordered.slice(0, limit)
  return {
    file: Array.isArray(file) ? [...seeds] : file,
    depth: depth === "all" ? "all" : depth,
    total: ordered.length,
    byDepth,
    byTop: sortedByTop,
    shown: shown.length,
    files: shown,
  }
}

function cmdAffected(file, graph, { depth, limit }) {
  if (!(file in graph)) notFound(file)
  printJson(computeAffected(graph, file, { depth, limit }))
  return EXIT_OK
}

/** Запускает git в корне проекта; ошибки — с внятным текстом. */
function git(root, args) {
  const result = spawnSync("git", ["-C", root, "-c", "core.quotepath=false", ...args], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  })
  if (result.error) throw new Error(result.error.message)
  if (result.status !== 0) {
    throw new Error((result.stderr || "").trim() || `git ${args.join(" ")} — код ${result.status}`)
  }
  return result.stdout ?? ""
}

/**
 * Объединяет пути из `git diff --name-only HEAD` и untracked из `git status`.
 * Формат `-z` — NUL-разделители: без кавычек и экранирования не-ASCII путей.
 */
export function parseChangedPaths(diffOutput, statusOutput) {
  const paths = new Set()
  for (const entry of String(diffOutput ?? "").split("\0")) {
    if (entry) paths.add(entry)
  }
  for (const entry of String(statusOutput ?? "").split("\0")) {
    if (entry.startsWith("?? ")) paths.add(entry.slice(3))
  }
  return [...paths]
    .map((rel) => rel.replaceAll("\\", "/").replace(/^\.\//, ""))
    .filter(Boolean)
    .sort()
}

/** Изменённые и новые пути по git: staged + unstaged + untracked. */
export function gitChangedPaths(root = PROJECT_ROOT) {
  let diff = ""
  try {
    diff = git(root, ["diff", "--name-only", "-z", "HEAD"])
  } catch (error) {
    // В репозитории без коммитов HEAD ещё нет — untracked всё равно увидит status.
    if (!/HEAD|ambiguous|unknown revision|does not have any commits/i.test(error.message)) {
      fail(EXIT_USAGE, `git diff: ${error.message}`)
    }
    process.stderr.write("dep: HEAD недоступен — учитываю только git status\n")
  }

  let status = ""
  try {
    status = git(root, ["status", "--porcelain", "-z", "--untracked-files=normal"])
  } catch (error) {
    fail(EXIT_USAGE, `git status: ${error.message}`)
  }

  return parseChangedPaths(diff, status)
}

/** Пересечение изменённых путей с узлами графа: удалённые и не-узлы отбрасываются. */
export function changedNodes(graph, paths) {
  const nodes = new Set()
  for (const raw of paths) {
    const rel = normalizeFile(raw)
    if (rel in graph) nodes.add(rel)
  }
  return [...nodes].sort()
}

/** Сводка affected по нескольким узлам — без поля `file`, как ждёт `changed`. */
function affectedSummary(graph, files, { depth, limit }) {
  if (files.length === 0) return { total: 0, byDepth: {}, byTop: {}, shown: 0, files: [] }
  const result = computeAffected(graph, files, { depth, limit })
  return {
    total: result.total,
    byDepth: result.byDepth,
    byTop: result.byTop,
    shown: result.shown,
    files: result.files,
  }
}

function cmdChanged(graph, { depth, limit }) {
  const changed = changedNodes(graph, gitChangedPaths())
  printJson({ changed, affected: affectedSummary(graph, changed, { depth, limit }) })
  return EXIT_OK
}

/** Слой по первому сегменту: `src/main/...` → `main`, иначе первый сегмент. */
export function layerOf(rel) {
  const parts = rel.split("/")
  return parts[0] === "src" && parts.length > 1 ? parts[1] : parts[0]
}

/** Запрещённые направления между слоями. */
const FORBIDDEN_LAYER_EDGES = new Set([
  "main->renderer",
  "renderer->main",
  "shared->main",
  "shared->renderer",
])

/** Все рёбра графа, нарушающие слои; отсортированы по from, затем to. */
export function findLayerViolations(graph) {
  const violations = []
  for (const [file, deps] of Object.entries(graph)) {
    const from = layerOf(file)
    for (const dep of deps) {
      if (!FORBIDDEN_LAYER_EDGES.has(`${from}->${layerOf(dep)}`)) continue
      violations.push({ from: file, to: dep })
    }
  }
  return violations.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to))
}

function cmdLayers(graph) {
  const violations = findLayerViolations(graph)
  printJson({ ok: violations.length === 0, violations })
  return violations.length === 0 ? EXIT_OK : EXIT_VIOLATION
}

function notFound(file) {
  const hint = file.includes("/") ? path.posix.dirname(file) : file
  fail(
    EXIT_NOT_FOUND,
    `файл не найден в графе: ${file}\n  Подсказка: node scripts/mjs/dep.mjs list --filter ${hint}`,
  )
}

function printJson(value) {
  process.stdout.write(`${JSON.stringify(value)}\n`)
}

function statsOf(cache) {
  return {
    files: cache.stats?.files ?? Object.keys(cache.graph).length,
    edges: cache.stats?.edges ?? Object.values(cache.graph).reduce((sum, deps) => sum + deps.length, 0),
  }
}

function cmdReverse(file, graph) {
  if (!(file in graph)) notFound(file)
  printJson({ file, importers: buildReverse(graph).get(file) ?? [] })
  return EXIT_OK
}

function cmdDeps(file, graph) {
  if (!(file in graph)) notFound(file)
  printJson({ file, deps: graph[file] })
  return EXIT_OK
}

function cmdList(graph, { filter, limit }) {
  let files = Object.keys(graph).sort()
  if (filter) {
    const needle = filter.toLowerCase()
    files = files.filter((file) => file.toLowerCase().includes(needle))
  }
  const shown = files.slice(0, limit)
  printJson({ total: files.length, shown: shown.length, files: shown })
  return EXIT_OK
}

function cmdStats(cache) {
  printJson({
    ...statsOf(cache),
    builtAt: new Date(cache.builtAt).toISOString(),
    ageMs: Date.now() - cache.builtAt,
    rebuilt: rebuiltThisRun,
    cache: path.relative(process.cwd(), CACHE_PATH),
  })
  return EXIT_OK
}

async function cmdRefresh() {
  const started = Date.now()
  try {
    fs.rmSync(CACHE_PATH, { force: true })
  } catch {
    /* ignore */
  }
  const cache = await loadCache()
  printJson({ rebuilt: true, ...statsOf(cache), ms: Date.now() - started })
  return EXIT_OK
}

function usage() {
  console.error(
    [
      "dep — навигация по графу зависимостей",
      "",
      "  node scripts/mjs/dep.mjs reverse <file>   кто импортирует файл",
      "  node scripts/mjs/dep.mjs deps <file>      что импортирует файл",
      "  node scripts/mjs/dep.mjs affected <file> [--depth N|all] [--limit N]",
      "                                            транзитивные импортёры",
      "  node scripts/mjs/dep.mjs changed [--depth N|all] [--limit N]",
      "                                            изменённые узлы + радиус правки",
      "  node scripts/mjs/dep.mjs layers           проверка слоёв main/renderer/shared",
      "  node scripts/mjs/dep.mjs list [--filter <s>] [--limit N]",
      "  node scripts/mjs/dep.mjs refresh          пересобрать кэш",
      "  node scripts/mjs/dep.mjs stats            узлы/рёбра/актуальность кэша",
      "",
      "Пути — от корня проекта: src/main/main.ts",
    ].join("\n"),
  )
}

function opt(argv, name, fallback) {
  const index = argv.indexOf(`--${name}`)
  if (index < 0) return fallback
  const value = argv[index + 1]
  if (!value || value.startsWith("--")) fail(EXIT_USAGE, `--${name} требует значение`)
  return value
}

function parseDepth(raw) {
  if (raw === "all") return "all"
  const value = Number(raw)
  if (!Number.isFinite(value) || value < 1) {
    fail(EXIT_USAGE, '--depth ожидает число ≥ 1 или "all"')
  }
  return Math.floor(value)
}

async function main() {
  const argv = process.argv.slice(2)
  const command = argv[0]

  if (!command || command === "help" || command === "--help" || command === "-h") {
    usage()
    return command ? EXIT_OK : EXIT_USAGE
  }

  if (command === "refresh") return cmdRefresh()

  const cache = await loadCache()

  switch (command) {
    case "reverse": {
      const raw = argv[1]
      if (!raw) fail(EXIT_USAGE, "укажи файл: dep.mjs reverse <file>")
      return cmdReverse(normalizeFile(raw), cache.graph)
    }
    case "deps": {
      const raw = argv[1]
      if (!raw) fail(EXIT_USAGE, "укажи файл: dep.mjs deps <file>")
      return cmdDeps(normalizeFile(raw), cache.graph)
    }
    case "affected": {
      const raw = argv[1]
      if (!raw) fail(EXIT_USAGE, "укажи файл: dep.mjs affected <file>")
      const depth = parseDepth(opt(argv, "depth", "3"))
      const rawLimit = Number(opt(argv, "limit", "50"))
      const limit =
        Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, MAX_LIMIT) : 50
      return cmdAffected(normalizeFile(raw), cache.graph, { depth, limit })
    }
    case "changed": {
      const depth = parseDepth(opt(argv, "depth", "3"))
      const rawLimit = Number(opt(argv, "limit", "50"))
      const limit =
        Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, MAX_LIMIT) : 50
      return cmdChanged(cache.graph, { depth, limit })
    }
    case "layers":
      return cmdLayers(cache.graph)
    case "list": {
      const rawLimit = Number(opt(argv, "limit", DEFAULT_LIMIT))
      const limit =
        Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, MAX_LIMIT) : DEFAULT_LIMIT
      return cmdList(cache.graph, { filter: opt(argv, "filter", ""), limit })
    }
    case "stats":
      return cmdStats(cache)
    default:
      usage()
      return EXIT_USAGE
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main()
}
