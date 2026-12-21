// src/components/HrZonesCard.tsx
//
// Пульсовые зоны: Карвонен по наблюдаемому HRmax и Танака по возрасту.

import { useState } from 'react';

import AppIcon from './AppIcon';
import { learnPath, withBase } from '../lib/router';

// Названия зон как в Zepp: от лёгкой к МПК.
const ZONES = [
  { key: 1, name: 'Лёгкая', from: 0.5, to: 0.6 },
  { key: 2, name: 'Интенсивная', from: 0.6, to: 0.7 },
  { key: 3, name: 'Аэробная', from: 0.7, to: 0.8 },
  { key: 4, name: 'Анаэробная', from: 0.8, to: 0.9 },
  { key: 5, name: 'МПК', from: 0.9, to: 1 },
];

function pct(value: number, max: number): string {
  return `${Math.round(max * value)}`;
}

function karvonen(from: number, to: number, max: number, rest: number): string {
  const reserve = max - rest;
  return `${Math.round(reserve * from + rest)}–${Math.round(
    reserve * to + rest
  )}`;
}

export default function HrZonesCard({
  manualHrMax,
  hrMax,
  hrMaxSource,
  onOpenAccount,
  observedHrMax,
  tanakaHrMax,
  restingHr,
  periodDays,
  periods,
  onPeriodChange,
}: {
  /** Ручной максимум из профиля — приоритетнее наблюдаемого. */
  manualHrMax?: number | null;
  /** Итоговый HRmax с сервера и его источник. */
  hrMax?: number | null;
  hrMaxSource?: 'profile' | 'observed' | 'tanaka' | 'default' | null;
  onOpenAccount?: () => void;
  observedHrMax: number | null;
  tanakaHrMax: number | null;
  restingHr: number | null;
  periodDays?: number;
  periods?: number[];
  onPeriodChange?: (days: number) => void;
}) {
  // Одна логика с планом: профиль → наблюдаемый → Танака.
  const mainMax = hrMax ?? manualHrMax ?? observedHrMax ?? tanakaHrMax;
  const rest = restingHr != null && restingHr > 0 ? restingHr : null;
  const showKarvonen = rest != null;
  const showTanaka = tanakaHrMax != null;
  // Пока пользователь не выбрал основу вручную, по умолчанию считаем
  // по Карвонену, как только есть пульс покоя. Это важно, потому что
  // данные сводки приходят асинхронно и пульс покоя может появиться
  // уже после первого рендера.
  const [choice, setChoice] = useState<'karvonen' | 'tanaka' | null>(null);

  if (mainMax == null) return null;

  const source = hrMaxSource ?? null;
  const sourceLabel =
    source === 'profile'
      ? 'задан вручную в профиле'
      : source === 'observed'
        ? 'наблюдаемый: 99-й перцентиль максимума за период'
        : source === 'tanaka'
          ? 'по формуле Танаки (208 − 0,7 × возраст)'
          : source === 'default'
            ? 'по умолчанию — данных о максимуме нет'
            : null;

  const basis = choice ?? (showKarvonen ? 'karvonen' : 'tanaka');

  // Если выбранной основы нет (например, не заполнен пульс покоя) —
  // показываем то, что доступно.
  const active: 'karvonen' | 'tanaka' | 'plain' =
    basis === 'karvonen' && showKarvonen
      ? 'karvonen'
      : showTanaka
        ? 'tanaka'
        : 'plain';

  return (
    <article className="dash-card dash-zones">
      <div className="dash-head">
        <h2 className="dash-title"><AppIcon name="favorite" size={18} /> Пульсовые зоны
          <a
            className="dash-info-chip"
            href={withBase('/learn/pulsovye-zony-tanaka-karvonen')}
            title="Как считаются пульсовые зоны"
            aria-label="Как считаются пульсовые зоны"
          >
            ?
          </a></h2>
        <div className="dash-zones-head">
          <span className="dash-zones-summary">
            {!periods && periodDays ? `за ${periodDays} дн. · ` : ''}
            HRmax {mainMax ?? '—'}
            {manualHrMax != null ? ' (профиль)' : ''} · Танака{' '}
            {tanakaHrMax ?? '—'} · покой{' '}
            {rest ?? '—'}
          </span>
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
                  title={`Период: ${period} дн.`}
                  onClick={() => onPeriodChange(period)}
                >
                  {period}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {(showKarvonen || showTanaka) && (
        <div className="dash-zones-tools">
          <span className="dash-zones-tool-label">Основа</span>
          <div
            className="dash-zones-switch"
            role="group"
            aria-label="Основа расчёта пульсовых зон"
          >
            <button
              type="button"
              className={active === 'karvonen' ? 'is-on' : undefined}
              aria-pressed={active === 'karvonen'}
              disabled={!showKarvonen}
              title={
                showKarvonen
                  ? 'По наблюдаемому HRmax с учётом пульса покоя'
                  : 'Нужен замер пульса покоя'
              }
              onClick={() => setChoice('karvonen')}
            >
              Карвонен
            </button>
            <button
              type="button"
              className={active === 'tanaka' ? 'is-on' : undefined}
              aria-pressed={active === 'tanaka'}
              disabled={!showTanaka}
              title="По HRmax из формулы Танаки (208 − 0,7 × возраст)"
              onClick={() => setChoice('tanaka')}
            >
              Танака
            </button>
          </div>
        </div>
      )}

      {sourceLabel && (
        <div className="dash-zone-source">
          <span>
            HRmax {mainMax} — {sourceLabel}.
          </span>
          {onOpenAccount && (
            <button
              type="button"
              className="dash-zone-source-link"
              onClick={onOpenAccount}
            >
              {source === 'profile' ? 'Изменить в профиле' : 'Задать вручную'}
            </button>
          )}
        </div>
      )}

      <div className="dash-zones-table-wrap">
        <table className="dash-zones-table">
          <thead>
            <tr>
              <th>Зона</th>
              <th>%</th>
              <th>
                {active === 'karvonen'
                  ? 'Карвонен'
                  : active === 'tanaka'
                    ? 'Танака'
                    : '% HRmax'}
              </th>
            </tr>
          </thead>
          <tbody>
            {ZONES.map((zone) => (
              <tr key={zone.key}>
                <td>
                  <span className="dash-zone-name">
                    <b>{zone.key}</b> {zone.name}
                  </span>
                </td>
                <td className="dash-zone-pct">
                  {Math.round(zone.from * 100)}–
                  {Math.round(zone.to * 100)}%
                </td>
                <td>
                  {active === 'karvonen'
                    ? karvonen(zone.from, zone.to, mainMax, rest as number)
                    : active === 'tanaka' && tanakaHrMax != null
                      ? `${pct(zone.from, tanakaHrMax)}–${pct(
                          zone.to,
                          tanakaHrMax
                        )}`
                      : `${pct(zone.from, mainMax)}–${pct(
                          zone.to,
                          mainMax
                        )}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="dash-metric-note">
        <a className="term-link" href={learnPath('karvonen')}>
          «Карвонен»
        </a>{' '}
        = (наблюдаемый HRmax − пульс покоя) × % + пульс покоя.{' '}
        <a className="term-link" href={learnPath('tanaka')}>
          «Танака»
        </a>{' '}
        = простой процент от HRmax по формуле 208 − 0,7 × возраст.
        {!showKarvonen
          ? ' Для Карвонена нужен замер пульса покоя — пока показан доступный расчёт.'
          : ''}
      </div>
    </article>
  );
}
