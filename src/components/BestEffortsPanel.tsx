// src/components/BestEffortsPanel.tsx
//
// «Лучшие»: best efforts по дистанциям, кривая темпа, Critical Speed / D′
// и пульс на отрезках. Считается собственным движком СмитРан.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import {
  api,
  type HrCurveData,
  type PaceCurveData,
  type PaceCurvePoint,
  type TimeRecordData,
} from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';
import { fmtDay, fmtSec, fmtShort } from '../lib/format';
import { learnPath } from '../lib/router';

const STANDARD_DISTANCES: Array<{ d: number; label: string }> = [
  { d: 400, label: '400 м' },
  { d: 800, label: '800 м' },
  { d: 1000, label: '1 км' },
  { d: 1500, label: '1,5 км' },
  { d: 1609.34, label: '1 миля' },
  { d: 2000, label: '2 км' },
  { d: 3000, label: '3 км' },
  { d: 5000, label: '5 км' },
  { d: 10000, label: '10 км' },
  { d: 21097.5, label: '21,1 км' },
  { d: 42195, label: '42,2 км' },
];

function distLabel(m: number): string {
  if (m >= 1000) {
    const km = m / 1000;
    return `${Number.isInteger(km) ? km : km.toFixed(1).replace('.', ',')} км`;
  }
  return `${Math.round(m)} м`;
}

function durationLabel(sec: number): string {
  if (sec < 60) return `${sec} с`;
  if (sec < 3600) return `${Math.round(sec / 60)} мин`;
  return `${Math.round(sec / 3600)} ч`;
}

function PaceCurveChart({ points }: { points: PaceCurvePoint[] }) {
  const usable = points.filter(
    (p) => p.distanceM >= 200 && p.distanceM <= 42195 && p.paceSecPerKm > 0
  );
  if (usable.length < 2) {
    return (
      <div className="fitness-empty">
        Пока мало данных для кривой темпа.
      </div>
    );
  }
  const W = 600;
  const H = 220;
  const padL = 40;
  const padR = 14;
  const padT = 14;
  const padB = 30;
  const minD = Math.min(...usable.map((p) => p.distanceM));
  const maxD = Math.max(...usable.map((p) => p.distanceM));
  const logMin = Math.log10(minD);
  const logMax = Math.log10(maxD);
  const paces = usable.map((p) => p.paceSecPerKm);
  const minPace = Math.min(...paces);
  const maxPace = Math.max(...paces);
  const paceSpan = Math.max(1, maxPace - minPace);
  const x = (d: number) =>
    padL +
    ((Math.log10(d) - logMin) / Math.max(0.0001, logMax - logMin)) *
      (W - padL - padR);
  const y = (pace: number) =>
    padT + ((pace - minPace) / paceSpan) * (H - padT - padB);
  const line = usable
    .map((p) => `${x(p.distanceM).toFixed(1)},${y(p.paceSecPerKm).toFixed(1)}`)
    .join(' ');
  const ticks = [400, 1000, 3000, 5000, 10000, 21097, 42195].filter(
    (d) => d >= minD && d <= maxD
  );

  return (
    <div className="fitness-chart efforts-chart">
      <div className="efforts-chart-head">
        <span>
          Кривая темпа · от {fmtSec(minPace)}/км до {fmtSec(maxPace)}/км
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="efforts-chart-svg"
        role="img"
        aria-label="Кривая лучшего темпа по дистанциям"
      >
        {[0, 0.5, 1].map((ratio) => (
          <g key={ratio}>
            <line
              x1={padL}
              x2={W - padR}
              y1={padT + (H - padT - padB) * ratio}
              y2={padT + (H - padT - padB) * ratio}
              stroke="rgba(255,255,255,0.07)"
              strokeWidth="1"
            />
            <text
              x={padL - 6}
              y={padT + (H - padT - padB) * ratio + 3}
              textAnchor="end"
              fontSize="10"
              fill="#778096"
            >
              {fmtSec(Math.round(minPace + paceSpan * ratio))}
            </text>
          </g>
        ))}
        {ticks.map((d) => (
          <g key={d}>
            <line
              x1={x(d)}
              x2={x(d)}
              y1={H - padB}
              y2={H - padB + 4}
              stroke="rgba(255,255,255,0.18)"
            />
            <text
              x={x(d)}
              y={H - 8}
              textAnchor="middle"
              fontSize="10"
              fill="#778096"
            >
              {distLabel(d)}
            </text>
          </g>
        ))}
        <polyline
          points={line}
          fill="none"
          stroke="#f1c675"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {usable.map((p) => (
          <circle
            key={p.distanceM}
            cx={x(p.distanceM)}
            cy={y(p.paceSecPerKm)}
            r="2.6"
            fill="#0f131b"
            stroke="#f1c675"
            strokeWidth="1.5"
          />
        ))}
      </svg>
    </div>
  );
}

