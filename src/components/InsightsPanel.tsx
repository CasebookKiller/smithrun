// src/components/InsightsPanel.tsx
//
// Волна A: Marathon Shape, Effective VO2max / VDOT, тренировочный статус
// и готовность, сравнение сезонов. Все расчёты — локально в СмитРан.

import { useEffect, useState } from 'react';

import {
  api,
  type DistributionBuckets,
  type DurabilityData,
  type EffectiveVdotData,
  type InsightConfidence,
  type MarathonShapeData,
  type SeasonComparisonData,
  type TrainingDistributionData,
  type TrainingStatusData,
  type VdotPaceRange,
} from '../api';
import LogoSpinner from './LogoSpinner';
import { learnPath } from '../lib/router';
import { fmtShort } from '../lib/format';

function fmtPace(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const total = Math.max(0, Math.round(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function fmtTime(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

function fmtDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function toneClass(tone: string): string {
  if (tone === 'good') return 'is-good';
  if (tone === 'warn') return 'is-warn';
  if (tone === 'bad') return 'is-bad';
  return 'is-neutral';
}

function signed(value: number, digits = 0): string {
  const text = Math.abs(value).toFixed(digits).replace('.', ',');
  if (Math.abs(value) < 0.05) return '0';
  return `${value > 0 ? '+' : '−'}${text}`;
}

function pct(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${Math.round(value * 100)}%`;
}

function confidenceLabel(level: InsightConfidence['confidence']): string {
  if (level === 'high') return 'высокая уверенность';
  if (level === 'medium') return 'средняя уверенность';
  return 'низкая уверенность';
}

function ConfidenceBadge({
  level,
  limitations,
}: {
  level: InsightConfidence['confidence'];
  limitations?: string[];
}) {
  return (
    <span
      className={`insights-confidence is-${level}`}
      title={
        limitations && limitations.length > 0
          ? limitations.join('; ')
          : 'Надёжность исходных данных'
      }
    >
      {confidenceLabel(level)}
    </span>
  );
}

function scoreColor(score: number, alpha = 1): string {
  const s = Math.max(0, Math.min(100, Number.isFinite(score) ? score : 0));
  const red = [255, 92, 92];
  const yellow = [241, 198, 117];
  const green = [74, 222, 128];
  const [from, to, t] =
    s <= 50 ? [red, yellow, s / 50] : [yellow, green, (s - 50) / 50];
  const ch = (index: number) =>
    Math.round(from[index] + (to[index] - from[index]) * t);
  return `rgba(${ch(0)}, ${ch(1)}, ${ch(2)}, ${alpha})`;
}

function IntensityStack({
  label,
  buckets,
}: {
  label: string;
  buckets: DistributionBuckets;
}) {
  if (!buckets.available || !(buckets.totalSec > 0)) return null;
  const easy = Math.max(0, buckets.easyShare ?? 0) * 100;
  const moderate = Math.max(0, buckets.moderateShare ?? 0) * 100;
  const hard = Math.max(0, buckets.hardShare ?? 0) * 100;
  return (
    <div className="insights-intensity-row">
      <span className="insights-intensity-label">{label}</span>
      <div
        className="insights-intensity-track"
        title={`${label}: лёгкая ${Math.round(easy)}%, средняя ${Math.round(moderate)}%, тяжёлая ${Math.round(hard)}%`}
      >
        <span className="is-easy" style={{ width: `${easy}%` }} />
        <span className="is-moderate" style={{ width: `${moderate}%` }} />
        <span className="is-hard" style={{ width: `${hard}%` }} />
      </div>
      <b className="insights-intensity-pct">
        {Math.round(easy)} / {Math.round(moderate)} / {Math.round(hard)}
      </b>
    </div>
  );
}

function IntensityWeeklyChart({
  groups,
}: {
  groups: TrainingDistributionData['groups'];
}) {
  const visible = groups.filter((group) => group.totalSec > 0);
  if (visible.length === 0) return null;
  const W = 600;
  const H = 116;
  const padX = 6;
  const padTop = 8;
  const padBottom = 18;
  const plotH = H - padTop - padBottom;
  const n = visible.length;
  const colW = Math.min(34, Math.max(4, (W - 2 * padX) / n - 4));
  const step = n === 1 ? 0 : (W - 2 * padX - colW) / (n - 1);
  const at = (fraction: number) => {
    const index = Math.min(
      n - 1,
      Math.max(0, Math.round(fraction * (n - 1)))
    );
    return fmtShort(visible[index].from);
  };
  return (
    <div className="insights-intensity-weeks">
      <div className="insights-chart-caption">
        По неделям · доля лёгкой / средней / тяжёлой
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="insights-week-svg"
        role="img"
        aria-label="Распределение интенсивности по неделям"
      >
        {[0.5, 1].map((ratio) => (
          <line
            key={ratio}
            x1={padX}
            x2={W - padX}
            y1={padTop + plotH * (1 - ratio)}
            y2={padTop + plotH * (1 - ratio)}
            stroke="rgba(255,255,255,0.07)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {visible.map((group, index) => {
          const x = n === 1 ? W / 2 - colW / 2 : padX + index * step;
          const easy = Math.max(0, group.easyShare ?? 0) * plotH;
          const moderate = Math.max(0, group.moderateShare ?? 0) * plotH;
          const hard = Math.max(0, group.hardShare ?? 0) * plotH;
          const base = H - padBottom;
          return (
            <g key={group.key}>
              <title>
                {fmtShort(group.from)}–{fmtShort(group.to)}: лёгкая{' '}
                {Math.round((group.easyShare ?? 0) * 100)}%, средняя{' '}
                {Math.round((group.moderateShare ?? 0) * 100)}%, тяжёлая{' '}
                {Math.round((group.hardShare ?? 0) * 100)}% · пробежек{' '}
                {group.runs}
              </title>
              <rect
                x={x}
                y={base - easy}
                width={colW}
                height={Math.max(0, easy)}
                fill="#8fdc9f"
              />
              <rect
                x={x}
                y={base - easy - moderate}
                width={colW}
                height={Math.max(0, moderate)}
                fill="#e8a838"
              />
              <rect
                x={x}
                y={base - easy - moderate - hard}
                width={colW}
                height={Math.max(0, hard)}
                fill="#ff8f8f"
              />
            </g>
          );
        })}
      </svg>
      <div className="fitness-chart-dates">
        <span>{at(0)}</span>
        <span>{at(0.5)}</span>
        <span>{at(1)}</span>
      </div>
    </div>
  );
}

function DurabilityChart({ runs }: { runs: DurabilityData['runs'] }) {
  const points = [...runs]
    .filter((run) => run.score != null)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (points.length === 0) return null;
  const W = 600;
  const H = 142;
  const padLeft = 28;
  const padRight = 10;
  const padTop = 8;
  const padBottom = 18;
  const plotW = W - padLeft - padRight;
  const plotH = H - padTop - padBottom;
  const n = points.length;
  const x = (index: number) =>
    padLeft + (n === 1 ? plotW / 2 : (index / (n - 1)) * plotW);
  const y = (score: number) => padTop + (1 - score / 100) * plotH;
  const line = points
    .map((run, index) => `${x(index).toFixed(1)},${y(run.score as number).toFixed(1)}`)
    .join(' ');
  const dates = [0, Math.round((n - 1) / 2), n - 1];
  return (
    <div className="insights-durability-chart">
      <div className="insights-chart-caption">Балл устойчивости по длинным</div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="insights-durability-svg"
        role="img"
        aria-label="График балла устойчивости длинных пробежек"
      >
        {[25, 50, 75].map((value) => (
          <g key={value}>
            <line
              x1={padLeft}
              x2={W - padRight}
              y1={y(value)}
              y2={y(value)}
              stroke="rgba(255,255,255,0.07)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={padLeft - 6}
              y={y(value) + 3}
              textAnchor="end"
              className="insights-chart-axis"
            >
              {value}
            </text>
          </g>
        ))}
        <line
          x1={padLeft}
          x2={W - padRight}
          y1={y(0)}
          y2={y(0)}
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={line}
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.4"
          vectorEffect="non-scaling-stroke"
        />
        {points.map((run, index) => {
          const score = run.score as number;
          return (
            <circle
              key={run.trackId}
              cx={x(index)}
              cy={y(score)}
              r="3.4"
              fill={scoreColor(score)}
              stroke="#12161f"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            >
              <title>
                {fmtDate(run.date)} · {run.distanceKm.toFixed(1)} км · балл{' '}
                {score}
                {run.decouplingPct != null
                  ? ` · дрейф ${run.decouplingPct.toFixed(1)}%`
                  : ''}
                {run.fadePct != null
                  ? ` · просадка ${run.fadePct.toFixed(1)}%`
                  : ''}
              </title>
            </circle>
          );
        })}
      </svg>
      <div className="fitness-chart-dates">
        {dates.map((index) => (
          <span key={`${index}-${points[index].trackId}`}>
            {fmtShort(points[index].date)}
          </span>
        ))}
      </div>
    </div>
  );
}

// Универсальная шкала VDOT: 20 — старт (красный), ~50 — середина (жёлтый),
// 85 — мировой уровень (зелёный). Так шкала не «упирается» в потолок у профи.
function vdotColor(vdot: number): string {
  const score = ((vdot - 20) / (85 - 20)) * 100;
  return scoreColor(Math.max(0, Math.min(100, score)));
}

const VDOT_ZONE_COLORS: Record<string, string> = {
  easy: '#7fb3ff',
  marathon: '#5fd3a6',
  threshold: '#f1c675',
  interval: '#ff9f6b',
  repetition: '#ff7a7a',
};

function VdotPaceBars({
  paces,
}: {
  paces: Record<
    'easy' | 'marathon' | 'threshold' | 'interval' | 'repetition',
    VdotPaceRange
  >;
}) {
  const keys = [
    'easy',
    'marathon',
    'threshold',
    'interval',
    'repetition',
  ] as const;
  const available = keys
    .map((key) => ({ key, pace: paces[key] }))
    .filter((item) => Boolean(item.pace));
  if (available.length === 0) return null;
  const minSec = Math.min(
    ...available.map((item) => item.pace.minSecPerKm)
  );
  const maxSec = Math.max(
    ...available.map((item) => item.pace.maxSecPerKm)
  );
  const pad = Math.max(10, (maxSec - minSec) * 0.08);
  const scaleMin = minSec - pad;
  const scaleMax = maxSec + pad;
  const span = Math.max(1, scaleMax - scaleMin);
  return (
    <div className="insights-vdot-chart">
      {available.map(({ key, pace }) => {
        const left = ((pace.minSecPerKm - scaleMin) / span) * 100;
        const width = Math.max(
          3,
          ((pace.maxSecPerKm - pace.minSecPerKm) / span) * 100
        );
        return (
          <div className="insights-vdot-row" key={key}>
            <span className="insights-vdot-label">{pace.label}</span>
            <div className="insights-vdot-track">
              <div
                className="insights-vdot-bar"
                style={{
                  left: `${Math.max(0, Math.min(97, left))}%`,
                  width: `${Math.min(100, width)}%`,
                  background: VDOT_ZONE_COLORS[key],
                }}
                title={`${pace.label}: ${fmtPace(pace.minSecPerKm)}–${fmtPace(pace.maxSecPerKm)} /км`}
              />
            </div>
            <b className="insights-vdot-pace">
              {fmtPace(pace.minSecPerKm)}–{fmtPace(pace.maxSecPerKm)}
            </b>
          </div>
        );
      })}
      <div className="insights-vdot-axis">
        <span>← быстрее</span>
        <span>медленнее →</span>
      </div>
    </div>
  );
}

const SHORT_INSIGHT_LABELS: Record<string, string> = {
  aerobic: 'Аэробная база',
  long: 'Длинные',
  quality: 'Качество',
  volume: 'Объём',
  freshness: 'Свежесть',
  sleep: 'Сон',
  restingHr: 'Пульс покоя',
  tsb: 'TSB',
  acwr: 'ACWR',
  wellbeing: 'Самочувствие',
};

function InsightRadar({
  components,
}: {
  components: Array<{
    key: string;
    label: string;
    score: number;
    detail?: string;
  }>;
}) {
  const n = components.length;
  if (n < 3) return null;
  const W = 320;
  const H = 240;
  const cx = W / 2;
  const cy = 125;
  const R = 72;
  const labelR = 82;
  const point = (index: number, ratio: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / n;
    return {
      angle,
      x: cx + Math.cos(angle) * R * ratio,
      y: cy + Math.sin(angle) * R * ratio,
    };
  };
  const scorePoints = components.map((item, index) => {
    const ratio = Math.max(0, Math.min(100, item.score)) / 100;
    return point(index, ratio);
  });
  const smoothPath = (() => {
    const tension = 0.72;
    const p0 = scorePoints[0];
    let d = `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)}`;
    for (let i = 0; i < n; i += 1) {
      const prev = scorePoints[(i - 1 + n) % n];
      const cur = scorePoints[i];
      const next = scorePoints[(i + 1) % n];
      const after = scorePoints[(i + 2) % n];
      const c1x = cur.x + ((next.x - prev.x) * tension) / 6;
      const c1y = cur.y + ((next.y - prev.y) * tension) / 6;
      const c2x = next.x - ((after.x - cur.x) * tension) / 6;
      const c2y = next.y - ((after.y - cur.y) * tension) / 6;
      d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
    }
    return `${d} Z`;
  })();
  const avgScore =
    components.reduce(
      (sum, item) =>
        sum +
        Math.max(
          0,
          Math.min(100, Number.isFinite(item.score) ? item.score : 0)
        ),
      0
    ) / n;
  const avgColor = scoreColor(avgScore);
  const summary = components
    .map((item) => `${SHORT_INSIGHT_LABELS[item.key] ?? item.label}: ${item.score}`)
    .join(', ');

  return (
    <div className="insights-radar-wrap">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        className="insights-radar-svg"
        role="img"
        aria-label={`Радар показателей: ${summary}`}
        shapeRendering="geometricPrecision"
      >
        {components.map((item, index) => {
          const p = point(index, 1);
          return (
            <line
              key={item.key}
              x1={cx}
              y1={cy}
              x2={p.x}
              y2={p.y}
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="2.2"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
        {[0.25, 0.5, 0.75, 1].map((ratio) => (
          <circle
            key={ratio}
            cx={cx}
            cy={cy}
            r={R * ratio}
            fill="none"
            stroke={
              ratio === 1
                ? 'rgba(255,255,255,0.12)'
                : 'rgba(255,255,255,0.06)'
            }
            strokeWidth="4.5"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path
          d={smoothPath}
          fill={scoreColor(avgScore, 0.34)}
          stroke={avgColor}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {components.map((item, index) => {
          const ratio = Math.max(0, Math.min(100, item.score)) / 100;
          const p = point(index, ratio);
          const labelAngle = -Math.PI / 2 + (index * 2 * Math.PI) / n;
          const lx = cx + Math.cos(labelAngle) * labelR;
          const ly = cy + Math.sin(labelAngle) * labelR;
          const anchor =
            Math.cos(labelAngle) > 0.35
              ? 'start'
              : Math.cos(labelAngle) < -0.35
                ? 'end'
                : 'middle';
          const short = SHORT_INSIGHT_LABELS[item.key] ?? item.label;
          const scoreY =
            ly + (Math.sin(labelAngle) < -0.5 ? 14 : Math.sin(labelAngle) > 0.5 ? 15 : 14);
          return (
            <g key={item.key}>
              <circle
                cx={p.x}
                cy={p.y}
                r="2.6"
                fill={avgColor}
                stroke="#12161f"
                strokeWidth="0.8"
                vectorEffect="non-scaling-stroke"
              >
                <title>
                  {item.label}: {item.score}/100
                  {item.detail ? `. ${item.detail}` : ''}
                </title>
              </circle>
              <text
                x={lx}
                y={ly}
                textAnchor={anchor}
                className="insights-radar-label"
              >
                {short}
              </text>
              <text
                x={lx}
                y={scoreY}
                textAnchor={anchor}
                className="insights-radar-score"
                style={{ fill: avgColor }}
              >
                {item.score}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function InsightsPanel({
  refreshKey = 0,
}: {
  refreshKey?: number;
}) {
  const [shape, setShape] = useState<MarathonShapeData | null>(null);
  const [vdot, setVdot] = useState<EffectiveVdotData | null>(null);
  const [status, setStatus] = useState<TrainingStatusData | null>(null);
  const [seasons, setSeasons] = useState<SeasonComparisonData | null>(null);
  const [distribution, setDistribution] =
    useState<TrainingDistributionData | null>(null);
  const [durability, setDurability] = useState<DurabilityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'bars' | 'radar'>(() => {
    try {
      const stored = localStorage.getItem('smithrun_insights_view');
      return stored === 'radar' || stored === 'rings' ? 'radar' : 'bars';
    } catch {
      return 'bars';
    }
  });
  const changeView = (next: 'bars' | 'radar') => {
    setViewMode(next);
    try {
      localStorage.setItem('smithrun_insights_view', next);
    } catch {
      // localStorage может быть недоступен — не критично
    }
  };

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      api.trainingMarathonShape().catch(() => null),
      api.trainingVdot().catch(() => null),
      api.trainingStatus().catch(() => null),
      api.trainingSeasons().catch(() => null),
      api.trainingDistribution().catch(() => null),
      api.trainingDurability().catch(() => null),
    ]).then(([shapeRes, vdotRes, statusRes, seasonsRes, distRes, durRes]) => {
      if (!alive) return;
      setShape(shapeRes);
      setVdot(vdotRes);
      setStatus(statusRes);
      setSeasons(seasonsRes);
      setDistribution(distRes);
      setDurability(durRes);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  if (loading) {
    return (
      <section className="prep-panel prep-panel-static insights-panel">
        <div className="prep-panel-body insights-loading">
          <LogoSpinner variant="dots" label="Расчёт формы" />
          <span>Считаем Marathon Shape, VDOT и готовность…</span>
        </div>
      </section>
    );
  }

  const hasAnything = Boolean(
    shape || vdot || status || seasons || distribution || durability
  );
  if (!hasAnything) return null;

  return (
    <section className="prep-panel prep-panel-static insights-panel">
      <div className="prep-panel-body">
        <div className="fitness-head">
          <div>
            <h2 className="fitness-title">Показатели формы</h2>
            <p className="fitness-sub">
              Готовность к марафону, эффективный{' '}
              <a className="term-link" href={learnPath('vo2max')}>
                VO2max
              </a>{' '}
              (VDOT), состояние формы и сравнение сезонов — локальный расчёт
              СмитРан.
            </p>
          </div>
          <div
            className="insights-view-toggle"
            role="group"
            aria-label="Вид показателей формы"
          >
            <button
              type="button"
              className={`prep-chip${viewMode === 'bars' ? ' is-active' : ''}`}
              aria-pressed={viewMode === 'bars'}
              onClick={() => changeView('bars')}
            >
              Бары
            </button>
            <button
              type="button"
              className={`prep-chip${viewMode === 'radar' ? ' is-active' : ''}`}
              aria-pressed={viewMode === 'radar'}
              onClick={() => changeView('radar')}
            >
              Радар
            </button>
          </div>
        </div>

        <div className="insights-grid">
          {shape && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Готовность к марафону</div>
                  <h3>Готовность к старту</h3>
                </div>
                <div
                  className="insights-score"
                  style={{ color: scoreColor(shape.score) }}
                >
                  <b>{shape.score}</b>
                  <span>/100</span>
                </div>
              </div>

              {viewMode === 'radar' && shape.components.length >= 3 ? (
                <InsightRadar components={shape.components} />
              ) : (
                <div className="insights-bars">
                  {shape.components.map((item) => (
                    <div className="insights-bar-row" key={item.key}>
                      <div className="insights-bar-head">
                        <span>{item.label}</span>
                        <b>{item.score}</b>
                      </div>
                      <div className="insights-bar-track">
                        <div
                          className="insights-bar-fill"
                          style={{
                            width: `${Math.max(2, item.score)}%`,
                            background: scoreColor(item.score),
                          }}
                        />
                      </div>
                      <div className="insights-bar-detail">{item.detail}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="insights-status-line">
                <span className="insights-badge is-gold">{shape.status}</span>
                {shape.confidence && (
                  <ConfidenceBadge
                    level={shape.confidence}
                    limitations={shape.dataQuality?.limitations}
                  />
                )}
                {shape.target ? (
                  <span className="fitness-muted">
                    {shape.target.name ?? 'Старт'} · {fmtDate(shape.target.date)}
                    {shape.target.daysLeft != null
                      ? ` · через ${shape.target.daysLeft} дн.`
                      : ''}
                  </span>
                ) : (
                  <span className="fitness-muted">
                    Ближайший старт не выбран
                  </span>
                )}
              </div>

              {shape.limitingFactor && (
                <div className="insights-note">
                  <b>Что ограничивает:</b> {shape.limitingFactor.label} (
                  {shape.limitingFactor.score}/100)
                </div>
              )}
              {shape.recommendations.length > 0 && (
                <ul className="insights-list">
                  {shape.recommendations.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              )}
            </article>
          )}

          {status && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Форма и восстановление</div>
                  <h3>Форма и готовность</h3>
                </div>
                <div
                  className="insights-score"
                  style={{
                    color:
                      status.readiness.score == null
                        ? undefined
                        : scoreColor(status.readiness.score),
                  }}
                >
                  <b>
                    {status.readiness.score == null
                      ? '—'
                      : status.readiness.score}
                  </b>
                  <span>/100</span>
                </div>
              </div>

              {viewMode === 'radar' && status.components.length >= 3 ? (
                <InsightRadar components={status.components} />
              ) : (
                <div className="insights-components">
                  {status.components.map((item) => (
                    <div className="insights-factor" key={item.key}>
                      <div className="insights-bar-head">
                        <span>{item.label}</span>
                        <b>
                          {item.score}
                          <small>
                            {' '}
                            · {item.value ?? '—'} {item.unit}
                          </small>
                        </b>
                      </div>
                      <div className="insights-bar-track">
                        <div
                          className="insights-bar-fill"
                          style={{
                            width: `${Math.max(2, item.score)}%`,
                            background: scoreColor(item.score),
                          }}
                        />
                      </div>
                      <div className="insights-bar-detail">{item.detail}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="insights-status-line">
                <span
                  className={`insights-badge ${toneClass(
                    status.trainingStatus.tone
                  )}`}
                >
                  {status.trainingStatus.label}
                </span>
                <span className={`insights-badge ${toneClass(status.readiness.tone)}`}>
                  {status.readiness.label}
                </span>
                {status.confidence && (
                  <ConfidenceBadge
                    level={status.confidence}
                    limitations={status.dataQuality?.limitations}
                  />
                )}
              </div>
              {status.load.acwrZone && (
                <div className="insights-note">
                  Нагрузка (ACWR) {status.load.acwr ?? '—'}:{' '}
                  {status.load.acwrZone} · острая за 7 дней{' '}
                  {Math.round(status.load.acute7)} при привычной{' '}
                  {Math.round(status.load.chronicWeekly)} в неделю.
                </div>
              )}
              <ul className="insights-list">
                {status.trainingStatus.reasons.map((reason, index) => (
                  <li key={index}>{reason}</li>
                ))}
              </ul>
            </article>
          )}

          {distribution && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Интенсивность</div>
                  <h3>Распределение нагрузки</h3>
                </div>
                {distribution.score != null && (
                  <div
                    className="insights-score"
                    style={{ color: scoreColor(distribution.score) }}
                  >
                    <b>{distribution.score}</b>
                    <span>/100</span>
                  </div>
                )}
              </div>
              <div className="insights-status-line">
                {distribution.status && (
                  <span
                    className={`insights-badge ${toneClass(
                      distribution.status.tone
                    )}`}
                  >
                    {distribution.status.label}
                  </span>
                )}
                <span className="insights-badge is-gold">
                  {distribution.summary.source === 'hr'
                    ? 'приоритет пульса'
                    : distribution.summary.source === 'pace'
                      ? 'по темпу/GAP'
                      : 'по типу тренировки'}
                </span>
                <ConfidenceBadge
                  level={distribution.confidence}
                  limitations={distribution.dataQuality.limitations}
                />
                <span className="fitness-muted">
                  {distribution.days} дн. · {distribution.summary.runsCount}{' '}
                  пробежек
                </span>
              </div>
              <div className="insights-zone-bar" aria-hidden="true">
                <span
                  className="insights-zone-easy"
                  style={{
                    width: `${Math.max(2, (distribution.summary.easyShare ?? 0) * 100)}%`,
                  }}
                />
                <span
                  className="insights-zone-moderate"
                  style={{
                    width: `${Math.max(0, (distribution.summary.moderateShare ?? 0) * 100)}%`,
                  }}
                />
                <span
                  className="insights-zone-hard"
                  style={{
                    width: `${Math.max(0, (distribution.summary.hardShare ?? 0) * 100)}%`,
                  }}
                />
              </div>
              <div className="insights-zone-legend">
                <span>
                  <i className="is-easy" /> Лёгкая{' '}
                  <b>{pct(distribution.summary.easyShare)}</b>
                </span>
                <span>
                  <i className="is-moderate" /> Средняя{' '}
                  <b>{pct(distribution.summary.moderateShare)}</b>
                </span>
                <span>
                  <i className="is-hard" /> Тяжёлая{' '}
                  <b>{pct(distribution.summary.hardShare)}</b>
                </span>
              </div>
              <div className="insights-note">{distribution.verdict}</div>
              <div className="insights-bar-detail">
                Цель 80/20: лёгкие{' '}
                {Math.round(distribution.targets.easyShareMin * 100)}–
                {Math.round(distribution.targets.easyShareMax * 100)}%,
                интенсивные ≤
                {Math.round(distribution.targets.hardShareMax * 100)}%.
                {distribution.score != null &&
                  distribution.scoreReasons?.length > 0 && (
                    <>
                      {' '}
                      Почему {distribution.score}/100:{' '}
                      {distribution.scoreReasons.join('; ')}.
                    </>
                  )}
              </div>
              {distribution.zones.hr.available && (
                <IntensityStack label="По пульсу" buckets={distribution.zones.hr} />
              )}
              {distribution.zones.pace.available && (
                <IntensityStack label="По темпу/GAP" buckets={distribution.zones.pace} />
              )}
              <IntensityWeeklyChart groups={distribution.groups} />
              <div className="insights-pace-row">
                <span>Качественных тренировок</span>
                <b>{distribution.summary.qualitySessions}</b>
              </div>
              {distribution.dataQuality.limitations.length > 0 && (
                <div className="insights-bar-detail">
                  {distribution.dataQuality.limitations.join('; ')}
                </div>
              )}
            </article>
          )}

          {durability && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Устойчивость</div>
                  <h3>Устойчивость на длинных</h3>
                </div>
                <div
                  className="insights-score"
                  style={{
                    color:
                      durability.score == null
                        ? undefined
                        : scoreColor(durability.score),
                  }}
                >
                  <b>{durability.score ?? '—'}</b>
                  <span>/100</span>
                </div>
              </div>
              <div className="insights-status-line">
                <ConfidenceBadge
                  level={durability.confidence}
                  limitations={durability.dataQuality.limitations}
                />
                <span className="fitness-muted">
                  от {durability.minMinutes} мин ·{' '}
                  {durability.summary.longRunsCount} длинных
                </span>
              </div>
              <div className="insights-note">{durability.verdict}</div>
              <div className="insights-load-grid">
                <div>
                  <span>Дрейф пульса</span>
                  <b>
                    {durability.summary.avgDecouplingPct == null
                      ? '—'
                      : `${durability.summary.avgDecouplingPct.toFixed(1)}%`}
                  </b>
                </div>
                <div>
                  <span>Просадка темпа</span>
                  <b>
                    {durability.summary.avgFadePct == null
                      ? '—'
                      : `${durability.summary.avgFadePct.toFixed(1)}%`}
                  </b>
                </div>
                <div>
                  <span>Экономичность (EF)</span>
                  <b>{durability.summary.avgEf ?? '—'}</b>
                </div>
                <div>
                  <span>Тренд</span>
                  <b>
                    {durability.trend.direction === 'unknown'
                      ? '—'
                      : durability.trend.direction === 'improving'
                        ? 'растёт'
                        : durability.trend.direction === 'worsening'
                          ? 'падает'
                          : 'стабильно'}
                  </b>
                </div>
              </div>
              <DurabilityChart runs={durability.runs} />
              <div className="insights-components">
                {durability.runs.slice(0, 5).map((run) => (
                  <div className="insights-pace-row" key={run.trackId}>
                    <span>
                      {fmtDate(run.date)} · {run.distanceKm.toFixed(1)} км ·{' '}
                      {fmtTime(run.durationSec)}
                    </span>
                    <b>
                      {run.decouplingPct != null
                        ? `дрейф ${run.decouplingPct.toFixed(1)}%`
                        : '—'}
                      {run.fadePct != null
                        ? ` · просадка ${run.fadePct.toFixed(1)}%`
                        : ''}
                      {run.score != null ? ` · ${run.score}` : ''}
                    </b>
                  </div>
                ))}
              </div>
              {durability.dataQuality.limitations.length > 0 && (
                <div className="insights-bar-detail">
                  {durability.dataQuality.limitations.join('; ')}
                </div>
              )}
            </article>
          )}

          {vdot && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Эффективный VO2max</div>
                  <h3>Темпы по VDOT</h3>
                </div>
                <div
                  className="insights-score"
                  style={{
                    color:
                      vdot.vdot == null ? undefined : vdotColor(vdot.vdot),
                  }}
                  title={
                    vdot.vdot == null
                      ? undefined
                      : 'Шкала VDOT: 20 — начало, 50 — уверенный любитель, 65 — субэлита, 75+ — элита, 85 — мировой уровень'
                  }
                >
                  <b>{vdot.vdot ?? '—'}</b>
                  <span>VDOT</span>
                </div>
              </div>
              {vdot.vdot == null ? (
                <div className="insights-note">{vdot.note}</div>
              ) : (
                <>
                  <div className="insights-status-line">
                    <span className="insights-badge is-gold">
                      уверенность:{' '}
                      {vdot.confidence === 'high'
                        ? 'высокая'
                        : vdot.confidence === 'medium'
                          ? 'средняя'
                          : 'низкая'}
                    </span>
                    <span className="fitness-muted">
                      за {vdot.days} дн. · {vdot.basedOn.length} усил.
                    </span>
                  </div>
                  {vdot.paces && <VdotPaceBars paces={vdot.paces} />}
                  <div className="insights-basis">
                    {vdot.basedOn.map((item) => (
                      <div className="insights-basis-row" key={item.distanceM}>
                        <span>
                          {item.label} · {fmtDate(item.date)}
                        </span>
                        <b>
                          {fmtTime(item.timeSec)} · {fmtPace(item.paceSecPerKm)}{' '}
                          /км
                        </b>
                      </div>
                    ))}
                  </div>
                  <div className="insights-bar-detail">{vdot.note}</div>
                </>
              )}
            </article>
          )}

          {seasons && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Сезоны</div>
                  <h3>Сравнение по годам</h3>
                </div>
                {seasons.confidence && (
                  <ConfidenceBadge
                    level={seasons.confidence}
                    limitations={seasons.dataQuality?.limitations}
                  />
                )}
              </div>
              {seasons.years.length === 0 ? (
                <div className="insights-note">
                  Пока нет данных для сравнения сезонов.
                </div>
              ) : (
                <>
                  {seasons.ytdCompare && (
                    <div className="insights-ytd">
                      С начала года против {seasons.ytdCompare.previousYear}:{' '}
                      <b>
                        {signed(seasons.ytdCompare.delta.distanceKm, 1)} км
                      </b>
                      , {signed(seasons.ytdCompare.delta.runs)} пробежек,
                      нагрузка{' '}
                      {signed(seasons.ytdCompare.delta.trainingLoad, 0)}.
                    </div>
                  )}
                  <div className="insights-season-table">
                    <div className="insights-season-head">
                      <span>Год</span>
                      <span>Км</span>
                      <span>Проб.</span>
                      <span>Темп</span>
                      <span>Нагрузка</span>
                    </div>
                    {seasons.years.map((item) => (
                      <div className="insights-season-row" key={item.year}>
                        <span>
                          {item.year}
                          {item.partial ? '*' : ''}
                        </span>
                        <b>{item.distanceKm.toFixed(1)}</b>
                        <span>{item.runs}</span>
                        <span>{fmtPace(item.paceSecPerKm)}</span>
                        <span>{Math.round(item.trainingLoad)}</span>
                      </div>
                    ))}
                  </div>
                  {seasons.years.some((item) => item.partial) && (
                    <div className="insights-bar-detail">
                      * текущий год ещё идёт
                    </div>
                  )}
                </>
              )}
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
