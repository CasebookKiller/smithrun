// src/components/PlanImpactTrace.tsx
//
// Визуальная цепочка расчёта: тренировки плана → HRSS/нагрузка →
// CTL/ATL/TSB → прогноз к старту → готовность. Показывает «было» (план
// модели) и «стало» (сценарий) на одних осях.

import type { PlanImpactPoint, PlanImpactResponse } from '../api';

function fmtTime(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

function fmtDelta(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const sign = sec > 0 ? '+' : sec < 0 ? '−' : '';
  return `${sign}${fmtTime(Math.abs(sec))}`;
}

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
  const height = 230;
  const pad = { top: 18, right: 14, bottom: 26, left: 38 };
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

  const ticks = 4;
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
          fontSize="9"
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
        {ticksSvg}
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
        <text x={x(todayIdx) + 4} y={pad.top + 10} fontSize="9" fill="#8b93a7">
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
              fontSize="9"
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
          fontSize="9"
          fill="#e8a838"
        >
          старт
        </text>
        <text x={pad.left} y={height - 8} fontSize="9" fill="#8b93a7">
          {shortDate(data[0].scenario.date)}
        </text>
        <text
          x={width - pad.right}
          y={height - 8}
          fontSize="9"
          fill="#8b93a7"
          textAnchor="end"
        >
          {shortDate(data[data.length - 1].scenario.date)}
        </text>
      </svg>
    </div>
  );
}

