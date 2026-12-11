// src/lib/metrica.ts
//
// Цели Яндекс.Метрики. Счётчик подключён в index.html; здесь — безопасные
// вызовы, чтобы приложение не падало, если счётчик не загрузился.

export const METRIKA_ID = 115021141;

type Ym = (...args: unknown[]) => void;

export function metrikaGoal(goal: string): void {
  try {
    const ym = (window as unknown as { ym?: Ym }).ym;
    if (typeof ym === 'function') {
      ym(METRIKA_ID, 'reachGoal', goal);
    }
  } catch {
    /* аналитика не должна ломать интерфейс */
  }
}
