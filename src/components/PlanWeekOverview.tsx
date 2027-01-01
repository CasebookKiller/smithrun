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
  sessions?: Array<{ day: string; type: string; km?: number | null; actualKm?: number }>;
  races?: Array<{
    date: string;
    priority: string;
    name?: string | null;
    distanceKm?: number;
  }>;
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

const PRIORITY_COLORS: Record<string, string> = {
  A: '#e8a838',
  B: '#9fb4ff',
  C: '#8b93a7',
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

function hexToRgba(hex: string, alpha: number): string {
  if (!hex.startsWith('#')) return hex;
  const value = hex.slice(1);
  const full =
    value.length === 3
      ? value
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : value;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return hex;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const bl = num & 255;
  return `rgba(${r},${g},${bl},${alpha})`;
}
function dateForDay(startDate: string, day: string): string {
  const index = DAY_ORDER.indexOf(day as (typeof DAY_ORDER)[number]);
  const base = Date.parse(`${startDate}T12:00:00Z`);
  if (!Number.isFinite(base) || index < 0) return startDate;
  return new Date(base + index * 86400_000).toISOString().slice(0, 10);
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
  const dayRibbon = useMemo(() => {
    const map = new Map<
      string,
      { plannedKm: number; actualKm: number; hasPlan: boolean; race: boolean; color: string }
    >();
    let maxPlanKm = 1;
    let maxActualKm = 1;
    const raceByDate = new Map<
      string,
      { color: string; label: string; priority: string }
    >();
    const priorityOrder = ['A', 'B', 'C'];
    for (const week of weeks) {
      const color = PHASE_COLORS[week.phase] ?? '#4a6fa5';
      for (const race of week.races ?? []) {
        const raceDate = race.date.slice(0, 10);
        const priority = race.priority ?? 'C';
        const prior = raceByDate.get(raceDate);
        if (
          !prior ||
          priorityOrder.indexOf(priority) < priorityOrder.indexOf(prior.priority)
        ) {
          raceByDate.set(raceDate, {
            color: PRIORITY_COLORS[priority] ?? PRIORITY_COLORS.C,
            label: `${race.name ?? 'старт'} (${priority})`,
            priority,
          });
        }
      }
      for (const day of DAY_ORDER) {
        const sessions = (week.sessions ?? []).filter((item) => item.day === day);
        if (sessions.length === 0) continue;
        const plannedKm = sessions.reduce(
          (sum, item) => sum + Number(item.km ?? 0),
          0
        );
        const actualKm = sessions.reduce(
          (sum, item) => sum + Number(item.actualKm ?? 0),
          0
        );
        const race = sessions.some((item) => item.type === 'race');
        map.set(`${week.startDate}|${day}`, {
          plannedKm,
          actualKm,
          hasPlan: true,
          race,
          color,
        });
        maxPlanKm = Math.max(maxPlanKm, plannedKm);
        maxActualKm = Math.max(maxActualKm, actualKm);
      }
    }
    return { map, maxPlanKm, maxActualKm, raceByDate };
  }, [weeks]);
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
            <i className="is-actual" /> факт
          </span>
          <span>
            <i className="is-model" /> модель
          </span>
          <span>
            <i className="is-changed" /> изменено
          </span>
        </span>
      </div>
      <div className="plan-overview-daylegend">
        <span>
          плитка дней: цвет фазы, ярче — больше км, золото — факт
        </span>
        <span>
          рамка старта: A — золото, B — голубой, C — серый
        </span>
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
                const info = dayRibbon.map.get(`${week.startDate}|${day}`);
                const planned = info?.plannedKm ?? 0;
                const actual = info?.actualKm ?? 0;
                const hasActual = actual > 0;
                const color = hasActual
                  ? '#f5b83d'
                  : info?.hasPlan
                    ? info.color
                    : '#8b93a7';
                const actualRatio = Math.min(
                  1,
                  Math.max(0, actual / dayRibbon.maxActualKm)
                );
                const planRatio = Math.min(
                  1,
                  Math.max(0, planned / dayRibbon.maxPlanKm)
                );
                const opacity = hasActual
                  ? 0.15 + 0.85 * Math.pow(actualRatio, 0.6)
                  : info?.hasPlan
                    ? 0.06 + 0.3 * Math.pow(planRatio, 0.7)
                    : info?.race
                      ? 0.16
                      : 0.03;
                const date = dateForDay(week.startDate, day);
                const raceInfo = dayRibbon.raceByDate.get(date);
                const raceColor = raceInfo?.color ?? (info?.race ? '#8b93a7' : null);
                const title = `${DAY_LABELS[day]}, ${shortDate(date)}: ${
                  info?.hasPlan ? `план ${planned} км` : 'тренировки нет'
                }${hasActual ? ` · факт ${actual} км` : ''}${
                  raceInfo
                    ? ` · старт: ${raceInfo.label}`
                    : info?.race
                      ? ' · старт'
                      : ''
                }`;
                return (
                  <i
                    key={day}
                    title={title}
                    style={{
                      background: hexToRgba(color, opacity),
                      outline: raceColor
                        ? `1.5px solid ${raceColor}`
                        : undefined,
                      outlineOffset: raceColor ? '0px' : undefined,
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
