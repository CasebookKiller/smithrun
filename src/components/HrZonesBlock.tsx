// src/components/HrZonesBlock.tsx
//
// Единый блок пульсовых зон для главной и Плана: рабочие зоны из порогов
// (они же используются в расчётах) + сравнительные оценки Карвонена и
// Танаки.

import { useState } from 'react';

import type { FitnessData } from '../api';
import AppIcon from './AppIcon';
import { learnPath } from '../lib/router';

type ZoneMethod = 'working' | 'karvonen' | 'tanaka';

const FIVE_ZONES = [
  { from: 0.5, to: 0.6 },
  { from: 0.6, to: 0.7 },
  { from: 0.7, to: 0.8 },
  { from: 0.8, to: 0.9 },
  { from: 0.9, to: 1 },
];

const ZONE_NAMES_5 = [
  'Восстановительная',
  'Лёгкая',
  'Темповая',
  'Пороговая',
  'МПК',
];

function zoneName(index: number, total: number): string {
  if (total === 5) return ZONE_NAMES_5[index] ?? `Зона ${index + 1}`;
  if (total === 6) {
    return (
      [
        'Восстановительная',
        'Аэробная',
        'Темповая',
        'Пороговая',
        'МПК',
        'Анаэробная',
      ][index] ?? `Зона ${index + 1}`
    );
  }
  if (total === 7) {
    return (
      [
        'Восстановительная',
        'Аэробная',
        'Темповая',
        'Пороговая',
        'МПК',
        'Анаэробная',
        'Нервно-мышечная',
      ][index] ?? `Зона ${index + 1}`
    );
  }
  return `Зона ${index + 1}`;
}

function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
    : `${m}:${String(ss).padStart(2, '0')}`;
}

function workingZoneLabel(index: number, zones: number[]): string {
  if (index === 0) return `< ${zones[0]}`;
  if (index === zones.length - 1) return `≥ ${zones[zones.length - 2]}`;
  return `${zones[index - 1]}–${zones[index]}`;
}

function rangeByPercent(maxHr: number, from: number, to: number): string {
  return `${Math.round(maxHr * from)}–${Math.round(maxHr * to)}`;
}

function karvonenRange(
  maxHr: number,
  restingHr: number,
  from: number,
  to: number
): string {
  const reserve = maxHr - restingHr;
  return `${Math.round(restingHr + reserve * from)}–${Math.round(
    restingHr + reserve * to
  )}`;
}

