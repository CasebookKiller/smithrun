// src/components/PlanImpactTrace.tsx
//
// Визуальная цепочка расчёта: тренировки плана → HRSS/нагрузка →
// CTL/ATL/TSB → прогноз к старту → готовность. Показывает «было» (план
// модели) и «стало» (сценарий) на одних осях.

import type { PlanImpactPoint, PlanImpactResponse } from '../api';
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
  const weightRange = (days: number) => {
    const low = Math.round(Math.exp(-days / 35) * 100);
    const high = Math.round(Math.exp(-days / 220) * 100);
    return `${days} дн → ${low}–${high}%`;
  };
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
  const weightAtStart = (date: string) => {
    const age = daysBetween(date, raceDateIso);
    const lowRaw = Math.exp(-age / 35) * 100;
    const high = Math.round(Math.exp(-age / 220) * 100);
    const low = Math.round(lowRaw);
    return {
      age,
      range:
        low === 0 && high > 0
          ? `<1–${high}%`
          : `${Math.max(0, low)}–${high}%`,
    };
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
              <strong>
                {weightRange(30)} веса · {weightRange(90)}
              </strong>
              <div className="impact-formula-examples">
                {actualWeight && (
                  <span className="is-fact">
                    <b>Факт</b>
                    последняя пробежка {shortDate(todayIso)} · за{' '}
                    {actualWeight.age} дн до старта →{' '}
                    {actualWeight.range} веса
                  </span>
                )}
                {planExample && planWeight && (
                  <span className="is-plan">
                    <b>План</b>
                    {planExample.type === 'long'
                      ? 'длинная'
                      : planExample.type === 'race'
                        ? 'старт'
                        : 'качественная'}{' '}
                    {shortDate(planExample.date)} · за {planWeight.age} дн до
                    старта → {planWeight.range} веса
                  </span>
                )}
              </div>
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
