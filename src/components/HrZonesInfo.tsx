// src/components/HrZonesInfo.tsx
//
// Информационный блок «Пороги и зоны пульса» для вкладки «План»:
// пороги из модели нагрузки и цветные зоны LTHR/HRmax.

import type { FitnessData } from '../api';
import AppIcon from './AppIcon';

function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
    : `${m}:${String(ss).padStart(2, '0')}`;
}

export default function HrZonesInfo({
  thresholds,
}: {
  thresholds: FitnessData['thresholds'];
}) {
  const zones = thresholds.hrZones ?? [];
  if (zones.length === 0) return null;

  const zoneLabel = (index: number): string => {
    if (index === 0) return `< ${zones[0]}`;
    if (index === zones.length - 1) {
      return `≥ ${zones[zones.length - 2]}`;
    }
    return `${zones[index - 1]}–${zones[index]}`;
  };

  return (
    <section className="prep-panel hr-zones-info">
      <div className="prep-panel-head">
        <AppIcon name="favorite" size={18} />
        <span>Пороги и зоны пульса</span>
        <span className="prep-panel-count">
          {thresholds.sources.lthr === 'observed'
            ? 'LTHR по пробежкам'
            : thresholds.sources.lthr === 'estimate'
              ? 'LTHR оценён'
              : 'взяты из профиля'}
        </span>
      </div>
      <div className="prep-panel-body">
        <div className="fitness-thresholds">
          <span className="fitness-threshold">
            LTHR <b>{thresholds.lthr}</b>
          </span>
          <span className="fitness-threshold">
            ЧСС макс <b>{thresholds.maxHr}</b>
          </span>
          <span className="fitness-threshold">
            Пульс покоя <b>{thresholds.restingHr}</b>
          </span>
          {thresholds.thresholdPaceSec != null && (
            <span className="fitness-threshold">
              Порог темпа{' '}
              <b>{fmtDuration(thresholds.thresholdPaceSec)}/км</b>
            </span>
          )}
        </div>

        <div
          className="fitness-zones hr-zones"
          role="list"
          aria-label="Пульсовые зоны"
        >
          {zones.map((_, index) => (
            <span
              key={`${index}-${zones[index]}`}
              role="listitem"
              className={`fitness-zone hr-zone hr-zone--${(index % 7) + 1}`}
              title={`Зона ${index + 1}: ${zoneLabel(index)} уд/мин`}
            >
              <b>Зона {index + 1}</b>
              <span>{zoneLabel(index)}</span>
            </span>
          ))}
        </div>

        <div className="account-hint">
          {thresholds.sources.lthr === 'observed'
            ? 'LTHR рассчитан по пробежкам: лучшие 20 минут пульса × 0,95.'
            : thresholds.sources.lthr === 'estimate'
              ? 'LTHR оценён как 90% от ЧСС макс — уточни в профиле.'
              : 'Пороги взяты из профиля.'}{' '}
          Цвета идут от восстановительной зоны к МПК.
        </div>
      </div>
    </section>
  );
}
