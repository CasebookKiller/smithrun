// src/lib/catalogVisibility.ts
//
// Какие категории каталога упражнений показывать в пикере.
// Настройка хранится локально на устройстве.

export const CATALOG_CATEGORY_LABELS: Record<string, string> = {
  smithrun: 'Кузница',
  wade: 'Wade',
  cali: 'Cali',
  runner: 'Бегун',
  core: 'Кор',
  posture: 'Осанка',
  weightloss: 'Жиросжигание',
  drill: 'СБУ',
  plyo: 'Плио',
  warmup: 'Разминка',
  'run-basic': 'Бег',
  prehab: 'Профилактика',
};

const STORAGE_KEY = 'smithrun_catalog_hidden';

export function readHiddenCategories(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return new Set(
      Array.isArray(parsed)
        ? parsed.filter((value): value is string => typeof value === 'string')
        : []
    );
  } catch {
    return new Set();
  }
}

export function writeHiddenCategories(hidden: Set<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...hidden]));
  } catch {
    /* приватный режим — настройка просто не сохранится */
  }
}

export function isCategoryVisible(category: string): boolean {
  return !readHiddenCategories().has(category);
}
