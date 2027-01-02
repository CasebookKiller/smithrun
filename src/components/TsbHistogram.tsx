// src/components/TsbHistogram.tsx
//
// Гистограмма TSB по неделям и по дням выбранной недели с подсказками и
// связкой с календарём: клик по неделе выбирает неделю, клик по дню открывает
// тренировку этого дня в редакторе.

import { useMemo, useState } from 'react';

import type { PlanImpactPoint, PlanImpactResponse, PlanWeek } from '../api';
import AppIcon from './AppIcon';

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const DAY_LABELS: Record<string, string> = {
  mon: 'Пн', tue: 'Вт', wed: 'Ср', thu: 'Чт', fri: 'Пт', sat: 'Сб', sun: 'Вс',
};
const TYPE_LABELS: Record<string, string> = {
  easy: 'лёгкая', long: 'длинная', quality: 'качественная', strength: 'силовая', race: 'старт',
};
function fmtNum(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return value.toLocaleString('ru-RU', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
}
function signed(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value).toLocaleString('ru-RU', { maximumFractionDigits: digits });
  if (Math.abs(value) < 0.005) return '0';
  return `${value > 0 ? '+' : '−'}${abs}`;
}
function shortDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}
function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

interface WeekBar {
  index: number;
  week: PlanWeek;
  avg: number;
  min: number;
  max: number;
  load: number;
  ctl: number | null;
  atl: number | null;
  past: boolean;
  current: boolean;
  points: number;
}
interface DayBar {
  date: string;
  dayKey: string;
  point: PlanImpactPoint | null;
  sessions: Array<{ type: string; km: number | null; label?: string }>;
  past: boolean;
  today: boolean;
}

