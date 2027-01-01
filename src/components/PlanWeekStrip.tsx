// src/components/PlanWeekStrip.tsx
//
// Горизонтальная лента недель — общая для авто-плана (PlanBoard) и ручного
// редактора (PlanScenario).

import { useEffect, useRef } from 'react';

import { fmtShort } from '../lib/format';

export interface PlanWeekStripItem {
  week: number;
  startDate: string;
  km?: number | null;
  actual?: number | null;
  hasActual?: boolean;
  percent?: number | null;
}

export default function PlanWeekStrip({
  weeks,
  selectedWeek,
  onSelect,
  currentWeek = null,
  disabledWeek,
  ariaLabel = 'Недели плана',
}: {
  weeks: PlanWeekStripItem[];
  selectedWeek: number | null;
  onSelect: (week: number) => void;
  currentWeek?: number | null;
  disabledWeek?: (week: number) => boolean;
  ariaLabel?: string;
}) {
  const stripRef = useRef<HTMLDivElement>(null);

  // Активная неделя подъезжает в центр ленты; страницу не трогаем.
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
  }, [selectedWeek, weeks.length]);

  return (
    <div
      className="plan-week-strip"
      role="tablist"
      aria-label={ariaLabel}
      ref={stripRef}
    >
      {weeks.map((week) => {
        const isActive = week.week === selectedWeek;
        const isCurrent = currentWeek === week.week;
        const disabled = disabledWeek ? disabledWeek(week.week) : false;
        return (
          <button
            key={`${week.week}-${week.startDate}`}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={disabled}
            title={
              disabled
                ? 'Прошлая неделя — сценарий считает только будущее'
                : undefined
            }
            className={`plan-week-chip${isActive ? ' is-active' : ''}${
              isCurrent ? ' is-current' : ''
            }${disabled ? ' is-disabled' : ''}`}
            onClick={() => {
              if (!disabled) onSelect(week.week);
            }}
          >
            <b>{week.week}</b>
            <em>{fmtShort(week.startDate)}</em>
            <span>
              {week.hasActual
                ? `${week.actual ?? 0} / ${week.km ?? 0}`
                : `${week.km ?? 0} км`}
            </span>
            {week.percent != null && (
              <i className="plan-week-chip-bar">
                <span
                  style={{
                    width: `${Math.min(100, week.percent)}%`,
                  }}
                />
              </i>
            )}
          </button>
        );
      })}
    </div>
  );
}
