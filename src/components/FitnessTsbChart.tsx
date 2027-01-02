// src/components/FitnessTsbChart.tsx
//
// Отдельный график TSB = CTL − ATL: столбцы выше нуля — свежесть,
// ниже нуля — усталость. Связан с выбором дня на остальных графиках
// раздела «Нагрузка».

import { useState, type MouseEvent as ReactMouseEvent } from 'react';

import type { FitnessPoint } from '../api';
import { fmtDay, fmtShort } from '../lib/format';

function num(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',');
}

function signed(value: number, digits = 1): string {
  const text = num(Math.abs(value), digits);
  if (Math.abs(value) < 0.05) return '0';
  return `${value > 0 ? '+' : '−'}${text}`;
}

function tsbStatus(tsb: number): string {
  if (tsb >= 10) return 'свежий, можно грузить';
  if (tsb >= -10) return 'рабочая форма';
  if (tsb >= -25) return 'под нагрузкой';
  return 'глубоко уставший';
}

export default function FitnessTsbChart({
  series,
  selectedDate,
  onSelectDate,
}: {
  series: FitnessPoint[];
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const n = series.length;

  if (n < 2) return null;

  const W = 600;
  const H = 132;
  const padX = 6;
  const padTop = 10;
  const padBottom = 12;
  const plotTop = padTop;
  const plotBottom = H - padBottom;
  const plotH = plotBottom - plotTop;
  const tsbs = series.map((point) => point.tsb);
  const maxPos = Math.max(0, ...tsbs);
  const minNeg = Math.min(0, ...tsbs);
  const current = series[n - 1];
  const posScale = Math.max(5, maxPos) * 1.12;
  const negScale = Math.max(5, Math.abs(minNeg)) * 1.12;
  const zeroY =
    plotTop + (plotH * posScale) / (posScale + negScale);
  const upPx = zeroY - plotTop;
  const downPx = plotBottom - zeroY;
  const x = (index: number) =>
    padX + (index / (n - 1)) * (W - 2 * padX);
  const barW = Math.max(1, (W - 2 * padX) / Math.max(1, n) - 0.8);
  const selectedIndex =
    selectedDate != null
      ? series.findIndex((point) => point.date === selectedDate)
      : -1;
  const activeIndex =
    hoverIndex != null
      ? hoverIndex
      : selectedIndex >= 0 && selectedIndex < n
        ? selectedIndex
        : null;
  const activePoint =
    activeIndex != null ? series[activeIndex] : null;
  const dates = [0, Math.round((n - 1) / 2), n - 1];

  const pickIndex = (event: ReactMouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const fraction = Math.max(
      0,
      Math.min(1, (event.clientX - rect.left) / rect.width)
    );
    return Math.round(fraction * (n - 1));
  };

  return (
    <div className="fitness-tsb-chart">
      <div className="fitness-tsb-head">
        <div>
          <b>TSB — свежесть и усталость</b>
          <span className="fitness-tsb-sub">
            TSB = CTL − ATL по дням. Столбцы выше нуля — свежесть, ниже —
            усталость.
          </span>
        </div>
        <div className="fitness-tsb-legend">
          <span><i className="is-pos" /> ≥ 0 · свежесть</span>
          <span><i className="is-neg" /> &lt; 0 · усталость</span>
        </div>
      </div>

      <div className="fitness-tsb-stats">
        <span>
          Сейчас <b>{signed(current.tsb)}</b>{' '}
          <span className="fitness-muted">({tsbStatus(current.tsb)})</span>
        </span>
        <span>
          Макс <b>{signed(maxPos)}</b>
        </span>
        <span>
          Мин <b>{signed(minNeg)}</b>
        </span>
      </div>

      <div
        className="fitness-tsb-plot"
        onMouseMove={(event) => setHoverIndex(pickIndex(event))}
        onMouseLeave={() => setHoverIndex(null)}
        onClick={(event) => {
          const index = pickIndex(event);
          if (index == null) return;
          const date = series[index].date;
          onSelectDate(selectedDate === date ? null : date);
        }}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="fitness-tsb-svg"
          role="img"
          aria-label="Гистограмма TSB: свежесть и усталость по дням"
        >
          {[0.25, 0.5, 0.75].map((ratio) => (
            <line
              key={ratio}
              x1={padX}
              x2={W - padX}
              y1={plotTop + plotH * ratio}
              y2={plotTop + plotH * ratio}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <line
            x1={padX}
            x2={W - padX}
            y1={zeroY}
            y2={zeroY}
            stroke="rgba(255,255,255,0.3)"
            strokeWidth="1"
            strokeDasharray="4 4"
            vectorEffect="non-scaling-stroke"
          />
          {series.map((point, index) => {
            if (Math.abs(point.tsb) < 0.2) return null;
            const isPos = point.tsb >= 0;
            const height = Math.max(
              1,
              isPos
                ? (point.tsb / posScale) * upPx
                : (Math.abs(point.tsb) / negScale) * downPx
            );
            const isSelected = selectedIndex === index;
            const isHovered = hoverIndex === index;
            return (
              <rect
                key={`tsb-${point.date}`}
                x={x(index) - barW / 2}
                y={isPos ? zeroY - height : zeroY}
                width={barW}
                height={height}
                rx={Math.min(2, barW / 2)}
                fill={isPos ? '#8ed08e' : '#e0705a'}
                opacity={isSelected ? 1 : isHovered ? 0.95 : 0.72}
                stroke={isSelected ? '#ffffff' : 'none'}
                strokeWidth={isSelected ? 1.4 : 0}
                vectorEffect="non-scaling-stroke"
              >
                <title>
                  {fmtDay(point.date)}: TSB {signed(point.tsb)} · CTL{' '}
                  {num(point.ctl)} · ATL {num(point.atl)}
                </title>
              </rect>
            );
          })}
          {activeIndex != null && activeIndex >= 0 && activeIndex < n && (
            <g pointerEvents="none">
              <line
                x1={x(activeIndex)}
                x2={x(activeIndex)}
                y1={plotTop}
                y2={plotBottom}
                stroke="rgba(255,255,255,0.55)"
                strokeWidth="1.2"
                strokeDasharray="4 3"
                vectorEffect="non-scaling-stroke"
              />
              <circle
                cx={x(activeIndex)}
                cy={
                  series[activeIndex].tsb >= 0
                    ? zeroY -
                      Math.min(
                        upPx,
                        (series[activeIndex].tsb / posScale) * upPx
                      )
                    : zeroY +
                      Math.min(
                        downPx,
                        (Math.abs(series[activeIndex].tsb) / negScale) *
                          downPx
                      )
                }
                r={3}
                fill={series[activeIndex].tsb >= 0 ? '#8ed08e' : '#e0705a'}
                stroke="#12161f"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          )}
        </svg>
      </div>
      <div className="fitness-chart-dates">
        {dates.map((index, i) => (
          <span key={`${index}-${i}`}>{fmtShort(series[index].date)}</span>
        ))}
      </div>

      {activePoint ? (
        <div className="fitness-tsb-point">
          <b>{fmtDay(activePoint.date)}</b>
          <span>
            TSB <b>{signed(activePoint.tsb)}</b>
          </span>
          <span>
            CTL <b>{num(activePoint.ctl)}</b>
          </span>
          <span>
            ATL <b>{num(activePoint.atl)}</b>
          </span>
          <span>
            Нагрузка <b>{num(activePoint.load)}</b>
          </span>
          <span>
            Ramp <b>{signed(activePoint.rampRate)}</b>
          </span>
        </div>
      ) : (
        <div className="account-hint fitness-tsb-hint">
          Нажми на столбик — выделю день на всех графиках раздела.
        </div>
      )}
    </div>
  );
}
