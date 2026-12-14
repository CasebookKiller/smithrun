// src/components/PlanSandbox.tsx
//
// Публичная песочница плана: меняешь вход — видишь кривую объёма и проекцию.
// Считается локально по упрощённой формуле проекции плана v2.

import { useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type SandboxPlanResult } from '../api';
import { computePlanSandbox } from '../lib/planSandbox';
import AppIcon from './AppIcon';

const DISTANCES = [
  { value: 5, label: '5 км' },
  { value: 10, label: '10 км' },
  { value: 21.1, label: '21,1 км' },
  { value: 42.2, label: '42,2 км' },
];

const PHASE_LABELS: Record<string, string> = {
  base: 'база',
  build: 'объём',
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

function fmtPace(sec: number): string {
  const total = Math.round(sec);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function fmtTime(sec: number): string {
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

function SandboxSlider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  const pct = ((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100;
  return (
    <label className="sandbox-slider">
      <span className="sandbox-slider-head">
        <span>{label}</span>
        <b>{display}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ '--fill': `${pct}%` } as React.CSSProperties}
        aria-label={label}
        aria-valuetext={display}
      />
    </label>
  );
}

export default function PlanSandbox({ onCta }: { onCta: () => void }) {
  const [distanceKm, setDistanceKm] = useState(42.2);
  const [paceSecPerKm, setPaceSecPerKm] = useState(420);
  const [weeks, setWeeks] = useState(16);
  const [weeklyKm, setWeeklyKm] = useState(30);
  const [longKm, setLongKm] = useState(15);
  const ceiling =
    distanceKm >= 35 ? 65 : distanceKm >= 18 ? 55 : distanceKm >= 8 ? 40 : 28;
  const longMax = Math.min(35, Math.max(5, Math.ceil(distanceKm)));

  useEffect(() => {
    setWeeklyKm((value) => Math.min(value, ceiling));
    setLongKm((value) => Math.min(value, longMax));
  }, [ceiling, longMax]);

  const localResult = useMemo(
    () =>
      computePlanSandbox({
        distanceKm,
        paceSecPerKm,
        weeks,
        weeklyKm,
        longKm,
      }),
    [distanceKm, paceSecPerKm, weeks, weeklyKm, longKm]
  );
  const [remoteResult, setRemoteResult] = useState<SandboxPlanResult | null>(
    null
  );

  useEffect(() => {
    let alive = true;
    setRemoteResult(null);
    const timer = window.setTimeout(() => {
      api
        .sandboxPlan({ distanceKm, paceSecPerKm, weeks, weeklyKm, longKm })
        .then((res) => {
          if (alive) setRemoteResult(res);
        })
        .catch(() => undefined);
    }, 120);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [distanceKm, paceSecPerKm, weeks, weeklyKm, longKm]);

  const result = remoteResult ?? localResult;

  const maxKm = Math.max(1, ...result.weeks.map((week) => week.volumeKm));
  const chartW = 640;
  const chartH = 190;
  const left = 30;
  const bottom = 150;
  const chartAreaH = 112;
  const step =
    result.weeks.length > 0
      ? (chartW - left - 10) / result.weeks.length
      : chartW;
  const barW = Math.max(4, Math.min(22, step * 0.62));

  return (
    <section className="landing-section sandbox" id="sandbox">
      <div className="landing-section-head">
        <div>
          <div className="landing-kicker">Песочница</div>
          <h2>Поиграй с планом</h2>
        </div>
      </div>
      <p className="sandbox-lead">
        Меняйте объём, длинную и срок до старта — увидите, как меняется
        недельная нагрузка и проекция времени.{' '}
        <b>Это не ваш персональный план.</b> Персональный план строится в
        приложении по вашим пробежкам, настройкам и датам стартов.
      </p>

      <div className="sandbox-grid">
        <div className="sandbox-controls">
          <div className="sandbox-field">
            <span>Дистанция</span>
            <div className="sandbox-segments" role="group" aria-label="Дистанция">
              {DISTANCES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={distanceKm === item.value ? 'is-on' : undefined}
                  onClick={() => setDistanceKm(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <SandboxSlider
            label="Темп сейчас"
            value={paceSecPerKm}
            min={210}
            max={540}
            step={10}
            display={`${fmtPace(paceSecPerKm)}/км`}
            onChange={setPaceSecPerKm}
          />
          <SandboxSlider
            label="Недель до старта"
            value={weeks}
            min={4}
            max={24}
            step={1}
            display={`${weeks} нед.`}
            onChange={setWeeks}
          />
          <SandboxSlider
            label="Объём сейчас"
            value={Math.min(weeklyKm, ceiling)}
            min={Math.min(10, ceiling)}
            max={ceiling}
            step={5}
            display={`${weeklyKm} км/нед`}
            onChange={setWeeklyKm}
          />
          <SandboxSlider
            label="Самая длинная сейчас"
            value={Math.min(longKm, longMax)}
            min={5}
            max={longMax}
            step={1}
            display={`${longKm} км`}
            onChange={setLongKm}
          />
        </div>

        <div className="sandbox-result">
          <div className="sandbox-race-head">
            <b>{distanceKm.toLocaleString('ru-RU')} км</b>
            <span>пример · {weeks} нед. до старта</span>
          </div>
          <div className="prep-race-forecast sandbox-race-forecast">
            <span className="prep-race-forecast-label">Прогноз</span>
            <span className="prep-race-forecast-at">пример</span>
            <span className="prep-race-forecast-item">
              <em>сейчас</em>
              <b>{fmtTime(result.currentSec)}</b>
              <span>±{result.intervalPct}%</span>
            </span>
            <span className="prep-race-forecast-item">
              <em>с планом</em>
              <b>{fmtTime(result.projectedSec)}</b>
              <span>±{result.intervalPct}%</span>
            </span>
          </div>
          <div className="prep-projection-note sandbox-projection-note">
            К старту через {weeks} нед. с учётом объёма, качества и длинных
            (проекция до 10%) ожидается {fmtTime(result.projectedSec)} · −
            {result.gainPct.toFixed(1).replace('.', ',')}%
          </div>

          <div className="sandbox-chart" aria-label="Объём по неделям">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} role="img">
              <line
                x1={left}
                y1={bottom}
                x2={chartW - 10}
                y2={bottom}
                stroke="rgba(255,255,255,0.14)"
              />
              <line
                x1={left}
                y1={bottom - chartAreaH}
                x2={left}
                y2={bottom}
                stroke="rgba(255,255,255,0.14)"
              />
              <text x={left - 6} y={bottom - chartAreaH + 4} textAnchor="end" className="sandbox-axis">
                {maxKm}
              </text>
              <text x={left - 6} y={bottom + 4} textAnchor="end" className="sandbox-axis">
                0
              </text>
              {result.weeks.map((week, index) => {
                const h = (week.volumeKm / maxKm) * chartAreaH;
                const x = left + step * index + (step - barW) / 2;
                return (
                  <g key={week.week}>
                    <rect
                      x={x}
                      y={bottom - h}
                      width={barW}
                      height={Math.max(1, h)}
                      rx={2}
                      fill={PHASE_COLORS[week.phase] ?? '#4a6fa5'}
                      opacity={0.85}
                    />
                    {(index === 0 ||
                      index === result.weeks.length - 1 ||
                      week.week % 4 === 0) && (
                      <text
                        x={x + barW / 2}
                        y={bottom + 15}
                        textAnchor="middle"
                        className="sandbox-axis"
                      >
                        {week.week}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
            <div className="sandbox-legend">
              <span><i style={{ background: PHASE_COLORS.base }} /> база</span>
              <span><i style={{ background: PHASE_COLORS.build }} /> объём</span>
              <span><i style={{ background: PHASE_COLORS.peak }} /> пик</span>
              <span><i style={{ background: PHASE_COLORS.taper }} /> тейпер</span>
            </div>
          </div>

          <details className="sandbox-details" open>
            <summary>
              <AppIcon name="monitoring" size={17} />
              <span>Оценка формы</span>
            </summary>
            <div className="sandbox-details-body">
              <div className="sandbox-summary-grid">
                <span>Объём сейчас</span>
                <strong>{weeklyKm} км/нед</strong>
                <span>Длинная сейчас</span>
                <strong>{longKm} км</strong>
                <span>Недель до старта</span>
                <strong>{weeks}</strong>
                <span>Пик плана</span>
                <strong>{result.peakKm} км/нед</strong>
                <span>Длинная в плане</span>
                <strong>{result.peakLongKm} км</strong>
              </div>
              <div className="sandbox-breakdown">
                <span>
                  Вклад:{' '}
                  <b>
                    объём {result.breakdown.volume.toFixed(1).replace('.', ',')}% ·
                    качество {result.breakdown.quality.toFixed(1).replace('.', ',')}% ·
                    длинные {result.breakdown.long.toFixed(1).replace('.', ',')}%
                  </b>
                </span>
                <span className="sandbox-interval-note">
                  Интервал ±{result.intervalPct}% — пример. В приложении он
                  считается по вашим прошлым ошибкам модели.
                </span>
              </div>
            </div>
          </details>

          <details className="sandbox-details">
            <summary>
              <AppIcon name="calendar_month" size={17} />
              <span>План по неделям</span>
            </summary>
            <div className="sandbox-details-body sandbox-week-list">
              {result.weeks.map((week) => (
                <div className="sandbox-week-row" key={week.week}>
                  <span>{week.week}</span>
                  <em>{PHASE_LABELS[week.phase] ?? week.phase}</em>
                  <b>{week.volumeKm} км</b>
                  <small>
                    {week.longKm ? `длинная ${week.longKm} км` : ''}
                  </small>
                </div>
              ))}
            </div>
          </details>

          <div className="sandbox-cta">
            <Button onClick={onCta}>
              <AppIcon name="flag" size={17} />
              <span>Построить мой план</span>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
