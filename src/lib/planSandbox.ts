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
  longKm?: number;
  phase: 'base' | 'build' | 'peak' | 'taper' | 'race';
}

export interface SandboxResult {
  weeks: SandboxWeek[];
  currentSec: number;
  projectedSec: number;
  intervalPct: number;
  gainPct: number;
  peakKm: number;
  peakLongKm: number;
  breakdown: {
    volume: number;
    quality: number;
    long: number;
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
  const start = clamp(input.weeklyKm, 5, ceiling);
  const taperWeeks = Math.min(
    weeksCount - 1,
    taperWeeksFor(distanceKm)
  );
  const trainingWeeks = Math.max(1, weeksCount - taperWeeks - 1);
  const baseWeeks = Math.max(1, Math.round(trainingWeeks * 0.45));
  const peakWeeks = Math.min(
    Math.max(1, trainingWeeks - baseWeeks),
    Math.max(1, Math.round(trainingWeeks * 0.2))
  );
  const buildWeeks = Math.max(0, trainingWeeks - baseWeeks - peakWeeks);

  const growthWeeks = Math.min(12, Math.max(1, trainingWeeks));
  const idealPeak = start * Math.pow(1.07, growthWeeks);
  const peakTarget = clamp(
    Math.min(ceiling, Math.max(start * 1.6, idealPeak)),
    start,
    ceiling
  );
  const baseCap = Math.min(ceiling, start * 1.2);

  let reference = start;
  const weeks: SandboxWeek[] = [];
  for (let i = 0; i < weeksCount; i += 1) {
    let phase: SandboxWeek['phase'];
    if (i === weeksCount - 1) phase = 'race';
    else if (i >= weeksCount - 1 - taperWeeks) phase = 'taper';
    else if (i >= trainingWeeks - peakWeeks) phase = 'peak';
    else if (i < baseWeeks) phase = 'base';
    else phase = 'build';

    const deload =
      (phase === 'base' || phase === 'build') && (i + 1) % 4 === 0;
    let km: number;
    if (phase === 'race') {
      km = Math.max(5, reference * 0.4);
    } else if (phase === 'taper') {
      const index = i - (weeksCount - 1 - taperWeeks);
      const factor = Math.max(0.5, 0.75 - index * 0.12);
      km = reference * factor;
    } else if (phase === 'peak') {
      reference = Math.min(peakTarget, reference * 1.02);
      km = reference;
    } else if (deload) {
      km = reference * 0.72;
    } else if (phase === 'base') {
      reference = i === 0 ? start : Math.min(baseCap, reference * 1.04);
      km = reference;
    } else {
      reference = Math.min(peakTarget, reference * 1.07);
      km = reference;
    }
    weeks.push({
      week: i + 1,
      volumeKm: Math.round(km),
      phase,
    });
  }

  const peakKm = Math.max(...weeks.map((week) => week.volumeKm));
  const peakLongKm = Math.round(
    Math.min(distanceKm, Math.max(input.longKm, distanceKm * 0.8))
  );
  const growth = start > 0 ? peakKm / start - 1 : 0;
  const volume = Math.max(0, Math.min(0.05, growth * 0.12));
  const quality = Math.min(0.03, 2 * 0.015);
  const long = Math.min(
    0.02,
    (peakLongKm / Math.max(1, distanceKm * 0.8)) * 0.02
  );
  const total = Math.min(0.1, volume + quality + long);

  const currentSec = Math.round(input.paceSecPerKm * distanceKm);
  const projectedSec = Math.round(currentSec * (1 - total));

  return {
    weeks,
    currentSec,
    projectedSec,
    intervalPct: 6,
    gainPct: Math.round(total * 1000) / 10,
    peakKm,
    peakLongKm,
    breakdown: {
      volume: Math.round(volume * 1000) / 10,
      quality: Math.round(quality * 1000) / 10,
      long: Math.round(long * 1000) / 10,
    },
  };
}
