// src/components/PlanJourney.tsx
//
// «Движение по плану»: недельная лента от первого дня плана до старта —
// объём, фазы, прогноз по неделям и проигрывание всего пути.

import { useEffect, useMemo, useState } from 'react';

import type { GlobalPlan, PlanWeek } from '../api';
import AppIcon from './AppIcon';

function fmtClock(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function shortDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}
function weekKm(week: PlanWeek | undefined): number {
  return (week?.sessions ?? [])
    .filter((item) => item.type !== 'strength')
    .reduce((sum, item) => sum + Number(item.km ?? 0), 0);
}
function weekLong(week: PlanWeek | undefined): number {
  return (week?.sessions ?? [])
    .filter((item) => item.type === 'long')
    .reduce((max, item) => Math.max(max, Number(item.km ?? 0)), 0);
}
function weekQuality(week: PlanWeek | undefined): number {
  return (week?.sessions ?? []).filter((item) => item.type === 'quality').length;
}

const PHASE_LABELS: Record<string, string> = {
  base: 'база',
  build: 'развитие',
  peak: 'пик',
  taper: 'тейпер',
  race: 'старт',
};
const PHASE_COLORS: Record<string, string> = {
  base: '#4a6fa5',
  build: '#6b8e6b',
  peak: '#e8a838',
  taper: '#8b93a7',
  race: '#d9534f',
};

