// src/components/FitnessLoadChart.tsx
//
// Интерактивный график нагрузки из HRSS/TRIMP-модели (CTL 42 / ATL 7 / TSB):
// столбики дневной нагрузки + линии CTL/ATL. Инлайн-график статичный,
// разворачивается кнопкой; в развёрнутом виде доступны выбор дня, зум,
// перетаскивание, pinch и колесо.

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';

import type { FitnessPoint } from '../api';
import { fmtDay, fmtShort } from '../lib/format';
import { enterElementFullscreen, exitFullscreen } from '../lib/fullscreen';
import AppIcon from './AppIcon';

function num(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',');
}

function signed(value: number, digits = 1): string {
  const text = num(Math.abs(value), digits);
  if (Math.abs(value) < 0.05) return '0';
  return `${value > 0 ? '+' : '−'}${text}`;
}

interface ChartGeometry {
  W: number;
  H: number;
  padX: number;
  padTop: number;
  padBottom: number;
  x: (index: number) => number;
  y: (value: number) => number;
  maxValue: number;
  maxLoad: number;
  barW: number;
}

function geometry(series: FitnessPoint[]): ChartGeometry {
  const W = 600;
  const H = 190;
  const padX = 6;
  const padTop = 12;
  const padBottom = 16;
  const n = series.length;
  const maxValue =
    Math.max(1, ...series.map((p) => Math.max(p.ctl, p.atl))) * 1.12;
  const maxLoad = Math.max(1, ...series.map((p) => p.load));
  const x = (index: number) => padX + (index / Math.max(1, n - 1)) * (W - 2 * padX);
  const y = (value: number) =>
    H - padBottom - (value / maxValue) * (H - padTop - padBottom);
  const barW = Math.max(1, (W - 2 * padX) / Math.max(1, n) - 1);
  return { W, H, padX, padTop, padBottom, x, y, maxValue, maxLoad, barW };
}