function TsbBars({
  items,
  onHover,
  onSelect,
  selectedIndex,
}: {
  items: Array<{
    key: string;
    value: number;
    label: string;
    sub?: string;
    disabled?: boolean;
    selected?: boolean;
    current?: boolean;
    actual?: boolean;
    onClick?: () => void;
  }>;
  onHover: (index: number | null) => void;
  onSelect?: unknown;
  selectedIndex?: unknown;
}) {
  void onSelect;
  void selectedIndex;
  const values = items.map((item) => item.value);
  const maxPos = Math.max(0, ...values);
  const minNeg = Math.min(0, ...values);
  const range = Math.max(1, maxPos - minNeg);
  const zeroBottom = (Math.abs(minNeg) / range) * 100;
  return (
    <div className="tsb-chart" onMouseLeave={() => onHover(null)}>
      <div className="tsb-zero-line" style={{ bottom: `${zeroBottom}%` }} />
      <div className="tsb-bars">
        {items.map((item, index) => {
          const height = (Math.abs(item.value) / range) * 100;
          const bottom =
            item.value >= 0 ? zeroBottom : zeroBottom - height;
          return (
            <button
              key={item.key}
              type="button"
              className={`tsb-bar-wrap${
                item.selected ? ' is-selected' : ''
              }${item.current ? ' is-current' : ''}${
                item.disabled ? ' is-disabled' : ''
              }${item.actual ? ' is-actual' : ''}`}
              aria-label={`${item.label}: TSB ${signed(item.value, 1)}`}
              aria-disabled={item.disabled ? true : undefined}
              onMouseEnter={() => onHover(index)}
              onFocus={() => onHover(index)}
              onBlur={() => onHover(null)}
              onClick={() => {
                if (!item.disabled && item.onClick) item.onClick();
              }}
            >
              <i
                className={item.value >= 0 ? 'is-positive' : 'is-negative'}
                style={{
                  height: `${Math.max(item.value === 0 ? 0.8 : 1.5, height)}%`,
                  bottom: `${Math.max(0, Math.min(100, bottom))}%`,
                }}
              />
              {item.sub && <small>{item.sub}</small>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function TsbHistogram({
  impact,
  weeks,
  selectedWeekIndex,
  onSelectWeek,
  onSelectDay,
}: {
  impact: PlanImpactResponse;
  weeks: PlanWeek[];
  selectedWeekIndex: number;
  onSelectWeek: (index: number) => void;
  onSelectDay: (date: string) => void;
}) {
  const [mode, setMode] = useState<'week' | 'day'>('week');
  const [hover, setHover] = useState<number | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const series = impact.scenario.series;
  const pointByDate = useMemo(
    () => new Map(series.map((point) => [point.date, point])),
    [series]
  );
  const sessionByDate = useMemo(() => {
    const map = new Map<
      string,
      Array<{ type: string; km: number | null; label?: string }>
    >();
    for (const week of weeks) {
      for (const session of week.sessions ?? []) {
        const dayIndex = DAY_KEYS.indexOf(session.day as (typeof DAY_KEYS)[number]);
        if (dayIndex < 0) continue;
        const date = addDays(week.startDate, dayIndex);
        const list = map.get(date) ?? [];
        list.push({ type: session.type, km: session.km, label: session.label });
        map.set(date, list);
      }
    }
    return map;
  }, [weeks]);

  const weekBars: WeekBar[] = useMemo(() => {
    return weeks
      .map<WeekBar | null>((week, index) => {
        const points = series.filter(
          (point) => point.date >= week.startDate && point.date <= week.endDate
        );
        if (points.length === 0) return null;
        const tsbs = points.map((point) => point.tsb);
        const last = points[points.length - 1];
        const avg = tsbs.reduce((sum, v) => sum + v, 0) / tsbs.length;
        return {
          index,
          week,
          avg,
          min: Math.min(...tsbs),
          max: Math.max(...tsbs),
          load: points.reduce((sum, point) => sum + (point.load || 0), 0),
          ctl: last.ctl,
          atl: last.atl,
          past: week.endDate < today,
          current: week.startDate <= today && week.endDate >= today,
          points: points.length,
        };
      })
      .filter((item): item is WeekBar => item !== null);
  }, [weeks, series, today]);

  const activeWeek = weeks[selectedWeekIndex] ?? weeks[0];
  const dayBars: DayBar[] = useMemo(() => {
    if (!activeWeek) return [];
    return DAY_KEYS.map((dayKey, index) => {
      const date = addDays(activeWeek.startDate, index);
      return {
        date,
        dayKey,
        point: pointByDate.get(date) ?? null,
        sessions: sessionByDate.get(date) ?? [],
        past: date < today,
        today: date === today,
      };
    });
  }, [activeWeek, pointByDate, sessionByDate, today]);

  const raceTsb = impact.scenario.totals.raceTsb;
  const activePoint = activeWeek ? pointByDate.get(activeWeek.endDate) : null;
  const hoveredWeek = mode === 'week' && hover != null ? weekBars[hover] : null;
  const hoveredDay = mode === 'day' && hover != null ? dayBars[hover] : null;

  const allTsb = weekBars.flatMap((bar) => [bar.min, bar.max]);
  const maxTsb = allTsb.length ? Math.max(...allTsb) : 0;
  const minTsb = allTsb.length ? Math.min(...allTsb) : 0;

  return (
    <section className="prep-panel tsb-widget">
      <div className="prep-panel-head tsb-head">
        <div>
          <span className="account-title">
            <AppIcon name="query_stats" size={20} /> TSB: свежесть и усталость
          </span>
          <div className="account-hint" style={{ marginTop: '0.25rem' }}>
            Гистограмма TSB = CTL − ATL. Зелёные столбцы — свежесть, красные —
            усталость. Клик по неделе выбирает её в редакторе, клик по дню
            открывает тренировку дня.
          </div>
        </div>
        <div className="tsb-head-right">
          {raceTsb != null && (
            <span className="tsb-race-badge">
              На старте: {signed(raceTsb, 1)}
            </span>
          )}
          <div className="tsb-mode" role="group" aria-label="Разрез TSB">
            <button
              type="button"
              className={mode === 'week' ? 'is-active' : undefined}
              onClick={() => {
                setMode('week');
                setHover(null);
              }}
            >
              Недели
            </button>
            <button
              type="button"
              className={mode === 'day' ? 'is-active' : undefined}
              onClick={() => {
                setMode('day');
                setHover(null);
              }}
            >
              Дни недели
            </button>
          </div>
        </div>
      </div>
      <div className="prep-panel-body">
        <div className="tsb-legend">
          <span><i className="is-positive" /> TSB ≥ 0 — свежесть</span>
          <span><i className="is-negative" /> TSB &lt; 0 — усталость</span>
          <span className="tsb-legend-note">
            максимум {signed(maxTsb, 1)} · минимум {signed(minTsb, 1)} · на
            старте {raceTsb != null ? signed(raceTsb, 1) : '—'}
          </span>
        </div>
        {mode === 'week' ? (
          <>
            <TsbBars
              items={weekBars.map((bar) => ({
                key: `week-${bar.week.week}`,
                value: bar.avg,
                label:
                  bar.past
                    ? `Неделя ${bar.week.week} · ${shortDate(bar.week.startDate)} — ${shortDate(bar.week.endDate)}`
                    : `Неделя ${bar.week.week} · ${shortDate(bar.week.startDate)} — ${shortDate(bar.week.endDate)}`,
                sub: bar.week.week % 4 === 0 || bar.index === selectedWeekIndex
                  ? String(bar.week.week)
                  : '',
                disabled: bar.past,
                selected: bar.index === selectedWeekIndex,
                current: bar.current,
                onClick: () => onSelectWeek(bar.index),
              }))}
              onHover={setHover}
            />
            {hoveredWeek && (
              <div className="tsb-tooltip" role="status">
                <b>
                  Неделя {hoveredWeek.week.week} · {shortDate(hoveredWeek.week.startDate)} —{' '}
                  {shortDate(hoveredWeek.week.endDate)}
                </b>
                <span>
                  Средний TSB <strong>{signed(hoveredWeek.avg, 1)}</strong> · от{' '}
                  {signed(hoveredWeek.min, 1)} до {signed(hoveredWeek.max, 1)}
                </span>
                <span>
                  CTL {fmtNum(hoveredWeek.ctl, 1)} · ATL {fmtNum(hoveredWeek.atl, 1)} ·
                  нагрузка {fmtNum(hoveredWeek.load, 0)} HRSS
                </span>
                <em>
                  {hoveredWeek.past
                    ? 'прошлая неделя — только просмотр'
                    : 'нажмите, чтобы выбрать неделю в редакторе'}
                </em>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="tsb-day-head">
              Неделя {activeWeek?.week ?? '—'} ·{' '}
              {activeWeek
                ? `${shortDate(activeWeek.startDate)} — ${shortDate(activeWeek.endDate)}`
                : '—'}
              {activePoint && (
                <small>
                  TSB к концу недели {signed(activePoint.tsb, 1)}
                </small>
              )}
            </div>
            <TsbBars
              items={dayBars.map((day) => {
                const tsb = day.point?.tsb ?? 0;
                const hasData = day.point != null;
                return {
                  key: day.date,
                  value: tsb,
                  label: `${DAY_LABELS[day.dayKey]} · ${shortDate(day.date)}`,
                  sub: DAY_LABELS[day.dayKey],
                  disabled: !hasData || day.past,
                  selected: day.today,
                  actual: day.point?.source === 'actual',
                  onClick: () => {
                    if (hasData && !day.past) onSelectDay(day.date);
                  },
                };
              })}
              onHover={setHover}
            />
            {hoveredDay && (
              <div className="tsb-tooltip" role="status">
                <b>
                  {DAY_LABELS[hoveredDay.dayKey]} · {shortDate(hoveredDay.date)}
                  {hoveredDay.today ? ' · сегодня' : ''}
                </b>
                {hoveredDay.point ? (
                  <>
                    <span>
                      TSB <strong>{signed(hoveredDay.point.tsb, 1)}</strong> · CTL{' '}
                      {fmtNum(hoveredDay.point.ctl, 1)} · ATL{' '}
                      {fmtNum(hoveredDay.point.atl, 1)}
                    </span>
                    <span>
                      Нагрузка дня: {fmtNum(hoveredDay.point.load, 0)} HRSS
                      {hoveredDay.point.source === 'actual'
                        ? ' · факт'
                        : ' · план'}
                    </span>
                  </>
                ) : (
                  <span>Нет данных TSB на этот день</span>
                )}
                {hoveredDay.sessions.length > 0 && (
                  <span>
                    Тренировка:{' '}
                    {hoveredDay.sessions
                      .map(
                        (session) =>
                          `${TYPE_LABELS[session.type] ?? session.type}${
                            session.km != null ? ` ${fmtNum(session.km, 1)} км` : ''
                          }`
                      )
                      .join(' + ')}
                  </span>
                )}
                <em>
                  {hoveredDay.past
                    ? 'прошлый день — только просмотр'
                    : 'нажмите, чтобы открыть день в редакторе'}
                </em>
              </div>
            )}
          </>
        )}
        <div className="tsb-axis-labels">
          {mode === 'week'
            ? weekBars.map((bar) => (
                <span
                  key={`lbl-${bar.week.week}`}
                  className={bar.index === selectedWeekIndex ? 'is-active' : undefined}
                >
                  {bar.week.week % 4 === 0 || bar.index === selectedWeekIndex
                    ? bar.week.week
                    : ''}
                </span>
              ))
            : dayBars.map((day) => (
                <span key={`lbl-${day.date}`} className={day.today ? 'is-active' : undefined}>
                  {DAY_LABELS[day.dayKey]}
                </span>
              ))}
        </div>
        <div className="tsb-hint">
          {mode === 'week'
            ? 'Столбец — средний TSB за неделю. Наведите для деталей, кликните будущую неделю для выбора.'
            : 'Столбец — TSB дня выбранной недели. Клик по будущему/сегодняшнему дню открывает его в редакторе.'}
        </div>
      </div>
    </section>
  );
}
