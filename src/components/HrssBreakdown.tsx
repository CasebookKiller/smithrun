// src/components/HrssBreakdown.tsx
//
// «Из чего складывается HRSS»: три компактных графика по показателям,
// которые участвуют в расчёте — средний пульс (с LTHR и пульсом покоя),
// время под нагрузкой и вес пульса относительно LTHR.

import { useMemo, useState } from 'react';

import type { FitnessData, FitnessRunPoint } from '../api';
import { fmtDay, fmtShort } from '../lib/format';

function num(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',');
}

function ChartDates({
  runs,
}: {
  runs: FitnessRunPoint[];
}) {
  const n = runs.length;
  if (n === 0) return null;
  const at = (fraction: number) =>
    fmtShort(runs[Math.min(n - 1, Math.max(0, Math.round(fraction * (n - 1))))].date);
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
  selectedId,
  onSelect,
}: {
  runs: FitnessRunPoint[];
  thresholds: FitnessData['thresholds'];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const points = runs
    .map((run) => run)
    .filter((run) => run.avgHr != null);
  if (points.length === 0) {
    return (
      <div className="hrss-empty">
        Нет пробежек с пульсом за этот период.
      </div>
    );
  }

  const lthr = thresholds.lthr;
  const resting = thresholds.restingHr;
  const values = points.flatMap((run) => [run.avgHr as number, run.lthr]);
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
    padTop + ((maxHr - hr) / Math.max(1, maxHr - minHr)) * (H - padTop - padBottom);
  const line = points
    .map((run, index) => `${x(index).toFixed(1)},${y(run.avgHr as number).toFixed(1)}`)
    .join(' ');
  const yLthr = y(lthr);
  const yRest = y(resting);

  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="hrss-chart-svg"
        role="img"
        aria-label="Средний пульс на пробежках относительно LTHR и пульса покоя"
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
          y1={yLthr}
          y2={yLthr}
          stroke="#f1c675"
          strokeWidth="1"
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={padX}
          x2={W - padX}
          y1={yRest}
          y2={yRest}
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
              onClick={() => onSelect(run.trackId)}
            >
              <title>
                {fmtDay(run.date)}: пульс {run.avgHr} · LTHR {run.lthr} ·
                HRSS {num(run.trainingLoad)}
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
          <i style={{ background: '#f1c675' }} /> LTHR {lthr}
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
  onSelect: (id: string) => void;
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

  return (
    <>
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
              onClick={() => onSelect(run.trackId)}
            >
              <title>
                {fmtDay(run.date)}: {num(value)}
              </title>
            </rect>
          );
        })}
      </svg>
    </>
  );
}

export default function HrssBreakdown({ data }: { data: FitnessData }) {
  const runs = useMemo(
    () =>
      (data.runs ?? []).filter(
        (run) => Number.isFinite(run.durationMin) && run.durationMin > 0
      ),
    [data.runs]
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (runs.length === 0) return null;

  const toggle = (id: string) =>
    setSelectedId((current) => (current === id ? null : id));
  const selectedRun = runs.find((run) => run.trackId === selectedId) ?? null;

  const hours = runs.map((run) => run.durationMin / 60);
  const maxHours = Math.max(...hours, 0.1);
  const weights = runs.map((run) =>
    run.relativeImpulse != null ? run.relativeImpulse * 100 : null
  );
  const maxWeight = Math.max(
    100,
    ...weights.filter((value): value is number => value != null)
  );
  const selectedWeight =
    selectedRun?.relativeImpulse != null
      ? selectedRun.relativeImpulse * 100
      : null;

  return (
    <div className="hrss-breakdown">
      <div className="fitness-bars-head">
        <div>
          <b>Из чего складывается HRSS</b>
          <span className="fitness-bars-sub">
            HRSS = время × вес пульса × 100. Нажми на точку или столбик —
            покажу пробежку.
          </span>
        </div>
      </div>

      {selectedRun && (
        <div className="fitness-bars-point">
          <b>{fmtDay(selectedRun.date)}</b>
          {selectedRun.avgHr != null && (
            <span>
              Пульс <b>{selectedRun.avgHr}</b> / LTHR {selectedRun.lthr}
            </span>
          )}
          <span>
            Время <b>{num(selectedRun.durationMin, 0)} мин</b>
          </span>
          <span>
            HRSS <b>{num(selectedRun.trainingLoad)}</b>
          </span>
          {selectedWeight != null && (
            <span>
              Вес пульса <b>{num(selectedWeight, 0)}%</b>
            </span>
          )}
        </div>
      )}

      <div className="hrss-chart">
        <div className="hrss-chart-title">
          <span>Средний пульс и LTHR</span>
          <span>уд/мин</span>
        </div>
        <HrChart
          runs={runs}
          thresholds={data.thresholds}
          selectedId={selectedId}
          onSelect={toggle}
        />
        <ChartDates runs={runs} />
      </div>

      <div className="hrss-chart-row">
        <div className="hrss-chart">
          <div className="hrss-chart-title">
            <span>Время под нагрузкой</span>
            <span>часы</span>
          </div>
          <BarsChart
            runs={runs}
            values={hours}
            maxValue={maxHours}
            selectedId={selectedId}
            onSelect={toggle}
            ariaLabel="Длительность пробежек в часах"
            color="rgba(127, 179, 255, 0.72)"
            activeColor="#9cc4ff"
          />
          <div className="hrss-chart-legend">
            <span>
              <i style={{ background: '#7fb3ff' }} /> длительность пробежки
            </span>
          </div>
        </div>

        <div className="hrss-chart">
          <div className="hrss-chart-title">
            <span>Вес пульса к LTHR</span>
            <span>100% = порог</span>
          </div>
          <BarsChart
            runs={runs}
            values={weights}
            maxValue={maxWeight}
            selectedId={selectedId}
            onSelect={toggle}
            ariaLabel="Вес пульса пробежки относительно LTHR"
            thresholdPct={100}
            color="rgba(232, 168, 56, 0.78)"
            activeColor="#f1c675"
            overColor="rgba(255, 122, 122, 0.78)"
          />
          <div className="hrss-chart-legend">
            <span>
              <i style={{ background: '#e8a838' }} /> ниже LTHR
            </span>
            <span>
              <i style={{ background: '#ff7a7a' }} /> выше LTHR
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
