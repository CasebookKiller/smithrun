// src/lib/planSandbox.ts
//
// Локальная модель для публичной песочницы: упрощённая проекция плана v2.
// Не заменяет серверный расчёт и не сохраняет данные.

export interface SandboxInput {
  distanceKm: number;
  paceSecPerKm: number;
  weeks: number;
  weeklyKm: number;
  longKm: number;
}

export interface SandboxWeek {
  week: number;
  volumeKm: number;
  phase: 'base' | 'build' | 'peak' | 'taper' | 'race';
}

export interface SandboxResult {
  weeks: SandboxWeek[];
  currentSec: number;
  projectedSec: number;
  gainPct: number;
  peakKm: number;
  peakLongKm: number;
  breakdown: {
    volume: number;
    quality: number;
    long: number;
    consistency: number;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function ceilingFor(distanceKm: number): number {
  if (distanceKm >= 35) return 65;
  if (distanceKm >= 18) return 55;
  if (distanceKm >= 8) return 40;
  return 28;
}

function taperWeeksFor(distanceKm: number): number {
  if (distanceKm >= 35) return 3;
  if (distanceKm >= 18) return 2;
  return 1;
}

export function computePlanSandbox(input: SandboxInput): SandboxResult {
  const distanceKm = Math.max(1, input.distanceKm);
  const weeksCount = Math.max(4, Math.min(30, Math.round(input.weeks)));
  const ceiling = ceilingFor(distanceKm);
  const start = clamp(Math.round(input.weeklyKm / 5) * 5 || 5, 5, ceiling);
  const taperWeeks = Math.min(
    weeksCount - 1,
    taperWeeksFor(distanceKm)
  );
  const buildWeeks = Math.max(1, weeksCount - taperWeeks);
  const peakWeek = Math.max(1, Math.floor(buildWeeks * 0.8));

  const build: SandboxWeek[] = [];
  let current = start;
  for (let i = 1; i <= buildWeeks; i += 1) {
    if (i > 1) {
      current = Math.min(ceiling, current * 1.07);
      if (i % 4 === 0) current *= 0.72;
    }
    build.push({
      week: i,
      volumeKm: Math.round(current),
      phase: i > peakWeek ? 'peak' : i > buildWeeks * 0.35 ? 'build' : 'base',
    });
  }
  const peakKm = Math.max(...build.map((week) => week.volumeKm));
  const peakLongBase = Math.min(
    distanceKm * 0.95,
    Math.max(input.longKm, start * 0.32) + buildWeeks * 0.7
  );
  const peakLongKm = Math.round(Math.min(distanceKm, peakLongBase));

  const taperFactors =
    taperWeeks === 1
      ? [0.4]
      : taperWeeks === 2
        ? [0.65, 0.4]
        : [0.75, 0.55, 0.4];
  const taper: SandboxWeek[] = taperFactors.map((factor, index) => ({
    week: buildWeeks + index + 1,
    volumeKm: Math.round(peakKm * factor),
    phase: index === taperFactors.length - 1 ? 'race' : 'taper',
  }));

  const weeks = [...build, ...taper];
  const growth = start > 0 ? peakKm / start - 1 : 0;
  const volume = Math.max(0, Math.min(0.05, growth * 0.12));
  const qualityPerWeek = distanceKm >= 18 ? 2 : 1;
  const quality = Math.min(0.03, qualityPerWeek * 0.015);
  const long = Math.min(
    0.02,
    (peakLongKm / Math.max(1, distanceKm * 0.8)) * 0.02
  );
  const consistency = 0.01;
  const total = Math.min(0.1, volume + quality + long + consistency);

  const currentSec = Math.round(input.paceSecPerKm * distanceKm);
  const projectedSec = Math.round(currentSec * (1 - total));

  return {
    weeks,
    currentSec,
    projectedSec,
    gainPct: Math.round(total * 1000) / 10,
    peakKm,
    peakLongKm,
    breakdown: {
      volume: Math.round(volume * 1000) / 10,
      quality: Math.round(quality * 1000) / 10,
      long: Math.round(long * 1000) / 10,
      consistency: Math.round(consistency * 1000) / 10,
    },
  };
}
