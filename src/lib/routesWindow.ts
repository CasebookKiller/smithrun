// src/lib/routesWindow.ts
//
// Публичное окно сборки «Маршрутов года»: с 1 декабря 00:00 МСК по
// 31 января включительно (1 февраля 00:00 МСК закрывается). Внутри кода
// это «сезон», в интерфейсе — только «Маршруты года».

const MSK_OFFSET_MS = 3 * 3600_000;

export interface RoutesWindow {
  active: boolean;
  /** Год активных «Маршрутов года» (в декабре — текущий, в январе — предыдущий). */
  year: number | null;
  /** Год ближайших «Маршрутов года», когда окно закрыто. */
  nextYear: number | null;
  opensAt: string;
  closesAt: string;
}

export function getRoutesWindow(now: Date = new Date()): RoutesWindow {
  const local = new Date(now.getTime() + MSK_OFFSET_MS);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth() + 1;
  const md = month * 100 + local.getUTCDate();
  let active = false;
  let seasonYear = year;
  if (md >= 1201) {
    active = true;
    seasonYear = year;
  } else if (md < 201) {
    active = true;
    seasonYear = year - 1;
  }
  if (!active) {
    const opensAt = new Date(Date.UTC(seasonYear, 11, 1) - MSK_OFFSET_MS).toISOString();
    const closesAt = new Date(Date.UTC(seasonYear + 1, 1, 1) - MSK_OFFSET_MS).toISOString();
    return { active, year: null, nextYear: seasonYear, opensAt, closesAt };
  }
  const opensAt = new Date(Date.UTC(seasonYear, 11, 1) - MSK_OFFSET_MS).toISOString();
  const closesAt = new Date(Date.UTC(seasonYear + 1, 1, 1) - MSK_OFFSET_MS).toISOString();
  return { active, year: seasonYear, nextYear: null, opensAt, closesAt };
}
