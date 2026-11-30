// src/components/TrainingPlanBlock.tsx
//
// Недельный план подготовки к старту и кривая прогноза.

import type { TrainingPlan } from '../api';
import { fmtShort, fmtTarget } from '../lib/format';

const PHASE_LABELS: Record<TrainingPlan['weeks'][number]['phase'], string> = {
  base: 'база',
  build: 'объём',
  peak: 'пик',
  taper: 'тейпер',
  race: 'старт',
};

export default function TrainingPlanBlock({ plan }: { plan: TrainingPlan }) {
  const width = 880;
  const height = 120;
  const values = plan.curve.map((point) => point.projectedSec);
  const minSec = Math.min(...values);
  const maxSec = Math.max(...values);
  const range = Math.max(1, maxSec - minSec);

  const points = plan.curve
    .map((point, index) => {
      const x =
        plan.curve.length > 1
          ? (index / (plan.curve.length - 1)) * width
          : width / 2;
      const y = ((point.projectedSec - minSec) / range) * height;
      return `${Math.round(x)},${Math.round(y)}`;
    })
    .join(' ');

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

        <svg
          className="prep-plan-curve"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Кривая прогноза времени к старту"
        >
          <line
            x1="0"
            y1={height}
            x2={width}
            y2={height}
            stroke="rgba(255,255,255,0.12)"
          />
          <polyline
            points={points}
            fill="none"
            stroke="#e8a838"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
        <div className="prep-plan-curve-labels">
          <span>{fmtTarget(plan.curve[0]?.projectedSec ?? null)}</span>
          <span>старт: {fmtTarget(plan.projectedSec)}</span>
        </div>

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
