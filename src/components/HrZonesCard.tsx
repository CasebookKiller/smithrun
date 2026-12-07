// src/components/HrZonesCard.tsx
//
// Пульсовые зоны: Карвонен по наблюдаемому HRmax и Танака по возрасту.

import AppIcon from './AppIcon';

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
  observedHrMax,
  tanakaHrMax,
  restingHr,
  periodDays,
}: {
  observedHrMax: number | null;
  tanakaHrMax: number | null;
  restingHr: number | null;
  periodDays?: number;
}) {
  const mainMax = observedHrMax ?? tanakaHrMax;
  if (mainMax == null) return null;
  const rest = restingHr != null && restingHr > 0 ? restingHr : null;
  const showKarvonen = rest != null;

  return (
    <article className="dash-card dash-zones">
      <div className="dash-head">
        <span className="dash-title">
          <AppIcon name="favorite" size={18} /> Пульсовые зоны
        </span>
        <span className="dash-zones-summary">
          {periodDays ? `за ${periodDays} дн. · ` : ''}
          HRmax {observedHrMax ?? '—'} · Танака {tanakaHrMax ?? '—'} · покой{' '}
          {rest ?? '—'}
        </span>
      </div>

      <div className="dash-zones-table-wrap">
        <table className="dash-zones-table">
          <thead>
            <tr>
              <th>Зона</th>
              <th>%</th>
              {showKarvonen ? (
                <th>Карвонен</th>
              ) : (
                <th>% HRmax</th>
              )}
              {tanakaHrMax != null && <th>Танака</th>}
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
                  {showKarvonen
                    ? karvonen(zone.from, zone.to, mainMax, rest)
                    : `${pct(zone.from, mainMax)}–${pct(zone.to, mainMax)}`}
                </td>
                {tanakaHrMax != null && (
                  <td>
                    {pct(zone.from, tanakaHrMax)}–
                    {pct(zone.to, tanakaHrMax)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="dash-metric-note">
        «Карвонен» = (наблюдаемый HRmax − пульс покоя) × % + пульс покоя.
        «Танака» = простой процент от HRmax по формуле 208 − 0,7 × возраст.
        При низком пульсе покоя Карвонен даёт более высокие зоны, чем
        простой процент, — это нормально.
        {!showKarvonen
          ? ' Для Карвонена нужен замер пульса покоя — пока показан простой процент.'
          : ''}
      </div>
    </article>
  );
}