function WeeklyLoadChart({ impact }: { impact: PlanImpactResponse }) {
  const baseByDate = new Map(
    impact.baseline.series.map((point) => [point.date, point])
  );
  const weeks: Array<{
    label: string;
    base: number;
    scenario: number;
  }> = [];
  for (let i = 0; i < impact.scenario.series.length; i += 7) {
    const chunk = impact.scenario.series.slice(i, i + 7);
    if (chunk.length === 0) continue;
    const base = chunk.reduce(
      (sum, point) => sum + (baseByDate.get(point.date)?.load ?? point.load),
      0
    );
    const scenario = chunk.reduce((sum, point) => sum + point.load, 0);
    if (base === 0 && scenario === 0) continue;
    weeks.push({
      label: shortDate(chunk[0].date),
      base: Math.round(base),
      scenario: Math.round(scenario),
    });
  }
  const max = Math.max(1, ...weeks.map((w) => Math.max(w.base, w.scenario)));
  if (weeks.length === 0) return null;
  return (
    <div className="impact-load-chart">
      <div className="impact-chart-legend">
        <span><i style={{ background: '#8b93a7' }} /> недельная нагрузка · план модели</span>
        <span><i style={{ background: '#e8a838' }} /> сценарий</span>
      </div>
      <div className="impact-bars">
        {weeks.map((week, i) => (
          <div className="impact-bar-group" key={i} title={`${week.label}: модель ${week.base}, сценарий ${week.scenario}`}>
            <div className="impact-bar-pair">
              <span
                className="impact-bar is-base"
                style={{ height: `${(week.base / max) * 100}%` }}
              />
              <span
                className="impact-bar is-scenario"
                style={{ height: `${(week.scenario / max) * 100}%` }}
              />
            </div>
            {i % 2 === 0 && <small>{week.label}</small>}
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
    r: { score: number; trace?: { weightedSum: number; totalWeight: number } } | null | undefined
  ) => {
    if (!r?.trace) return null;
    return Math.round((r.trace.weightedSum / r.trace.totalWeight) * 10) / 10;
  };
  const exactBase = exactScore(impact.readiness.baseline);
  const exactScenario = exactScore(impact.readiness.scenario);
  return (
    <div className="impact-readiness">
      <div className="impact-readiness-head">
        <b>Готовность к старту</b>
        <span>
          план модели{' '}
          <strong>
            {baseScore != null ? `${baseScore}/100` : '—'}
            {exactBase != null
              ? ` (${exactBase.toLocaleString('ru-RU', { maximumFractionDigits: 1 })})`
              : ''}
          </strong>
          {' → '}сценарий{' '}
          <strong>
            {scenarioScore != null ? `${scenarioScore}/100` : '—'}
            {exactScenario != null
              ? ` (${exactScenario.toLocaleString('ru-RU', { maximumFractionDigits: 1 })})`
              : ''}
          </strong>
          {exactBase != null && exactScenario != null
            ? (() => {
                const delta =
                  Math.round((exactScenario - exactBase) * 10) / 10;
                if (delta === 0) return '';
                return ` · точно ${delta > 0 ? '+' : '−'}${Math.abs(delta)
                  .toFixed(1)
                  .replace('.', ',')}`;
              })()
            : impact.readiness.deltaScore != null &&
                impact.readiness.deltaScore !== 0
              ? ` (${impact.readiness.deltaScore > 0 ? '+' : ''}${impact.readiness.deltaScore})`
              : ''}
        </span>
      </div>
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
              </div>
              <strong>
                {base.score} → {scen.score}
              </strong>
              <em>
                вес {base.weight}% · вклад {fmtNum(base.contribution)} →{' '}
                {fmtNum(scen.contribution)}
              </em>
              <small>{changed ? scen.detail : 'не изменилось'}</small>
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
  const forecastBaseline = impact.forecast.baseline.modelPlanSec;
  const forecastScenario = impact.forecast.scenario.manualSec;
  const targetSec = impact.race.targetTimeSec;

  return (
    <div className="impact-pipeline">
      <div className="impact-pipeline-head">
        <b>Цепочка расчёта</b>
        <span>план / сценарий · ничего не сохраняется</span>
      </div>

      <div className="impact-step">
        <div className="impact-step-title">
          1. Тренировки плана → нагрузка (HRSS/load)
        </div>
        <div className="impact-metrics">
          <span>
            Тренировок{' '}
            <strong>{impact.scenario.totals.sessions}</strong>
            {impact.baseline.totals.sessions !==
            impact.scenario.totals.sessions
              ? ` (было ${impact.baseline.totals.sessions})`
              : ''}
          </span>
          <span>
            Суммарная нагрузка{' '}
            <strong>{fmtNum(impact.scenario.totals.totalLoad, 0)}</strong>
            {impact.delta.totalLoad !== 0
              ? ` (${impact.delta.totalLoad > 0 ? '+' : ''}${fmtNum(impact.delta.totalLoad, 0)})`
              : ''}
          </span>
          <span>
            В среднем{' '}
            <strong>{fmtNum(impact.scenario.totals.avgWeeklyLoad, 0)}/нед</strong>
            {impact.delta.avgWeeklyLoad !== 0
              ? ` (${impact.delta.avgWeeklyLoad > 0 ? '+' : ''}${fmtNum(impact.delta.avgWeeklyLoad)} )`
              : ''}
          </span>
          <span>
            Пик дня{' '}
            <strong>{fmtNum(impact.scenario.totals.peakDayLoad, 0)}</strong>
          </span>
        </div>
        <WeeklyLoadChart impact={impact} />
      </div>

      <div className="impact-step">
        <div className="impact-step-title">
          2. Нагрузка → форма (CTL / ATL / TSB)
        </div>
        <div className="impact-metrics">
          <span>
            Сегодня: CTL <strong>{fmtNum(impact.model.todaysCtl)}</strong> ·
            ATL <strong>{fmtNum(impact.model.todaysAtl)}</strong> · TSB{' '}
            <strong>{fmtNum(impact.model.todaysTsb)}</strong>
          </span>
          <span>
            К старту: CTL{' '}
            <strong>{fmtNum(impact.scenario.totals.raceCtl, 2)}</strong>
            {impact.delta.raceCtl != null && impact.delta.raceCtl !== 0
              ? ` (${impact.delta.raceCtl > 0 ? '+' : ''}${fmtNum(impact.delta.raceCtl, 2)})`
              : ''}
            {' · '}TSB{' '}
            <strong>{fmtNum(impact.scenario.totals.raceTsb, 2)}</strong>
            {impact.delta.raceTsb != null && impact.delta.raceTsb !== 0
              ? ` (${impact.delta.raceTsb > 0 ? '+' : ''}${fmtNum(impact.delta.raceTsb, 2)})`
              : ''}
          </span>
          <span>
            Пик CTL <strong>{fmtNum(impact.scenario.totals.peakCtl, 2)}</strong>
            {impact.delta.peakCtl !== 0
              ? ` (${impact.delta.peakCtl > 0 ? '+' : ''}${fmtNum(impact.delta.peakCtl, 2)})`
              : ''}
          </span>
        </div>
        <LineChart
          data={chartData}
          today={todayIso}
          raceDate={impact.race.date}
          changedDate={changedDate}
        />
      </div>

      <div className="impact-step">
        <div className="impact-step-title">
          3. Форма → прогноз к старту
        </div>
        <div className="impact-forecast-row">
          <div>
            <span>Сейчас</span>
            <b>{fmtTime(impact.forecast.baseline.currentSec)}</b>
          </div>
          <div>
            <span>Без плана</span>
            <b>{fmtTime(impact.forecast.scenario.noPlanSec)}</b>
          </div>
          <div>
            <span>План модели</span>
            <b>{fmtTime(forecastBaseline)}</b>
            {impact.forecast.baseline.modelPlanGainPct != null && (
              <em>+{fmtNum(impact.forecast.baseline.modelPlanGainPct)}%</em>
            )}
          </div>
          <div className="is-main">
            <span>Сценарий</span>
            <b>{fmtTime(forecastScenario)}</b>
            <em>
              {fmtDelta(impact.forecast.deltaSec)} к плану модели
              {impact.forecast.scenario.manualGainPct != null
                ? ` · +${fmtNum(impact.forecast.scenario.manualGainPct)}%`
                : ''}
            </em>
          </div>
          {targetSec != null && (
            <div>
              <span>Цель</span>
              <b>{fmtTime(targetSec)}</b>
              {forecastScenario != null && (
                <em>{fmtDelta(forecastScenario - targetSec)}</em>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="impact-step">
        <div className="impact-step-title">
          4. Прогноз → цель → готовность
        </div>
        <ReadinessCompare impact={impact} />
      </div>
    </div>
  );
}