function ChartSvg({
  series,
  viewStart,
  viewSpan,
  selected,
  className,
}: {
  series: FitnessPoint[];
  viewStart: number;
  viewSpan: number;
  selected: number | null;
  className?: string;
}) {
  const g = geometry(series);
  const n = series.length;
  const line = (key: 'ctl' | 'atl') =>
    series
      .map((p, i) => `${g.x(i).toFixed(1)},${g.y(p[key]).toFixed(1)}`)
      .join(' ');
  const viewWidth = g.W * viewSpan;
  const viewX = g.W * viewStart;
  const point = selected != null ? series[selected] : null;

  return (
    <svg
      viewBox={`${viewX.toFixed(2)} 0 ${viewWidth.toFixed(2)} ${g.H}`}
      preserveAspectRatio="none"
      className={className}
      role="img"
      aria-label="График формы и усталости"
    >
      {[0.25, 0.5, 0.75].map((ratio) => (
        <line
          key={ratio}
          x1={g.padX}
          x2={g.W - g.padX}
          y1={g.padTop + (g.H - g.padTop - g.padBottom) * ratio}
          y2={g.padTop + (g.H - g.padTop - g.padBottom) * ratio}
          stroke="rgba(255,255,255,0.07)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {series.map((p, i) =>
        p.load > 0 ? (
          <rect
            key={p.date}
            x={g.x(i) - g.barW / 2}
            y={g.H - g.padBottom - (p.load / g.maxLoad) * 34}
            width={g.barW}
            height={Math.max(1, (p.load / g.maxLoad) * 34)}
            fill="rgba(232, 168, 56, 0.18)"
          />
        ) : null
      )}
      <polyline
        points={line('atl')}
        fill="none"
        stroke="#7fb3ff"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
      <polyline
        points={line('ctl')}
        fill="none"
        stroke="#f1c675"
        strokeWidth="2.1"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
      {selected != null && point && selected >= 0 && selected < n && (
        <g pointerEvents="none">
          <line
            x1={g.x(selected)}
            y1={g.padTop}
            x2={g.x(selected)}
            y2={g.H - g.padBottom}
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="1.2"
            strokeDasharray="4 3"
            vectorEffect="non-scaling-stroke"
          />
          <circle
            cx={g.x(selected)}
            cy={g.y(point.atl)}
            r={3.4}
            fill="#7fb3ff"
            stroke="#12161f"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          <circle
            cx={g.x(selected)}
            cy={g.y(point.ctl)}
            r={3.4}
            fill="#e8a838"
            stroke="#12161f"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      )}
    </svg>
  );
}

function ChartDates({
  series,
  viewStart,
  viewSpan,
}: {
  series: FitnessPoint[];
  viewStart: number;
  viewSpan: number;
}) {
  const n = series.length;
  const at = (fraction: number) => {
    const index = Math.max(
      0,
      Math.min(n - 1, Math.round(fraction * (n - 1)))
    );
    return fmtShort(series[index].date);
  };
  return (
    <div className="fitness-chart-dates">
      <span>{at(viewStart)}</span>
      <span>{at(viewStart + viewSpan / 2)}</span>
      <span>{at(viewStart + viewSpan)}</span>
    </div>
  );
}

export default function FitnessLoadChart({
  series,
  days,
  selectedDate,
}: {
  series: FitnessPoint[];
  days: number;
  selectedDate?: string | null;
}) {
  const externalSelected =
    selectedDate != null
      ? series.findIndex((point) => point.date === selectedDate)
      : -1;
  const inlineSelected = externalSelected >= 0 ? externalSelected : null;
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewStart, setViewStart] = useState(0);
  const [viewSpan, setViewSpan] = useState(1);
  const [selected, setSelected] = useState<number | null>(null);

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const chartMoved = useRef(false);
  const chartPointers = useRef(new Map<number, { x: number; y: number }>());
  const chartGesture = useRef<null | {
    mode: 'pan' | 'pinch';
    startX: number;
    startY: number;
    startStart: number;
    startSpan: number;
    startDistance: number;
    center: number;
  }>(null);

  const minSpan = days >= 180 ? 1 / 6 : 0.25;

  const clamp = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(max, value));

  const resetView = useCallback(
    (withLatest = false) => {
      setViewStart(0);
      setViewSpan(1);
      setSelected(withLatest && series.length > 0 ? series.length - 1 : null);
      chartPointers.current.clear();
      chartGesture.current = null;
      chartMoved.current = false;
    },
    [series.length]
  );

  // Смена периода или обновление серии сбрасывает окно и выбор дня.
  useEffect(() => {
    resetView(true);
  }, [days, series.length, series[series.length - 1]?.date, resetView]);

  const closeExpanded = useCallback(async () => {
    const orientation = screen.orientation as ScreenOrientation & {
      unlock?: () => void;
    };
    try {
      orientation.unlock?.();
    } catch {
      /* не поддерживается */
    }
    await exitFullscreen();
    setOverlayOpen(false);
    setDialogOpen(false);
  }, []);

  useEffect(() => {
    if (!overlayOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') void closeExpanded();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [overlayOpen, closeExpanded]);

  const openExpanded = () => {
    if (series.length < 2) return;
    resetView(true);
    if (window.matchMedia('(max-width: 760px)').matches) {
      setOverlayOpen(true);
      window.setTimeout(async () => {
        if (!overlayRef.current) return;
        const entered = await enterElementFullscreen(overlayRef.current);
        if (entered) {
          const orientation = screen.orientation as ScreenOrientation & {
            lock?: (value: string) => Promise<void>;
          };
          try {
            await orientation.lock?.('landscape');
          } catch {
            /* iOS и часть браузеров не умеют блокировать ориентацию */
          }
        }
      }, 60);
    } else {
      setDialogOpen(true);
    }
  };

  const selectAt = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (chartMoved.current || series.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const fraction = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const world = viewStart + fraction * viewSpan;
    const index = Math.round(world * (series.length - 1));
    setSelected(clamp(index, 0, series.length - 1));
  };

  const zoomChart = (factor: number) => {
    setViewSpan((span) => {
      const next = clamp(span * factor, minSpan, 1);
      setViewStart((start) =>
        clamp(start + span / 2 - next / 2, 0, 1 - next)
      );
      return next;
    });
  };

  const chartPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    chartMoved.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    chartPointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const points = [...chartPointers.current.values()];
    if (points.length === 1) {
      chartGesture.current = {
        mode: 'pan',
        startX: event.clientX,
        startY: event.clientY,
        startStart: viewStart,
        startSpan: viewSpan,
        startDistance: 0,
        center: 0.5,
      };
    } else if (points.length === 2) {
      const [a, b] = points;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const rect = event.currentTarget.getBoundingClientRect();
      const center = clamp((((a.x + b.x) / 2) - rect.left) / rect.width, 0, 1);
      chartGesture.current = {
        mode: 'pinch',
        startX: 0,
        startY: 0,
        startStart: viewStart,
        startSpan: viewSpan,
        startDistance: Math.max(1, distance),
        center,
      };
    }
  };

  const chartPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointer = chartPointers.current.get(event.pointerId);
    if (!pointer) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    const gesture = chartGesture.current;
    if (!gesture) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (
      Math.abs(event.clientX - gesture.startX) > 8 ||
      Math.abs(event.clientY - gesture.startY) > 8
    ) {
      chartMoved.current = true;
    }
    if (gesture.mode === 'pan' && chartPointers.current.size === 1) {
      const dx = event.clientX - gesture.startX;
      setViewStart(
        clamp(
          gesture.startStart - (dx / rect.width) * gesture.startSpan,
          0,
          1 - gesture.startSpan
        )
      );
      return;
    }
    const points = [...chartPointers.current.values()];
    if (gesture.mode === 'pinch' && points.length >= 2) {
      const [a, b] = points;
      const distance = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const span = clamp(
        gesture.startSpan * (gesture.startDistance / distance),
        minSpan,
        1
      );
      const world = gesture.startStart + gesture.center * gesture.startSpan;
      setViewSpan(span);
      setViewStart(clamp(world - gesture.center * span, 0, 1 - span));
    }
  };

  const chartPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    chartPointers.current.delete(event.pointerId);
    if (chartPointers.current.size < 2) chartGesture.current = null;
  };

  const chartWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const cursor = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const factor = event.deltaY > 0 ? 1.12 : 0.89;
    setViewSpan((span) => {
      const next = clamp(span * factor, minSpan, 1);
      const world = viewStart + cursor * span;
      setViewStart(clamp(world - cursor * next, 0, 1 - next));
      return next;
    });
  };

  const point = selected != null ? series[selected] : null;

  if (series.length < 2) {
    return (
      <div className="fitness-empty">
        Пока мало данных для графика — нужны пробежки минимум за два дня.
      </div>
    );
  }

  const pointStrip = point && (
    <div className="load-point fitness-load-point">
      <b>{fmtDay(point.date)}</b>
      <span>
        Форма (CTL) <b>{num(point.ctl)}</b>
      </span>
      <span>
        Усталость (ATL) <b>{num(point.atl)}</b>
      </span>
      <span>
        Баланс (TSB) <b>{signed(point.tsb)}</b>
      </span>
      <span>
        Нагрузка за день <b>{num(point.load)}</b>
      </span>
      <span>
        Ramp rate <b>{signed(point.rampRate)}</b>
      </span>
    </div>
  );

  const legend = (
    <div className="fitness-chart-legend">
      <span className="fitness-legend fitness-legend--ctl">Форма (CTL)</span>
      <span className="fitness-legend fitness-legend--atl">Усталость (ATL)</span>
      <span className="fitness-legend fitness-legend--load">
        Нагрузка за день
      </span>
    </div>
  );

  const chartControls = (
    <div
      className="fitness-load-tools"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <Button
        size="small"
        text
        rounded
        aria-label="Уменьшить масштаб"
        onClick={() => zoomChart(1.25)}
      >
        <AppIcon name="remove" size={16} />
      </Button>
      <span>{Math.round((1 / viewSpan) * 10) / 10}×</span>
      <Button
        size="small"
        text
        rounded
        aria-label="Увеличить масштаб"
        onClick={() => zoomChart(0.8)}
      >
        <AppIcon name="add" size={16} />
      </Button>
      <Button
        size="small"
        text
        rounded
        aria-label="Сбросить масштаб"
        title="Сбросить масштаб"
        onClick={() => resetView(true)}
      >
        <AppIcon name="restart_alt" size={16} />
      </Button>
    </div>
  );

  const expandedBody = (
    <div className="fitness-load-body">
      <div className="fitness-load-chart-area">
        <div
          className="fitness-load-chart"
          onPointerDown={chartPointerDown}
          onPointerMove={chartPointerMove}
          onPointerUp={chartPointerUp}
          onPointerCancel={chartPointerUp}
          onWheel={chartWheel}
          onClick={selectAt}
        >
          <ChartSvg
            series={series}
            viewStart={viewStart}
            viewSpan={viewSpan}
            selected={selected}
            className="fitness-chart-svg"
          />
          {chartControls}
        </div>
        <ChartDates
          series={series}
          viewStart={viewStart}
          viewSpan={viewSpan}
        />
      </div>
      {pointStrip}
      {legend}
      <div className="account-hint fitness-load-hint">
        Щипок или колесо — масштаб, перетаскивание — сдвиг. Нажмите на день —
        показатели.
      </div>
    </div>
  );

  return (
    <>
      <div className="fitness-chart">
        {legend}
        <div className="fitness-chart-plot">
          <ChartSvg
            series={series}
            viewStart={0}
            viewSpan={1}
            selected={inlineSelected}
            className="fitness-chart-svg"
          />
          <Button
            size="small"
            text
            rounded
            className="fitness-chart-fs"
            aria-label="Развернуть график нагрузки"
            title="Развернуть график"
            onClick={openExpanded}
          >
            <AppIcon name="open_in_full" size={18} />
          </Button>
        </div>
        <ChartDates series={series} viewStart={0} viewSpan={1} />
      </div>

      <Dialog
        visible={dialogOpen}
        onHide={() => setDialogOpen(false)}
        header="Форма и нагрузка"
        className="fitness-load-dialog"
        style={{ width: '96vw', height: '92vh', maxWidth: 'none' }}
        modal
        maximizable
        dismissableMask
      >
        {expandedBody}
      </Dialog>

      {overlayOpen && (
        <div className="fitness-load-overlay" ref={overlayRef}>
          <div className="fitness-load-overlay-head">
            <b>Форма и нагрузка</b>
            <Button
              size="small"
              text
              rounded
              aria-label="Закрыть полноэкранный график"
              onClick={() => void closeExpanded()}
            >
              <AppIcon name="close" size={20} />
            </Button>
          </div>
          <div className="fitness-load-overlay-rotate">
            Поверните телефон горизонтально — график станет шире
          </div>
          {expandedBody}
        </div>
      )}
    </>
  );
}