export default function HrZonesBlock({
  thresholds,
  variant = 'plan',
  periodDays,
  periods,
  onPeriodChange,
}: {
  thresholds: FitnessData['thresholds'];
  variant?: 'plan' | 'dashboard';
  periodDays?: number;
  periods?: number[];
  onPeriodChange?: (days: number) => void;
}) {
  const [method, setMethod] = useState<ZoneMethod>('working');
  const working = thresholds.hrZones ?? [];
  const maxHr = thresholds.maxHr;
  const restingHr = thresholds.restingHr;
  const tanakaHrMax = thresholds.tanakaHrMax ?? null;

  const methods: Array<{ key: ZoneMethod; label: string; available: boolean }> = [
    { key: 'working', label: 'Рабочие', available: working.length >= 2 },
    {
      key: 'karvonen',
      label: 'Карвонен',
      available: maxHr > restingHr && restingHr > 0,
    },
    {
      key: 'tanaka',
      label: 'Танака',
      available: Boolean(tanakaHrMax && tanakaHrMax > 0),
    },
  ];
  const activeMethod = methods.some(
    (item) => item.key === method && item.available
  )
    ? method
    : 'working';

  const zoneRows: Array<{ name: string; text: string }> = [];
  if (activeMethod === 'working' && working.length >= 2) {
    working.forEach((_, index) => {
      zoneRows.push({
        name: zoneName(index, working.length),
        text: workingZoneLabel(index, working),
      });
    });
  } else if (activeMethod === 'karvonen') {
    FIVE_ZONES.forEach((zone, index) => {
      zoneRows.push({
        name: zoneName(index, FIVE_ZONES.length),
        text: karvonenRange(maxHr, restingHr, zone.from, zone.to),
      });
    });
  } else if (activeMethod === 'tanaka' && tanakaHrMax) {
    FIVE_ZONES.forEach((zone, index) => {
      zoneRows.push({
        name: zoneName(index, FIVE_ZONES.length),
        text: rangeByPercent(tanakaHrMax, zone.from, zone.to),
      });
    });
  }

  const sourceLabel =
    thresholds.sources.hrZones === 'profile'
      ? 'рабочие зоны из профиля'
      : thresholds.sources.hrZones === 'observed'
        ? 'рабочие зоны по пробежкам (7 зон от LTHR)'
        : thresholds.sources.hrZones === 'intervals'
          ? 'рабочие зоны из Intervals'
          : 'рабочие зоны по умолчанию';

  const methodNote =
    activeMethod === 'working'
      ? thresholds.sources.hrZones === 'default'
        ? 'Рабочие зоны пока по умолчанию (7 зон в долях HRmax) — по ним считается время в зонах и распределение интенсивности; HRSS считается по LTHR.'
        : thresholds.sources.hrZones === 'observed'
          ? 'Рабочие зоны рассчитаны по пробежкам: 7 зон от LTHR (лучшие 20 минут пульса × 0,95). По ним считаются время в зонах и распределение интенсивности; HRSS считается по LTHR.'
          : 'Рабочие зоны из профиля — по ним считается время в зонах и распределение интенсивности; HRSS считается по LTHR.'
      : activeMethod === 'karvonen'
        ? 'Карвонен: оценка по HRmax и пульсу покоя — для наглядного сравнения, в расчётах нагрузки не используется.'
        : 'Танака: HRmax по возрасту (208 − 0,7 × возраст) — для наглядного сравнения, в расчётах нагрузки не используется.';

  const thresholdChips = (
    <div className="fitness-thresholds">
      <span className="fitness-threshold">
        LTHR <b>{thresholds.lthr}</b>
      </span>
      <span className="fitness-threshold">
        ЧСС макс <b>{maxHr}</b>
      </span>
      <span className="fitness-threshold">
        Пульс покоя <b>{restingHr}</b>
      </span>
      {thresholds.thresholdPaceSec != null && (
        <span className="fitness-threshold">
          Порог темпа <b>{fmtDuration(thresholds.thresholdPaceSec)}/км</b>
        </span>
      )}
    </div>
  );

  const methodChips = (
    <div
      className="hr-zones-methods"
      role="group"
      aria-label="Метод отображения пульсовых зон"
    >
      {methods
        .filter((item) => item.available)
        .map((item) => (
          <button
            key={item.key}
            type="button"
            className={`prep-tab${activeMethod === item.key ? ' is-active' : ''}`}
            aria-pressed={activeMethod === item.key}
            onClick={() => setMethod(item.key)}
          >
            {item.label}
          </button>
        ))}
    </div>
  );

  const zonesList = (
    <div className="fitness-zones hr-zones" role="list" aria-label="Пульсовые зоны">
      {zoneRows.map((zone, index) => (
        <span
          key={`${activeMethod}-${index}`}
          role="listitem"
          className={`fitness-zone hr-zone hr-zone--${(index % 7) + 1}`}
          title={`Зона ${index + 1} · ${zone.name}: ${zone.text} уд/мин`}
        >
          <span className="hr-zone-name">
            <b>{index + 1}</b> {zone.name}
          </span>
          <span className="hr-zone-range">{zone.text} уд/мин</span>
        </span>
      ))}
    </div>
  );

  const note = <div className="account-hint hr-zones-note">{methodNote}</div>;

  if (variant === 'dashboard') {
    return (
      <article className="dash-card dash-zones">
        <div className="dash-head">
          <h2 className="dash-title">
            <AppIcon name="favorite" size={18} /> Пульсовые зоны
            <a
              className="dash-info-chip"
              href={learnPath('pulsovye-zony-tanaka-karvonen')}
              title="Как считаются пульсовые зоны"
              aria-label="Как считаются пульсовые зоны"
            >
              ?
            </a>
          </h2>
          <div className="dash-zones-head">
            {periods && onPeriodChange && (
              <div
                className="prep-period dash-zones-period"
                title="Период, за который берутся HRmax и пульс покоя"
              >
                {periods.map((period) => (
                  <button
                    key={period}
                    type="button"
                    className={`prep-chip${
                      periodDays === period ? ' is-active' : ''
                    }`}
                    aria-label={`Период: ${period} дн.`}
                    onClick={() => onPeriodChange(period)}
                  >
                    {period}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="hr-zones-block">
          {thresholdChips}
          {methodChips}
          {zonesList}
          {note}
        </div>
      </article>
    );
  }

  return (
    <section className="prep-panel hr-zones-info">
      <div className="prep-panel-head">
        <AppIcon name="favorite" size={18} />
        <span>Пороги и зоны пульса</span>
        <span className="prep-panel-count">{sourceLabel}</span>
      </div>
      <div className="prep-panel-body">
        <div className="hr-zones-block">
          {thresholdChips}
          {methodChips}
          {zonesList}
          {note}
        </div>
      </div>
    </section>
  );
}
