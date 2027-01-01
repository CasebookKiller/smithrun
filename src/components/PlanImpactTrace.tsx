// src/components/PlanImpactTrace.tsx
//
// Визуальная цепочка расчёта: тренировки плана → HRSS/нагрузка →
// CTL/ATL/TSB → прогноз к старту → готовность. Показывает «было» (план
// модели) и «стало» (сценарий) на одних осях.

import { useState } from 'react';

import type {
  PlanImpactPoint,
  PlanImpactResponse,
  ReadinessTracePart,
} from '../api';
import { fmtTarget } from '../lib/format';

function fmtNum(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return value.toLocaleString('ru-RU', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
}

function shortDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' });
}

function signed(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value).toLocaleString('ru-RU', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${abs}`;
}

function fmtForecastDelta(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '—';
  const rounded = Math.round(seconds);
  if (rounded === 0) return '0';
  return `${rounded > 0 ? '+' : '−'}${fmtTarget(Math.abs(rounded))}`;
}

function fmtClock(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '—';
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
    : `${m}:${String(sec).padStart(2, '0')}`;
}

function fmtPace(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '—';
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function fmtCoeff(value: number, digits = 2): string {
  return value.toLocaleString('ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function DeltaBadge({
  value,
  digits = 1,
}: {
  value: number | null | undefined;
  digits?: number;
}) {
  if (value == null || !Number.isFinite(value) || Math.abs(value) < 0.005) {
    return null;
  }
  return (
    <span className={`impact-delta${value > 0 ? ' is-up' : ' is-down'}`}>
      {signed(value, digits)}
    </span>
  );
}

function MetricCard({
  label,
  value,
  note,
  delta,
  digits = 0,
}: {
  label: string;
  value: string;
  note?: string;
  delta?: number | null;
  digits?: number;
}) {
  return (
    <div className="impact-metric">
      <span>{label}</span>
      <div>
        <strong>{value}</strong>
        <DeltaBadge value={delta} digits={digits} />
      </div>
      {note && <small>{note}</small>}
    </div>
  );
}

function buildChartData(impact: PlanImpactResponse) {
  const baseByDate = new Map(
    impact.baseline.series.map((point) => [point.date, point])
  );
  const points = impact.scenario.series.map((point) => ({
    scenario: point,
    baseline: baseByDate.get(point.date) ?? point,
  }));
  return points;
}

function LineChart({
  data,
  today,
  raceDate,
  changedDate,
}: {
  data: Array<{ scenario: PlanImpactPoint; baseline: PlanImpactPoint }>;
  today: string;
  raceDate: string;
  changedDate: string | null;
}) {
  const width = 760;
  const height = 252;
  const pad = { top: 20, right: 16, bottom: 28, left: 42 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  if (data.length < 2) return null;
  const values: number[] = [];
  for (const item of data) {
    values.push(
      item.scenario.ctl,
      item.scenario.atl,
      item.scenario.tsb,
      item.baseline.ctl,
      item.baseline.atl,
      item.baseline.tsb
    );
  }
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(1, ...values);
  const padY = (maxVal - minVal) * 0.08 || 1;
  const yMin = minVal - padY;
  const yMax = maxVal + padY;
  const x = (index: number) =>
    pad.left + (index / (data.length - 1)) * innerW;
  const y = (value: number) =>
    pad.top + ((yMax - value) / (yMax - yMin)) * innerH;
  const line = (getter: (item: (typeof data)[number]) => number) =>
    data
      .map((item, i) => `${x(i).toFixed(1)},${y(getter(item)).toFixed(1)}`)
      .join(' ');

  const indexes = data.map((item, i) => ({ i, date: item.scenario.date }));
  const todayIdx = indexes.find((item) => item.date >= today)?.i ?? 0;
  const raceIdx =
    indexes.find((item) => item.date >= raceDate)?.i ?? data.length - 1;
  const changedIdx = changedDate
    ? indexes.find((item) => item.date >= changedDate)?.i ?? null
    : null;

  const ticks = 5;
  const ticksSvg = Array.from({ length: ticks + 1 }, (_, i) => {
    const value = yMin + ((yMax - yMin) * i) / ticks;
    return (
      <g key={i}>
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={y(value)}
          y2={y(value)}
          stroke="rgba(255,255,255,.07)"
        />
        <text
          x={pad.left - 6}
          y={y(value) + 3}
          textAnchor="end"
          fontSize="10"
          fill="#8b93a7"
        >
          {Math.round(value)}
        </text>
      </g>
    );
  });

  return (
    <div className="impact-chart">
      <div className="impact-chart-legend">
        <span><i style={{ background: '#e8a838' }} /> CTL сценарий</span>
        <span><i style={{ background: '#8b93a7' }} /> CTL план модели</span>
        <span><i style={{ background: '#e0705a' }} /> ATL сценарий</span>
        <span><i style={{ background: '#6aa9e0' }} /> TSB сценарий</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="CTL ATL TSB: план модели и сценарий">
        <defs>
          <linearGradient id="impact-ctl-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e8a838" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#e8a838" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticksSvg}
        <polygon
          points={`${data
            .map((item, i) => `${x(i).toFixed(1)},${y(item.scenario.ctl).toFixed(1)}`)
            .join(' ')} ${x(data.length - 1).toFixed(1)},${y(0).toFixed(1)} ${x(0).toFixed(1)},${y(0).toFixed(1)}`}
          fill="url(#impact-ctl-fill)"
        />
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={y(0)}
          y2={y(0)}
          stroke="rgba(255,255,255,.16)"
        />
        {/* План модели — серым пунктиром */}
        <polyline
          points={line((d) => d.baseline.ctl)}
          fill="none"
          stroke="#8b93a7"
          strokeWidth="1.4"
          strokeDasharray="4 4"
        />
        <polyline
          points={line((d) => d.baseline.atl)}
          fill="none"
          stroke="#8b93a7"
          strokeWidth="1"
          strokeDasharray="2 4"
          opacity="0.6"
        />
        {/* Сценарий */}
        <polyline
          points={line((d) => d.scenario.ctl)}
          fill="none"
          stroke="#e8a838"
          strokeWidth="2"
        />
        <polyline
          points={line((d) => d.scenario.atl)}
          fill="none"
          stroke="#e0705a"
          strokeWidth="1.4"
        />
        <polyline
          points={line((d) => d.scenario.tsb)}
          fill="none"
          stroke="#6aa9e0"
          strokeWidth="1.3"
          strokeDasharray="5 3"
        />
        {/* Метки: сегодня / изменение / старт */}
        <line
          x1={x(todayIdx)}
          x2={x(todayIdx)}
          y1={pad.top}
          y2={height - pad.bottom}
          stroke="rgba(255,255,255,.25)"
          strokeDasharray="3 3"
        />
        <text x={x(todayIdx) + 4} y={pad.top + 10} fontSize="10" fill="#8b93a7">
          сегодня
        </text>
        {changedIdx != null && changedIdx !== todayIdx && (
          <>
            <line
              x1={x(changedIdx)}
              x2={x(changedIdx)}
              y1={pad.top}
              y2={height - pad.bottom}
              stroke="#e8a838"
              strokeDasharray="2 3"
              opacity="0.7"
            />
            <text
              x={x(changedIdx) + 4}
              y={pad.top + 22}
              fontSize="10"
              fill="#e8a838"
            >
              изменение
            </text>
          </>
        )}
        <line
          x1={x(raceIdx)}
          x2={x(raceIdx)}
          y1={pad.top}
          y2={height - pad.bottom}
          stroke="rgba(232,168,56,.5)"
          strokeDasharray="3 3"
        />
        <text
          x={Math.min(x(raceIdx) + 4, width - 46)}
          y={pad.top + 10}
          fontSize="10"
          fill="#e8a838"
        >
          старт
        </text>
        <text x={pad.left} y={height - 8} fontSize="10" fill="#8b93a7">
          {shortDate(data[0].scenario.date)}
        </text>
        <text
          x={width - pad.right}
          y={height - 8}
          fontSize="10"
          fill="#8b93a7"
          textAnchor="end"
        >
          {shortDate(data[data.length - 1].scenario.date)}
        </text>
      </svg>
    </div>
  );
}

function FreshnessDecayChart({
  actualAge,
  planAge,
}: {
  actualAge: number | null;
  planAge: number | null;
}) {
  const width = 640;
  const height = 156;
  const pad = { top: 18, right: 16, bottom: 24, left: 34 };
  const maxAge = Math.min(
    365,
    Math.max(120, (actualAge ?? 0) + 14, (planAge ?? 0) + 14)
  );
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const x = (days: number) => pad.left + (days / maxAge) * innerW;
  const y = (value: number) => pad.top + (1 - value) * innerH;
  const taus: Array<{ tau: number; color: string; label: string }> = [
    { tau: 35, color: '#e8a838', label: '35 дн' },
    { tau: 90, color: '#6aa9e0', label: '90 дн' },
    { tau: 220, color: '#8b93a7', label: '220 дн' },
  ];
  const curve = (tau: number) => {
    const step = Math.max(1, Math.floor(maxAge / 110));
    const points: string[] = [];
    for (let d = 0; d <= maxAge; d += step) {
      points.push(`${x(d).toFixed(1)},${y(Math.exp(-d / tau)).toFixed(1)}`);
    }
    points.push(`${x(maxAge).toFixed(1)},${y(Math.exp(-maxAge / tau)).toFixed(1)}`);
    return points.join(' ');
  };
  const markers = [
    actualAge != null
      ? { age: actualAge, label: 'факт', color: '#9ba4b8' }
      : null,
    planAge != null ? { age: planAge, label: 'план', color: '#e8a838' } : null,
  ].filter((item): item is { age: number; label: string; color: string } =>
    Boolean(item)
  );
  return (
    <div className="impact-decay">
      <div className="impact-decay-legend">
        {taus.map((item) => (
          <span key={item.tau}>
            <i style={{ background: item.color }} /> τ {item.label}
          </span>
        ))}
        <span className="impact-decay-axis-note">
          вес от давности результата · 0–{maxAge} дн
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Затухание свежести результата по шкалам 35, 90 и 220 дней"
      >
        {[0, 0.5, 1].map((tick) => (
          <g key={tick}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="rgba(255,255,255,.07)"
            />
            <text
              x={pad.left - 6}
              y={y(tick) + 3}
              textAnchor="end"
              fontSize="9"
              fill="#8b93a7"
            >
              {Math.round(tick * 100)}%
            </text>
          </g>
        ))}
        {markers.map((marker) => {
          const mx = x(Math.min(marker.age, maxAge));
          const anchor = mx > width - pad.right - 34 ? 'end' : 'start';
          return (
            <g key={marker.label}>
              <line
                x1={mx}
                x2={mx}
                y1={pad.top}
                y2={height - pad.bottom}
                stroke={marker.color}
                strokeDasharray="3 3"
                opacity="0.75"
              />
              <text
                x={mx + (anchor === 'end' ? -4 : 4)}
                y={pad.top - 5}
                fontSize="9"
                textAnchor={anchor}
                fill={marker.color}
              >
                {marker.label} · {marker.age} дн
              </text>
              {taus.map((item) => (
                <circle
                  key={item.tau}
                  cx={mx}
                  cy={y(Math.exp(-marker.age / item.tau))}
                  r="3"
                  fill={item.color}
                  stroke="rgba(15,19,27,.9)"
                  strokeWidth="1"
                />
              ))}
            </g>
          );
        })}
        {taus.map((item) => (
          <polyline
            key={item.tau}
            points={curve(item.tau)}
            fill="none"
            stroke={item.color}
            strokeWidth={item.tau === 35 ? 2 : 1.4}
            strokeDasharray={item.tau === 220 ? '4 3' : undefined}
          />
        ))}
        <text x={pad.left} y={height - 7} fontSize="9" fill="#8b93a7">
          0 дн
        </text>
        <text
          x={width - pad.right}
          y={height - 7}
          fontSize="9"
          textAnchor="end"
          fill="#8b93a7"
        >
          {maxAge} дн до старта
        </text>
      </svg>
    </div>
  );
}

function WeeklyLoadBars({
  impact,
  todayIso,
}: {
  impact: PlanImpactResponse;
  todayIso: string;
}) {
  const baseByDate = new Map(
    impact.baseline.series.map((point) => [point.date, point.load])
  );
  const future = impact.scenario.series.filter(
    (point) => point.date > todayIso
  );
  if (future.length === 0) return null;
  const weeks: Array<{
    start: string;
    base: number;
    scenario: number;
  }> = [];
  for (let i = 0; i < future.length; i += 7) {
    const chunk = future.slice(i, i + 7);
    const scenario = chunk.reduce((sum, point) => sum + point.load, 0);
    const base = chunk.reduce(
      (sum, point) => sum + (baseByDate.get(point.date) ?? point.load),
      0
    );
    if (base === 0 && scenario === 0) continue;
    weeks.push({
      start: chunk[0].date,
      base,
      scenario,
    });
  }
  if (weeks.length === 0) return null;
  const max = Math.max(1, ...weeks.map((w) => Math.max(w.base, w.scenario)));
  return (
    <div className="impact-weekly-load">
      <div className="impact-chart-legend">
        <span>
          <i style={{ background: '#596273' }} /> недельная нагрузка · план
          модели
        </span>
        <span>
          <i style={{ background: '#e8a838' }} /> сценарий
        </span>
      </div>
      <div className="impact-weekly-bars">
        {weeks.map((week, index) => (
          <div
            className="impact-weekly-col"
            key={week.start}
            title={`${shortDate(week.start)}: модель ${Math.round(
              week.base
            )} HRSS, сценарий ${Math.round(week.scenario)} HRSS`}
          >
            <div className="impact-weekly-pair">
              <i
                className="is-base"
                style={{ height: `${Math.max(2, (week.base / max) * 100)}%` }}
              />
              <i
                className="is-scenario"
                style={{
                  height: `${Math.max(2, (week.scenario / max) * 100)}%`,
                }}
              />
            </div>
            {index % 4 === 0 && <small>{shortDate(week.start)}</small>}
          </div>
        ))}
      </div>
    </div>
  );
}

const READINESS_COLORS: Record<string, string> = {
  long: '#6aa9e0',
  volume: '#8ed08e',
  regularity: '#b078df',
  target: '#e8a838',
};

function ReadinessComposition({
  parts,
}: {
  parts: ReadinessTracePart[];
}) {
  const visible = parts.filter((part) => part.contribution != null);
  if (visible.length === 0) return null;
  return (
    <div className="impact-ready-chart">
      <div className="impact-ready-track">
        {visible.map((part) => (
          <i
            key={part.key}
            style={{
              width: `${Math.max(
                0,
                Math.min(100, Number(part.contribution ?? 0))
              )}%`,
              background: READINESS_COLORS[part.key] ?? '#8b93a7',
            }}
            title={`${part.label}: ${fmtNum(part.contribution)} (вес ${part.weight}%)`}
          />
        ))}
      </div>
      <div className="impact-ready-legend">
        {visible.map((part) => (
          <span key={part.key}>
            <i
              style={{
                background: READINESS_COLORS[part.key] ?? '#8b93a7',
              }}
            />
            {part.label} <b>{fmtNum(part.contribution)}</b>
            <small>{part.weight}%</small>
          </span>
        ))}
      </div>
    </div>
  );
}

function ForecastBars({ impact }: { impact: PlanImpactResponse }) {
  const rows = [
    {
      key: 'current',
      label: 'Сейчас',
      value: impact.forecast.baseline.currentSec,
      color: '#8b93a7',
    },
    {
      key: 'noPlan',
      label: 'Без плана',
      value: impact.forecast.scenario.noPlanSec,
      color: '#6aa9e0',
    },
    {
      key: 'model',
      label: 'План модели',
      value: impact.forecast.baseline.modelPlanSec,
      color: '#7ec98f',
    },
    {
      key: 'manual',
      label: 'Сценарий',
      value: impact.forecast.scenario.manualSec,
      color: '#e8a838',
      main: true,
    },
    {
      key: 'target',
      label: 'Цель',
      value: impact.race.targetTimeSec,
      color: 'rgba(232, 168, 56, 0.14)',
      outline: true,
    },
  ].filter(
    (row): row is typeof row & { value: number } => row.value != null
  );
  if (rows.length < 2) return null;
  const max = Math.max(...rows.map((row) => row.value));
  return (
    <div className="impact-forecast-bars">
      <div className="impact-chart-legend">
        <span>время на дистанции · меньше — быстрее</span>
      </div>
      <div className="impact-forecast-plot">
        {rows.map((row) => (
          <div
            className={`impact-forecast-bar-row${row.main ? ' is-main' : ''}`}
            key={row.key}
          >
            <span>{row.label}</span>
            <div className="impact-forecast-track">
              <i
                style={{
                  width: `${Math.max(2, (row.value / max) * 100)}%`,
                  background: row.color,
                  borderStyle: row.outline ? 'dashed' : undefined,
                  borderWidth: row.outline ? '1px' : undefined,
                  borderColor: row.outline
                    ? 'rgba(232, 168, 56, 0.6)'
                    : undefined,
                }}
              />
            </div>
            <b>{fmtClock(row.value)}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

function SpeedScaleChart({
  impact,
  currentSec,
}: {
  impact: PlanImpactResponse;
  currentSec: number | null;
}) {
  const ss = impact.speedSource;
  if (!ss) return null;
  const rows: Array<{
    key: string;
    label: string;
    sub: string;
    sec: number;
    color: string;
    main?: boolean;
  }> = [];
  const scaleColors: Record<number, string> = {
    35: '#e8a838',
    90: '#6aa9e0',
    220: '#8b93a7',
  };
  ss.scales.forEach((scale) => {
    rows.push({
      key: `scale-${scale.tau}`,
      label: `τ ${scale.tau}`,
      sub:
        scale.weight != null
          ? `вес ${Math.round(scale.weight * 100)}%`
          : '—',
      sec: scale.predictedSec,
      color: scaleColors[scale.tau] ?? '#6aa9e0',
    });
  });
  if (ss.weightedSec != null) {
    rows.push({
      key: 'composite',
      label: 'Композит',
      sub: 'средневзвешенно по τ',
      sec: ss.weightedSec,
      color: '#6aa9e0',
    });
  }
  if (ss.durabilityFloorSec != null) {
    rows.push({
      key: 'floor',
      label: 'Выносливость',
      sub: `42195 / (${fmtNum(ss.durability?.csMps ?? 0, 3)} × ${fmtNum(
        ss.durability?.value ?? 0,
        3
      )})`,
      sec: ss.durabilityFloorSec,
      color: '#e8a838',
    });
  }
  if (currentSec != null) {
    rows.push({
      key: 'result',
      label: 'Итог t(D)',
      sub: `${fmtPace(currentSec / impact.race.distanceKm)}/км`,
      sec: currentSec,
      color: '#f3c465',
      main: true,
    });
  }
  if (rows.length < 2) return null;
  const maxSec = Math.max(...rows.map((row) => row.sec));
  return (
    <div className="impact-scale-chart">
      <div className="impact-chart-legend">
        <span>
          время на {fmtNum(impact.race.distanceKm, 1)} км · меньше — быстрее
        </span>
      </div>
      <div className="impact-scale-plot">
        {rows.map((row) => (
          <div
            className={`impact-scale-row${row.main ? ' is-main' : ''}`}
            key={row.key}
          >
            <span className="impact-scale-label">
              {row.label}
              <small>{row.sub}</small>
            </span>
            <div className="impact-scale-track">
              <i
                style={{
                  width: `${Math.max(4, (row.sec / maxSec) * 100)}%`,
                  background: row.color,
                }}
              />
            </div>
            <b>{fmtClock(row.sec)}</b>
          </div>
        ))}
      </div>
      <div className="impact-scale-result">
        max({ss.weightedSec != null ? fmtClock(ss.weightedSec) : '—'};{' '}
        {ss.durabilityFloorSec != null
          ? fmtClock(ss.durabilityFloorSec)
          : '—'}
        ) → <b>{fmtClock(currentSec)}</b>
      </div>
      <div className="impact-chart-caption">
        Три шкалы τ дают {ss.scales.map((sc) => fmtClock(sc.predictedSec)).join(' / ')},
        композит — {ss.weightedSec != null ? fmtClock(ss.weightedSec) : '—'}. На
        марафоне итог ограничен выносливостью:{' '}
        {ss.durabilityFloorSec != null
          ? fmtClock(ss.durabilityFloorSec)
          : '—'}
        , поэтому t(D) = {fmtClock(currentSec)}.
      </div>
    </div>
  );
}

function PlanGainChart({
  ceilingPct,
  optimisticPct,
  expectedPct,
  currentSec,
  modelSec,
  g0Fraction,
}: {
  ceilingPct: number | null;
  optimisticPct: number | null;
  expectedPct: number | null;
  currentSec: number | null;
  modelSec: number | null;
  g0Fraction: number | null;
}) {
  const rows = [
    {
      key: 'ceiling',
      label: 'Потолок',
      sub: 'по объёму и CTL',
      value: ceilingPct,
      color: '#8b93a7',
    },
    {
      key: 'optimistic',
      label: 'Оптимистично',
      sub: '100% выполнения плана',
      value: optimisticPct,
      color: '#6aa9e0',
    },
    {
      key: 'expected',
      label: 'Ожидаемо G₀',
      sub: '~75% выполнения · ×0,72',
      value: expectedPct,
      color: '#e8a838',
      main: true,
    },
  ].filter((row): row is typeof row & { value: number } => row.value != null);
  if (rows.length < 2) return null;
  const max = Math.max(10, ...rows.map((row) => row.value));
  return (
    <div className="impact-scale-chart impact-gain-chart">
      <div className="impact-chart-legend">
        <span>прирост к текущему прогнозу · шкала до 10%</span>
      </div>
      <div className="impact-scale-plot">
        {rows.map((row) => (
          <div
            className={`impact-scale-row${row.main ? ' is-main' : ''}`}
            key={row.key}
          >
            <span className="impact-scale-label">
              {row.label}
              <small>{row.sub}</small>
            </span>
            <div className="impact-scale-track">
              <i
                style={{
                  width: `${Math.max(4, (row.value / max) * 100)}%`,
                  background: row.color,
                }}
              />
            </div>
            <b>{fmtNum(row.value, 2)}%</b>
          </div>
        ))}
      </div>
      <div className="impact-scale-result">
        G₀ = 0,72 ×{' '}
        {optimisticPct != null ? `${fmtNum(optimisticPct, 2)}%` : '—'} ={' '}
        <b>{expectedPct != null ? `${fmtNum(expectedPct, 2)}%` : '—'}</b> ·
        T_план = {fmtClock(currentSec)} × (1 −{' '}
        {g0Fraction != null
          ? g0Fraction.toLocaleString('ru-RU', { maximumFractionDigits: 4 })
          : '—'}
        ) = <b>{fmtClock(modelSec)}</b>
      </div>
    </div>
  );
}

function ReadinessCompare({
  impact,
}: {
  impact: PlanImpactResponse;
}) {
  const baseParts = impact.readiness.baseline?.trace?.parts ?? [];
  const scenParts = impact.readiness.scenario?.trace?.parts ?? [];
  if (baseParts.length === 0 && scenParts.length === 0) return null;
  const byKey = new Map(scenParts.map((part) => [part.key, part]));
  const keys = baseParts.map((part) => part.key);
  const baseScore = impact.readiness.baseline?.score ?? null;
  const scenarioScore = impact.readiness.scenario?.score ?? null;
  const exactScore = (
    r:
      | { score: number; trace?: { weightedSum: number; totalWeight: number } }
      | null
      | undefined
  ) => {
    if (!r?.trace) return null;
    return Math.round((r.trace.weightedSum / r.trace.totalWeight) * 10) / 10;
  };
  const exactBase = exactScore(impact.readiness.baseline);
  const exactScenario = exactScore(impact.readiness.scenario);
  const exactDelta =
    exactBase != null && exactScenario != null
      ? Math.round((exactScenario - exactBase) * 10) / 10
      : null;
  const noPlanScore = impact.readiness.noPlan?.score ?? null;
  const fmtExact = (value: number) =>
    value.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
  return (
    <div className="impact-readiness">
      <div className="impact-score-band">
        <div className="impact-score-card">
          <span>План модели</span>
          <div>
            <b>{baseScore != null ? baseScore : '—'}</b>
            <small>/100</small>
          </div>
          {exactBase != null && <em>точно {fmtExact(exactBase)}</em>}
        </div>
        <span className="impact-score-arrow" aria-hidden="true">
          →
        </span>
        <div
          className={`impact-score-card is-main${
            exactDelta != null && Math.abs(exactDelta) >= 0.05
              ? ' is-changed'
              : ''
          }`}
        >
          <span>Сценарий</span>
          <div>
            <b>{scenarioScore != null ? scenarioScore : '—'}</b>
            <small>/100</small>
          </div>
          {exactScenario != null && <em>точно {fmtExact(exactScenario)}</em>}
        </div>
        <div className="impact-score-meta">
          {exactDelta != null && Math.abs(exactDelta) >= 0.05 ? (
            <span
              className={`impact-score-delta${
                exactDelta > 0 ? ' is-up' : ' is-down'
              }`}
            >
              {signed(exactDelta, 1)}
            </span>
          ) : (
            <span className="impact-score-delta">без изменений</span>
          )}
          {noPlanScore != null && (
            <span className="impact-score-noplan">
              без плана <b>{noPlanScore}</b>/100
            </span>
          )}
        </div>
      </div>
      {(() => {
        const parts = scenParts.length > 0 ? scenParts : baseParts;
        const formula = parts
          .filter((part) => part.score != null)
          .map(
            (part) =>
              `${part.weight}% × ${fmtNum(part.score, 0)}`
          )
          .join(' + ');
        if (!formula) return null;
        return (
          <div className="impact-step-formula">
            <code>Готовность = Σ вес × балл / 100</code>
            <span>
              {formula} ={' '}
              {exactScenario != null
                ? fmtNum(exactScenario, 1)
                : exactBase != null
                  ? fmtNum(exactBase, 1)
                  : '—'}{' '}
              → {scenarioScore != null ? scenarioScore : baseScore ?? '—'}/100
            </span>
          </div>
        );
      })()}
      <ReadinessComposition
        parts={scenParts.length > 0 ? scenParts : baseParts}
      />
      <div className="impact-readiness-rows">
        {keys.map((key) => {
          const base = baseParts.find((part) => part.key === key);
          const scen = byKey.get(key) ?? base;
          if (!base || !scen) return null;
          const changed =
            base.score != null &&
            scen.score != null &&
            Math.round(base.score) !== Math.round(scen.score);
          return (
            <div
              key={key}
              className={`impact-readiness-row${changed ? ' is-changed' : ''}`}
            >
              <span>{base.label}</span>
              <div className="impact-readiness-bar">
                <i
                  style={{
                    width: `${Math.max(2, Number(scen.score ?? 0))}%`,
                    background: changed ? '#e8a838' : '#596273',
                  }}
                />
                {base.score != null && (
                  <u
                    style={{
                      left: `${Math.max(
                        0,
                        Math.min(100, Number(base.score))
                      )}%`,
                    }}
                  />
                )}
              </div>
              <strong>
                {base.score} → {scen.score}
              </strong>
              <em>
                вес {base.weight}% · вклад {fmtNum(base.contribution)} →{' '}
                {fmtNum(scen.contribution)}
              </em>
              {changed && scen.detail && <small>{scen.detail}</small>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function PlanImpactTrace({
  impact,
  showPath = false,
}: {
  impact: PlanImpactResponse | null;
  showPath?: boolean;
}) {
  const [pathOpen, setPathOpen] = useState(false);
  const [pathStep, setPathStep] = useState(0);
  if (!impact) return null;
  const chartData = buildChartData(impact);
  const changedDate =
    impact.scenario.sessions.find((session, i) => {
      const base = impact.baseline.sessions[i];
      return base && (base.km !== session.km || base.date !== session.date);
    })?.date ??
    (() => {
      const baseByDate = new Map(
        impact.baseline.series.map((p) => [p.date, p.load])
      );
      return (
        impact.scenario.series.find((p) => {
          const base = baseByDate.get(p.date) ?? 0;
          return Math.abs(base - p.load) > 0.01;
        })?.date ?? null
      );
    })();
  const actualPoints = impact.baseline.series.filter(
    (point) => point.source === 'actual'
  );
  const todayIso =
    actualPoints[actualPoints.length - 1]?.date ??
    impact.baseline.series[0]?.date ??
    '';

  const currentSec = impact.forecast.baseline.currentSec;
  const noPlanSec = impact.forecast.scenario.noPlanSec;
  const modelSec = impact.forecast.baseline.modelPlanSec;
  const manualSec = impact.forecast.scenario.manualSec;
  const raceTargetSec = impact.race.targetTimeSec;
  const distanceKm = impact.race.distanceKm;
  const exactModelGainPct =
    currentSec && modelSec
      ? Math.max(0, (1 - modelSec / currentSec) * 100)
      : impact.forecast.baseline.modelPlanGainPct;
  const exactManualGainPct =
    currentSec && manualSec
      ? Math.max(0, (1 - manualSec / currentSec) * 100)
      : impact.forecast.scenario.manualGainPct;
  const gainFraction =
    exactManualGainPct != null
      ? Math.round((exactManualGainPct / 100) * 10000) / 10000
      : null;
  const scenarioVsModelSec =
    manualSec != null && modelSec != null ? manualSec - modelSec : null;
  const goalDeltaSec =
    manualSec != null && raceTargetSec != null
      ? manualSec - raceTargetSec
      : null;
  const sumKm = (
    sessions: Array<{ type: string; km: number }>
  ) => sessions.reduce((sum, item) => sum + (Number(item.km) || 0), 0);
  const qualityCount = (sessions: Array<{ type: string }>) =>
    sessions.filter((item) => item.type === 'quality').length;
  const peakLong = (sessions: Array<{ type: string; km: number }>) =>
    sessions.reduce(
      (max, item) =>
        item.type === 'long' ? Math.max(max, Number(item.km) || 0) : max,
      0
    );
  const deltaVolumeKm =
    sumKm(impact.scenario.sessions as Array<{ type: string; km: number }>) -
    sumKm(impact.baseline.sessions as Array<{ type: string; km: number }>);
  const deltaQuality =
    qualityCount(impact.scenario.sessions) -
    qualityCount(impact.baseline.sessions);
  const deltaLongKm =
    peakLong(impact.scenario.sessions as Array<{ type: string; km: number }>) -
    peakLong(impact.baseline.sessions as Array<{ type: string; km: number }>);
  const dayMs = 86400_000;
  const daysBetween = (from: string, to: string) =>
    Math.max(
      0,
      Math.round(
        (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) /
          dayMs
      )
    );
  const raceDateIso = impact.race.date;
  const futurePlan = impact.scenario.sessions.filter(
    (session) =>
      session.date > todayIso &&
      session.date < raceDateIso &&
      session.type !== 'rest' &&
      session.type !== 'strength'
  );
  const nearestQuality =
    [...futurePlan]
      .filter((session) => session.type === 'quality' || session.type === 'race')
      .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  const nearestLong =
    [...futurePlan]
      .filter((session) => session.type === 'long')
      .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  const planExample = nearestQuality ?? nearestLong;
  const tauWeights = (age: number) =>
    [35, 90, 220]
      .map((tau) => {
        const percent = Math.exp(-age / tau) * 100;
        return percent < 1 ? '<1%' : `${Math.round(percent)}%`;
      })
      .join(' / ');
  const weightAtStart = (date: string) => {
    const age = daysBetween(date, raceDateIso);
    return { age, values: tauWeights(age) };
  };
  const actualWeight = todayIso ? weightAtStart(todayIso) : null;
  const planWeight = planExample ? weightAtStart(planExample.date) : null;
  const sessionsChanged =
    JSON.stringify(impact.scenario.sessions) !==
    JSON.stringify(impact.baseline.sessions);
  const exactReady = (
    r: PlanImpactResponse['readiness']['baseline']
  ): number | null => {
    if (!r?.trace) return null;
    return (
      Math.round((r.trace.weightedSum / r.trace.totalWeight) * 10) / 10
    );
  };
  const readinessBaseExact = exactReady(impact.readiness.baseline);
  const readinessScenExact = exactReady(impact.readiness.scenario);
  const readinessDiff =
    readinessBaseExact != null && readinessScenExact != null
      ? Math.round((readinessScenExact - readinessBaseExact) * 10) / 10
      : impact.readiness.deltaScore;
  const readinessChanged =
    readinessDiff != null && Math.abs(readinessDiff) > 0.05;
  const loadChanged =
    sessionsChanged &&
    (Math.abs(impact.delta.totalLoad) > 0.5 ||
      impact.baseline.totals.sessions !== impact.scenario.totals.sessions ||
      Math.abs(impact.delta.avgWeeklyLoad) > 0.05);
  const formChanged =
    sessionsChanged &&
    (Math.abs(impact.delta.raceCtl ?? 0) > 0.005 ||
      Math.abs(impact.delta.raceTsb ?? 0) > 0.005 ||
      Math.abs(impact.delta.peakCtl ?? 0) > 0.005);
  const forecastChanged =
    sessionsChanged &&
    (Math.abs(impact.forecast.deltaSec ?? 0) >= 1 ||
      Math.abs(
        (impact.forecast.scenario.manualGainPct ?? 0) -
          (impact.forecast.baseline.modelPlanGainPct ?? 0)
      ) > 0.05);
  const planProj = impact.planProjection ?? null;
  const g0Pct =
    exactModelGainPct ?? planProj?.improvementPct ?? null;
  const g0Optimistic = planProj?.optimisticPct ?? null;
  const g0Ceiling = planProj?.ceilingPct ?? null;
  const g0CtlStart = planProj?.ctlStart ?? impact.model.todaysCtl;
  const g0CtlPeak = planProj?.ctlPeak ?? impact.scenario.totals.peakCtl;
  const g0Fraction =
    g0Pct != null ? Math.round((g0Pct / 100) * 10000) / 10000 : null;
  const pathTreeNodes = [
    'scales',
    'plan_weeks',
    'ctl',
    'plan_proj',
    'gain',
    'scenario_time',
    'readiness',
  ];
  const pathSteps = [
    {
      title: 'Факт → скорость и текущий прогноз',
      value: fmtClock(currentSec),
      formula:
        'w = e^(−возраст/τ)·k → t(D) = A·D^k → max(T(D), 42195/(CS×доля)) × (1+penalty)',
      desc:
        `Дистанция ${fmtNum(distanceKm, 1)} км. Композит трёх шкал: ` +
        `${
          impact.speedSource?.weightedSec != null
            ? fmtClock(impact.speedSource.weightedSec)
            : '—'
        }; поправка на выносливость: ` +
        `${
          impact.speedSource?.durabilityFloorSec != null
            ? fmtClock(impact.speedSource.durabilityFloorSec)
            : '—'
        } → итог ${fmtClock(currentSec)}.`,
    },
    {
      title: 'План → нагрузка HRSS',
      value: `${impact.scenario.totals.sessions} трен. · ${fmtNum(
        impact.scenario.totals.totalLoad,
        0
      )} HRSS`,
      formula: 'HRSS = время × интенсивность → сумма по тренировкам плана',
      desc: `Калибровка по факту: лёгкая ${fmtNum(
        impact.model.loadRates.easy,
        0
      )} HRSS/ч, качественная ${fmtNum(
        impact.model.loadRates.tempo,
        0
      )} HRSS/ч. В среднем ${fmtNum(
        impact.scenario.totals.avgWeeklyLoad,
        0
      )} HRSS/нед, пик дня ${fmtNum(impact.scenario.totals.peakDayLoad, 0)}.`,
    },
    {
      title: 'Нагрузка → форма CTL / ATL / TSB',
      value: `CTL ${fmtNum(
        impact.scenario.totals.raceCtl,
        2
      )} · TSB ${fmtNum(impact.scenario.totals.raceTsb, 2)}`,
      formula:
        'CTL += (HRSS − CTL) × (1 − e^(−1/42)) · ATL — то же за 7 дн · TSB = CTL − ATL',
      desc: `Факт сегодня: CTL ${fmtNum(
        impact.model.todaysCtl
      )} · ATL ${fmtNum(impact.model.todaysAtl)} · TSB ${fmtNum(
        impact.model.todaysTsb
      )}. К старту: CTL ${fmtNum(
        impact.scenario.totals.raceCtl,
        2
      )} · ATL ${fmtNum(
        impact.scenario.totals.raceAtl,
        2
      )} · TSB ${fmtNum(impact.scenario.totals.raceTsb, 2)}.`,
    },
    {
      title: 'Форма → проекция плана G₀',
      value: `G₀ = ${g0Pct != null ? `${fmtNum(g0Pct, 2)}%` : '—'}`,
      formula:
        'G₀ = 0,72 × G_опт · G_опт = min(потолок; 0,22·ΔCTL/CTL + 0,008·Q + 0,006·L × тренд)',
      desc: `CTL ${fmtNum(g0CtlStart, 1)} → пик ${fmtNum(
        g0CtlPeak,
        1
      )} · потолок ${g0Ceiling != null ? `${fmtNum(g0Ceiling, 1)}%` : '—'}${
        g0Optimistic != null ? ` · оптимистично ${fmtNum(g0Optimistic, 1)}%` : ''
      } → ожидаемо G₀ ${g0Pct != null ? `${fmtNum(g0Pct, 2)}%` : '—'}. T_план = ${fmtClock(
        currentSec
      )} × (1 − ${
        g0Fraction != null
          ? g0Fraction.toLocaleString('ru-RU', { maximumFractionDigits: 4 })
          : '—'
      }) = ${fmtClock(modelSec)}.`,
    },
    {
      title: 'Правки плана → вклад G',
      value: `G = ${
        exactManualGainPct != null ? `${fmtNum(exactManualGainPct, 2)}%` : '—'
      }`,
      formula: 'G = min(10%, G₀ + ΔV + ΔQ + ΔL)',
      desc: `G₀ плана модели: ${
        exactModelGainPct != null ? `${fmtNum(exactModelGainPct, 2)}%` : '—'
      }. Правки: ΔV ${signed(deltaVolumeKm, 1)} км · ΔQ ${signed(
        deltaQuality,
        0
      )} · ΔL ${signed(
        deltaLongKm,
        1
      )} км. Вклад ограничен потолком 10%.`,
    },
    {
      title: 'Форма → прогноз к старту',
      value: fmtClock(manualSec),
      formula: 'T = T_факт × (1 − G)',
      desc: `T_факт = ${fmtClock(currentSec)}; ${
        gainFraction != null
          ? `${fmtClock(currentSec)} × (1 − ${gainFraction.toLocaleString(
              'ru-RU',
              { maximumFractionDigits: 4 }
            )})`
          : '—'
      } = ${fmtClock(manualSec)}. План модели: ${fmtClock(
        modelSec
      )}; без плана: ${fmtClock(noPlanSec)}; цель: ${fmtClock(
        raceTargetSec
      )}.`,
    },
    {
      title: 'Готовность к старту',
      value: `${
        impact.readiness.scenario?.score ?? '—'
      }/100`,
      formula:
        'Готовность = (30·Длинная + 20·Объём + 10·Регулярность + 40·Цель) / 100',
      desc:
        (impact.readiness.scenario?.trace?.parts ?? [])
          .map(
            (part) =>
              `${part.label}: ${part.weight}% × ${fmtNum(part.score, 0)} = ${fmtNum(
                part.contribution
              )}`
          )
          .join(' · ') +
        (readinessBaseExact != null && readinessScenExact != null
          ? `. План модели ${readinessBaseExact} → сценарий ${readinessScenExact}.`
          : ''),
    },
  ];

  return (
    <div
      className={`impact-pipeline${
        sessionsChanged ? ' is-diff-mode' : ''
      }`}
    >
      <div className="impact-pipeline-head">
        <b>Цепочка расчёта</b>
        <span>
          {sessionsChanged
            ? 'правки относительно плана модели · изменённые шаги подсвечены'
            : 'как факт и план сходятся к времени и готовности · ничего не сохраняется'}
        </span>
        {showPath && (
          <button
            type="button"
            className="impact-path-open"
            onClick={() => {
              setPathStep(0);
              setPathOpen(true);
            }}
          >
            Показать путь числа
          </button>
        )}
      </div>

      <div
        className={`impact-step${
          sessionsChanged ? ' is-unchanged' : ''
        }`}
      >
        <div className="impact-step-head">
          <span className="impact-step-num">1</span>
          <div className="impact-step-name">
            <b>Факт → скорость</b>
            <small>свежесть · шкалы t(D) · критическая скорость и выносливость</small>
          </div>
          {sessionsChanged && (
            <span className="impact-step-diff">факт не меняется</span>
          )}
        </div>
        <div className="impact-metric-grid">
          <MetricCard
            label="Сейчас"
            value={fmtClock(currentSec)}
            note={
              currentSec != null
                ? `${fmtPace(currentSec / distanceKm)}/км · ${fmtNum(
                    distanceKm,
                    1
                  )} км`
                : undefined
            }
          />
          <MetricCard
            label="Композит скорости"
            value={
              impact.speedSource?.weightedSec != null
                ? fmtClock(impact.speedSource.weightedSec)
                : '—'
            }
            note="три шкалы τ до поправки"
          />
          <MetricCard
            label="Выносливость"
            value={
              impact.speedSource?.durabilityFloorSec != null
                ? fmtClock(impact.speedSource.durabilityFloorSec)
                : '—'
            }
            note={
              impact.speedSource?.durability
                ? `CS ${fmtNum(
                    impact.speedSource.durability.csMps,
                    3
                  )} × ${fmtNum(impact.speedSource.durability.value, 3)}`
                : undefined
            }
          />
          <MetricCard
            label="Без плана"
            value={fmtClock(noPlanSec)}
            note={
              noPlanSec != null && currentSec != null
                ? `${fmtForecastDelta(noPlanSec - currentSec)} к сейчас`
                : undefined
            }
          />
        </div>
        <div className="impact-step-formula">
          <code>
            w = e<sup>−возраст/τ</sup> × k → t(D) = A·D<sup>k</sup> → max(T(D),
            42195 / (CS × доля))
          </code>
          <span>
            факт {shortDate(todayIso)}
            {actualWeight ? ` · ${actualWeight.age} дн → ${actualWeight.values}` : ''}
            {planExample && planWeight
              ? ` · план ${shortDate(planExample.date)} · ${planWeight.age} дн → ${planWeight.values}`
              : ''}{' '}
            · без плана {fmtClock(noPlanSec)} → с планом {fmtClock(manualSec)}
          </span>
        </div>
        <div className="impact-step1-charts">
          <div className="impact-step1-chart">
            <div className="impact-chart-legend">
              <span>свежесть: вес результата с возрастом</span>
            </div>
            <FreshnessDecayChart
              actualAge={actualWeight?.age ?? null}
              planAge={planWeight?.age ?? null}
            />
            <div className="impact-chart-caption">
              Старые результаты к старту теряют вес: факт{' '}
              {actualWeight ? `${actualWeight.age} дн → ${actualWeight.values}` : '—'}
              {planWeight
                ? `, будущая качественная ${planWeight.age} дн → ${planWeight.values}`
                : ''}
              . Поэтому без плана {fmtClock(noPlanSec)}, а с планом{' '}
              {fmtClock(manualSec)}.
            </div>
          </div>
          <SpeedScaleChart impact={impact} currentSec={currentSec} />
        </div>
                <details className="impact-step-more">
          <summary>Формулы, исходные данные и параметры расчёта</summary>
          <div className="impact-formula-grid is-three">

<div className="impact-formula-card">
              <span>1 · Свежесть</span>
              <code>
                w = e<sup>−возраст/τ</sup> × k
              </code>
              <small>
                τ = 35 / 90 / 220 дн · k = 0,55–1,0, старт ×1,25
              </small>
              {(actualWeight || (planExample && planWeight)) && (
                <div className="impact-formula-ourdata">
                  {actualWeight && (
                    <div className="impact-ourdata-row is-fact">
                      <span className="impact-ourdata-tag">Факт</span>
                      {shortDate(todayIso)} · {actualWeight.age} дн →{' '}
                      <b>{actualWeight.values}</b>
                    </div>
                  )}
                  {planExample && planWeight && (
                    <div className="impact-ourdata-row is-plan">
                      <span className="impact-ourdata-tag">План</span>
                      {shortDate(planExample.date)} · {planWeight.age} дн →{' '}
                      <b>{planWeight.values}</b>
                    </div>
                  )}
                  <small>вес по τ 35 / 90 / 220</small>
                  <div className="impact-ourdata-effect">
                    <b>Как влияет на время:</b> старые фактические результаты
                    теряют вес к старту
                    {noPlanSec != null && currentSec != null
                      ? ` → без плана ${fmtClock(noPlanSec)} (${fmtForecastDelta(
                          noPlanSec - currentSec
                        )})`
                      : ''}
                    . Свежие тренировки плана держат высокий вес
                    {manualSec != null && currentSec != null
                      ? ` → с планом ${fmtClock(manualSec)} (${fmtForecastDelta(
                          manualSec - currentSec
                        )})`
                      : ''}
                    .
                  </div>
                </div>
              )}
            </div>
            <div className="impact-formula-card">
              <span>2 · Скорость</span>
              <code>
                t(D) = A × D<sup>k</sup>
              </code>
              <small>по лучшим отрезкам и забегам</small>
              <strong>
                D = {fmtNum(distanceKm, 1)} км
                {currentSec != null
                  ? ` · t = ${fmtClock(currentSec)} (${fmtPace(
                      currentSec / distanceKm
                    )}/км)`
                  : ''}
              </strong>
              {impact.speedSource && (
                <div className="impact-formula-ourdata">
                  <div className="impact-ourdata-row">
                    <span className="impact-ourdata-tag">Данные</span>
                    усилий: {impact.speedSource.bestEfforts} · стартов:{' '}
                    {impact.speedSource.races} · цель{' '}
                    {fmtNum(impact.speedSource.compositeTarget, 1)} км
                  </div>
                  {impact.speedSource.examples.length > 0 && (
                    <small>
                      Основа расчёта:{' '}
                      {impact.speedSource.examples
                        .map(
                          (item) =>
                            `${item.race ? 'старт' : 'отрезок'} ${fmtNum(
                              item.distanceKm,
                              1
                            )} км ${fmtClock(item.timeSec)} (${shortDate(
                              item.date
                            )})`
                        )
                        .join(' · ')}
                    </small>
                  )}
                  {impact.speedSource.scales.map((scale) => (
                    <div
                      className="impact-ourdata-row"
                      key={`scale-${scale.tau}`}
                    >
                      <span className="impact-ourdata-tag">
                        τ {scale.tau}
                      </span>
                      A {fmtNum(scale.A, 1)} · k {fmtNum(scale.k, 3)} · вес{' '}
                      {scale.weight != null
                        ? `${Math.round(scale.weight * 100)}%`
                        : '—'}{' '}
                      → <b>{fmtClock(scale.predictedSec)}</b>
                    </div>
                  ))}
                  <small>
                    {impact.speedSource.calibrated
                      ? 'веса шкал откалиброваны по бэктесту'
                      : 'веса шкал стартовые (бэктест ещё копит данные)'}
                  </small>
                  {impact.speedSource.durability &&
                    impact.speedSource.durabilityFloorSec != null && (
                      <div className="impact-ourdata-row">
                        <span className="impact-ourdata-tag">
                          Выносливость
                        </span>
                        CS {fmtNum(impact.speedSource.durability.csMps, 3)}{' '}
                        м/с × доля{' '}
                        {fmtNum(impact.speedSource.durability.value, 3)} → 42195
                        / (
                        {fmtNum(impact.speedSource.durability.csMps, 3)} ×{' '}
                        {fmtNum(impact.speedSource.durability.value, 3)}) ={' '}
                        <b>
                          {fmtClock(
                            impact.speedSource.durabilityFloorSec
                          )}
                        </b>
                        <small>
                          длинных ≥15 км: {impact.speedSource.durability.longRuns}
                        </small>
                      </div>
                    )}
                  {impact.speedSource.csAnchors.length > 0 && (
                    <small>
                      Якоря CS (D = D′ + CS × T):{' '}
                      {impact.speedSource.csAnchors
                        .map(
                          (anchor) =>
                            `${fmtNum(anchor.target, 1)} км ${fmtClock(
                              anchor.timeSec
                            )}`
                        )
                        .join(' · ')}
                      {impact.speedSource.dPrimeM != null
                        ? ` · D′ ${impact.speedSource.dPrimeM} м`
                        : ''}
                      {impact.speedSource.durability
                        ? ` · CS ${fmtNum(
                            impact.speedSource.durability.csMps,
                            3
                          )} м/с`
                        : ''}
                    </small>
                  )}
                  <div className="impact-ourdata-effect">
                    <b>Как получилось t:</b> A и k подобраны по{' '}
                    {impact.speedSource.bestEfforts} усилиям и{' '}
                    {impact.speedSource.races} стартам; взвешенно по τ:{' '}
                    {impact.speedSource.weightedSec != null
                      ? fmtClock(impact.speedSource.weightedSec)
                      : '—'}{' '}
                    на {fmtNum(distanceKm, 1)} км
                    {impact.speedSource.durabilityFloorSec != null &&
                    impact.speedSource.weightedSec != null &&
                    impact.speedSource.durabilityFloorSec >
                      impact.speedSource.weightedSec + 1
                      ? ` → поправка на выносливость поднимает до ${fmtClock(
                          impact.speedSource.predictedSec
                        )}.`
                      : `${
                          impact.speedSource.penaltyPct > 0
                            ? ` · штраф ${fmtNum(
                                impact.speedSource.penaltyPct,
                                1
                              )}%`
                            : ''
                        } → итог ${fmtClock(
                          impact.speedSource.predictedSec
                        )}.`}
                  </div>
                </div>
              )}
            </div>
            <div className="impact-formula-card is-main">
              <span>3 · Текущий t(D)</span>
              <code>
                t = max(T(D), 42195 / (CS × доля)) × (1 + penalty)
              </code>
              <small>
                композит трёх шкал, затем поправка на выносливость и штраф
                формы
              </small>
              <strong>
                max({impact.speedSource?.weightedSec != null
                  ? fmtClock(impact.speedSource.weightedSec)
                  : '—'}
                ;{' '}
                {impact.speedSource?.durabilityFloorSec != null
                  ? fmtClock(impact.speedSource.durabilityFloorSec)
                  : '—'}
                ) × (1 +{' '}
                {fmtNum(impact.speedSource?.penaltyPct ?? 0, 1)}%) ={' '}
                <span className="scenario-goal-delta">
                  {fmtClock(currentSec)}
                </span>
              </strong>
            </div>
        </div>
        <div className="impact-step-formula">
          <code>
            Без плана: форма по факту, но без будущих тренировок
          </code>
          <span>
            к дате старта старые усилия теряют вес: {fmtClock(currentSec)} →{' '}
            {fmtClock(noPlanSec)}
            {currentSec != null && noPlanSec != null
              ? ` (${fmtForecastDelta(noPlanSec - currentSec)})`
              : ''}
          </span>
          </div>
        </details>
      </div>

      <div className="impact-connector" aria-hidden="true" />

      <div
        className={`impact-step${
          sessionsChanged
            ? loadChanged
              ? ' is-changed'
              : ' is-unchanged'
            : ''
        }`}
      >
        <div className="impact-step-head">
          <span className="impact-step-num">2</span>
          <div className="impact-step-name">
            <b>План → нагрузка</b>
            <small>HRSS по каждой тренировке плана</small>
          </div>
          {sessionsChanged && (
            <span
              className={`impact-step-diff${loadChanged ? ' is-on' : ''}`}
            >
              {loadChanged
                ? `Δ HRSS ${signed(impact.delta.totalLoad, 0)} · ${impact.scenario.totals.sessions} трен.`
                : 'без изменений'}
            </span>
          )}
        </div>
        <div className="impact-metric-grid">
          <MetricCard
            label="Тренировок"
            value={String(impact.scenario.totals.sessions)}
            note={
              impact.baseline.totals.sessions !==
              impact.scenario.totals.sessions
                ? `было ${impact.baseline.totals.sessions}`
                : undefined
            }
          />
          <MetricCard
            label="Суммарная нагрузка"
            value={fmtNum(impact.scenario.totals.totalLoad, 0)}
            delta={impact.delta.totalLoad}
            digits={0}
          />
          <MetricCard
            label="В среднем за неделю"
            value={`${fmtNum(impact.scenario.totals.avgWeeklyLoad, 0)}/нед`}
            delta={impact.delta.avgWeeklyLoad}
            digits={1}
          />
          <MetricCard
            label="Пик дня"
            value={fmtNum(impact.scenario.totals.peakDayLoad, 0)}
          />
        </div>
        <div className="impact-step-formula">
          <code>HRSS = время × интенсивность</code>
          <span>
            по факту: лёгкая {fmtNum(impact.model.loadRates.easy, 0)} HRSS/ч ·
            качественная {fmtNum(impact.model.loadRates.tempo, 0)} HRSS/ч →{' '}
            план: {impact.scenario.totals.sessions} тренировок ·{' '}
            {fmtNum(impact.scenario.totals.totalLoad, 0)} HRSS
          </span>
        </div>
        <WeeklyLoadBars impact={impact} todayIso={todayIso} />
      </div>

      <div className="impact-connector" aria-hidden="true" />

      <div
        className={`impact-step${
          sessionsChanged
            ? formChanged
              ? ' is-changed'
              : ' is-unchanged'
            : ''
        }`}
      >
        <div className="impact-step-head">
          <span className="impact-step-num">3</span>
          <div className="impact-step-name">
            <b>Нагрузка → форма</b>
            <small>CTL · ATL · TSB — запас, усталость и свежесть</small>
          </div>
          {sessionsChanged && (
            <span
              className={`impact-step-diff${formChanged ? ' is-on' : ''}`}
            >
              {formChanged
                ? `Δ CTL ${signed(impact.delta.raceCtl, 2)} · Δ TSB ${signed(
                    impact.delta.raceTsb,
                    2
                  )}`
                : 'без изменений'}
            </span>
          )}
        </div>
        <div className="impact-metric-grid is-three">
          <div className="impact-metric">
            <span>Сегодня</span>
            <div>
              <strong>CTL {fmtNum(impact.model.todaysCtl)}</strong>
            </div>
            <small>
              ATL {fmtNum(impact.model.todaysAtl)} · TSB{' '}
              {fmtNum(impact.model.todaysTsb)}
            </small>
          </div>
          <div className="impact-metric">
            <span>К старту</span>
            <div>
              <strong>CTL {fmtNum(impact.scenario.totals.raceCtl, 2)}</strong>
              <DeltaBadge value={impact.delta.raceCtl} digits={2} />
            </div>
            <small>
              TSB {fmtNum(impact.scenario.totals.raceTsb, 2)}{' '}
              <DeltaBadge value={impact.delta.raceTsb} digits={2} />
            </small>
          </div>
          <div className="impact-metric">
            <span>Пик CTL</span>
            <div>
              <strong>{fmtNum(impact.scenario.totals.peakCtl, 2)}</strong>
              <DeltaBadge value={impact.delta.peakCtl} digits={2} />
            </div>
          </div>
        </div>
        <div className="impact-step-formula">
          <code>
            CTL = CTL + (HRSS − CTL) × (1 − e<sup>−1/42</sup>) · ATL — то же
            за 7 дн
          </code>
          <span>
            факт сегодня: CTL {fmtNum(impact.model.todaysCtl)} · ATL{' '}
            {fmtNum(impact.model.todaysAtl)} → к старту: CTL{' '}
            {impact.scenario.totals.raceCtl != null
              ? fmtNum(impact.scenario.totals.raceCtl, 2)
              : '—'}{' '}
            · ATL{' '}
            {impact.scenario.totals.raceAtl != null
              ? fmtNum(impact.scenario.totals.raceAtl, 2)
              : '—'}{' '}
            · TSB{' '}
            {impact.scenario.totals.raceTsb != null
              ? fmtNum(impact.scenario.totals.raceTsb, 2)
              : '—'}
          </span>
        </div>
        <LineChart
          data={chartData}
          today={todayIso}
          raceDate={impact.race.date}
          changedDate={changedDate}
        />
      </div>

      <div className="impact-connector" aria-hidden="true" />

      <div
        className={`impact-step${sessionsChanged ? ' is-unchanged' : ''}`}
      >
        <div className="impact-step-head">
          <span className="impact-step-num">4</span>
          <div className="impact-step-name">
            <b>Форма → проекция плана G₀</b>
            <small>потолок по объёму и CTL · качество и длинные · ~75% выполнения</small>
          </div>
          {sessionsChanged && (
            <span className="impact-step-diff">G₀ плана модели</span>
          )}
        </div>
        <div className="impact-metric-grid is-three">
          <MetricCard
            label="Потолок прироста"
            value={
              g0Ceiling != null ? `${fmtNum(g0Ceiling, 1)}%` : '—'
            }
            note="по текущему объёму и CTL"
          />
          <MetricCard
            label="Оптимистично"
            value={
              g0Optimistic != null ? `+${fmtNum(g0Optimistic, 1)}%` : '—'
            }
            note="при 100% выполнении плана"
          />
          <MetricCard
            label="Ожидаемо G₀"
            value={g0Pct != null ? `${fmtNum(g0Pct, 2)}%` : '—'}
            note="к прогнозу плана модели"
          />
        </div>
        <PlanGainChart
          ceilingPct={g0Ceiling}
          optimisticPct={g0Optimistic}
          expectedPct={g0Pct}
          currentSec={currentSec}
          modelSec={modelSec}
          g0Fraction={g0Fraction}
        />
        <div className="impact-step-formula">
          <code>
            G₀ = 0,72 × G_опт · G_опт = min(потолок; 0,22·ΔCTL/CTL +
            0,008·Q + 0,006·L × тренд)
          </code>
          <span>
            CTL {fmtNum(g0CtlStart, 1)} → пик {fmtNum(g0CtlPeak, 1)} · потолок{' '}
            {g0Ceiling != null ? `${fmtNum(g0Ceiling, 1)}%` : '—'}
            {g0Optimistic != null
              ? ` · оптимистично ${fmtNum(g0Optimistic, 1)}%`
              : ''}{' '}
            → ожидаемо {g0Pct != null ? `${fmtNum(g0Pct, 2)}%` : '—'} ·
            T_план = {fmtClock(currentSec)} × (1 −{' '}
            {g0Fraction != null
              ? g0Fraction.toLocaleString('ru-RU', {
                  maximumFractionDigits: 4,
                })
              : '—'}
            ) = {fmtClock(modelSec)}
          </span>
        </div>
      </div>

      <div className="impact-connector" aria-hidden="true" />

      <div
        className={`impact-step${
          sessionsChanged
            ? forecastChanged
              ? ' is-changed'
              : ' is-unchanged'
            : ''
        }`}
      >
        <div className="impact-step-head">
          <span className="impact-step-num">5</span>
          <div className="impact-step-name">
            <b>Правки плана → G → прогноз</b>
            <small>G = min(10%, G₀ + ΔV + ΔQ + ΔL) · T = T_факт × (1 − G)</small>
          </div>
          {sessionsChanged && (
            <span
              className={`impact-step-diff${forecastChanged ? ' is-on' : ''}`}
            >
              {forecastChanged
                ? `Δ T ${
                    impact.forecast.deltaSec != null
                      ? fmtForecastDelta(impact.forecast.deltaSec)
                      : '0'
                  }`
                : 'время не изменилось'}
            </span>
          )}
        </div>
        <div className="impact-time-trace">
          <div className="impact-time-trace-head">
            <b>
              Как получилось{' '}
              {manualSec != null ? fmtClock(manualSec) : '—'}
            </b>
            <span>расчёт по шагам · факт + план</span>
          </div>
          <div className="impact-time-step">
            <span className="impact-time-num">1</span>
            <div className="impact-time-copy">
              <b>Факт на сегодня</b>
              <small>
                текущая форма
                {currentSec != null
                  ? `: ${fmtPace(currentSec / distanceKm)}/км × ${fmtNum(
                      distanceKm,
                      1
                    )} км`
                  : ''}
              </small>
            </div>
            <strong>{fmtClock(currentSec)}</strong>
          </div>
          <div className="impact-time-step">
            <span className="impact-time-num">2</span>
            <div className="impact-time-copy">
              <b>Вклад плана с правками</b>
              <small>
                G = min(10%, G₀{' '}
                {exactModelGainPct != null
                  ? `${fmtNum(exactModelGainPct, 2)}%`
                  : '—'}{' '}
                + поправки) ={' '}
                {exactManualGainPct != null
                  ? `${fmtNum(exactManualGainPct, 2)}%`
                  : '—'}{' '}
                · G₀ — план модели: объём и CTL, качество, длинные при ~75%
                выполнении
              </small>
              <small>
                поправки за правки плана: ΔV {signed(deltaVolumeKm, 1)} км ·
                ΔQ {signed(deltaQuality, 0)} · ΔL{' '}
                {signed(deltaLongKm, 1)} км
              </small>
            </div>
            <strong>
              {currentSec != null && manualSec != null
                ? `−${fmtClock(Math.max(0, currentSec - manualSec))}`
                : '—'}
              {exactManualGainPct != null && (
                <em>−{fmtNum(exactManualGainPct, 2)}%</em>
              )}
            </strong>
          </div>
          <div className="impact-time-step is-main">
            <span className="impact-time-num">3</span>
            <div className="impact-time-copy">
              <b>Прогноз = факт × (1 − вклад плана)</b>
              <small>
                {currentSec != null && gainFraction != null
                  ? `${fmtClock(currentSec)} × (1 − ${gainFraction.toLocaleString(
                      'ru-RU',
                      { maximumFractionDigits: 4 }
                    )}) = ${fmtClock(manualSec)}`
                  : '—'}
              </small>
              <small>
                {scenarioVsModelSec != null
                  ? Math.round(scenarioVsModelSec) === 0
                    ? 'правки плана не меняют время относительно плана модели'
                    : `${fmtForecastDelta(
                        scenarioVsModelSec
                      )} к плану модели`
                  : ''}
              </small>
            </div>
            <strong>{fmtClock(manualSec)}</strong>
          </div>
          {raceTargetSec != null && (
            <div className="impact-time-step">
              <span className="impact-time-num">4</span>
              <div className="impact-time-copy">
                <b>Цель</b>
                <small>
                  {goalDeltaSec != null && goalDeltaSec > 0
                    ? `до цели не хватает ${fmtForecastDelta(goalDeltaSec)}`
                    : goalDeltaSec != null && goalDeltaSec < 0
                      ? `быстрее цели на ${fmtForecastDelta(-goalDeltaSec)}`
                      : 'цель достигнута'}
                </small>
              </div>
              <strong>
                {fmtClock(raceTargetSec)}
                {goalDeltaSec != null && (
                  <em>{fmtForecastDelta(goalDeltaSec)}</em>
                )}
              </strong>
            </div>
          )}
        </div>
        <ForecastBars impact={impact} />
      </div>

      <div className="impact-connector" aria-hidden="true" />

      <div
        className={`impact-step${
          sessionsChanged
            ? readinessChanged
              ? ' is-changed'
              : ' is-unchanged'
            : ''
        }`}
      >
        <div className="impact-step-head">
          <span className="impact-step-num">6</span>
          <div className="impact-step-name">
            <b>Готовность к старту</b>
            <small>длинная · объём · регулярность · цель</small>
          </div>
          {sessionsChanged && (
            <span
              className={`impact-step-diff${readinessChanged ? ' is-on' : ''}`}
            >
              {readinessChanged
                ? `Δ готовность ${
                    readinessDiff != null ? signed(readinessDiff, 1) : ''
                  }`
                : 'без изменений'}
            </span>
          )}
        </div>
        <ReadinessCompare impact={impact} />
      </div>
      {showPath && pathOpen && (
        <div
          className="impact-path-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Путь расчёта числа"
          onClick={() => setPathOpen(false)}
        >
          <div
            className="impact-path-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="impact-path-head">
              <span>
                Шаг {pathStep + 1} / {pathSteps.length}
              </span>
              <b>{pathSteps[pathStep].title}</b>
              <button
                type="button"
                className="impact-path-close"
                aria-label="Закрыть"
                onClick={() => setPathOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="impact-path-value">
              {pathSteps[pathStep].value}
            </div>
            <div className="impact-path-formula">
              {pathSteps[pathStep].formula}
            </div>
            <p className="impact-path-desc">{pathSteps[pathStep].desc}</p>
            <div className="impact-path-dots" aria-hidden="true">
              {pathSteps.map((item, index) => (
                <button
                  key={item.title}
                  type="button"
                  className={index === pathStep ? 'is-active' : undefined}
                  onClick={() => setPathStep(index)}
                  aria-label={`Шаг ${index + 1}`}
                />
              ))}
            </div>
            <div className="impact-path-actions">
              <button
                type="button"
                disabled={pathStep === 0}
                onClick={() => setPathStep((step) => Math.max(0, step - 1))}
              >
                ← Назад
              </button>
              <button
                type="button"
                className="is-main"
                disabled={pathStep >= pathSteps.length - 1}
                onClick={() =>
                  setPathStep((step) => Math.min(pathSteps.length - 1, step + 1))
                }
              >
                Далее →
              </button>
              <a
                className="impact-path-tree-link"
                href={`#/training?tab=stats&section=tree&node=${pathTreeNodes[pathStep]}`}
                title="Открыть этот шаг в дереве показателей"
              >
                В дереве →
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
