// src/components/HrZonesCard.tsx
//
// Пульсовые зоны: простой %HRmax, Карвонен по наблюдаемому HRmax
// и по формуле Танаки. Пульс покоя берётся из последнего замера.

import AppIcon from './AppIcon';

const ZONES = [
  { key: 1, name: 'Восстановительная', from: 0.5, to: 0.6 },
  { key: 2, name: 'Аэробная база', from: 0.6, to: 0.7 },
  { key: 3, name: 'Умеренная', from: 0.7, to: 0.8 },
  { key: 4, name: 'Тяжёлая', from: 0.8, to: 0.9 },
  { key: 5, name: 'Максимальная', from: 0.9, to: 1 },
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
              <th>% факт</th>
              {showKarvonen && <th>Карвонен факт</th>}
              {tanakaHrMax != null && <th>% Танака</th>}
              {showKarvonen && tanakaHrMax != null && (
                <th>Карвонен Танака</th>
              )}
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
                <td>{pct(zone.from, mainMax)}–{pct(zone.to, mainMax)}</td>
                {showKarvonen && (
                  <td>
                    {karvonen(zone.from, zone.to, mainMax, rest)}
                  </td>
                )}
                {tanakaHrMax != null && (
                  <td>
                    {pct(zone.from, tanakaHrMax)}–
                    {pct(zone.to, tanakaHrMax)}
                  </td>
                )}
                {showKarvonen && tanakaHrMax != null && (
                  <td>
                    {karvonen(zone.from, zone.to, tanakaHrMax, rest)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="dash-metric-note">
        Формула Карвонена: (HRmax − пульс покоя) × % + пульс покоя.
        «Карвонен факт» — HRmax наблюдаемый за период; «Карвонен Танака» —
        HRmax = 208 − 0,7 × возраст. Пульс покоя в обеих колонках один и
        тот же. «% факт» и «% Танака» — простой процент от максимума без
        учёта пульса покоя. При низком пульсе покоя Карвонен даёт более
        высокие зоны, чем простой процент, — это нормально.
        {!showKarvonen
          ? ' Для Карвонена нужен замер пульса покоя.'
          : ''}
      </div>
    </article>
  );
}
