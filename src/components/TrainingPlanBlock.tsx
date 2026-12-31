// src/components/TrainingPlanBlock.tsx
//
// Недельный план подготовки к старту.

import { useEffect, useRef } from 'react';

import type { TrainingPlan } from '../api';
import AppIcon from './AppIcon';
import { fmtShort } from '../lib/format';

const PHASE_LABELS: Record<TrainingPlan['weeks'][number]['phase'], string> = {
  base: 'база',
  build: 'развитие',
  peak: 'пик',
  taper: 'тейпер',
  race: 'старт',
};

const DAY_LABELS: Record<string, string> = {
  mon: 'Пн',
  tue: 'Вт',
  wed: 'Ср',
  thu: 'Чт',
  fri: 'Пт',
  sat: 'Сб',
  sun: 'Вс',
};

function fmtPct(value: number): string {
  return String(value).replace('.', ',');
}

export default function TrainingPlanBlock({
  plan,
  autoOpen = false,
}: {
  plan: TrainingPlan;
  autoOpen?: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (autoOpen && ref.current) ref.current.open = true;
  }, [autoOpen]);

  return (
    <details className="prep-plan" ref={ref}>
      <summary className="prep-plan-head">
        <span>План на {plan.weeksAvailable} нед.</span>
        <span className="prep-plan-projected">
          ожидаемо к старту {plan.projectedLabel} (−{fmtPct(plan.improvementPct)}%)
        </span>
        <AppIcon name="expand_more" size={18} className="prep-plan-chevron" />
      </summary>

      <div className="prep-plan-body">
        <div className="prep-plan-summary">
          <span>Пик объёма</span>
          <b>{plan.peakKm} км/нед</b>
          <span>Пик длинной</span>
          <b>{plan.peakLongKm} км</b>
          <span>Сейчас</span>
          <b>{plan.currentWeeklyKm} км/нед</b>
          <span>Ожидаемо к старту</span>
          <b>{plan.projectedLabel}</b>
          {plan.projectedOptimisticLabel && (
            <small className="plan-opt-label">
              оптимистично {plan.projectedOptimisticLabel}
            </small>
          )}
        </div>

        {plan.warnings.length > 0 && (
          <ul className="prep-plan-warnings">
            {plan.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}

        <div className="prep-plan-weeks">
          {plan.weeks.map((week) => (
            <div
              className={`prep-plan-week phase-${week.phase}`}
              key={week.week}
            >
              <span className="prep-plan-date">
                с {fmtShort(week.startDate)}
              </span>
              <span className="prep-plan-phase">{PHASE_LABELS[week.phase]}</span>
              <b>{week.km} км</b>
              <span>длинная {week.longKm} км</span>
              <span className="prep-plan-quality">
                {week.quality}
                {week.qualityDay
                  ? ` · качество ${DAY_LABELS[week.qualityDay] ?? week.qualityDay}`
                  : ''}
                {week.longDay
                  ? ` · длинная ${DAY_LABELS[week.longDay] ?? week.longDay}`
                  : ''}
                {(week.strengthDays ?? []).length > 0
                  ? ` · силовые ${(week.strengthDays ?? [])
                      .map((day) => DAY_LABELS[day] ?? day)
                      .join(', ')}`
                  : ''}
                {week.sessionsPerDay === 2 ? ' · 2 трен./день' : ''}
              </span>
            </div>
          ))}
        </div>

        <ul className="prep-plan-assumptions">
          {plan.assumptions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </details>
  );
}
