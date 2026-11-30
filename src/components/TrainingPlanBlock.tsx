// src/components/TrainingPlanBlock.tsx
//
// Недельный план подготовки к старту.

import type { TrainingPlan } from '../api';
import { fmtShort } from '../lib/format';

const PHASE_LABELS: Record<TrainingPlan['weeks'][number]['phase'], string> = {
  base: 'база',
  build: 'объём',
  peak: 'пик',
  taper: 'тейпер',
  race: 'старт',
};

export default function TrainingPlanBlock({ plan }: { plan: TrainingPlan }) {
  return (
    <details className="prep-plan">
      <summary className="prep-plan-head">
        <span>План подготовки · {plan.weeksAvailable} нед.</span>
        <span className="prep-plan-projected">{plan.projectedLabel}</span>
      </summary>

      <div className="prep-plan-body">
        <div className="prep-plan-summary">
          <span>Пик объёма</span>
          <b>{plan.peakKm} км/нед</b>
          <span>Пик длинной</span>
          <b>{plan.peakLongKm} км</b>
          <span>Сейчас</span>
          <b>{plan.currentWeeklyKm} км/нед</b>
          <span>Прогноз к старту</span>
          <b>
            {plan.projectedLabel}{' '}
            <em>−{plan.improvementPct}%</em>
          </b>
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
                {fmtShort(week.startDate)}
              </span>
              <span className="prep-plan-phase">{PHASE_LABELS[week.phase]}</span>
              <b>{week.km} км</b>
              <span>длинная {week.longKm} км</span>
              <span className="prep-plan-quality">{week.quality}</span>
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
