// src/components/PlanWeekOverview.tsx
//
// Столбчатый обзор недель для ручного редактора: план модели (серый контур)
// vs ручной сценарий (цвет фазы), изменённые недели и полоса дней.

import { useMemo } from 'react';


export interface PlanOverviewWeekItem {
  week: number;
  startDate: string;
  endDate?: string;
  km: number;
  phase: string;
  sessions?: Array<{ day: string; type: string; km?: number | null }>;
  changed?: boolean;
  past?: boolean;
}

const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

const PHASE_COLORS: Record<string, string> = {
  base: '#4a6fa5',
  build: '#6b8e6b',
  peak: '#e8a838',
  taper: '#8b93a7',
  race: '#d9534f',
};

const PHASE_LABELS: Record<string, string> = {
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

const SESSION_COLORS: Record<string, string> = {
  quality: '#f1c675',
  long: '#5fa8d3',
  easy: '#9aa3b8',
  strength: '#b078df',
  race: '#ef8a7a',
  rest: 'rgba(255,255,255,.09)',
};

const SESSION_LABELS: Record<string, string> = {
  quality: 'качественная',
  long: 'длинная',
  easy: 'лёгкая',
  strength: 'силовая',
  race: 'старт',
  rest: 'отдых',
};

function sessionColor(type: string | undefined): string {
  if (!type || type === 'rest') return SESSION_COLORS.rest;
  return SESSION_COLORS[type] ?? SESSION_COLORS.easy;
}

function shortDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' });
}

export default function PlanWeekOverview({
  weeks,
  modelWeeks = [],
  selectedWeek,
  onSelect,
  title = 'План модели и ручной сценарий по неделям',
}: {
  weeks: PlanOverviewWeekItem[];
  modelWeeks?: PlanOverviewWeekItem[];
  selectedWeek: number | null;
  onSelect: (week: number) => void;
  title?: string;
}) {
  const modelByStart = useMemo(
    () => new Map(modelWeeks.map((week) => [week.startDate, week])),
    [modelWeeks]
  );
  const maxKm = Math.max(
    1,
    ...weeks.map((week) => Math.max(week.km, modelByStart.get(week.startDate)?.km ?? 0))
  );
  if (weeks.length === 0) return null;
  const colWidth = 18;
  const gridTemplateColumns = `repeat(${weeks.length}, ${colWidth}px)`;
  return (
    <div className="plan-overview plan-week-overview">
      <div className="plan-overview-head">
        <span>{title}</span>
        <span className="plan-overview-legend">
          {(['base', 'build', 'peak', 'taper', 'race'] as const).map((phase) => (
            <span key={phase}>
              <i
                className={`is-phase is-${phase}`}
                style={{ background: PHASE_COLORS[phase] }}
              />
              {PHASE_LABELS[phase]}
            </span>
          ))}
          <span>
            <i className="is-model" /> модель
          </span>
          <span>
            <i className="is-changed" /> изменено
          </span>
        </span>
      </div>
      <div className="plan-overview-daylegend">
        <span>плитка дней:</span>
        {(['quality', 'long', 'easy', 'strength', 'race', 'rest'] as const).map(
          (type) => (
            <span key={type}>
              <i style={{ background: SESSION_COLORS[type] }} />
              {SESSION_LABELS[type]}
            </span>
          )
        )}
      </div>
      <div className="plan-overview-scroll">
        <div
          className="plan-week-overview-bars"
          style={{ gridTemplateColumns }}
        >
          {weeks.map((week) => {
            const model = modelByStart.get(week.startDate);
            const active = week.week === selectedWeek;
            const color = PHASE_COLORS[week.phase] ?? '#4a6fa5';
            return (
              <button
                key={`bar-${week.week}-${week.startDate}`}
                type="button"
                className={`plan-week-overview-col${active ? ' is-active' : ''}${week.past ? ' is-past' : ''}`}
                disabled={week.past}
                onClick={() => onSelect(week.week)}
                title={`Неделя ${week.week} (${shortDate(week.startDate)}): сценарий ${Math.round(week.km)} км${
                  model ? `, план модели ${Math.round(model.km)} км` : ''
                }${week.changed ? ', изменено' : ''}`}
              >
                <span className="plan-week-overview-pair">
                  {model && (
                    <i
                      className="is-model"
                      style={{
                        height: `${Math.max(3, (model.km / maxKm) * 100)}%`,
                      }}
                    />
                  )}
                  <i
                    className="is-scenario"
                    style={{
                      height: `${Math.max(3, (week.km / maxKm) * 100)}%`,
                      background: color,
                    }}
                  />
                </span>
                {week.changed && <em className="is-changed" />}
              </button>
            );
          })}
        </div>
        <div
          className="plan-week-overview-days"
          style={{ gridTemplateColumns }}
        >
          {weeks.map((week) => (
            <div
              key={`days-${week.week}-${week.startDate}`}
              className={`plan-week-overview-daycol${week.week === selectedWeek ? ' is-active' : ''}`}
            >
              {DAY_ORDER.map((day) => {
                const session = week.sessions?.find((item) => item.day === day);
                const type = session?.type ?? 'rest';
                return (
                  <i
                    key={day}
                    title={`${DAY_LABELS[day]}: ${
                      SESSION_LABELS[type] ?? type
                    }${session?.km ? ` · ${session.km} км` : ''}`}
                    style={{
                      background: sessionColor(session?.type),
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div
          className="plan-overview-labels"
          style={{ gridTemplateColumns }}
          aria-hidden="true"
        >
          {weeks.map((week) => (
            <span
              key={`label-${week.week}-${week.startDate}`}
              className={week.week === selectedWeek ? 'is-active' : undefined}
            >
              {week.week % 4 === 0 ? week.week : ''}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
