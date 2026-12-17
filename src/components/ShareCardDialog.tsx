// src/components/ShareCardDialog.tsx
//
// Карточка пробежки для сторис и ленты (owner-only). Рисуем на canvas
// в размере формата: 1080×1920 или 1080×1080, затем отдаём PNG.
// Первый заход: два шаблона — «Цифры» и «График» (пульс/скорость/высота
// или сплиты по км, если есть секундные данные).

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';

import type { TrainingRunDetail } from '../api';
import { shortKm } from '../lib/format';
import { withBase } from '../lib/router';
import AppIcon from './AppIcon';

type CardFormat = 'story' | 'square';
type CardTemplate = 'stats' | 'chart';
type ChartMetric = 'hr' | 'pace' | 'elevation';

const CHART_METRICS: Array<{ id: ChartMetric; label: string }> = [
  { id: 'hr', label: 'Пульс' },
  { id: 'pace', label: 'Темп' },
  { id: 'elevation', label: 'Высота' },
];

/** Фирменные фоны карточки. Первый — по умолчанию. */
const CARD_BACKGROUNDS = [
  { id: 'dawn', label: 'Рассвет', src: '/cards/bg-dawn.svg' },
  { id: 'sunset', label: 'Закат', src: '/cards/bg-sunset.svg' },
  { id: 'night', label: 'Ночной город', src: '/cards/bg-night.svg' },
  { id: 'forest', label: 'Лес', src: '/cards/bg-forest.svg' },
  { id: 'track', label: 'Стадион', src: '/cards/bg-track.svg' },
  { id: 'sea', label: 'Море', src: '/cards/bg-sea.svg' },
  { id: 'dubai', label: 'Дубай', src: '/cards/bg-dubai.svg' },
];
const DEFAULT_BG = CARD_BACKGROUNDS[0].id;

const CARD_DIMS: Record<CardFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  square: { w: 1080, h: 1080 },
};

const BG = '#12161f';
const GOLD = '#e8a838';
const WHITE = '#ffffff';
const MUTED = '#8b93a7';

const EFFORT_LABELS: Record<string, string> = {
  recovery: 'восстановление',
  easy: 'лёгкая',
  tempo: 'темповая',
  intervals: 'интервалы',
  long: 'длинная',
  race: 'забег',
};

interface LineChartData {
  kind: 'line';
  metric: ChartMetric;
  label: string;
  unit: string;
  values: (number | null)[];
  min: number;
  max: number;
  color: string;
  /** Быстрее (меньше сек/км) — выше на графике. */
  invertY: boolean;
  info: string;
}

interface SplitsChartData {
  kind: 'splits';
  label: string;
  splits: Array<{ km: number; durationSec: number }>;
}

