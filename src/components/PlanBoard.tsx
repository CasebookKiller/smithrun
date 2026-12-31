// src/components/PlanBoard.tsx
//
// Объединённый план и выполнение: неделя-аккордеон, внутри дни с
// горизонтальной полосой объёма и статусом выполнения.

import { useEffect, useMemo, useRef, useState } from 'react';

import type {
  GlobalPlan,
  MorningReadiness,
  PlanSession,
  PlanWorkout,
  PlanWeek,
  SavedPlan,
} from '../api';
import { fmtShort } from '../lib/format';
import {
  PLAN_PHASE_COLORS,
  PLAN_PHASE_LABELS,
} from '../lib/phaseColors';
import AppIcon from './AppIcon';

const DAY_ORDER: string[] = [
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
  'sun',
];

const DAY_LABELS: Record<string, string> = {
  mon: 'Пн',
  tue: 'Вт',
  wed: 'Ср',
  thu: 'Чт',
  fri: 'Пт',
  sat: 'Сб',
  sun: 'Вс',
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

/** Цвет рамки старта на диаграмме: приоритет самого важного старта недели. */
function racePriorityColor(races: GlobalPlan['weeks'][number]['races']): string | null {
  if (!races || races.length === 0) return null;
  const order = ['A', 'B', 'C'];
  const best = [...races].sort(
    (a, b) => order.indexOf(a.priority) - order.indexOf(b.priority)
  )[0];
  return PRIORITY_COLORS[best?.priority ?? 'C'] ?? PRIORITY_COLORS.C;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

const TYPE_LABELS: Record<string, string> = {
  long: 'длинная',
  quality: 'качество',
  easy: 'легко',
  strength: 'силовые',
  race: 'старт',
};

interface WeekStats {
  planned: number;
  actual: number;
  percent: number | null;
  hasActual: boolean;
  longPlanned: number;
  longDone: number;
  qualityPlanned: number;
  qualityDone: number;
}

interface PaceHint {
  warmup: string;
  segment: string;
}

interface DayRow {
  day: string;
  date: string;
  type: string;
  km: number | null;
  label: string;
  actualKm: number | null;
  status?: 'done' | 'partial' | 'missed' | 'skipped';
  workoutId?: string;
  easier?: boolean;
  paceHints?: PaceHint[];
  skipped?: boolean;
}

function dateFor(weekStart: string, day: string): string {
  const index = DAY_ORDER.indexOf(day);
  const start = new Date(`${weekStart.slice(0, 10)}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() + (index >= 0 ? index : 0));
  return start.toISOString().slice(0, 10);
}

function sessionsFor(week: PlanWeek): PlanSession[] {
  if (week.sessions && week.sessions.length > 0) return week.sessions;
  const list: PlanSession[] = [];
  if (week.longKm > 0) {
    list.push({
      day: week.longDay ?? 'sun',
      type: 'long',
      km: week.longKm,
      label: 'длинная',
    });
  }
  if (week.qualitySessions && week.qualitySessions.length > 0) {
    for (const item of week.qualitySessions) {
      list.push({ day: item.day, type: 'quality', km: null, label: item.label });
    }
  } else if (week.qualityDay && week.quality) {
    list.push({
      day: week.qualityDay,
      type: 'quality',
      km: null,
      label: week.quality,
    });
  }
  return list;
}

function fmtNum(value: number): string {
  return value.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
}

function fmtPace(sec: number): string {
  const total = Math.round(sec);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function qualityPaceHint(
  workout: PlanWorkout,
  label: string,
  paces: SavedPlan['paces'] | undefined
): PaceHint | null {
  const target = workout.target_pace_sec;
  const min = workout.target_pace_min_sec ?? null;
  const max = workout.target_pace_max_sec ?? null;
  if (!target && !min && !max) return null;
  const range =
    min && max
      ? min === max
        ? fmtPace(min)
        : `${fmtPace(min)}–${fmtPace(max)}`
      : fmtPace(target as number);
  const easy =
    paces?.easy && paces.easy.minSecPerKm > 0 && paces.easy.maxSecPerKm > 0
      ? paces.easy.minSecPerKm === paces.easy.maxSecPerKm
        ? fmtPace(paces.easy.minSecPerKm)
        : `${fmtPace(paces.easy.minSecPerKm)}–${fmtPace(
            paces.easy.maxSecPerKm
          )}`
      : null;
  const lower = label.toLowerCase();
  const fast =
    lower.includes('интервал') ||
    lower.includes('отрез') ||
    lower.includes('горк') ||
    /\d+\s*[×xх]\s*\d+\s*м/.test(lower);
  const tempo = lower.includes('темп');
  return {
    warmup: easy
      ? `Разминка/заминка: легко, ${easy}/км`
      : 'Разминка/заминка: легко',
    segment: `${
      fast ? 'Быстрые отрезки' : tempo ? 'Темповый отрезок' : 'Рабочий темп'
    }: ${range}/км`,
  };
}

function statusMark(status?: DayRow['status']): string {
  if (status === 'done') return '✓';
  if (status === 'partial') return '~';
  if (status === 'missed') return '✕';
  if (status === 'skipped') return '☾';
  return '';
}

export default function PlanBoard({
  plan,
  saved,
  today,
  readiness,
  focusCurrentWeek = false,
  onFocusCurrentWeekHandled,
  onStatus,
  onReadinessAction,
}: {
  plan: GlobalPlan;
  saved: SavedPlan | null;
  today: string;
  readiness: MorningReadiness | null;
  focusCurrentWeek?: boolean;
  onFocusCurrentWeekHandled?: () => void;
  onStatus: (
    workoutId: string,
    status: 'planned' | 'done' | 'missed'
  ) => void;
  onReadinessAction: (
    workoutId: string,
    action: 'leave' | 'easier' | 'skip'
  ) => void;
}) {
  const current = plan.weeks.find(
    (week) => today >= week.startDate && today <= week.endDate
  );
  const [selectedWeek, setSelectedWeek] = useState<number | null>(
    current?.week ?? plan.weeks[0]?.week ?? null
  );
  const [filter, setFilter] = useState<'all' | 'missed'>('all');
  const stripRef = useRef<HTMLDivElement>(null);
  const [readyOpen, setReadyOpen] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(() => {
    try {
      return localStorage.getItem(`smithrun_ready_${today}`);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (current) setSelectedWeek(current.week);
  }, [current?.week]);

  useEffect(() => {
    if (!focusCurrentWeek) return;
    if (!current) {
      onFocusCurrentWeekHandled?.();
      return;
    }
    if (selectedWeek !== current.week) {
      setSelectedWeek(current.week);
      return;
    }
    const timer = window.setTimeout(() => {
      const el = document.querySelector('.plan-week-block.is-current');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      onFocusCurrentWeekHandled?.();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [focusCurrentWeek, current?.week, selectedWeek]);

  const savedByKey = new Map(
    (saved?.workouts ?? []).map((workout) => [
      `${workout.workout_date}|${workout.type}`,
      workout,
    ])
  );

  const weekStats = useMemo(() => {
    const map = new Map<number, WeekStats>();
    for (const week of plan.weeks) {
      const sessions = sessionsFor(week);
      let actual = 0;
      let longPlanned = 0;
      let longDone = 0;
      let qualityPlanned = 0;
      let qualityDone = 0;
      for (const session of sessions) {
        actual += session.actualKm ?? 0;
        const date = dateFor(week.startDate, session.day);
        const savedWorkout = savedByKey.get(`${date}|${session.type}`);
        const status = savedWorkout?.status ?? session.status;
        if (session.type === 'long') {
          longPlanned += 1;
          if (
            (session.actualKm ?? 0) >= (session.km ?? 0) * 0.7 ||
            status === 'done'
          ) {
            longDone += 1;
          }
        }
        if (session.type === 'quality') {
          qualityPlanned += 1;
          if (status === 'done') qualityDone += 1;
        }
      }
      const planned =
        week.km ??
        sessions
          .filter((session) => session.type !== 'strength')
          .reduce((sum, session) => sum + (session.km ?? 0), 0);
      const hasActual = sessions.some((session) => session.actualKm != null);
      map.set(week.week, {
        planned,
        actual: Math.round(actual * 10) / 10,
        percent:
          planned > 0 && hasActual
            ? Math.round((actual / planned) * 100)
            : null,
        hasActual,
        longPlanned,
        longDone,
        qualityPlanned,
        qualityDone,
      });
    }
    return map;
  }, [plan, saved]);

  const maxWeekKm = useMemo(
    () =>
      Math.max(
        1,
        ...plan.weeks.map((week) => week.km ?? 0)
      ),
    [plan]
  );

  const dayRibbon = useMemo(() => {
    const map = new Map<
      string,
      { plannedKm: number; actualKm: number; hasPlan: boolean; color: string }
    >();
    let maxPlanKm = 1;
    let maxActualKm = 1;
    const raceByDate = new Map<string, { color: string; label: string }>();
    for (const week of plan.weeks) {
      const color = PLAN_PHASE_COLORS[week.phase] ?? '#4a6fa5';
      for (const race of week.races ?? []) {
        const raceDate = race.date.slice(0, 10);
        const prior = raceByDate.get(raceDate);
        const raceColor = PRIORITY_COLORS[race.priority] ?? PRIORITY_COLORS.C;
        if (!prior || (race.priority === 'A' && !prior.label.includes('(A)'))) {
          raceByDate.set(raceDate, {
            color: raceColor,
            label: `${race.name ?? 'старт'} (${race.priority})`,
          });
        }
      }
      for (const session of sessionsFor(week)) {
        if (!session.day) continue;
        const date = dateFor(week.startDate, session.day);
        const entry = map.get(date) ?? {
          plannedKm: 0,
          actualKm: 0,
          hasPlan: false,
          color,
        };
        entry.hasPlan = true;
        entry.color = color;
        entry.plannedKm += session.km ?? 0;
        entry.actualKm += session.actualKm ?? 0;
        maxPlanKm = Math.max(maxPlanKm, entry.plannedKm);
        maxActualKm = Math.max(maxActualKm, entry.actualKm);
        map.set(date, entry);
      }
    }
    return { map, maxPlanKm, maxActualKm, raceByDate };
  }, [plan]);

  const weekHasMissed = (week: (typeof plan.weeks)[number]) =>
    sessionsFor(week).some((session) => {
      const date = dateFor(week.startDate, session.day);
      const savedWorkout = savedByKey.get(`${date}|${session.type}`);
      return (
        session.status === 'missed' || savedWorkout?.status === 'missed'
      );
    });

  const stripWeeks =
    filter === 'missed' ? plan.weeks.filter(weekHasMissed) : plan.weeks;

  useEffect(() => {
    if (stripWeeks.length === 0) return;
    if (!stripWeeks.some((week) => week.week === selectedWeek)) {
      setSelectedWeek(stripWeeks[0].week);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  // Активная неделя подъезжает в центр ленты; страницу не трогаем.
  // Считаем относительно самой ленты (offsetLeft может быть от другого
  // offsetParent, из-за чего лента уезжала и чип прятался за краем).
  useEffect(() => {
    const strip = stripRef.current;
    const active = strip?.querySelector<HTMLElement>(
      '.plan-week-chip.is-active'
    );
    if (!strip || !active) return;
    const stripRect = strip.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const target =
      strip.scrollLeft +
      (activeRect.left - stripRect.left) -
      (strip.clientWidth - activeRect.width) / 2;
    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const left = Math.max(0, target);
    if (reduced) strip.scrollLeft = left;
    else strip.scrollTo({ left, behavior: 'smooth' });
  }, [selectedWeek, filter]);

  let visibleWeeks = 0;

  return (
    <div className="plan-board">
      <div className="plan-board-tools">
        <div className="plan-board-filter">
          <button
            type="button"
            className={filter === 'all' ? 'is-on' : undefined}
            onClick={() => setFilter('all')}
          >
            Все
          </button>
          <button
            type="button"
            className={filter === 'missed' ? 'is-on' : undefined}
            onClick={() => setFilter('missed')}
          >
            Пропущенные
          </button>
        </div>
      </div>
      <div className="plan-overview plan-board-overview" aria-label="План и факт по неделям">
        <div className="plan-overview-head">
          <span>План и факт по неделям</span>
          <span className="plan-overview-legend">
            {(['base', 'build', 'peak', 'taper', 'race'] as const).map(
              (phase) => (
                <span key={phase}>
                  <i
                    className={`is-phase is-${phase}`}
                    style={{ background: PLAN_PHASE_COLORS[phase] }}
                  />
                  {PLAN_PHASE_LABELS[phase]}
                </span>
              )
            )}
            <span>
              <i className="is-actual" /> факт
            </span>
          </span>
        </div>
        <div className="plan-overview-scroll">
        <div className="plan-overview-bars">
          {plan.weeks.map((week) => {
            const stats = weekStats.get(week.week);
            const planH = ((week.km ?? 0) / maxWeekKm) * 100;
            const actualH =
              ((stats?.actual ?? 0) / maxWeekKm) * 100;
            const raceColor = racePriorityColor(week.races);
            const raceKm = Math.max(
              0,
              ...(week.races ?? []).map((race) => race.distanceKm ?? 0)
            );
            const raceH = (raceKm / maxWeekKm) * 100;
            return (
              <button
                key={`ov-${week.startDate}`}
                type="button"
                className={`plan-overview-week${
                  week.week === selectedWeek ? ' is-active' : ''
                }`}
                onClick={() => setSelectedWeek(week.week)}
                title={`Неделя ${week.week}: план ${week.km} км${
                  stats?.hasActual ? `, факт ${stats.actual} км` : ''
                }${
                  week.races && week.races.length > 0
                    ? `, старт: ${week.races
                        .map(
                          (race) =>
                            `${race.name ?? 'забег'} (${race.priority}) ${race.distanceKm} км`
                        )
                        .join(', ')}`
                    : ''
                }`}
              >
                <span
                  className="plan-overview-plan"
                  style={{
                    height: `${planH}%`,
                    background:
                      PLAN_PHASE_COLORS[week.phase] ?? '#4a6fa5',
                  }}
                />
                <span className="plan-overview-actual" style={{ height: `${actualH}%` }} />
                {raceColor && raceH > 0 && (
                  <span
                    className="plan-overview-race"
                    aria-hidden="true"
                    style={{
                      height: `${raceH}%`,
                      borderColor: raceColor,
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>
        <div
          className="plan-overview-labels"
          style={{
            gridTemplateColumns: `repeat(${plan.weeks.length}, 12px)`,
          }}
          aria-hidden="true"
        >
          {plan.weeks.map((week) => (
            <span
              key={`lbl-${week.startDate}`}
              className={
                week.week === selectedWeek ? 'is-active' : undefined
              }
            >
              {week.week % 4 === 0 ? week.week : ''}
            </span>
          ))}
        </div>
        <div
          className="plan-overview-days"
          style={{
            gridTemplateColumns: `repeat(${plan.weeks.length}, 12px)`,
          }}
          aria-label="Дни плана и факта: столбцы — недели, строки — Пн–Вс"
        >
          {plan.weeks.map((week) => (
            <div className="plan-overview-day-col" key={`days-${week.startDate}`}>
              {DAY_ORDER.map((day) => {
                const date = dateFor(week.startDate, day);
                const info = dayRibbon.map.get(date);
                const planned = info?.plannedKm ?? 0;
                const actual = info?.actualKm ?? 0;
                const hasActual = actual > 0;
                const color = hasActual
                  ? '#f5b83d'
                  : info?.hasPlan
                    ? info.color
                    : '#8b93a7';
                // Факт: заметный контраст по километражу (степенная шкала).
                const actualRatio = Math.min(
                  1,
                  Math.max(0, actual / dayRibbon.maxActualKm)
                );
                const planRatio = Math.min(
                  1,
                  Math.max(0, planned / dayRibbon.maxPlanKm)
                );
                const raceInfo = dayRibbon.raceByDate.get(date);
                const opacity = hasActual
                  ? 0.15 + 0.85 * Math.pow(actualRatio, 0.6)
                  : info?.hasPlan
                    ? 0.06 + 0.3 * Math.pow(planRatio, 0.7)
                    : raceInfo
                      ? 0.16
                      : 0.03;
                const title = `${DAY_LABELS[day]}, ${fmtShort(date)}: ${
                  info?.hasPlan ? `план ${fmtNum(planned)} км` : 'тренировки нет'
                }${hasActual ? ` · факт ${fmtNum(actual)} км` : ''}${
                  raceInfo ? ` · старт: ${raceInfo.label}` : ''
                }`;
                return (
                  <button
                    key={`${date}-${day}`}
                    type="button"
                    className={`plan-overview-day${
                      week.week === selectedWeek ? ' is-selected-week' : ''
                    }${raceInfo ? ' has-race' : ''}`}
                    style={{
                      background: hexToRgba(color, opacity),
                      outline: raceInfo
                        ? `1.5px solid ${raceInfo.color}`
                        : undefined,
                      outlineOffset: raceInfo ? '0px' : undefined,
                    }}
                    title={title}
                    aria-label={title}
                    onClick={() => setSelectedWeek(week.week)}
                  />
                );
              })}
            </div>
          ))}
        </div>
        </div>
      </div>

      <div
        className="plan-week-strip"
        role="tablist"
        aria-label="Недели плана"
        ref={stripRef}
      >
        {stripWeeks.map((week) => {
          const isActive = week.week === selectedWeek;
          const isCurrent = current?.week === week.week;
          return (
            <button
              key={week.startDate}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`plan-week-chip${isActive ? ' is-active' : ''}${
                isCurrent ? ' is-current' : ''
              }`}
              onClick={() => setSelectedWeek(week.week)}
            >
              <b>{week.week}</b>
              <em>{fmtShort(week.startDate)}</em>
              <span>
                {weekStats.get(week.week)?.hasActual
                  ? `${fmtNum(
                      weekStats.get(week.week)?.actual ?? 0
                    )} / ${week.km}`
                  : `${week.km} км`}
              </span>
              {weekStats.get(week.week)?.percent != null && (
                <i className="plan-week-chip-bar">
                  <span
                    style={{
                      width: `${Math.min(
                        100,
                        weekStats.get(week.week)?.percent ?? 0
                      )}%`,
                    }}
                  />
                </i>
              )}
            </button>
          );
        })}
      </div>

      {plan.weeks.map((week) => {
        const sessions = sessionsFor(week);
        const typeRank: Record<string, number> = {
          race: 0,
          long: 1,
          quality: 2,
          easy: 3,
          strength: 4,
        };
        type GroupedDay = Omit<DayRow, 'km' | 'actualKm' | 'label' | 'paceHints'> & {
          km: number;
          actualKm: number | null;
          label: string;
          labels: string[];
          paceHints: PaceHint[];
        };
        const byDay = new Map<string, GroupedDay>();

        for (const session of sessions) {
          const date = dateFor(week.startDate, session.day);
          const entry = byDay.get(date) ?? {
            day: session.day,
            date,
            type: session.type,
            km: 0,
            label: '',
            labels: [],
            actualKm: null,
            status: undefined,
            workoutId: undefined,
            easier: false,
            paceHints: [],
          };
          if (session.km != null) entry.km += session.km;
          if (session.actualKm != null) {
            entry.actualKm = (entry.actualKm ?? 0) + session.actualKm;
          }
          if ((typeRank[session.type] ?? 9) < (typeRank[entry.type] ?? 9)) {
            entry.type = session.type;
          }
          const label =
            session.label ?? TYPE_LABELS[session.type] ?? session.type;
          if (!entry.labels.includes(label)) entry.labels.push(label);
          if (session.status) entry.status = session.status;

          const savedWorkout = savedByKey.get(`${date}|${session.type}`);
          if (savedWorkout) {
            entry.workoutId = savedWorkout.id;
            if (
              savedWorkout.status === 'done' ||
              savedWorkout.status === 'missed' ||
              savedWorkout.status === 'skipped'
            ) {
              entry.status = savedWorkout.status;
            }
            if (savedWorkout.note?.startsWith('легче по готовности')) {
              entry.easier = true;
            }
            if (session.type === 'quality') {
              const paceHint = qualityPaceHint(
                savedWorkout,
                label,
                saved?.paces ?? undefined
              );
              if (
                paceHint &&
                !entry.paceHints.some(
                  (item) =>
                    item.warmup === paceHint.warmup &&
                    item.segment === paceHint.segment
                )
              ) {
                entry.paceHints.push(paceHint);
              }
            }
          }
          byDay.set(date, entry);
        }

        const days: DayRow[] = [...byDay.values()]
          .sort(
            (a, b) =>
              DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day)
          )
          .map((entry) => ({
            ...entry,
            km: Math.round(entry.km * 10) / 10,
            actualKm:
              entry.actualKm == null
                ? null
                : Math.round(entry.actualKm * 10) / 10,
            label: entry.labels.join(' + '),
          }));
        const weekSkipDates = (plan.plannedSkips ?? [])
          .filter((date) => date >= week.startDate && date <= week.endDate)
          .sort();
        const displayDays: DayRow[] = [...days];
        for (const skipDate of weekSkipDates) {
          if (!displayDays.some((day) => day.date === skipDate)) {
            const offset = Math.round(
              (Date.parse(`${skipDate}T00:00:00Z`) -
                Date.parse(`${week.startDate}T00:00:00Z`)) /
                86400000
            );
            displayDays.push({
              day: DAY_ORDER[offset] ?? 'mon',
              date: skipDate,
              type: 'skip',
              km: null,
              label: 'пропуск',
              actualKm: null,
              skipped: true,
            });
          }
        }
        displayDays.sort(
          (a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day)
        );

        if (filter === 'missed' && !days.some((day) => day.status === 'missed')) {
          return null;
        }
        const meterMaxKm = Math.max(
          1,
          ...days.map((day) => Math.max(day.km ?? 0, day.actualKm ?? 0))
        );
        const planned = week.km;
        const actual = days.reduce(
          (sum, day) => sum + (day.actualKm ?? 0),
          0
        );
        const hasActual = days.some((day) => day.actualKm != null);
        const percent =
          planned > 0 && hasActual
            ? Math.round((actual / planned) * 100)
            : null;
        const isOpen = week.week === selectedWeek;
        if (!isOpen) return null;
        const isCurrent = current?.week === week.week;
        const stats = weekStats.get(week.week);
        const phaseColor = PLAN_PHASE_COLORS[week.phase] ?? '#4a6fa5';
        visibleWeeks += 1;

        return (
          <section
            className={`plan-week-block${isCurrent ? ' is-current' : ''}`}
            key={week.startDate}
          >
            <div className="plan-week-head">
              <div className="plan-week-title">
                <span className="plan-week-name">
                  Неделя {week.week}
                  {isCurrent && <em className="plan-week-now">сейчас</em>}
                </span>
                <span className="plan-week-dates">
                  {fmtShort(week.startDate)} — {fmtShort(week.endDate)}
                </span>
              </div>
              <span
                className={`plan-week-phase is-${week.phase}`}
                style={{
                  color: phaseColor,
                  background: `${phaseColor}1c`,
                  borderColor: `${phaseColor}55`,
                }}
              >
                {PHASE_LABELS[week.phase] ?? week.phase}
              </span>
              <span className="plan-week-total">
                <span className="plan-week-km">
                  {hasActual ? `${fmtNum(actual)} / ` : ''}
                  {planned}
                  <small>км</small>
                </span>
                {percent != null && (
                  <span
                    className={`plan-week-pct${percent >= 100 ? ' is-full' : ''}`}
                  >
                    {percent}%
                  </span>
                )}
              </span>
              {percent != null && (
                <span className="plan-week-progress" aria-hidden="true">
                  <i
                    style={{
                      width: `${Math.max(0, Math.min(100, percent))}%`,
                      background: phaseColor,
                    }}
                  />
                </span>
              )}
            </div>

            {(weekSkipDates.length > 0 ||
              (stats &&
                (stats.longPlanned > 0 || stats.qualityPlanned > 0))) && (
                <div className="plan-week-metrics">
                  {weekSkipDates.length > 0 && (
                    <span className="plan-week-skip">
                      <AppIcon name="event_busy" size={13} />
                      Пропуски: {weekSkipDates.map((d) => fmtShort(d)).join(', ')}
                    </span>
                  )}
                  {stats && stats.longPlanned > 0 && (
                    <span
                      className={
                        stats.longDone >= stats.longPlanned ? 'is-done' : 'is-pending'
                      }
                    >
                      <AppIcon name="route" size={13} />
                      Длинная {stats.longDone}/{stats.longPlanned}
                    </span>
                  )}
                  {stats && stats.qualityPlanned > 0 && (
                    <span
                      className={
                        stats.qualityDone >= stats.qualityPlanned
                          ? 'is-done'
                          : 'is-pending'
                      }
                    >
                      <AppIcon name="bolt" size={13} />
                      Качество {stats.qualityDone}/{stats.qualityPlanned}
                    </span>
                  )}
                </div>
              )}

            <div className="plan-week-days">
                {displayDays.map((day) => {
                  if (day.skipped) {
                    return (
                      <div
                        className="plan-day type-skip is-skipped"
                        key={`${day.date}-skip`}
                      >
                        <div className="plan-day-content">
                          <span className="plan-day-date">
                            <b>{DAY_LABELS[day.day] ?? day.day}</b>
                            <small>{fmtShort(day.date)}</small>
                          </span>
                          <span className="plan-day-km">—</span>
                          <span className="plan-day-desc">
                            <span className="plan-day-title">
                              Пропуск запланирован
                              <span className="plan-day-tag is-skip">без тренировки</span>
                            </span>
                          </span>
                        </div>
                      </div>
                    );
                  }
                  const hasPlan = day.km != null && day.km > 0;
                  const hasFact = day.actualKm != null && day.actualKm > 0;
                  const planW = hasPlan
                    ? Math.max(
                        1.5,
                        Math.min(
                          100,
                          ((day.km as number) / meterMaxKm) * 100
                        )
                      )
                    : 0;
                  const factW = hasFact
                    ? Math.max(
                        1.5,
                        Math.min(
                          100,
                          ((day.actualKm as number) / meterMaxKm) * 100
                        )
                      )
                    : 0;
                  const overPct =
                    day.km != null &&
                    day.km > 0 &&
                    day.actualKm != null &&
                    day.actualKm > day.km
                      ? Math.round((day.actualKm / day.km - 1) * 100)
                      : null;
                  return (
                    <div
                      className={`plan-day type-${day.type}${
                        day.date === today ? ' is-today' : ''
                      }`}
                      key={`${day.date}-${day.type}`}
                    >
                      <div className="plan-day-content">
                        <span className="plan-day-date">
                          <b>{DAY_LABELS[day.day] ?? day.day}</b>
                          <small>{fmtShort(day.date)}</small>
                        </span>
                        <span className="plan-day-km">
                          {day.actualKm != null ? (
                            <>
                              <span className="plan-day-actual">
                                {day.actualKm}
                                <small>км</small>
                              </span>
                              <small className="plan-day-plan-km">
                                план {day.km != null ? `${day.km} км` : '—'}
                              </small>
                              {overPct != null && overPct > 0 && (
                                <em className="plan-day-over">+{overPct}%</em>
                              )}
                            </>
                          ) : day.km != null ? (
                            <>
                              {day.km}
                              <small>км</small>
                            </>
                          ) : (
                            '—'
                          )}
                        </span>
                        <span className="plan-day-desc">
                          <span className="plan-day-title">
                            {day.label}
                            {day.easier && (
                              <span className="plan-day-tag">легче</span>
                            )}
                            {(day.type === 'race' ||
                              (day.km ?? 0) >= 18) && (
                              <span
                                className="plan-day-tag is-nutrition"
                                title="Питание: подсказки в блоке «Питание»"
                              >
                                питание
                              </span>
                            )}
                          </span>
                          {day.paceHints && day.paceHints.length > 0 && (
                            <span className="plan-day-pace">
                              {day.paceHints.map((hint, index) => (
                                <span key={index}>
                                  <em>{hint.warmup}</em>
                                  <b>{hint.segment}</b>
                                </span>
                              ))}
                            </span>
                          )}
                        </span>
                        {day.date === today &&
                          readiness?.score != null &&
                          dismissed !== today && (
                            <button
                              type="button"
                              className={`plan-ready-dot is-${
                                readiness.status?.key ?? 'medium'
                              }`}
                              title={`Готовность ${readiness.score} · ${
                                readiness.status?.label ?? ''
                              }`}
                              onClick={() => setReadyOpen((open) => !open)}
                            >
                              {readiness.score}
                            </button>
                          )}
                        {day.workoutId ? (
                          <button
                            type="button"
                            className={`plan-day-switch is-${
                              day.status ?? 'planned'
                            }`}
                            title="Сделано → пропущено → сбросить"
                            aria-label="Отметить выполнение"
                            onClick={() => {
                              const next =
                                day.status === 'done'
                                  ? 'missed'
                                  : day.status === 'missed'
                                    ? 'planned'
                                    : 'done';
                              onStatus(day.workoutId as string, next);
                            }}
                          >
                            {day.status === 'done' ? (
                              <AppIcon name="check" size={14} />
                            ) : day.status === 'missed' ? (
                              <AppIcon name="close" size={14} />
                            ) : day.status === 'skipped' ? (
                              <AppIcon name="bedtime" size={14} />
                            ) : (
                              <span className="plan-day-dot" />
                            )}
                          </button>
                        ) : (
                          <span
                            className={`plan-day-status is-${
                              day.status ?? 'future'
                            }`}
                          >
                            {statusMark(day.status)}
                          </span>
                        )}
                      </div>
                      <span
                        className="plan-day-meter"
                        aria-hidden="true"
                        title={
                          hasPlan
                            ? `План ${fmtNum(day.km as number)} км${
                                day.actualKm != null
                                  ? `, факт ${fmtNum(day.actualKm)} км`
                                  : ''
                              }`
                            : undefined
                        }
                      >
                        <span className="plan-day-meter-track">
                          {hasPlan && (
                            <span
                              className="plan-day-meter-plan"
                              style={{ width: `${planW}%` }}
                            />
                          )}
                          {hasFact && (
                            <span
                              className={`plan-day-meter-fact${
                                overPct != null ? ' is-over' : ''
                              }`}
                              style={{ width: `${factW}%` }}
                            />
                          )}
                        </span>
                      </span>
                      {day.date === today &&
                        readyOpen &&
                        readiness?.score != null &&
                        dismissed !== today && (
                          <div className="plan-day-hint">
                            <span>
                              Готовность {readiness.score} ·{' '}
                              {readiness.status?.label ?? 'нет данных'}
                            </span>
                            <div>
                              {readiness.status?.key !== 'ready' &&
                                day.workoutId &&
                                day.status !== 'done' &&
                                day.status !== 'missed' &&
                                day.status !== 'skipped' &&
                                !day.easier && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReadyOpen(false);
                                        setDismissed(today);
                                        try {
                                          localStorage.setItem(
                                            `smithrun_ready_${today}`,
                                            '1'
                                          );
                                        } catch {
                                          /* ignore */
                                        }
                                      }}
                                    >
                                      Оставить
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReadyOpen(false);
                                        onReadinessAction(
                                          day.workoutId as string,
                                          'easier'
                                        );
                                      }}
                                    >
                                      Легче
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReadyOpen(false);
                                        onReadinessAction(
                                          day.workoutId as string,
                                          'skip'
                                        );
                                      }}
                                    >
                                      Отдых
                                    </button>
                                  </>
                                )}
                            </div>
                          </div>
                        )}
                    </div>
                  );
                })}
            </div>
          </section>
        );
      })}
      {filter === 'missed' && visibleWeeks === 0 && (
        <div className="plan-board-hint">Пропущенных тренировок нет.</div>
      )}
    </div>
  );
}