export default function PlanJourney({
  plan,
  weeks,
  modelWeeks,
  selected,
  onSelect,
}: {
  plan: GlobalPlan;
  weeks: PlanWeek[];
  modelWeeks: PlanWeek[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const [playing, setPlaying] = useState(false);
  const total = Math.max(weeks.length, plan.weeks.length);
  const today = new Date().toISOString().slice(0, 10);
  const model = useMemo(() => {
    const curve = plan.curve ?? [];
    return Array.from({ length: total }, (_, index) => {
      const week = (weeks[index] ?? plan.weeks[index]) as PlanWeek | undefined;
      const modelWeek = (modelWeeks[index] ?? plan.weeks[index]) as PlanWeek | undefined;
      const curvePoint =
        curve.find((item) => item.week === week?.week) ?? curve[index];
      return {
        week,
        modelWeek,
        km: weekKm(week),
        modelKm: weekKm(modelWeek),
        longKm: weekLong(week),
        quality: weekQuality(week),
        phase: week?.phase ?? 'build',
        startDate: week?.startDate ?? '',
        endDate: week?.endDate ?? '',
        projectedSec: curvePoint?.projectedSec ?? plan.projectedSec ?? null,
      };
    });
  }, [plan, weeks, modelWeeks, total]);

  const maxKm = Math.max(1, ...model.map((w) => Math.max(w.km, w.modelKm)));
  const secs = model
    .map((w) => w.projectedSec)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const minSec = secs.length > 0 ? Math.min(...secs) : 0;
  const maxSec = secs.length > 0 ? Math.max(...secs) : 1;
  const padSec = Math.max(30, (maxSec - minSec) * 0.15);

  const W = 880;
  const H = 250;
  const padL = 58;
  const padR = 18;
  const topY = 20;
  const chartH = 104;
  const barTop = 150;
  const barH = 64;
  const step = total > 0 ? (W - padL - padR) / total : 1;
  const x = (index: number) => padL + step * (index + 0.5);
  const ySec = (sec: number) => {
    const lo = minSec - padSec;
    const hi = maxSec + padSec;
    return topY + ((sec - lo) / Math.max(1, hi - lo)) * chartH;
  };
  const currentIndex = model.findIndex(
    (w) => w.startDate <= today && w.endDate >= today
  );
  const curvePoints = model
    .map((w, index) =>
      w.projectedSec != null
        ? `${x(index).toFixed(1)},${ySec(w.projectedSec).toFixed(1)}`
        : null
    )
    .filter(Boolean)
    .join(' ');
  const areaPoints =
    curvePoints.length > 0
      ? `${padL + step * 0.5},${topY + chartH} ${curvePoints} ${
          padL + step * (total - 0.5)
        },${topY + chartH}`
      : '';

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      onSelect((selected + 1) % Math.max(1, total));
    }, 520);
    return () => window.clearInterval(timer);
  }, [playing, selected, total, onSelect]);

  const selIndex = Math.max(0, Math.min(total - 1, selected));
  const sel = model[selIndex];
  const prevSec = selIndex > 0 ? model[selIndex - 1]?.projectedSec : null;
  const deltaSec =
    sel?.projectedSec != null && prevSec != null
      ? sel.projectedSec - prevSec
      : null;
  const isPast = sel?.endDate ? sel.endDate < today : false;
  const isNow = selIndex === currentIndex;

  return (
    <div className="plan-journey">
      <div className="pj-head">
        <div>
          <span className="account-title">
            <AppIcon name="timeline" size={20} /> Движение по плану
          </span>
          <div className="account-hint" style={{ marginTop: '0.25rem' }}>
            {plan.weeks[0] ? shortDate(plan.weeks[0].startDate) : '—'} —{' '}
            {shortDate(plan.mainRace.date)} · {total} недель · объём, фазы и
            прогноз по неделям
          </div>
        </div>
        <div className="pj-head-actions">
          <button
            type="button"
            className="prep-chip"
            onClick={() => {
              if (playing) {
                setPlaying(false);
                return;
              }
              if (selIndex >= total - 1) onSelect(0);
              setPlaying(true);
            }}
          >
            {playing ? '⏸ Пауза' : '▶ Пройти план'}
          </button>
        </div>
      </div>

      <div className="pj-chart">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label="Объём и прогноз по неделям плана"
        >
          <text x={padL} y={13} className="pj-axis" fill="#8b93a7">
            прогноз к концу недели
          </text>
          {[minSec, maxSec].map((value) => (
            <g key={value}>
              <line
                x1={padL}
                x2={W - padR}
                y1={ySec(value)}
                y2={ySec(value)}
                stroke="rgba(255,255,255,.06)"
              />
              <text
                x={padL - 7}
                y={ySec(value) + 3}
                textAnchor="end"
                className="pj-axis"
                fill="#8b93a7"
              >
                {fmtClock(value)}
              </text>
            </g>
          ))}
          {areaPoints && (
            <polygon
              points={areaPoints}
              fill="url(#pj-area)"
              opacity="0.8"
            />
          )}
          <defs>
            <linearGradient id="pj-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e8a838" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#e8a838" stopOpacity="0" />
            </linearGradient>
          </defs>
          {curvePoints && (
            <polyline
              points={curvePoints}
              fill="none"
              stroke="#e8a838"
              strokeWidth="2"
            />
          )}
          {model.map((week, index) => {
            const baseH = (week.modelKm / maxKm) * barH;
            const scenarioH = (week.km / maxKm) * barH;
            const active = index === selIndex;
            const barW = Math.max(3, step * 0.62);
            return (
              <g key={`bar-${index}`}>
                <rect
                  x={x(index) - barW / 2}
                  y={barTop + barH - baseH}
                  width={barW}
                  height={Math.max(1, baseH)}
                  rx="2"
                  fill="rgba(255,255,255,.14)"
                />
                <rect
                  x={x(index) - barW / 2}
                  y={barTop + barH - scenarioH}
                  width={barW}
                  height={Math.max(1, scenarioH)}
                  rx="2"
                  fill={PHASE_COLORS[week.phase] ?? '#4a6fa5'}
                  opacity={isPast ? 0.45 : active ? 0.95 : 0.72}
                />
                <rect
                  x={padL + step * index}
                  y={topY}
                  width={step}
                  height={H - topY - 18}
                  fill="rgba(0,0,0,0)"
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setPlaying(false);
                    onSelect(index);
                  }}
                >
                  <title>
                    Неделя {week.week?.week ?? index + 1}: {Math.round(week.km)} км,
                    прогноз {fmtClock(week.projectedSec)}
                  </title>
                </rect>
              </g>
            );
          })}
          {sel?.projectedSec != null && (
            <g>
              <line
                x1={x(selIndex)}
                x2={x(selIndex)}
                y1={topY}
                y2={barTop + barH}
                stroke="rgba(232,168,56,.5)"
                strokeDasharray="3 3"
              />
              <circle
                cx={x(selIndex)}
                cy={ySec(sel.projectedSec)}
                r="4"
                fill="#e8a838"
                stroke="#121824"
                strokeWidth="1.5"
              />
            </g>
          )}
          {currentIndex >= 0 && (
            <g>
              <line
                x1={x(currentIndex)}
                x2={x(currentIndex)}
                y1={topY}
                y2={barTop + barH}
                stroke="rgba(142,208,142,.5)"
                strokeDasharray="2 4"
              />
              <text
                x={Math.min(W - padR - 2, x(currentIndex) + 4)}
                y={H - 4}
                className="pj-axis"
                fill="#8ed08e"
                textAnchor={x(currentIndex) > W - 80 ? 'end' : 'start'}
              >
                сегодня
              </text>
            </g>
          )}
          {model.map((week, index) =>
            index % 4 === 0 || index === total - 1 ? (
              <text
                key={`x-${index}`}
                x={x(index)}
                y={H - 4}
                textAnchor="middle"
                className="pj-axis"
                fill="#8b93a7"
              >
                {week.startDate ? shortDate(week.startDate) : ''}
              </text>
            ) : null
          )}
        </svg>
      </div>

      <div className="pj-controls">
        <button
          type="button"
          className="prep-chip"
          onClick={() => {
            setPlaying(false);
            onSelect(Math.max(0, selIndex - 1));
          }}
          disabled={selIndex === 0}
          aria-label="Предыдущая неделя"
        >
          ←
        </button>
        <input
          type="range"
          min={0}
          max={Math.max(0, total - 1)}
          value={selIndex}
          onChange={(event) => {
            setPlaying(false);
            onSelect(Number(event.target.value));
          }}
          aria-label="Неделя плана"
        />
        <button
          type="button"
          className="prep-chip"
          onClick={() => {
            setPlaying(false);
            onSelect(Math.min(total - 1, selIndex + 1));
          }}
          disabled={selIndex >= total - 1}
          aria-label="Следующая неделя"
        >
          →
        </button>
      </div>

      {sel && (
        <div className="pj-week-card">
          <div className="pj-week-head">
            <b>
              Неделя {sel.week?.week ?? selIndex + 1}
              <span
                className="pj-phase"
                style={{
                  color: PHASE_COLORS[sel.phase] ?? '#4a6fa5',
                  background: `${PHASE_COLORS[sel.phase] ?? '#4a6fa5'}1c`,
                }}
              >
                {PHASE_LABELS[sel.phase] ?? sel.phase}
              </span>
              {isNow && <em className="pj-now">сейчас</em>}
              {isPast && !isNow && <em className="pj-past">прошла</em>}
            </b>
            <span>
              {shortDate(sel.startDate)} — {shortDate(sel.endDate)}
            </span>
          </div>
          <div className="pj-stats">
            <span>
              Объём <strong>{Math.round(sel.km)} км</strong>
              {Math.abs(sel.km - sel.modelKm) > 0.05 && (
                <small>модель {Math.round(sel.modelKm)} км</small>
              )}
            </span>
            <span>
              Длинная <strong>{Math.round(sel.longKm * 10) / 10} км</strong>
            </span>
            <span>
              Качественных <strong>{sel.quality}</strong>
            </span>
            <span>
              Прогноз{' '}
              <strong>{fmtClock(sel.projectedSec)}</strong>
              {deltaSec != null && Math.abs(deltaSec) >= 1 && (
                <small>
                  {deltaSec < 0 ? '−' : '+'}
                  {fmtClock(Math.abs(deltaSec))} за неделю
                </small>
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