type ChartData = LineChartData | SplitsChartData;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function fmtDuration(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const total = Math.max(0, Math.round(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${pad2(m)}:${pad2(s)}`
    : `${m}:${pad2(s)}`;
}

function fmtPace(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return '—';
  const total = Math.round(sec);
  return `${Math.floor(total / 60)}:${pad2(total % 60)}`;
}

function fmtDateLong(value: string): string {
  const day = value.slice(0, 10);
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(Date.UTC(y, m - 1, d))
    .toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    })
    .replace(/\s*г\.$/, '');
}

function rgba(hex: string, alpha: number): string {
  const raw = hex.replace('#', '');
  const n = parseInt(raw, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function setFont(
  ctx: CanvasRenderingContext2D,
  weight: number,
  size: number
): void {
  ctx.font = `${weight} ${size}px Inter, system-ui, -apple-system, 'Segoe UI', sans-serif`;
}

function truncate(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trimEnd()}…`;
}

function validCount(values: (number | null)[] | undefined): number {
  if (!values) return 0;
  let count = 0;
  for (const v of values) {
    if (v != null && Number.isFinite(v)) count += 1;
  }
  return count;
}

function paceValuesFromSpeed(
  speedKmh: (number | null)[]
): (number | null)[] {
  return speedKmh.map((value) => {
    if (value == null || !Number.isFinite(value) || value <= 0.5) return null;
    return 3600 / value;
  });
}

function availableChartMetrics(run: TrainingRunDetail): ChartMetric[] {
  const detail = run.detail;
  if (!detail) return [];
  const metrics: ChartMetric[] = [];
  if (validCount(detail.hr) >= 2) metrics.push('hr');
  if (validCount(paceValuesFromSpeed(detail.speedKmh)) >= 2) {
    metrics.push('pace');
  }
  if (validCount(detail.elevationM) >= 2) metrics.push('elevation');
  return metrics;
}

function buildLineChart(
  run: TrainingRunDetail,
  metric: ChartMetric
): LineChartData | null {
  const detail = run.detail;
  if (!detail) return null;

  if (metric === 'hr') {
    if (validCount(detail.hr) < 2) return null;
    const nums = detail.hr.filter(
      (v): v is number => v != null && Number.isFinite(v)
    );
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const avg = nums.reduce((sum, v) => sum + v, 0) / nums.length;
    return {
      kind: 'line',
      metric,
      label: 'Пульс',
      unit: 'уд/мин',
      values: detail.hr,
      min,
      max,
      color: '#e05a5a',
      invertY: false,
      info: `ср. ${Math.round(avg)} · ${Math.round(min)}–${Math.round(max)} уд/мин`,
    };
  }

  if (metric === 'pace') {
    const values = paceValuesFromSpeed(detail.speedKmh);
    if (validCount(values) < 2) return null;
    const nums = values.filter(
      (v): v is number => v != null && Number.isFinite(v)
    );
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const avg =
      run.summary.paceSecPerKm != null
        ? run.summary.paceSecPerKm
        : nums.reduce((sum, v) => sum + v, 0) / nums.length;
    return {
      kind: 'line',
      metric,
      label: 'Темп',
      unit: '/км',
      values,
      min,
      max,
      color: GOLD,
      invertY: true,
      info: `ср. ${fmtPace(avg)} · ${fmtPace(min)}–${fmtPace(max)} /км`,
    };
  }

  if (metric === 'elevation') {
    if (validCount(detail.elevationM) < 2) return null;
    const nums = detail.elevationM.filter(
      (v): v is number => v != null && Number.isFinite(v)
    );
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    return {
      kind: 'line',
      metric,
      label: 'Высота',
      unit: 'м',
      values: detail.elevationM,
      min,
      max,
      color: '#6c7cff',
      invertY: false,
      info: `${Math.round(min)}–${Math.round(max)} м`,
    };
  }
  return null;
}

function buildChart(
  run: TrainingRunDetail,
  metric: ChartMetric | null
): ChartData | null {
  if (metric) {
    const line = buildLineChart(run, metric);
    if (line) return line;
  }
  const detail = run.detail;
  if (detail && detail.splits && detail.splits.length >= 2) {
    return {
      kind: 'splits',
      label: 'Сплиты по км',
      splits: detail.splits,
    };
  }
  return null;
}

function statsFor(run: TrainingRunDetail): Array<{
  label: string;
  value: string;
  unit: string;
}> {
  const summary = run.summary;
  const items: Array<{ label: string; value: string; unit: string }> = [];
  if (summary.avgHr != null) {
    items.push({ label: 'Средний пульс', value: String(summary.avgHr), unit: 'уд/мин' });
  }
  if (summary.maxHr != null) {
    items.push({ label: 'Макс. пульс', value: String(summary.maxHr), unit: 'уд/мин' });
  }
  if (summary.elevationGain != null) {
    items.push({
      label: 'Набор высоты',
      value: String(Math.round(summary.elevationGain)),
      unit: 'м',
    });
  }
  if (
    summary.gapPace != null &&
    summary.gapPace !== summary.paceSecPerKm
  ) {
    items.push({
      label: 'GAP с рельефом',
      value: fmtPace(summary.gapPace),
      unit: '/км',
    });
  }
  if (items.length < 2 && summary.weather?.tempC != null) {
    items.push({
      label: 'Погода',
      value: `${Math.round(summary.weather.tempC)}°`,
      unit: summary.weather.windKmh != null
        ? `ветер ${Math.round(summary.weather.windKmh)} км/ч`
        : '',
    });
  }
  return items.slice(0, 4);
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  photo: HTMLImageElement | null
): void {
  if (photo && photo.naturalWidth > 0 && photo.naturalHeight > 0) {
    // Фото пробежки на фоне: заполняем кадр по центру и затемняем,
    // чтобы цифры и логотип читались на любом снимке.
    const scale = Math.max(W / photo.naturalWidth, H / photo.naturalHeight);
    const dw = photo.naturalWidth * scale;
    const dh = photo.naturalHeight * scale;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(photo, (W - dw) / 2, (H - dh) / 2, dw, dh);

    ctx.fillStyle = 'rgba(10, 13, 19, 0.48)';
    ctx.fillRect(0, 0, W, H);
    const fade = ctx.createLinearGradient(0, 0, 0, H);
    fade.addColorStop(0, 'rgba(10, 13, 19, 0.72)');
    fade.addColorStop(0.34, 'rgba(10, 13, 19, 0.2)');
    fade.addColorStop(0.56, 'rgba(10, 13, 19, 0.3)');
    fade.addColorStop(1, 'rgba(8, 10, 15, 0.92)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(38, 50, 70, 0.72)');
    g.addColorStop(0.5, 'rgba(18, 22, 31, 0.18)');
    g.addColorStop(1, 'rgba(8, 10, 15, 0.86)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(
      W * 0.86,
      H * 0.07,
      0,
      W * 0.86,
      H * 0.07,
      W * 0.75
    );
    glow.addColorStop(0, 'rgba(232, 168, 56, 0.22)');
    glow.addColorStop(0.45, 'rgba(232, 168, 56, 0.05)');
    glow.addColorStop(1, 'rgba(232, 168, 56, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, W - 48, H - 48);
}

function drawStat(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: string,
  unit: string,
  x: number,
  y: number,
  sizes: { label: number; value: number; unit: number }
): void {
  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  setFont(ctx, 600, sizes.label);
  ctx.fillText(label.toUpperCase(), x, y);
  ctx.fillStyle = WHITE;
  setFont(ctx, 700, sizes.value);
  ctx.fillText(value, x, y + sizes.value * 1.12);
  if (unit) {
    const valueWidth = ctx.measureText(value).width;
    ctx.fillStyle = MUTED;
    setFont(ctx, 600, sizes.unit);
    ctx.fillText(unit, x + valueWidth + sizes.unit * 0.35, y + sizes.value * 1.12);
  }
}

function drawChartPanel(
  ctx: CanvasRenderingContext2D,
  chart: ChartData,
  x: number,
  y: number,
  w: number,
  h: number,
  compact: boolean
): void {
  ctx.fillStyle = 'rgba(12, 16, 23, 0.52)';
  roundRect(ctx, x, y, w, h, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 26);
  ctx.stroke();

  const padX = compact ? 26 : 34;
  const padTop = compact ? 18 : 26;
  const labelSize = compact ? 22 : 28;

  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  setFont(ctx, 600, labelSize);
  ctx.fillText(chart.label.toUpperCase(), x + padX, y + padTop + labelSize);

  if (chart.kind === 'line' && chart.info) {
    ctx.textAlign = 'right';
    ctx.fillStyle = MUTED;
    setFont(ctx, 500, labelSize - 2);
    ctx.fillText(chart.info, x + w - padX, y + padTop + labelSize);
    ctx.textAlign = 'left';
  }

  const plotX = x + padX;
  const plotW = w - padX * 2;
  const plotTop = y + (compact ? 54 : 96);
  const plotBottom = y + h - (compact ? 20 : 34);
  const plotH = Math.max(1, plotBottom - plotTop);

  if (chart.kind === 'line') {
    // Сетка.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1.5;
    for (const ratio of [0, 0.5, 1]) {
      const gy = plotTop + plotH * ratio;
      ctx.beginPath();
      ctx.moveTo(plotX, gy);
      ctx.lineTo(plotX + plotW, gy);
      ctx.stroke();
    }

    const total = chart.values.length;
    if (total < 2) return;
    const step = Math.max(1, Math.ceil(total / 700));
    const points: Array<{ x: number; y: number }> = [];
    const range = chart.max - chart.min || 1;
    const pad = range * 0.12;
    const lo = chart.min - pad;
    const hi = chart.max + pad;
    for (let i = 0; i < total; i += step) {
      const value = chart.values[i];
      if (value == null || !Number.isFinite(value)) continue;
      const ratio = chart.invertY
        ? (hi - value) / (hi - lo)
        : (value - lo) / (hi - lo);
      points.push({
        x: plotX + (i / (total - 1)) * plotW,
        y: plotBottom - ratio * plotH,
      });
    }
    if (points.length < 2) return;

    // Заливка под графиком.
    const fill = ctx.createLinearGradient(0, plotTop, 0, plotBottom);
    fill.addColorStop(0, rgba(chart.color, 0.28));
    fill.addColorStop(1, rgba(chart.color, 0));
    ctx.beginPath();
    ctx.moveTo(points[0].x, plotBottom);
    for (const point of points) ctx.lineTo(point.x, point.y);
    ctx.lineTo(points[points.length - 1].x, plotBottom);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();

    // Линия.
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.strokeStyle = chart.color;
    ctx.lineWidth = compact ? 4 : 5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();

    const last = points[points.length - 1];
    ctx.beginPath();
    ctx.arc(last.x, last.y, compact ? 5 : 7, 0, Math.PI * 2);
    ctx.fillStyle = chart.color;
    ctx.fill();
    return;
  }

  // Столбики сплитов: быстрее — выше.
  const splits = chart.splits;
  const paceValues = splits.map((s) =>
    s.durationSec > 0 ? 1 / s.durationSec : 0
  );
  const maxPace = Math.max(...paceValues) || 1;
  const minPace = Math.min(...paceValues.filter((v) => v > 0)) || 0;
  const gap = compact ? 6 : 10;
  const barW = Math.max(4, (plotW - gap * (splits.length - 1)) / splits.length);
  splits.forEach((split, index) => {
    const speed = paceValues[index];
    const ratio = maxPace === minPace ? 1 : (speed - minPace) / (maxPace - minPace);
    const height = Math.max(8, plotH * (0.35 + ratio * 0.65));
    const bx = plotX + index * (barW + gap);
    const by = plotBottom - height;
    ctx.fillStyle = rgba(GOLD, 0.35 + ratio * 0.55);
    roundRect(ctx, bx, by, barW, height, Math.min(6, barW / 2));
    ctx.fill();
  });
  ctx.fillStyle = MUTED;
  setFont(ctx, 500, compact ? 18 : 22);
  ctx.textAlign = 'left';
  ctx.fillText(`${splits[0].km} км`, plotX, plotBottom + (compact ? 0 : 2));
  ctx.textAlign = 'right';
  ctx.fillText(
    `${splits[splits.length - 1].km} км`,
    plotX + plotW,
    plotBottom + (compact ? 0 : 2)
  );
  ctx.textAlign = 'left';
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  margin: number,
  logo: HTMLImageElement | null,
  compact: boolean
): void {
  const logoH = compact ? 44 : 74;
  const bottom = H - (compact ? 40 : 118);
  const top = bottom - logoH;
  if (logo && logo.naturalWidth > 0) {
    const ratio = logo.naturalWidth / logo.naturalHeight;
    const logoW = logoH * ratio;
    ctx.drawImage(logo, margin, top, logoW, logoH);
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = MUTED;
  setFont(ctx, 500, compact ? 24 : 32);
  ctx.fillText('smthrun.ru', W - margin, top + logoH / 2);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
}

function defaultCardTitle(run: TrainingRunDetail): string {
  const summary = run.summary;
  if (summary.name?.trim()) return summary.name.trim();
  const effort = summary.effort ? EFFORT_LABELS[summary.effort] : null;
  if (effort) return effort[0].toUpperCase() + effort.slice(1);
  return 'Пробежка';
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  W: number,
  margin: number,
  compact: boolean,
  title: string
): void {
  const summary = run.summary;
  const effort = summary.effort ? EFFORT_LABELS[summary.effort] : null;
  const date = fmtDateLong(summary.date);
  const kicker = effort
    ? `${date.toUpperCase()} · ${effort.toUpperCase()}`
    : date.toUpperCase();

  const y = compact ? 98 : 214;
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  setFont(ctx, 700, compact ? 26 : 32);
  ctx.fillText(truncate(ctx, kicker, W - margin * 2), margin, y);

  if (title) {
    ctx.fillStyle = WHITE;
    setFont(ctx, 700, compact ? 44 : 56);
    ctx.fillText(
      truncate(ctx, title, W - margin * 2),
      margin,
      y + (compact ? 64 : 82)
    );
  }
}

function drawHero(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  W: number,
  margin: number,
  compact: boolean
): void {
  const summary = run.summary;
  const distance = shortKm(summary.distanceKm);
  const duration = fmtDuration(summary.durationSec);
  const paceSec =
    summary.paceSecPerKm != null
      ? summary.paceSecPerKm
      : summary.distanceKm > 0
        ? summary.durationSec / summary.distanceKm
        : null;
  const pace = fmtPace(paceSec);

  const baseline = compact ? 414 : 748;
  let distanceSize = compact ? 208 : 292;
  setFont(ctx, 800, distanceSize);
  const maxDistanceWidth = W - margin * 2 - (compact ? 120 : 170);
  while (
    ctx.measureText(distance).width > maxDistanceWidth &&
    distanceSize > 110
  ) {
    distanceSize -= 8;
    setFont(ctx, 800, distanceSize);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = WHITE;
  ctx.fillText(distance, margin, baseline);
  const distanceWidth = ctx.measureText(distance).width;
  ctx.fillStyle = MUTED;
  setFont(ctx, 700, compact ? 62 : 86);
  ctx.fillText('км', margin + distanceWidth + (compact ? 18 : 24), baseline);

  const rowY = compact ? 512 : 892;
  ctx.fillStyle = WHITE;
  setFont(ctx, 700, compact ? 76 : 104);
  ctx.fillText(duration, margin, rowY);
  ctx.textAlign = 'right';
  ctx.fillStyle = GOLD;
  setFont(ctx, 700, compact ? 50 : 70);
  ctx.fillText(paceSec != null ? `${pace} /км` : '—', W - margin, rowY);
  ctx.textAlign = 'left';
}

function drawStatsLayout(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  W: number,
  margin: number,
  compact: boolean
): void {
  const items = statsFor(run);
  if (items.length === 0) return;
  if (compact) {
    const colX = [margin, W / 2];
    const rowY = [646, 812];
    const sizes = { label: 22, value: 56, unit: 28 };
    items.slice(0, 4).forEach((item, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      drawStat(
        ctx,
        item.label,
        item.value,
        item.unit,
        colX[col],
        rowY[row],
        sizes
      );
    });
    return;
  }
  const colX = [margin, W / 2];
  const rowY = [1040, 1290];
  const sizes = { label: 28, value: 78, unit: 38 };
  items.slice(0, 4).forEach((item, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    drawStat(
      ctx,
      item.label,
      item.value,
      item.unit,
      colX[col],
      rowY[row],
      sizes
    );
  });
}

function drawChartLayout(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  chart: ChartData,
  W: number,
  margin: number,
  compact: boolean
): void {
  const panelY = compact ? 596 : 990;
  const panelH = compact ? 224 : 400;
  drawChartPanel(
    ctx,
    chart,
    margin,
    panelY,
    W - margin * 2,
    panelH,
    compact
  );

  const items = statsFor(run).slice(0, compact ? 3 : 3);
  if (items.length === 0) return;
  const innerW = W - margin * 2;
  const colW = innerW / items.length;
  const labelY = compact ? 872 : 1468;
  const sizes = compact
    ? { label: 20, value: 46, unit: 24 }
    : { label: 25, value: 62, unit: 30 };
  items.forEach((item, index) => {
    drawStat(
      ctx,
      item.label,
      item.value,
      item.unit,
      margin + colW * index,
      labelY,
      sizes
    );
  });
}

function drawCard(
  canvas: HTMLCanvasElement,
  run: TrainingRunDetail,
  format: CardFormat,
  template: CardTemplate,
  chart: ChartData | null,
  logo: HTMLImageElement | null,
  photo: HTMLImageElement | null,
  title: string
): void {
  const dims = CARD_DIMS[format];
  const { w: W, h: H } = dims;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  drawBackground(ctx, W, H, photo);
  const compact = format === 'square';
  const margin = compact ? 72 : 84;

  drawHeader(ctx, run, W, margin, compact, title);
  drawHero(ctx, run, W, margin, compact);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  const dividerY = compact ? 576 : 960;
  ctx.beginPath();
  ctx.moveTo(margin, dividerY);
  ctx.lineTo(W - margin, dividerY);
  ctx.stroke();

  if (template === 'chart' && chart) {
    drawChartLayout(ctx, run, chart, W, margin, compact);
  } else {
    drawStatsLayout(ctx, run, W, margin, compact);
  }

  drawFooter(ctx, W, H, margin, logo, compact);
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(src: string): Promise<HTMLImageElement | null> {
  const cached = imageCache.get(src);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

function loadLogo(): Promise<HTMLImageElement | null> {
  return loadImage(withBase('/logo-smithrun.svg'));
}

export default function ShareCardDialog({
  visible,
  onHide,
  run,
}: {
  visible: boolean;
  onHide: () => void;
  run: TrainingRunDetail | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoUrlRef = useRef<string | null>(null);
  const [format, setFormat] = useState<CardFormat>('story');
  const [template, setTemplate] = useState<CardTemplate>('stats');
  const [chartMetric, setChartMetric] = useState<ChartMetric>('hr');
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [bgChoice, setBgChoice] = useState<string>(DEFAULT_BG);
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const defaultTitle = run ? defaultCardTitle(run) : '';
  const cardTitle = (customTitle ?? defaultTitle).trim();
  const background = useMemo(() => {
    if (bgChoice === 'dark') {
      return { src: null as string | null, photo: null as HTMLImageElement | null };
    }
    if (bgChoice === 'custom') {
      return { src: null as string | null, photo };
    }
    const preset =
      CARD_BACKGROUNDS.find((item) => item.id === bgChoice) ??
      CARD_BACKGROUNDS[0];
    return {
      src: withBase(preset.src) as string | null,
      photo: null as HTMLImageElement | null,
    };
  }, [bgChoice, photo]);

  const lineMetrics = useMemo(
    () => (run ? availableChartMetrics(run) : []),
    [run]
  );
  const activeMetric: ChartMetric | null = lineMetrics.includes(chartMetric)
    ? chartMetric
    : (lineMetrics[0] ?? null);
  const chart = useMemo(
    () => (run ? buildChart(run, activeMetric) : null),
    [run, activeMetric]
  );

  useEffect(() => {
    if (!visible) return;
    if (template === 'chart' && !chart) setTemplate('stats');
  }, [visible, template, chart]);

  useEffect(() => {
    if (!visible) return;
    for (const item of CARD_BACKGROUNDS) {
      void loadImage(withBase(item.src));
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || !run) return;
    let cancelled = false;
    const paint = async () => {
      try {
        await document.fonts.ready;
        await Promise.all(
          [500, 600, 700, 800].map((weight) =>
            document.fonts.load(`${weight} 64px Inter`).catch(() => null)
          )
        );
      } catch {
        // Шрифт не критичен — отрисуем системным.
      }
      const logo = await loadLogo();
      const bgImage =
        background.photo ??
        (background.src ? await loadImage(background.src) : null);
      if (cancelled || !canvasRef.current) return;
      drawCard(
        canvasRef.current,
        run,
        format,
        template,
        chart,
        logo,
        bgImage,
        cardTitle
      );
    };
    void paint();
    return () => {
      cancelled = true;
    };
  }, [visible, run, format, template, chart, background, cardTitle]);

  useEffect(() => {
    if (!visible) {
      setNotice(null);
      setBgChoice(DEFAULT_BG);
      setPhoto(null);
      setCustomTitle(null);
      if (photoUrlRef.current) {
        URL.revokeObjectURL(photoUrlRef.current);
        photoUrlRef.current = null;
      }
    }
  }, [visible]);

  useEffect(
    () => () => {
      if (photoUrlRef.current) {
        URL.revokeObjectURL(photoUrlRef.current);
        photoUrlRef.current = null;
      }
    },
    []
  );

  const onPhotoChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice('Нужен файл изображения (JPG или PNG).');
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
      photoUrlRef.current = url;
      setPhoto(img);
      setBgChoice('custom');
      setNotice(null);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setNotice('Не удалось открыть фото — попробуй другой файл.');
    };
    img.src = url;
  }, []);

  const fileStem = run
    ? `smthrun-${run.summary.date.slice(0, 10)}-${
        format === 'story' ? 'stories' : 'square'
      }`
    : 'smthrun-card';

  const toBlob = useCallback(async (): Promise<Blob | null> => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  }, []);

  const download = useCallback(async () => {
    setBusy(true);
    setNotice(null);
    try {
      const blob = await toBlob();
      if (!blob) {
        setNotice('Не удалось подготовить карточку.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileStem}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setBusy(false);
    }
  }, [fileStem, toBlob]);

  const share = useCallback(async () => {
    setBusy(true);
    setNotice(null);
    try {
      const blob = await toBlob();
      if (!blob) {
        setNotice('Не удалось подготовить карточку.');
        return;
      }
      const file = new File([blob], `${fileStem}.png`, { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (
        typeof navigator.share === 'function' &&
        typeof nav.canShare === 'function' &&
        nav.canShare({ files: [file] })
      ) {
        await navigator.share({ files: [file] });
      } else {
        await download();
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setNotice('Не удалось открыть меню «Поделиться» — карточка скачана.');
        await download();
      }
    } finally {
      setBusy(false);
    }
  }, [download, fileStem, toBlob]);

  const canShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof (navigator as Navigator & { canShare?: unknown }).canShare ===
      'function';

  return (
    <Dialog
      visible={visible}
      onHide={onHide}
      header="Карточка пробежки"
      className="share-card-dialog mobile-compact-dialog"
      style={{ width: '470px', maxWidth: '96vw' }}
      modal
      dismissableMask
    >
      <div className="share-card">
        <div className="share-card-controls">
          <div className="share-card-group share-card-group--wide">
            <span>Название на карточке</span>
            <InputText
              value={customTitle ?? defaultTitle}
              maxLength={70}
              placeholder={defaultTitle}
              aria-label="Название на карточке"
              className="share-card-title-input"
              onChange={(event) => setCustomTitle(event.target.value)}
            />
          </div>
          <div className="share-card-group">
            <span>Формат</span>
            <div className="share-card-chips">
              <button
                type="button"
                className={format === 'story' ? 'is-on' : undefined}
                onClick={() => setFormat('story')}
              >
                Сторис 9:16
              </button>
              <button
                type="button"
                className={format === 'square' ? 'is-on' : undefined}
                onClick={() => setFormat('square')}
              >
                Лента 1:1
              </button>
            </div>
          </div>
          <div className="share-card-group">
            <span>Шаблон</span>
            <div className="share-card-chips">
              <button
                type="button"
                className={template === 'stats' ? 'is-on' : undefined}
                onClick={() => setTemplate('stats')}
              >
                Цифры
              </button>
              <button
                type="button"
                className={template === 'chart' ? 'is-on' : undefined}
                disabled={!chart}
                title={
                  chart
                    ? undefined
                    : 'Нет секундных данных или сплитов для графика'
                }
                onClick={() => setTemplate('chart')}
              >
                График
              </button>
            </div>
          </div>
          {template === 'chart' && lineMetrics.length > 0 && (
            <div className="share-card-group">
              <span>На графике</span>
              <div className="share-card-chips">
                {CHART_METRICS.map((metric) => (
                  <button
                    key={metric.id}
                    type="button"
                    className={
                      activeMetric === metric.id ? 'is-on' : undefined
                    }
                    disabled={!lineMetrics.includes(metric.id)}
                    onClick={() => setChartMetric(metric.id)}
                  >
                    {metric.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="share-card-group share-card-group--wide">
            <span>Фон</span>
            <div className="share-card-bgs">
              {CARD_BACKGROUNDS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`share-card-bg${
                    bgChoice === item.id ? ' is-on' : ''
                  }`}
                  title={item.label}
                  onClick={() => setBgChoice(item.id)}
                >
                  <img
                    src={withBase(item.src)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <span>{item.label}</span>
                </button>
              ))}
              <button
                type="button"
                className={`share-card-bg is-dark${
                  bgChoice === 'dark' ? ' is-on' : ''
                }`}
                title="Тёмный фон"
                onClick={() => setBgChoice('dark')}
              >
                <i aria-hidden="true" />
                <span>Тёмный</span>
              </button>
              {photo && (
                <button
                  type="button"
                  className={`share-card-bg${
                    bgChoice === 'custom' ? ' is-on' : ''
                  }`}
                  title="Своё фото"
                  onClick={() => setBgChoice('custom')}
                >
                  <img src={photo.src} alt="" />
                  <span>Своё</span>
                </button>
              )}
              <button
                type="button"
                className="share-card-bg is-add"
                title={photo ? 'Заменить фото' : 'Загрузить своё фото'}
                onClick={() => photoInputRef.current?.click()}
              >
                <i aria-hidden="true">
                  <AppIcon name="add_photo_alternate" size={20} />
                </i>
                <span>{photo ? 'Заменить' : 'Своё фото'}</span>
              </button>
            </div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="share-card-file"
              onChange={onPhotoChange}
            />
          </div>
        </div>

        <div className={`share-card-preview is-${format}`}>
          <canvas ref={canvasRef} aria-label="Предпросмотр карточки" />
        </div>

        {notice && <div className="prep-hint">{notice}</div>}

        <div className="share-card-actions">
          <Button
            size="small"
            disabled={busy}
            onClick={() => void download()}
          >
            <AppIcon name="download" size={16} />
            Скачать PNG
          </Button>
          {canShare && (
            <Button
              size="small"
              text
              disabled={busy}
              onClick={() => void share()}
            >
              <AppIcon name="share" size={16} />
              Поделиться
            </Button>
          )}
          <Button size="small" text onClick={onHide}>
            Закрыть
          </Button>
        </div>
        <div className="prep-hint share-card-hint">
          Без QR и ссылки — добавим вместе с Telegram.
          {bgChoice === 'custom' && photo
            ? ' Фото обрабатывается в браузере и никуда не загружается.'
            : ''}
        </div>
      </div>
    </Dialog>
  );
}
