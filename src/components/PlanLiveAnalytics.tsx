// src/components/PlanLiveAnalytics.tsx
//
// Live-аналитика ручного редактора: CTL/ATL/TSB, ramp, монотонность,
// напряжение, распределение интенсивности, объём/длинные/качество и прогноз.
// Пересчитывается из impact при каждом изменении плана.

import type { PlanImpactResponse } from '../api';
import AppIcon from './AppIcon';

function fmtNum(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return value.toLocaleString('ru-RU', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
}
function signed(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value).toLocaleString('ru-RU', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
  if (Math.abs(value) < 0.005) return '0';
  return `${value > 0 ? '+' : '−'}${abs}`;
}
function fmtClock(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function fmtDeltaTime(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const rounded = Math.round(sec);
  if (rounded === 0) return '0';
  const abs = Math.abs(rounded);
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h} ч.`);
  if (m > 0 || h > 0) parts.push(`${String(m).padStart(2, '0')} мин.`);
  if (s > 0 || parts.length === 0) parts.push(`${String(s).padStart(2, '0')} сек.`);
  return `${rounded > 0 ? '+' : '−'}${parts.join(' ')}`;
}
function shortDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}
function mondayOf(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  const offset = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
}

interface SessionLike {
  date: string;
  type: string;
  km: number;
  load: number;
}

function summarizeSessions(
  sessions: SessionLike[],
  today: string
): {
  totalKm: number;
  avgWeeklyKm: number;
  peakWeekKm: number;
  peakLongKm: number;
  qualityCount: number;
  qualityPerWeek: number;
  weeks: number;
} {
  const future = sessions.filter(
    (s) => s.date > today && s.type !== 'strength' && s.type !== 'rest'
  );
  const byWeek = new Map<string, number>();
  let peakLongKm = 0;
  let qualityCount = 0;
  for (const s of future) {
    const km = Number(s.km) || 0;
    const key = mondayOf(s.date);
    byWeek.set(key, (byWeek.get(key) ?? 0) + km);
    if (s.type === 'long') peakLongKm = Math.max(peakLongKm, km);
    if (s.type === 'quality') qualityCount += 1;
  }
  const weeks = Math.max(1, byWeek.size);
  const values = [...byWeek.values()];
  const totalKm = values.reduce((sum, v) => sum + v, 0);
  return {
    totalKm,
    avgWeeklyKm: totalKm / weeks,
    peakWeekKm: values.length ? Math.max(...values) : 0,
    peakLongKm,
    qualityCount,
    qualityPerWeek: qualityCount / weeks,
    weeks,
  };
}

export default function PlanLiveAnalytics({
  impact,
}: {
  impact: PlanImpactResponse | null;
}) {
  if (!impact) return null;
  const today = new Date().toISOString().slice(0, 10);
  const futurePoints = impact.scenario.series.filter((p) => p.date > today);
  const basePoint = [...impact.scenario.series]
    .filter((p) => p.date <= today)
    .pop();
  let prevCtl = basePoint?.ctl ?? impact.model.todaysCtl ?? 0;
  const weekRows: Array<{
    start: string;
    totalLoad: number;
    monotony: number;
    strain: number;
    ramp: number;
    ctlEnd: number;
  }> = [];
  for (let i = 0; i < futurePoints.length; i += 7) {
    const chunk = futurePoints.slice(i, i + 7);
    if (chunk.length === 0) continue;
    const loads = chunk.map((p) => Number(p.load) || 0);
    const totalLoad = loads.reduce((sum, v) => sum + v, 0);
    if (totalLoad <= 0) {
      const ctlEnd = chunk[chunk.length - 1]?.ctl ?? prevCtl;
      weekRows.push({
        start: chunk[0].date,
        totalLoad: 0,
        monotony: 0,
        strain: 0,
        ramp: 0,
        ctlEnd,
      });
      prevCtl = ctlEnd;
      continue;
    }
    const mean = totalLoad / loads.length;
    const variance =
      loads.reduce((sum, v) => sum + (v - mean) ** 2, 0) / loads.length;
    const sd = Math.sqrt(variance);
    const monotony = sd > 0.01 ? mean / sd : 2;
    const strain = totalLoad * monotony;
    const ctlEnd = chunk[chunk.length - 1]?.ctl ?? prevCtl;
    const ramp = prevCtl > 0 ? ((ctlEnd - prevCtl) / prevCtl) * 100 : 0;
    weekRows.push({
      start: chunk[0].date,
      totalLoad,
      monotony,
      strain,
      ramp,
      ctlEnd,
    });
    prevCtl = ctlEnd;
  }
  const trainedWeeks = weekRows.filter((week) => week.totalLoad > 0);
  const maxRampWeek = trainedWeeks.reduce(
    (best, week) => (week.ramp > best.ramp ? week : best),
    trainedWeeks[0] ?? { ramp: 0, start: today }
  );
  const avgRamp =
    trainedWeeks.length > 0
      ? trainedWeeks.reduce((sum, week) => sum + week.ramp, 0) /
        trainedWeeks.length
      : 0;
  const maxMonoWeek = trainedWeeks.reduce(
    (best, week) => (week.monotony > best.monotony ? week : best),
    trainedWeeks[0] ?? { monotony: 0, start: today }
  );
  const maxStrainWeek = trainedWeeks.reduce(
    (best, week) => (week.strain > best.strain ? week : best),
    trainedWeeks[0] ?? { strain: 0, start: today }
  );
  const rampRisk = maxRampWeek.ramp > 10;
  const monoRisk = maxMonoWeek.monotony >= 2;

  const futureSessions = impact.scenario.sessions.filter(
    (s) => s.date > today && s.type !== 'strength' && s.type !== 'rest'
  );
  const baselineSessions = impact.baseline.sessions.filter(
    (s) => s.date > today && s.type !== 'strength' && s.type !== 'rest'
  );
  const groups = [
    {
      key: 'easy',
      label: 'Лёгкие',
      color: '#9aa3b8',
      types: ['easy'],
    },
    {
      key: 'long',
      label: 'Длинные',
      color: '#5fa8d3',
      types: ['long'],
    },
    {
      key: 'hard',
      label: 'Качественные и старты',
      color: '#e8a838',
      types: ['quality', 'race'],
    },
  ].map((group) => {
    const items = futureSessions.filter((s) => group.types.includes(s.type));
    return {
      ...group,
      km: items.reduce((sum, s) => sum + (Number(s.km) || 0), 0),
      load: items.reduce((sum, s) => sum + (Number(s.load) || 0), 0),
    };
  });
  const totalKm = groups.reduce((sum, g) => sum + g.km, 0) || 1;
  const totalLoad = groups.reduce((sum, g) => sum + g.load, 0) || 1;

  const summary = summarizeSessions(
    impact.scenario.sessions as unknown as SessionLike[],
    today
  );
  const modelSummary = summarizeSessions(
    impact.baseline.sessions as unknown as SessionLike[],
    today
  );
  const maxStrain = Math.max(1, ...trainedWeeks.map((w) => w.strain));

  return (
    <section className="prep-panel live-analytics">
      <div className="prep-panel-head la-head">
        <div>
          <span className="account-title">
            <AppIcon name="insights" size={20} /> Live-аналитика
          </span>
          <div className="account-hint" style={{ marginTop: '0.25rem' }}>
            Пересчитывается при каждой правке: форма CTL/ATL/TSB, ramp,
            монотонность и напряжение, распределение интенсивности, объём,
            длинные, качество и прогноз.
          </div>
        </div>
        {impact.forecast.deltaSec != null && (
          <span className="la-forecast-badge">
            Прогноз: {fmtClock(impact.forecast.scenario.manualSec)}
            {Math.round(impact.forecast.deltaSec) !== 0 && (
              <em>{fmtDeltaTime(impact.forecast.deltaSec)} к модели</em>
            )}
          </span>
        )}
      </div>
      <div className="prep-panel-body">
        <div className="la-grid">
          <div className="la-card">
            <span>Форма к старту</span>
            <div className="la-form-values">
              <b>CTL {fmtNum(impact.scenario.totals.raceCtl, 2)}</b>
              <b>ATL {fmtNum(impact.scenario.totals.raceAtl, 2)}</b>
              <b>TSB {fmtNum(impact.scenario.totals.raceTsb, 2)}</b>
            </div>
            <small>
              сегодня: CTL {fmtNum(impact.model.todaysCtl)} · ATL{' '}
              {fmtNum(impact.model.todaysAtl)} · TSB{' '}
              {fmtNum(impact.model.todaysTsb)}
            </small>
          </div>
          <div className={`la-card${rampRisk ? ' is-risk' : ''}`}>
            <span>Ramp CTL</span>
            <div className="la-big">
              {signed(maxRampWeek.ramp, 1)}%/нед
              <em className={rampRisk ? 'is-danger' : 'is-ok'}>
                {rampRisk ? 'выше порога' : 'в норме'}
              </em>
            </div>
            <small>
              средний {signed(avgRamp, 1)}%/нед · пик на неделе{' '}
              {shortDate(maxRampWeek.start)} · ориентир ≤ 10%/нед
            </small>
          </div>
          <div className={`la-card${monoRisk ? ' is-risk' : ''}`}>
            <span>Монотонность</span>
            <div className="la-big">
              {fmtNum(maxMonoWeek.monotony, 2)}
              <em className={monoRisk ? 'is-danger' : 'is-ok'}>
                {monoRisk ? 'высокая' : 'в норме'}
              </em>
            </div>
            <small>
              средняя дневная нагрузка / разброс за 7 дн · пик{' '}
              {shortDate(maxMonoWeek.start)} · ориентир &lt; 2,0
            </small>
          </div>
          <div className={`la-card${monoRisk ? ' is-risk' : ''}`}>
            <span>Напряжение (strain)</span>
            <div className="la-big">
              {fmtNum(maxStrainWeek.strain, 0)}
              <em className={monoRisk ? 'is-danger' : 'is-ok'}>
                пик {shortDate(maxStrainWeek.start)}
              </em>
            </div>
            <small>
              нагрузка недели × монотонность · чем выше, тем тяжелее неделя
            </small>
          </div>
        </div>

        <div className="la-bottom">
          <div className="la-card la-intensity">
            <span>Распределение интенсивности</span>
            <div className="la-stack" aria-hidden="true">
              {groups.map((group) => (
                <i
                  key={group.key}
                  style={{
                    width: `${(group.km / totalKm) * 100}%`,
                    background: group.color,
                  }}
                  title={`${group.label}: ${Math.round(
                    (group.km / totalKm) * 100
                  )}% км`}
                />
              ))}
            </div>
            <div className="la-intensity-legend">
              {groups.map((group) => (
                <span key={group.key}>
                  <i style={{ background: group.color }} />
                  {group.label}{' '}
                  <b>{Math.round((group.km / totalKm) * 100)}%</b> км ·{' '}
                  <b>{Math.round((group.load / totalLoad) * 100)}%</b> HRSS
                </span>
              ))}
            </div>
            <small>
              ориентир: ~80% объёма в лёгком/длинном, ~20% в качественном и
              стартах
            </small>
          </div>

          <div className="la-card la-volume">
            <span>Объём · длинные · качество</span>
            <div className="la-volume-grid">
              <div>
                <small>средний объём</small>
                <b>{fmtNum(summary.avgWeeklyKm, 1)} км/нед</b>
                <em>{signed(summary.avgWeeklyKm - modelSummary.avgWeeklyKm, 1)} к модели</em>
              </div>
              <div>
                <small>пик недели</small>
                <b>{fmtNum(summary.peakWeekKm, 1)} км</b>
                <em>{signed(summary.peakWeekKm - modelSummary.peakWeekKm, 1)} к модели</em>
              </div>
              <div>
                <small>пик длинной</small>
                <b>{fmtNum(summary.peakLongKm, 1)} км</b>
                <em>{signed(summary.peakLongKm - modelSummary.peakLongKm, 1)} к модели</em>
              </div>
              <div>
                <small>качественных</small>
                <b>{fmtNum(summary.qualityPerWeek, 1)} / нед</b>
                <em>{signed(summary.qualityPerWeek - modelSummary.qualityPerWeek, 1)} к модели</em>
              </div>
            </div>
            <small>
              всего {fmtNum(summary.totalKm, 0)} км за {Math.max(0, summary.weeks)} нед
              · модель {fmtNum(modelSummary.totalKm, 0)} км
            </small>
          </div>

          <div className="la-card la-forecast-card">
            <span>Прогноз времени</span>
            <div className="la-forecast-values">
              <b>{fmtClock(impact.forecast.scenario.manualSec)}</b>
              <em>
                план модели {fmtClock(impact.forecast.baseline.modelPlanSec)}
                {impact.forecast.deltaSec != null &&
                Math.round(impact.forecast.deltaSec) !== 0
                  ? ` · ${fmtDeltaTime(impact.forecast.deltaSec)}`
                  : ' · без изменений'}
              </em>
            </div>
            <small>
              сейчас {fmtClock(impact.forecast.baseline.currentSec)} · без
              плана {fmtClock(impact.forecast.scenario.noPlanSec)} · цель{' '}
              {fmtClock(impact.race.targetTimeSec)}
            </small>
          </div>
        </div>
      </div>
    </section>
  );
}