export default function BestEffortsPanel() {
  const [days, setDays] = useState(365);
  const [curve, setCurve] = useState<PaceCurveData | null>(null);
  const [hr, setHr] = useState<HrCurveData | null>(null);
  const [records, setRecords] = useState<TimeRecordData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [paceRes, hrRes, recordsRes] = await Promise.all([
        api.trainingPaceCurve(days),
        api.trainingHrCurve(days).catch(() => null),
        api.trainingRecords(days).catch(() => null),
      ]);
      setCurve(paceRes);
      setHr(hrRes);
      setRecords(recordsRes);
    } catch (err) {
      setError((err as Error).message || 'Не удалось загрузить кривые');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !curve) {
    return (
      <section className="prep-panel prep-panel-static">
        <div className="prep-panel-body fitness-loading">
          <LogoSpinner variant="dots" label="Загрузка лучших усилий" />
          <span>Считаем лучшие усилия и кривые…</span>
        </div>
      </section>
    );
  }

  if (error && !curve) {
    return (
      <section className="prep-panel prep-panel-static">
        <div className="prep-panel-body fitness-empty">
          <span>{error}</span>
          <Button size="small" onClick={() => void load()}>
            Повторить
          </Button>
        </div>
      </section>
    );
  }
  if (!curve) return null;

  const byDistance = new Map<number, PaceCurvePoint>();
  for (const point of curve.points) byDistance.set(point.distanceM, point);
  const standard = STANDARD_DISTANCES.map((item) => ({
    ...item,
    point: byDistance.get(item.d) ?? null,
  })).filter((item) => item.point != null);
  const model = curve.paceModel;

  return (
    <section className="prep-panel prep-panel-static fitness-panel efforts-panel">
      <div className="prep-panel-body">
        <div className="fitness-head">
          <div>
            <h2 className="fitness-title">Лучшие отрезки и темпы</h2>
            <p className="fitness-sub">
              Лучшие отрезки на разных дистанциях из сохранённых потоков,
              кривая темпа, критическая скорость и пульс на отрезках.
            </p>
          </div>
          <div className="fitness-range" role="group" aria-label="Период">
            {[
              { value: 90, label: '90 дн' },
              { value: 365, label: 'год' },
              { value: 3650, label: 'всё' },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                className={`prep-chip${
                  days === item.value ? ' is-active' : ''
                }`}
                onClick={() => setDays(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="efforts-summary-row">
          <span>
            Пробежек с потоками: <b>{curve.runsCount}</b>
          </span>
          <span>
            Период: <b>{fmtDay(curve.from)} — {fmtDay(curve.to)}</b>
          </span>
          {curve.thresholdPaceSec != null && (
            <span>
              Порог темпа:{' '}
              <b>{fmtSec(curve.thresholdPaceSec)}/км</b>{' '}
              <span className="fitness-muted">
                {curve.thresholdSource === 'profile'
                  ? 'из профиля'
                  : 'по модели критической скорости'}
              </span>
            </span>
          )}
          {loading && <span className="fitness-muted">обновляем…</span>}
        </div>

        {model && (
          <div className="efforts-model">
            <div className="efforts-model-head">
              <AppIcon name="timeline" size={18} />
              <b>Критическая скорость и запас D′</b>
              <a
                className="dash-info-chip"
                href={learnPath('critical-speed')}
                title="Что такое критическая скорость и D′"
                aria-label="Что такое критическая скорость и D′"
              >
                ?
              </a>
              <span className="fitness-muted">
                линейная модель D = D′ + CS·T по якорям{' '}
                {model.anchorDistances.map(distLabel).join(', ')}
              </span>
            </div>
            <div className="efforts-model-grid">
              <div>
                <span>Критическая скорость</span>
                <b>{fmtSec(model.criticalPaceSecPerKm)}/км</b>
                <small>{model.criticalSpeedMps.toFixed(2)} м/с</small>
              </div>
              <div>
                <span>Запас D′</span>
                <b>{model.dPrimeM} м</b>
                <small>анаэробный резерв</small>
              </div>
              <div>
                <span>Качество модели</span>
                <b>R² {model.r2.toFixed(3)}</b>
                <small>чем ближе к 1, тем ровнее</small>
              </div>
            </div>
          </div>
        )}

        <PaceCurveChart points={curve.points} />

        <div className="fitness-section">
          <div className="fitness-section-head">
            <span>Лучшие отрезки</span>
            <span className="fitness-muted">
              лучший отрезок на дистанции за период
            </span>
          </div>
          {standard.length === 0 ? (
            <div className="fitness-empty">
              Пока нет пробежек с потоками за выбранный период — догрузите
              потоки на вкладке «Форма».
            </div>
          ) : (
            <div className="efforts-table">
              <div className="efforts-row efforts-row--head">
                <span>Дистанция</span>
                <span>Время</span>
                <span>Темп</span>
                <span>Дата</span>
              </div>
              {standard.map((item) => (
                <div className="efforts-row" key={item.d}>
                  <span className="efforts-dist">{item.label}</span>
                  <b>{fmtSec(item.point?.timeSec ?? null)}</b>
                  <span>
                    {item.point
                      ? `${fmtSec(item.point.paceSecPerKm)}/км`
                      : '—'}
                  </span>
                  <span className="fitness-muted">
                    {item.point ? fmtShort(item.point.date) : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {records && records.points.length > 0 && (
          <div className="fitness-section">
            <div className="fitness-section-head">
              <span>Рекорды по длительности</span>
              <span className="fitness-muted">
                лучший отрезок за 5–60 минут
              </span>
            </div>
            <div className="efforts-hr-grid">
              {records.points.map((point) => (
                <div className="efforts-hr-item" key={point.durationSec}>
                  <span>{durationLabel(point.durationSec)}</span>
                  <b>
                    {point.distanceM >= 1000
                      ? `${(point.distanceM / 1000).toFixed(2).replace('.', ',')} км`
                      : `${Math.round(point.distanceM)} м`}
                  </b>
                  <small>
                    {fmtSec(point.paceSecPerKm)}/км · {fmtShort(point.date)}
                  </small>
                </div>
              ))}
            </div>
          </div>
        )}

        {hr && hr.points.length > 0 && (
          <div className="fitness-section">
            <div className="fitness-section-head">
              <span>Пульс на отрезках</span>
              <span className="fitness-muted">
                максимум среднего пульса, удержанного за отрезок (не мгновенный HRmax)
              </span>
            </div>
            <div className="efforts-hr-grid">
              {hr.points.map((point) => (
                <div className="efforts-hr-item" key={point.durationSec}>
                  <span>{durationLabel(point.durationSec)}</span>
                  <b>{point.hrBpm}</b>
                  <small>уд/мин · {fmtShort(point.date)}</small>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
