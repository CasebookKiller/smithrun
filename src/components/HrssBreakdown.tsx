// src/components/HrssBreakdown.tsx
//
// «Из чего складывается нагрузка»: графики показателей, которые участвуют
// в расчёте. Переключатель HRSS/TRIMP синхронизирован с диаграммой дневной
// нагрузки выше: для HRSS показываем нормировку на LTHR, для TRIMP — f(HR).

import { useMemo } from 'react';

import type { FitnessData, FitnessRunPoint } from '../api';
import type { LoadMetric } from './FitnessLoadBars';
import { fmtDay, fmtShort } from '../lib/format';

function num(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',');
}

function ChartDates({ runs }: { runs: FitnessRunPoint[] }) {
  const n = runs.length;
  if (n === 0) return null;
  const at = (fraction: number) =>
    fmtShort(
      runs[Math.min(n - 1, Math.max(0, Math.round(fraction * (n - 1))))].date
    );
  return (
    <div className="fitness-chart-dates">
      <span>{at(0)}</span>
      <span>{at(0.5)}</span>
      <span>{at(1)}</span>
    </div>
  );
}

function HrChart({
  runs,
  thresholds,
  mode,
  selectedId,
  onSelect,
}: {
  runs: FitnessRunPoint[];
  thresholds: FitnessData['thresholds'];
  mode: LoadMetric;
  selectedId: string | null;
  onSelect: (run: FitnessRunPoint) => void;
}) {
  const points = runs.filter((run) => run.avgHr != null);
  if (points.length === 0) {
    return (
      <div className="hrss-empty">
        Нет пробежек с пульсом за этот период.
      </div>
    );
  }

  const isHrss = mode === 'hrss';
  const resting = thresholds.restingHr;
  const reference = isHrss ? thresholds.lthr : thresholds.maxHr;
  const values = points.flatMap((run) => [
    run.avgHr as number,
    isHrss ? run.lthr : run.maxHr,
  ]);
  const minHr = Math.max(0, Math.min(resting, ...values) - 4);
  const maxHr = Math.max(resting, ...values) + 4;
  const W = 600;
  const H = 112;
  const padX = 6;
  const padTop = 10;
  const padBottom = 12;
  const n = points.length;
  const x = (index: number) =>
    n === 1 ? W / 2 : padX + (index / (n - 1)) * (W - 2 * padX);
  const y = (hr: number) =>
    padTop +
    ((maxHr - hr) / Math.max(1, maxHr - minHr)) * (H - padTop - padBottom);
  const line = points
    .map(
      (run, index) =>
        `${x(index).toFixed(1)},${y(run.avgHr as number).toFixed(1)}`
    )
    .join(' ');
  const refColor = isHrss ? '#f1c675' : '#ff7a7a';
  const refLabel = isHrss ? `LTHR ${reference}` : `HRmax ${reference}`;
  const selectedIndex =
    selectedId != null
      ? points.findIndex((run) => run.trackId === selectedId)
      : -1;

  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="hrss-chart-svg"
        role="img"
        aria-label={`Средний пульс на пробежках относительно ${refLabel} и пульса покоя`}
      >
        {[0.5].map((ratio) => (
          <line
            key={ratio}
            x1={padX}
            x2={W - padX}
            y1={padTop + (H - padTop - padBottom) * ratio}
            y2={padTop + (H - padTop - padBottom) * ratio}
            stroke="rgba(255,255,255,0.07)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <line
          x1={padX}
          x2={W - padX}
          y1={y(reference)}
          y2={y(reference)}
          stroke={refColor}
          strokeWidth="1"
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={padX}
          x2={W - padX}
          y1={y(resting)}
          y2={y(resting)}
          stroke="#7fb3ff"
          strokeWidth="1"
          strokeDasharray="2 3"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={line}
          fill="none"
          stroke="#ff9f6b"
          strokeWidth="1.7"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        {selectedIndex >= 0 && (
          <line
            x1={x(selectedIndex)}
            x2={x(selectedIndex)}
            y1={padTop}
            y2={H - padBottom}
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="1.2"
            strokeDasharray="4 3"
            vectorEffect="non-scaling-stroke"
            pointerEvents="none"
          />
        )}
        {points.map((run, index) => {
          const selected = selectedId === run.trackId;
          return (
            <circle
              key={run.trackId}
              cx={x(index)}
              cy={y(run.avgHr as number)}
              r={selected ? 4 : 2.5}
              fill="#ff9f6b"
              stroke={selected ? '#ffffff' : 'none'}
              strokeWidth={selected ? 1 : 0}
              vectorEffect="non-scaling-stroke"
              className="hrss-point"
              onClick={() => onSelect(run)}
            >
              <title>
                {fmtDay(run.date)}: пульс {run.avgHr} · {refLabel} ·{' '}
                {isHrss ? 'HRSS' : 'TRIMP'}{' '}
                {num(isHrss ? run.trainingLoad : run.trimp)}
              </title>
            </circle>
          );
        })}
      </svg>
      <div className="hrss-chart-legend">
        <span>
          <i style={{ background: '#ff9f6b' }} /> средний пульс
        </span>
        <span>
          <i style={{ background: refColor }} /> {refLabel}
        </span>
        <span>
          <i style={{ background: '#7fb3ff' }} /> покой {resting}
        </span>
      </div>
    </>
  );
}

function BarsChart({
  runs,
  values,
  maxValue,
  selectedId,
  onSelect,
  ariaLabel,
  thresholdPct,
  color,
  activeColor,
  overColor,
}: {
  runs: FitnessRunPoint[];
  values: Array<number | null>;
  maxValue: number;
  selectedId: string | null;
  onSelect: (run: FitnessRunPoint) => void;
  ariaLabel: string;
  thresholdPct?: number;
  color: string;
  activeColor: string;
  overColor?: string;
}) {
  const n = runs.length;
  if (n === 0) return null;
  const W = 600;
  const H = 88;
  const padX = 6;
  const padTop = 8;
  const padBottom = 12;
  const scaleMax = Math.max(1, maxValue) * 1.12;
  const x = (index: number) =>
    n === 1 ? W / 2 : padX + (index / (n - 1)) * (W - 2 * padX);
  const barW = Math.max(1, (W - 2 * padX) / Math.max(1, n) - 0.8);
  const baseY = H - padBottom;
  const y = (value: number) =>
    baseY - (value / scaleMax) * (H - padTop - padBottom);
  const selectedIndex =
    selectedId != null
      ? runs.findIndex((run) => run.trackId === selectedId)
      : -1;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="hrss-chart-svg hrss-chart-svg--short"
      role="img"
      aria-label={ariaLabel}
    >
      {thresholdPct != null && (
        <line
          x1={padX}
          x2={W - padX}
          y1={y(thresholdPct)}
          y2={y(thresholdPct)}
          stroke="#f1c675"
          strokeWidth="1"
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
        />
      )}
      <line
        x1={padX}
        x2={W - padX}
        y1={baseY}
        y2={baseY}
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      {runs.map((run, index) => {
        const value = values[index];
        if (value == null || value <= 0) return null;
        const selected = selectedId === run.trackId;
        const height = Math.max(1, baseY - y(value));
        return (
          <rect
            key={run.trackId}
            x={x(index) - barW / 2}
            y={baseY - height}
            width={barW}
            height={height}
            rx={Math.min(2, barW / 2)}
            fill={
              selected
                ? activeColor
                : overColor && value > (thresholdPct ?? Infinity)
                  ? overColor
                  : color
            }
            stroke={selected ? '#ffffff' : 'none'}
            strokeWidth={selected ? 1 : 0}
            vectorEffect="non-scaling-stroke"
            className="fitness-bars-rect"
            onClick={() => onSelect(run)}
          >
            <title>
              {fmtDay(run.date)}: {num(value)}
            </title>
          </rect>
        );
      })}
      {selectedIndex >= 0 && (
        <line
          x1={x(selectedIndex)}
          x2={x(selectedIndex)}
          y1={padTop}
          y2={baseY}
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="1.2"
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
          pointerEvents="none"
        />
      )}
    </svg>
  );
}

export default function HrssBreakdown({
  data,
  metric,
  selectedDate,
  onSelectDate,
}: {
  data: FitnessData;
  metric: LoadMetric;
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
}) {
  const runs = useMemo(
    () =>
      (data.runs ?? []).filter(
        (run) => Number.isFinite(run.durationMin) && run.durationMin > 0
      ),
    [data.runs]
  );

  if (runs.length === 0) return null;

  const isHrss = metric === 'hrss';
  const metricLabel = isHrss ? 'HRSS' : 'TRIMP';
  const selectedRun =
    selectedDate != null
      ? runs.find((run) => run.date === selectedDate) ?? null
      : null;
  const selectedId = selectedRun?.trackId ?? null;
  const toggle = (run: FitnessRunPoint) =>
    onSelectDate(selectedDate === run.date ? null : run.date);

  const hrRuns = runs.filter((run) => run.avgHr != null);
  const hours = runs.map((run) => run.durationMin / 60);
  const minutes = runs.map((run) => run.durationMin);
  const maxHours = Math.max(...hours, 0.1);
  const maxMinutes = Math.max(...minutes, 1);
  const hrssWeights = runs.map((run) =>
    run.relativeImpulse != null ? run.relativeImpulse * 100 : null
  );
  const maxHrssWeight = Math.max(
    100,
    ...hrssWeights.filter((value): value is number => value != null)
  );
  const trimpWeights = runs.map((run) =>
    run.durationMin > 0 ? run.trimp / run.durationMin : null
  );
  const maxTrimpWeight = Math.max(
    1,
    ...trimpWeights.filter((value): value is number => value != null)
  );
  const selectedWeight = selectedRun
    ? isHrss
      ? selectedRun.relativeImpulse != null
        ? selectedRun.relativeImpulse * 100
        : null
      : selectedRun.durationMin > 0
        ? selectedRun.trimp / selectedRun.durationMin
        : null
    : null;

  return (
    <div className="hrss-breakdown">
      <div className="fitness-bars-head">
        <div>
          <b>Из чего складывается {metricLabel}</b>
          <span className="fitness-bars-sub">
            {isHrss
              ? 'HRSS = часы × вес пульса к LTHR × 100. Нажми на точку или столбик — покажу пробежку.'
              : 'TRIMP = минуты × вес пульса f(HR). Нажми на точку или столбик — покажу пробежку.'}
          </span>
        </div>
      </div>

      {selectedRun && (
        <div className="fitness-bars-point">
          <b>{fmtDay(selectedRun.date)}</b>
          {selectedRun.avgHr != null && (
            <span>
              Пульс <b>{selectedRun.avgHr}</b> /{' '}
              {isHrss
                ? `LTHR ${selectedRun.lthr}`
                : `HRmax ${selectedRun.maxHr}`}
            </span>
          )}
          <span>
            Время <b>{num(selectedRun.durationMin, 0)} мин</b>
          </span>
          <span>
            {metricLabel}{' '}
            <b>
              {num(isHrss ? selectedRun.trainingLoad : selectedRun.trimp)}
            </b>
          </span>
          {selectedWeight != null && (
            <span>
              {isHrss ? 'Вес пульса' : 'Вес минуты f(HR)'}{' '}
              <b>
                {num(selectedWeight, isHrss ? 0 : 2)}
                {isHrss ? '%' : ''}
              </b>
            </span>
          )}
        </div>
      )}

      <div className="hrss-chart">
        <div className="hrss-chart-title">
          <span>
            {isHrss
              ? 'Средний пульс и LTHR'
              : 'Средний пульс, покой и HRmax'}
          </span>
          <span>уд/мин</span>
        </div>
        <HrChart
          runs={runs}
          thresholds={data.thresholds}
          mode={metric}
          selectedId={selectedId}
          onSelect={toggle}
        />
        <ChartDates runs={hrRuns} />
      </div>

      <div className="hrss-chart-row">
        <div className="hrss-chart">
          <div className="hrss-chart-title">
            <span>Время под нагрузкой</span>
            <span>{isHrss ? 'часы' : 'минуты'}</span>
          </div>
          <BarsChart
            runs={runs}
            values={isHrss ? hours : minutes}
            maxValue={isHrss ? maxHours : maxMinutes}
            selectedId={selectedId}
            onSelect={toggle}
            ariaLabel={
              isHrss
                ? 'Длительность пробежек в часах'
                : 'Длительность пробежек в минутах'
            }
            color="rgba(95, 211, 166, 0.72)"
            activeColor="#86e0bd"
          />
          <div className="hrss-chart-legend">
            <span>
              <i style={{ background: '#5fd3a6' }} />{' '}
              {isHrss ? 'часы пробежки' : 'минуты пробежки'}
            </span>
          </div>
        </div>

        <div className="hrss-chart">
          <div className="hrss-chart-title">
            <span>
              {isHrss ? 'Вес пульса к LTHR' : 'Вес пульса f(HR)'}
            </span>
            <span>{isHrss ? '100% = порог' : 'за минуту'}</span>
          </div>
          <BarsChart
            runs={runs}
            values={isHrss ? hrssWeights : trimpWeights}
            maxValue={isHrss ? maxHrssWeight : maxTrimpWeight}
            selectedId={selectedId}
            onSelect={toggle}
            ariaLabel={
              isHrss
                ? 'Вес пульса пробежки относительно LTHR'
                : 'Вес минуты TRIMP — f(HR)'
            }
            thresholdPct={isHrss ? 100 : undefined}
            color={
              isHrss
                ? 'rgba(232, 168, 56, 0.78)'
                : 'rgba(183, 148, 255, 0.78)'
            }
            activeColor={isHrss ? '#f1c675' : '#c9adff'}
            overColor={isHrss ? 'rgba(255, 122, 122, 0.78)' : undefined}
          />
          <div className="hrss-chart-legend">
            {isHrss ? (
              <>
                <span>
                  <i style={{ background: '#e8a838' }} /> ниже LTHR
                </span>
                <span>
                  <i style={{ background: '#ff7a7a' }} /> выше LTHR
                </span>
              </>
            ) : (
              <span>
                <i style={{ background: '#b794ff' }} />{' '}
                f(HR) = TRIMP / минуты
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
