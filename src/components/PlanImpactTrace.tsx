// src/components/PlanImpactTrace.tsx
//
// Визуальная цепочка расчёта: тренировки плана → HRSS/нагрузка →
// CTL/ATL/TSB → прогноз к старту → готовность. Показывает «было» (план
// модели) и «стало» (сценарий) на одних осях.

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
}: {
  impact: PlanImpactResponse | null;
}) {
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

  return (
    <div className="impact-pipeline">
      <div className="impact-pipeline-head">
        <b>Цепочка расчёта</b>
        <span>как правка меняет форму и прогноз · ничего не сохраняется</span>
      </div>

      <div className="impact-step">
        <div className="impact-step-head">
          <span className="impact-step-num">1</span>
          <div className="impact-step-name">
            <b>Тренировки → нагрузка</b>
            <small>HRSS по каждой тренировке</small>
          </div>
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

      <div className="impact-step">
        <div className="impact-step-head">
          <span className="impact-step-num">2</span>
          <div className="impact-step-name">
            <b>Нагрузка → форма</b>
            <small>CTL · ATL · TSB — запас, усталость и свежесть</small>
          </div>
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

      <div className="impact-step">
        <div className="impact-step-head">
          <span className="impact-step-num">3</span>
          <div className="impact-step-name">
            <b>Готовность к старту</b>
            <small>прогноз, объём, регулярность и цель</small>
          </div>
        </div>
        <ReadinessCompare impact={impact} />
      </div>

      <div className="impact-connector" aria-hidden="true" />

      <div className="impact-step">
        <div className="impact-step-head">
          <span className="impact-step-num">4</span>
          <div className="impact-step-name">
            <b>Форма → прогноз к старту</b>
            <small>из свежих пробежек и выносливости</small>
          </div>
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
          <div className="impact-time-step is-muted">
            <span className="impact-time-num">2</span>
            <div className="impact-time-copy">
              <b>Без плана к старту</b>
              <small>
                если не тренироваться, старые результаты стареют
                {currentSec != null && noPlanSec != null
                  ? `: ${fmtForecastDelta(noPlanSec - currentSec)}`
                  : ''}
              </small>
            </div>
            <strong>{fmtClock(noPlanSec)}</strong>
          </div>
          <div className="impact-time-step">
            <span className="impact-time-num">3</span>
            <div className="impact-time-copy">
              <b>Вклад плана в ускорение</b>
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
            <span className="impact-time-num">4</span>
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
              <span className="impact-time-num">5</span>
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
        <div className="impact-formula-board">
          <div className="impact-formula-board-head">
            <b>Формула прогноза</b>
            <span>как форма превращается во время · значения на текущий расчёт</span>
          </div>
          <div className="impact-formula-grid">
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
            <div className="impact-formula-card">
              <span>3 · Прогноз</span>
              <code>
                T(D) = Σ w<sub>τ</sub>t<sub>τ</sub>(D) / Σ w<sub>τ</sub>
              </code>
              <small>+ поправка на выносливость (длинные)</small>
              <strong>
                T({fmtNum(distanceKm, 1)}) ={' '}
                {manualSec != null ? fmtClock(manualSec) : '—'}
                {noPlanSec != null
                  ? ` · без плана ${fmtClock(noPlanSec)}`
                  : ''}
                {raceTargetSec != null
                  ? ` · цель ${fmtClock(raceTargetSec)}`
                  : ''}
              </strong>
            </div>
            <div className="impact-formula-card is-main">
              <span>4 · Вклад плана</span>
              <code>
                T = T<sub>сейчас</sub> × (1 − G)
              </code>
              <code>
                G = min(10%, G<sub>0</sub> + ΔV + ΔQ + ΔL)
              </code>
              <small>
                G<sub>0</sub> — план модели · ΔV объём · ΔQ качество · ΔL
                длинные
              </small>
              <strong>
                G<sub>0</sub> ={' '}
                {exactModelGainPct != null
                  ? `${fmtNum(exactModelGainPct, 2)}%`
                  : '—'}{' '}
                · ΔV = {signed(deltaVolumeKm, 1)} км · ΔQ ={' '}
                {signed(deltaQuality, 0)} · ΔL = {signed(deltaLongKm, 1)} км
              </strong>
              <strong className="is-main-value">
                G ={' '}
                {exactManualGainPct != null
                  ? `min(10%, ${fmtNum(exactManualGainPct, 2)}%) = ${fmtNum(
                      exactManualGainPct,
                      2
                    )}%`
                  : '—'}
              </strong>
              {currentSec != null && manualSec != null && gainFraction != null && (
                <strong>
                  T = {fmtClock(currentSec)} × (1 −{' '}
                  {gainFraction.toLocaleString('ru-RU', {
                    maximumFractionDigits: 4,
                  })}
                  ) = {fmtClock(manualSec)}
                </strong>
              )}
            </div>
          </div>
          <div className="impact-freshness-block">
            <FreshnessDecayChart
              actualAge={actualWeight?.age ?? null}
              planAge={planWeight?.age ?? null}
            />
          </div>
          <div className="impact-formula-note">
            <code>
              CTL = EMA(HRSS, 42 дн) · ATL = EMA(HRSS, 7 дн) · TSB = CTL − ATL
            </code>
            <span className="impact-formula-note-values">
              сейчас: {fmtNum(impact.model.todaysCtl)} −{' '}
              {fmtNum(impact.model.todaysAtl)} ={' '}
              {signed(impact.model.todaysTsb, 1)}
              {impact.scenario.totals.raceCtl != null &&
              impact.scenario.totals.raceTsb != null
                ? ` · к старту: ${fmtNum(
                    impact.scenario.totals.raceCtl,
                    2
                  )} − ${fmtNum(
                    impact.scenario.totals.raceAtl,
                    2
                  )} = ${fmtNum(impact.scenario.totals.raceTsb, 2)}`
                : ''}
            </span>
            <span>
              это нагрузка и свежесть, а не время: CTL/ATL/TSB показывают,
              выдержите ли вы объём.
            </span>
          </div>
        </div>
        <ForecastBars impact={impact} />
        <div className="scenario-forecasts impact-forecasts">
          <div>
            <span>Сейчас</span>
            <b>
              {impact.forecast.baseline.currentSec != null
                ? fmtTarget(impact.forecast.baseline.currentSec)
                : '—'}
            </b>
            <em>по факту</em>
          </div>
          <div>
            <span>Без плана</span>
            <b>
              {impact.forecast.scenario.noPlanSec != null
                ? fmtTarget(impact.forecast.scenario.noPlanSec)
                : '—'}
            </b>
            <em>
              {impact.forecast.scenario.noPlanSec != null &&
              impact.forecast.baseline.currentSec != null
                ? `${fmtForecastDelta(
                    impact.forecast.scenario.noPlanSec -
                      impact.forecast.baseline.currentSec
                  )} к сегодня`
                : 'на дату старта'}
            </em>
          </div>
          <div>
            <span>План модели</span>
            <b>
              {impact.forecast.baseline.modelPlanSec != null
                ? fmtTarget(impact.forecast.baseline.modelPlanSec)
                : '—'}
            </b>
            <em>
              {impact.forecast.baseline.modelPlanSec != null &&
              impact.forecast.scenario.noPlanSec != null
                ? `${fmtForecastDelta(
                    impact.forecast.baseline.modelPlanSec -
                      impact.forecast.scenario.noPlanSec
                  )} к «без плана»`
                : 'на дату старта'}
            </em>
            {impact.forecast.baseline.modelPlanSec != null &&
              impact.forecast.baseline.currentSec != null && (
                <small>
                  {fmtForecastDelta(
                    impact.forecast.baseline.modelPlanSec -
                      impact.forecast.baseline.currentSec
                  )}{' '}
                  к сегодня
                </small>
              )}
            {impact.forecast.baseline.modelPlanGainPct != null && (
              <small>
                проекция +{fmtNum(impact.forecast.baseline.modelPlanGainPct)}%
              </small>
            )}
          </div>
          <div className="is-main">
            <span>Сценарий</span>
            <b>
              {impact.forecast.scenario.manualSec != null
                ? fmtTarget(impact.forecast.scenario.manualSec)
                : '—'}
            </b>
            <em>
              {impact.forecast.deltaSec != null
                ? Math.round(impact.forecast.deltaSec) === 0
                  ? 'без изменений к плану модели'
                  : `${fmtForecastDelta(impact.forecast.deltaSec)} к плану модели`
                : '—'}
            </em>
            {impact.forecast.scenario.manualSec != null &&
              impact.forecast.baseline.currentSec != null && (
                <small>
                  {fmtForecastDelta(
                    impact.forecast.scenario.manualSec -
                      impact.forecast.baseline.currentSec
                  )}{' '}
                  к сегодня
                </small>
              )}
            {impact.forecast.scenario.manualGainPct != null && (
              <small>
                проекция +{fmtNum(impact.forecast.scenario.manualGainPct)}%
              </small>
            )}
            {impact.forecast.scenario.manualSec != null &&
              impact.race.targetTimeSec != null && (
                <small className="scenario-goal-delta">
                  к цели{' '}
                  {fmtForecastDelta(
                    impact.forecast.scenario.manualSec - impact.race.targetTimeSec
                  )}
                </small>
              )}
          </div>
        </div>
      </div>


    </div>
  );
}
