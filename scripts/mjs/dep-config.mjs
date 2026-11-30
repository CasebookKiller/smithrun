/**
 * @file dep-config.mjs
 * @purpose Общие константы dep-графа (без импорта TypeScript).
 * @summary
 * Вынесено отдельно, чтобы `dep.mjs` в «тёплом» режиме (кэш актуален)
 * не загружал `typescript5` и не тратил ~0.5 с на старт.
 */
import path from "node:path"
import { fileURLToPath } from "node:url"

/** Абсолютный корень проекта (на два уровня выше `scripts/mjs/`). */
export const PROJECT_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
)

/** Версия формата кэша. Меняй при изменении структуры. */
export const CACHE_VERSION = 1

/** Файл кэша (`.cache` уже в `.gitignore`). */
export const CACHE_PATH = path.join(PROJECT_ROOT, ".cache", "dep-graph.json")
