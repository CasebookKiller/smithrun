#!/usr/bin/env node
/**
 * @name slice
 * @purpose Печать диапазона строк файла с номерами — без чтения файла целиком
 * @input argv: <file> [--lines a:b]
 * @output stdout: строки `N: текст`; служебные сообщения — в stderr
 * @args { "type": "object", "properties": { "file": {"type":"string"}, "lines": {"type":"string","default":"1:120","pattern":"^[0-9]+:[0-9]+$"} }, "required": ["file"] }
 * @result { "type": "string", "description": "строки в формате `N: текст`" }
 * @exit 0 — успех
 * @exit 1 — файл не найден, неверный диапазон, начало за концом файла
 * @tool true
 * @example node scripts/mjs/slice.mjs src/main/services/gateway/deepseekService.ts --lines 1200:1240
 * @example node scripts/mjs/slice.mjs src/components/PRANA_BINDU/RouteMapEditor.tsx --lines 1:60
 *
 * @summary
 * Точечное чтение больших файлов: по умолчанию 1:120, максимум 200 строк
 * за вызов (лишнее обрезается с сообщением в stderr). Конец диапазона
 * обрезается по EOF; ошибкой считается только начало за концом файла.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const DEFAULT_RANGE = "1:120"
const MAX_LINES = 200

function fail(message) {
  console.error(`✗ ${message}`)
  process.exit(1)
}

function parseRange(raw) {
  const match = /^(\d+):(\d+)$/.exec(raw.trim())
  if (!match) fail(`--lines ожидает диапазон a:b, получено: ${raw}`)

  const start = Number(match[1])
  const end = Number(match[2])
  if (start < 1) fail(`начало диапазона должно быть ≥ 1, получено: ${start}`)
  if (end < start) fail(`неверный диапазон ${start}:${end}: конец меньше начала`)
  return { start, end }
}

function main() {
  const argv = process.argv.slice(2)
  const isHelp = argv[0] === "help" || argv[0] === "--help" || argv[0] === "-h"
  if (isHelp) {
    usage()
    return 0
  }

  const args = [...argv]
  const linesIndex = args.indexOf("--lines")
  let range = parseRange(DEFAULT_RANGE)
  if (linesIndex >= 0) {
    const raw = args[linesIndex + 1]
    if (!raw || raw.startsWith("--")) fail("--lines требует значение: --lines a:b")
    range = parseRange(raw)
    args.splice(linesIndex, 2)
  }

  const file = args[0]
  if (!file || file.startsWith("--")) {
    usage()
    return 1
  }
  if (args.length > 1) fail(`лишние аргументы: ${args.slice(1).join(" ")}`)

  const absPath = path.resolve(process.cwd(), file)
  let stat
  try {
    stat = fs.statSync(absPath)
  } catch {
    fail(`файл не найден: ${file}`)
  }
  if (!stat.isFile()) fail(`не файл: ${file}`)

  const raw = fs.readFileSync(absPath, "utf8")
  if (raw.includes("\0")) fail(`бинарный файл не поддерживается: ${file}`)

  const lines = raw.split(/\r?\n/)
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop()
  const total = lines.length

  if (total === 0) fail(`файл пуст: ${file}`)
  if (range.start > total) {
    fail(`начало диапазона ${range.start} за концом файла (всего строк: ${total})`)
  }

  const requestedEnd = range.end
  let end = Math.min(range.end, total)
  if (end < requestedEnd) {
    console.error(`slice: конец диапазона обрезан по EOF (${requestedEnd} → ${end} из ${total})`)
  }
  if (end - range.start + 1 > MAX_LINES) {
    end = range.start + MAX_LINES - 1
    console.error(`slice: диапазон обрезан до ${MAX_LINES} строк (${range.start}:${end})`)
  }

  const width = Math.max(4, String(total).length)
  const out = []
  for (let number = range.start; number <= end; number += 1) {
    out.push(`${String(number).padStart(width)}: ${lines[number - 1]}`)
  }
  process.stdout.write(`${out.join("\n")}\n`)

  // Сводка — только в stderr, чтобы не мешать диффам stdout.
  process.stderr.write(`slice: ${file} — строки ${range.start}:${end} из ${total} (${out.length})\n`)
  return 0
}

function usage() {
  console.error(
    [
      "slice — чтение диапазона строк с номерами",
      "",
      "  node scripts/mjs/slice.mjs <file> [--lines a:b]",
      "",
      "  по умолчанию 1:120, максимум 200 строк за вызов",
      "  пример: node scripts/mjs/slice.mjs src/main/main.ts --lines 40:80",
    ].join("\n"),
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main()
}
