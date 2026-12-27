// src/components/FitnessLoadBars.tsx
//
// Диаграмма дневной нагрузки под графиком формы: отдельно показывает
// HRSS (основа CTL/ATL) и TRIMP для сравнения.

import { useMemo } from 'react';

import type { FitnessPoint } from '../api';
import { fmtDay, fmtShort } from '../lib/format';

export type LoadMetric = 'hrss' | 'trimp';

function num(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',');
}

export default function FitnessLoadBars({
  series,
  metric,
  onMetricChange,
  selectedDate,
  onSelectDate,
}: {
  series: FitnessPoint[];
  metric: LoadMetric;
  onMetricChange: (metric: LoadMetric) => void;
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
}) {

  const values = useMemo(
    () =>
      series.map((point) => ({
        date: point.date,
        value:
          metric === 'hrss' ? point.load : Math.max(0, point.trimp ?? 0),
      })),
    [series, metric]
  );

  const n = values.length;
  const maxValue = Math.max(1, ...values.map((point) => point.value));
  const total = values.reduce((sum, point) => sum + point.value, 0);
  const last7 = values
    .slice(-7)
    .reduce((sum, point) => sum + point.value, 0);
  const activeDays = values.filter((point) => point.value > 0).length;
  const selectedIndex =
    selectedDate != null
      ? values.findIndex((point) => point.date === selectedDate)
      : -1;
  const selectedPoint =
    selectedIndex >= 0 && selectedIndex < n ? values[selectedIndex] : null;

  if (n < 2) return null;

  const W = 600;
  const H = 92;
  const padX = 6;
  const padTop = 8;
  const padBottom = 12;
  const scaleMax = maxValue * 1.12;
  const x = (index: number) =>
    n === 1 ? W / 2 : padX + (index / (n - 1)) * (W - 2 * padX);
  const barW = Math.max(1, (W - 2 * padX) / Math.max(1, n) - 0.8);
  const y = (value: number) =>
    H - padBottom - (value / scaleMax) * (H - padTop - padBottom);
  const baseY = H - padBottom;
  const fill =
    metric === 'hrss' ? 'rgba(232, 168, 56, 0.78)' : 'rgba(127, 179, 255, 0.72)';
  const fillActive = metric === 'hrss' ? '#f1c675' : '#9cc4ff';
  const dates = [0, Math.round((n - 1) / 2), n - 1];

  return (
    <div className="fitness-load-bars">
      <div className="fitness-bars-head">
        <div>
          <b>Дневная нагрузка</b>
          <span className="fitness-bars-sub">
            {metric === 'hrss'
              ? 'HRSS — основа CTL (42 дн) и ATL (7 дн).'
              : 'TRIMP — для сравнения; CTL/ATL — по HRSS.'}
          </span>
        </div>
        <div
          className="fitness-bars-toggle"
          role="group"
          aria-label="Метрика нагрузки"
        >
          <button
            type="button"
            className={`prep-chip${metric === 'hrss' ? ' is-active' : ''}`}
            onClick={() => onMetricChange('hrss')}
          >
            HRSS
          </button>
          <button
            type="button"
            className={`prep-chip${metric === 'trimp' ? ' is-active' : ''}`}
            onClick={() => onMetricChange('trimp')}
          >
            TRIMP
          </button>
        </div>
      </div>

      {activeDays === 0 ? (
        <div className="fitness-bars-empty">
          За этот период нет дневной нагрузки — выбери диапазон больше или
          добавь пробежки с пульсом.
        </div>
      ) : (
        <>
          <div className="fitness-bars-stats">
            <span>
              Сумма за период <b>{num(total)}</b>
            </span>
            <span>
              За 7 дней <b>{num(last7)}</b>
            </span>
            <span>
              Макс. день <b>{num(maxValue)}</b>
            </span>
            <span>
              Дней с нагрузкой <b>{activeDays}</b>
            </span>
          </div>

          <div className="fitness-bars-plot">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="fitness-bars-svg"
              role="img"
              aria-label={`Диаграмма дневной нагрузки ${metric.toUpperCase()}`}
            >
              {[0.5].map((ratio) => (
                <line
                  key={ratio}
                  x1={padX}
                  x2={W - padX}
                  y1={padTop + (baseY - padTop) * ratio}
                  y2={padTop + (baseY - padTop) * ratio}
                  stroke="rgba(255,255,255,0.07)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              <line
                x1={padX}
                x2={W - padX}
                y1={baseY}
                y2={baseY}
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
              {values.map((point, index) => {
                if (point.value <= 0) {
                  if (selectedIndex !== index) return null;
                }
                const isSelected = selectedIndex === index;
                const height =
                  point.value > 0
                    ? Math.max(1, baseY - y(point.value))
                    : 1;
                return (
                  <rect
                    key={point.date}
                    x={x(index) - barW / 2}
                    y={baseY - height}
                    width={barW}
                    height={height}
                    rx={Math.min(2, barW / 2)}
                    fill={isSelected ? fillActive : fill}
                    stroke={isSelected ? '#ffffff' : 'none'}
                    strokeWidth={isSelected ? 1.5 : 0}
                    vectorEffect="non-scaling-stroke"
                    className="fitness-bars-rect"
                    onClick={() =>
                      onSelectDate(selectedDate === point.date ? null : point.date)
                    }
                  >
                    <title>
                      {fmtDay(point.date)}: {metric.toUpperCase()}{' '}
                      {num(point.value)}
                    </title>
                  </rect>
                );
              })}
              {selectedIndex >= 0 && selectedIndex < n && (
                <line
                  x1={x(selectedIndex)}
                  x2={x(selectedIndex)}
                  y1={padTop}
                  y2={baseY}
                  stroke="rgba(255,255,255,0.55)"
                  strokeDasharray="4 3"
                  strokeWidth="1.2"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />
              )}
            </svg>
          </div>
          <div className="fitness-chart-dates">
            {dates.map((index, i) => (
              <span key={`${index}-${i}`}>{fmtShort(values[index].date)}</span>
            ))}
          </div>

          {selectedPoint ? (
            <div className="fitness-bars-point">
              <b>{fmtDay(selectedPoint.date)}</b>
              <span>
                {metric.toUpperCase()} <b>{num(selectedPoint.value)}</b>
              </span>
              {metric === 'hrss' ? (
                <>
                  <span>
                    CTL <b>{num(series[selectedIndex].ctl)}</b>
                  </span>
                  <span>
                    ATL <b>{num(series[selectedIndex].atl)}</b>
                  </span>
                </>
              ) : null}
            </div>
          ) : (
            <div className="account-hint fitness-bars-hint">
              Нажми на столбик — покажу значение за день.
            </div>
          )}
        </>
      )}
    </div>
  );
}
