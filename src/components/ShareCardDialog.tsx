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

import { api, type TrainingRunDetail } from '../api';
import { shortKm } from '../lib/format';
import {
  getTelegramShareCaps,
  shareCardToTelegramChat,
  shareCardToTelegramStory,
  shareHintPlatform,
  telegramShareErrorMessage,
} from '../lib/shareCard';
import { withBase } from '../lib/router';
import AppIcon from './AppIcon';

export type CardFormat = 'story' | 'portrait' | 'square' | 'landscape';
type CardTemplate = 'stats' | 'chart' | 'track';
type ChartMetric = 'hr' | 'pace' | 'elevation';

const CHART_METRICS: Array<{ id: ChartMetric; label: string }> = [
  { id: 'hr', label: 'Пульс' },
  { id: 'pace', label: 'Темп' },
  { id: 'elevation', label: 'Высота' },
];

/** Фирменные фоны карточки. Первый — по умолчанию. */
export const CARD_BACKGROUNDS = [
  { id: 'dawn', label: 'Рассвет', src: '/cards/bg-dawn.svg' },
  { id: 'sunset', label: 'Закат', src: '/cards/bg-sunset.svg' },
  { id: 'night', label: 'Ночной город', src: '/cards/bg-night.svg' },
  { id: 'forest', label: 'Лес', src: '/cards/bg-forest.svg' },
  { id: 'track', label: 'Стадион', src: '/cards/bg-track.svg' },
  { id: 'sea', label: 'Море', src: '/cards/bg-sea.svg' },
  { id: 'dubai', label: 'Дубай', src: '/cards/bg-dubai.svg' },
];
export const DEFAULT_BG = CARD_BACKGROUNDS[0].id;

export const CARD_DIMS: Record<CardFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  portrait: { w: 1080, h: 1350 },
  square: { w: 1080, h: 1080 },
  landscape: { w: 1080, h: 566 },
};

export const CARD_FORMATS: Array<{
  id: CardFormat;
  label: string;
  hint: string;
}> = [
  {
    id: 'story',
    label: 'Сторис 9:16',
    hint: '1080×1920 — сторис Instagram, VK, Telegram, MAX',
  },
  {
    id: 'portrait',
    label: 'Пост 4:5',
    hint: '1080×1350 — лента Instagram и VK',
  },
  {
    id: 'square',
    label: 'Лента 1:1',
    hint: '1080×1080 — лента VK, MAX, Telegram',
  },
  {
    id: 'landscape',
    label: 'Пост 1.91:1',
    hint: '1080×566 — пост и превью Telegram и VK',
  },
];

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

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const idx = Math.max(0, Math.min(sorted.length - 1, (sorted.length - 1) * p));
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/** Робастные границы: отсекает выбросы (остановки и пики GPS), чтобы
 * колебания темпа были видны, а не сжимались в прямую линию. */
function robustBounds(
  nums: number[],
  lowQ = 0.03,
  highQ = 0.97
): { min: number; max: number } {
  const sorted = [...nums].sort((a, b) => a - b);
  let min = percentile(sorted, lowQ);
  let max = percentile(sorted, highQ);
  if (!(max > min)) {
    min = sorted[0];
    max = sorted[sorted.length - 1];
  }
  return { min, max };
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
    const { min, max } = robustBounds(nums, 0.03, 0.97);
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

interface TrackShape {
  /** Нормализованные точки: x слева направо, y сверху вниз. */
  points: Array<{ x: number; y: number }>;
  /** Отношение ширины трека к высоте с поправкой на широту. */
  aspect: number;
  /** Скрыть точки старта и финиша (приватность). */
  hideEnds?: boolean;
}

function normalizeTrack(
  latlng: Array<[number, number] | null> | undefined
): TrackShape | null {
  if (!latlng || latlng.length < 2) return null;
  const pts: Array<[number, number]> = [];
  for (const point of latlng) {
    if (
      Array.isArray(point) &&
      point.length >= 2 &&
      Number.isFinite(point[0]) &&
      Number.isFinite(point[1]) &&
      Math.abs(point[0]) <= 90 &&
      Math.abs(point[1]) <= 180
    ) {
      pts.push([point[0], point[1]]);
    }
  }
  if (pts.length < 2) return null;

  const meanLat = pts.reduce((sum, p) => sum + p[0], 0) / pts.length;
  const cos = Math.max(0.05, Math.cos((meanLat * Math.PI) / 180));
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const proj = pts.map(([lat, lon]) => {
    const x = lon * cos;
    const y = lat;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    return [x, y] as [number, number];
  });
  const dx = maxX - minX;
  const dy = maxY - minY;
  if (dx < 1e-7 && dy < 1e-7) return null;

  const points = proj.map(([x, y]) => ({
    x: dx > 1e-7 ? (x - minX) / dx : 0.5,
    y: dy > 1e-7 ? (maxY - y) / dy : 0.5,
  }));
  const aspect = dx > 1e-7 && dy > 1e-7 ? dx / dy : dx > 1e-7 ? 12 : 0.12;
  return { points, aspect };
}

/** Обрезать начало и конец трека, чтобы нельзя было вычислить дом. */
function trimTrackEnds(track: TrackShape, fraction = 0.15): TrackShape {
  const total = track.points.length;
  const cut = Math.floor(total * fraction);
  const slice = track.points.slice(cut, Math.max(cut + 2, total - cut));
  if (slice.length < 2) return { ...track, hideEnds: true };
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of slice) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const dx = maxX - minX;
  const dy = maxY - minY;
  if (dx < 1e-6 && dy < 1e-6) return { ...track, hideEnds: true };
  const points = slice.map((p) => ({
    x: dx > 1e-6 ? (p.x - minX) / dx : 0.5,
    y: dy > 1e-6 ? (p.y - minY) / dy : 0.5,
  }));
  const aspect = dx > 1e-6 && dy > 1e-6 ? track.aspect * (dx / dy) : track.aspect;
  return { points, aspect, hideEnds: true };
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
  photo: HTMLImageElement | null,
  minimalInfo: boolean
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

    ctx.fillStyle = minimalInfo
      ? 'rgba(10, 13, 19, 0.18)'
      : 'rgba(10, 13, 19, 0.48)';
    ctx.fillRect(0, 0, W, H);
    const fade = ctx.createLinearGradient(0, 0, 0, H);
    if (minimalInfo) {
      fade.addColorStop(0, 'rgba(10, 13, 19, 0.42)');
      fade.addColorStop(0.18, 'rgba(10, 13, 19, 0.08)');
      fade.addColorStop(0.62, 'rgba(10, 13, 19, 0.08)');
      fade.addColorStop(1, 'rgba(8, 10, 15, 0.88)');
    } else {
      fade.addColorStop(0, 'rgba(10, 13, 19, 0.72)');
      fade.addColorStop(0.34, 'rgba(10, 13, 19, 0.2)');
      fade.addColorStop(0.56, 'rgba(10, 13, 19, 0.3)');
      fade.addColorStop(1, 'rgba(8, 10, 15, 0.92)');
    }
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
      const rawRatio = chart.invertY
        ? (hi - value) / (hi - lo)
        : (value - lo) / (hi - lo);
      const ratio = Math.max(0, Math.min(1, rawRatio));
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

function drawTrackShape(
  ctx: CanvasRenderingContext2D,
  track: TrackShape,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const aspect = Math.max(0.06, Math.min(16, track.aspect));
  let drawW = w;
  let drawH = drawW / aspect;
  if (drawH > h) {
    drawH = h;
    drawW = drawH * aspect;
  }
  const ox = x + (w - drawW) / 2;
  const oy = y + (h - drawH) / 2;
  const lineWidth = Math.max(5, Math.min(13, Math.min(w, h) / 55));

  // Прореживаем длинный трек для плавности отрисовки.
  const step = Math.max(1, Math.ceil(track.points.length / 700));
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < track.points.length; i += step) {
    const p = track.points[i];
    pts.push({ x: ox + p.x * drawW, y: oy + p.y * drawH });
  }
  const lastPoint = track.points[track.points.length - 1];
  const lastOut = { x: ox + lastPoint.x * drawW, y: oy + lastPoint.y * drawH };
  if (
    pts.length === 0 ||
    pts[pts.length - 1].x !== lastOut.x ||
    pts[pts.length - 1].y !== lastOut.y
  ) {
    pts.push(lastOut);
  }
  if (pts.length < 2) return;

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
  };

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Светлое свечение и тёмная подложка — трек читается на фото и на тёмном фоне.
  ctx.strokeStyle = 'rgba(232, 168, 56, 0.22)';
  ctx.lineWidth = lineWidth * 2.8;
  trace();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(6, 9, 14, 0.58)';
  ctx.lineWidth = lineWidth + 8;
  trace();
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = lineWidth;
  trace();
  ctx.stroke();

  // Точка старта и финиша — только если не включено их скрытие.
  if (!track.hideEnds) {
    const start = pts[0];
    const end = pts[pts.length - 1];
    ctx.beginPath();
    ctx.arc(start.x, start.y, lineWidth * 0.95, 0, Math.PI * 2);
    ctx.fillStyle = '#f5f1e8';
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = Math.max(2, lineWidth * 0.32);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(end.x, end.y, lineWidth * 1.15, 0, Math.PI * 2);
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 16, 23, 0.65)';
    ctx.lineWidth = Math.max(2, lineWidth * 0.28);
    ctx.stroke();
  }
}

function drawTrackPanel(
  ctx: CanvasRenderingContext2D,
  track: TrackShape,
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
  ctx.fillText('ТРЕК', x + padX, y + padTop + labelSize);

  const areaTop = y + (compact ? 54 : 96);
  const areaBottom = y + h - (compact ? 20 : 34);
  drawTrackShape(
    ctx,
    track,
    x + padX,
    areaTop,
    w - padX * 2,
    Math.max(1, areaBottom - areaTop)
  );
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  margin: number,
  logo: HTMLImageElement | null,
  format: CardFormat,
  withoutBrand = false
): void {
  if (withoutBrand) return;
  const cfg =
    format === 'story'
      ? { logoH: 74, bottom: 118, font: 32 }
      : format === 'portrait'
        ? { logoH: 56, bottom: 66, font: 28 }
        : format === 'landscape'
          ? { logoH: 30, bottom: 26, font: 19 }
          : { logoH: 44, bottom: 40, font: 24 };
  const top = H - cfg.bottom - cfg.logoH;
  if (logo && logo.naturalWidth > 0) {
    const ratio = logo.naturalWidth / logo.naturalHeight;
    const logoW = cfg.logoH * ratio;
    ctx.drawImage(logo, margin, top, logoW, cfg.logoH);
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = MUTED;
  setFont(ctx, 500, cfg.font);
  ctx.fillText('smthrun.ru', W - margin, top + cfg.logoH / 2);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
}

function runShareDescription(run: TrainingRunDetail): string {
  const summary = run.summary;
  const parts = [
    `${shortKm(summary.distanceKm)} км`,
    fmtDuration(summary.durationSec),
  ];
  if (summary.paceSecPerKm != null) {
    parts.push(`темп ${fmtPace(summary.paceSecPerKm)}/км`);
  }
  const date = summary.date ? fmtDateLong(summary.date) : '';
  return `${parts.join(' · ')}${date ? ` · ${date}` : ''}`;
}

function defaultCardTitle(run: TrainingRunDetail): string {
  const summary = run.summary;
  if (summary.name?.trim()) return summary.name.trim();
  const effort = summary.effort ? EFFORT_LABELS[summary.effort] : null;
  if (effort) return effort[0].toUpperCase() + effort.slice(1);
  return 'Пробежка';
}

type StackFormat = 'story' | 'portrait' | 'square';

const HEADER_CFG: Record<
  StackFormat,
  { y: number; kicker: number; title: number; gap: number }
> = {
  story: { y: 214, kicker: 32, title: 56, gap: 82 },
  portrait: { y: 150, kicker: 28, title: 48, gap: 72 },
  square: { y: 98, kicker: 26, title: 44, gap: 64 },
};

const HERO_CFG: Record<
  StackFormat,
  {
    baseline: number;
    distance: number;
    unit: number;
    unitGap: number;
    rowY: number;
    duration: number;
    pace: number;
    widthPad: number;
  }
> = {
  story: {
    baseline: 748,
    distance: 292,
    unit: 86,
    unitGap: 24,
    rowY: 892,
    duration: 104,
    pace: 70,
    widthPad: 170,
  },
  portrait: {
    baseline: 548,
    distance: 232,
    unit: 72,
    unitGap: 20,
    rowY: 672,
    duration: 86,
    pace: 58,
    widthPad: 140,
  },
  square: {
    baseline: 414,
    distance: 208,
    unit: 62,
    unitGap: 18,
    rowY: 512,
    duration: 76,
    pace: 50,
    widthPad: 120,
  },
};

function drawKicker(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  W: number,
  margin: number,
  title: string,
  y: number,
  kickerSize: number,
  titleSize: number,
  gap: number
): void {
  const summary = run.summary;
  const effort = summary.effort ? EFFORT_LABELS[summary.effort] : null;
  const date = fmtDateLong(summary.date);
  const kicker = effort
    ? `${date.toUpperCase()} · ${effort.toUpperCase()}`
    : date.toUpperCase();

  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  setFont(ctx, 700, kickerSize);
  ctx.fillText(truncate(ctx, kicker, W - margin * 2), margin, y);

  if (title) {
    ctx.fillStyle = WHITE;
    setFont(ctx, 700, titleSize);
    ctx.fillText(
      truncate(ctx, title, W - margin * 2),
      margin,
      y + gap
    );
  }
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  W: number,
  margin: number,
  format: StackFormat,
  title: string
): void {
  const cfg = HEADER_CFG[format];
  drawKicker(
    ctx,
    run,
    W,
    margin,
    title,
    cfg.y,
    cfg.kicker,
    cfg.title,
    cfg.gap
  );
}

function drawHero(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  W: number,
  margin: number,
  format: StackFormat,
  custom?: {
    baseline?: number;
    distance?: number;
    unit?: number;
    rowY?: number;
    duration?: number;
    pace?: number;
  }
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
  const cfg = { ...HERO_CFG[format], ...(custom ?? {}) };

  setFont(ctx, 800, cfg.distance);
  const maxDistanceWidth = W - margin * 2 - cfg.widthPad;
  while (
    ctx.measureText(distance).width > maxDistanceWidth &&
    cfg.distance > 100
  ) {
    cfg.distance -= 8;
    setFont(ctx, 800, cfg.distance);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = WHITE;
  ctx.fillText(distance, margin, cfg.baseline);
  const distanceWidth = ctx.measureText(distance).width;
  ctx.fillStyle = MUTED;
  setFont(ctx, 700, cfg.unit);
  ctx.fillText(
    'км',
    margin + distanceWidth + cfg.unitGap,
    cfg.baseline
  );

  ctx.fillStyle = WHITE;
  setFont(ctx, 700, cfg.duration);
  ctx.fillText(duration, margin, cfg.rowY);
  ctx.textAlign = 'right';
  ctx.fillStyle = GOLD;
  setFont(ctx, 700, cfg.pace);
  ctx.fillText(paceSec != null ? `${pace} /км` : '—', W - margin, cfg.rowY);
  ctx.textAlign = 'left';
}

function drawStatsLayout(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  W: number,
  margin: number,
  format: StackFormat
): void {
  const items = statsFor(run);
  if (items.length === 0) return;
  const cfg =
    format === 'square'
      ? {
          rowY: [646, 812],
          sizes: { label: 22, value: 56, unit: 28 },
        }
      : format === 'portrait'
        ? {
            rowY: [820, 1020],
            sizes: { label: 25, value: 64, unit: 31 },
          }
        : {
            rowY: [1040, 1290],
            sizes: { label: 28, value: 78, unit: 38 },
          };
  const colX = [margin, W / 2];
  items.slice(0, 4).forEach((item, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    drawStat(
      ctx,
      item.label,
      item.value,
      item.unit,
      colX[col],
      cfg.rowY[row],
      cfg.sizes
    );
  });
}

function drawChartLayout(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  chart: ChartData,
  W: number,
  margin: number,
  format: StackFormat
): void {
  const cfg =
    format === 'square'
      ? {
          panelY: 596,
          panelH: 224,
          labelY: 872,
          sizes: { label: 20, value: 46, unit: 24 },
        }
      : format === 'portrait'
        ? {
            panelY: 780,
            panelH: 270,
            labelY: 1110,
            sizes: { label: 21, value: 48, unit: 26 },
          }
        : {
            panelY: 990,
            panelH: 400,
            labelY: 1468,
            sizes: { label: 25, value: 62, unit: 30 },
          };
  drawChartPanel(
    ctx,
    chart,
    margin,
    cfg.panelY,
    W - margin * 2,
    cfg.panelH,
    format !== 'story'
  );

  const items = statsFor(run).slice(0, 3);
  if (items.length === 0) return;
  const innerW = W - margin * 2;
  const colW = innerW / items.length;
  items.forEach((item, index) => {
    drawStat(
      ctx,
      item.label,
      item.value,
      item.unit,
      margin + colW * index,
      cfg.labelY,
      cfg.sizes
    );
  });
}

function drawTrackLayout(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  track: TrackShape,
  W: number,
  margin: number,
  format: StackFormat
): void {
  const cfg =
    format === 'square'
      ? {
          panelY: 596,
          panelH: 224,
          labelY: 872,
          sizes: { label: 20, value: 46, unit: 24 },
        }
      : format === 'portrait'
        ? {
            panelY: 780,
            panelH: 270,
            labelY: 1110,
            sizes: { label: 21, value: 48, unit: 26 },
          }
        : {
            panelY: 990,
            panelH: 400,
            labelY: 1468,
            sizes: { label: 25, value: 62, unit: 30 },
          };
  drawTrackPanel(
    ctx,
    track,
    margin,
    cfg.panelY,
    W - margin * 2,
    cfg.panelH,
    format !== 'story'
  );

  const items = statsFor(run).slice(0, 3);
  if (items.length === 0) return;
  const innerW = W - margin * 2;
  const colW = innerW / items.length;
  items.forEach((item, index) => {
    drawStat(
      ctx,
      item.label,
      item.value,
      item.unit,
      margin + colW * index,
      cfg.labelY,
      cfg.sizes
    );
  });
}

function drawCompactStatsLine(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  W: number,
  margin: number,
  y: number,
  fontSize: number,
  maxWidth?: number
): void {
  const items = statsFor(run)
    .slice(0, 3)
    .map(
      (item) =>
        `${item.label.toLowerCase()} ${item.value}${
          item.unit ? ` ${item.unit}` : ''
        }`
    );
  if (items.length === 0) return;
  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  setFont(ctx, 500, fontSize);
  ctx.fillText(
    truncate(ctx, items.join(' · '), maxWidth ?? W - margin * 2),
    margin,
    y
  );
}

function drawMinimalStack(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  format: StackFormat,
  template: CardTemplate,
  chart: ChartData | null,
  track: TrackShape | null,
  W: number,
  H: number,
  margin: number,
  title: string
): void {
  const cfg =
    format === 'story'
      ? {
          headerY: 200,
          kicker: 26,
          title: 44,
          gap: 62,
          baseline: 1510,
          distance: 220,
          unit: 66,
          rowY: 1610,
          duration: 78,
          pace: 52,
          statsY: 1684,
          statsFont: 26,
          panelY: 1030,
          panelH: 210,
          trackY: 330,
          trackH: 930,
        }
      : format === 'portrait'
        ? {
            headerY: 140,
            kicker: 24,
            title: 40,
            gap: 56,
            baseline: 1060,
            distance: 176,
            unit: 54,
            rowY: 1150,
            duration: 64,
            pace: 42,
            statsY: 1208,
            statsFont: 22,
            panelY: 700,
            panelH: 190,
            trackY: 255,
            trackH: 600,
          }
        : {
            headerY: 90,
            kicker: 22,
            title: 36,
            gap: 50,
            baseline: 820,
            distance: 156,
            unit: 46,
            rowY: 900,
            duration: 56,
            pace: 38,
            statsY: 952,
            statsFont: 20,
            panelY: 350,
            panelH: 170,
            trackY: 200,
            trackH: 440,
          };

  drawKicker(
    ctx,
    run,
    W,
    margin,
    title,
    cfg.headerY,
    cfg.kicker,
    cfg.title,
    cfg.gap
  );
  drawHero(ctx, run, W, margin, format, {
    baseline: cfg.baseline,
    distance: cfg.distance,
    unit: cfg.unit,
    rowY: cfg.rowY,
    duration: cfg.duration,
    pace: cfg.pace,
  });
  if (template === 'chart' && chart) {
    drawChartPanel(
      ctx,
      chart,
      margin,
      cfg.panelY,
      W - margin * 2,
      cfg.panelH,
      true
    );
  } else {
    if (template === 'track' && track) {
      drawTrackShape(
        ctx,
        track,
        margin,
        cfg.trackY,
        W - margin * 2,
        cfg.trackH
      );
    }
    drawCompactStatsLine(
      ctx,
      run,
      W,
      margin,
      cfg.statsY,
      cfg.statsFont
    );
  }
}

function drawLandscape(
  ctx: CanvasRenderingContext2D,
  run: TrainingRunDetail,
  template: CardTemplate,
  chart: ChartData | null,
  track: TrackShape | null,
  W: number,
  H: number,
  title: string,
  minimalInfo: boolean
): void {
  const margin = 56;
  const rightX = 590;
  const hasTrack = template === 'track' && track != null;
  const leftW = minimalInfo && !hasTrack ? W - margin * 2 : 520;

  // Шапка слева.
  const summary = run.summary;
  const effort = summary.effort ? EFFORT_LABELS[summary.effort] : null;
  const date = fmtDateLong(summary.date);
  const kicker = effort
    ? `${date.toUpperCase()} · ${effort.toUpperCase()}`
    : date.toUpperCase();
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  setFont(ctx, 700, 21);
  ctx.fillText(truncate(ctx, kicker, leftW), margin, 76);
  if (title) {
    ctx.fillStyle = WHITE;
    setFont(ctx, 700, 38);
    ctx.fillText(truncate(ctx, title, leftW), margin, 130);
  }

  // Левая колонка: дистанция, время, темп.
  const distance = shortKm(summary.distanceKm);
  const duration = fmtDuration(summary.durationSec);
  const paceSec =
    summary.paceSecPerKm != null
      ? summary.paceSecPerKm
      : summary.distanceKm > 0
        ? summary.durationSec / summary.distanceKm
        : null;
  const pace = fmtPace(paceSec);
  const baseline = 332;
  let distanceSize = 150;
  setFont(ctx, 800, distanceSize);
  const maxDistanceWidth = leftW - 86;
  while (
    ctx.measureText(distance).width > maxDistanceWidth &&
    distanceSize > 70
  ) {
    distanceSize -= 6;
    setFont(ctx, 800, distanceSize);
  }
  ctx.fillStyle = WHITE;
  ctx.fillText(distance, margin, baseline);
  const distanceWidth = ctx.measureText(distance).width;
  ctx.fillStyle = MUTED;
  setFont(ctx, 700, 42);
  ctx.fillText('км', margin + distanceWidth + 12, baseline);

  const rowY = 424;
  ctx.fillStyle = WHITE;
  setFont(ctx, 700, 58);
  ctx.fillText(duration, margin, rowY);
  ctx.textAlign = 'right';
  ctx.fillStyle = GOLD;
  setFont(ctx, 700, 36);
  ctx.fillText(
    paceSec != null ? `${pace} /км` : '—',
    margin + leftW,
    rowY
  );
  ctx.textAlign = 'left';

  // Вертикальный разделитель.
  if (!minimalInfo) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(556, 96);
    ctx.lineTo(556, H - 96);
    ctx.stroke();
  }

  // Правая колонка: график, трек или сетка показателей.
  if (!minimalInfo) {
    const rightW = W - rightX - margin;
    if (template === 'chart' && chart) {
      drawChartPanel(ctx, chart, rightX, 92, rightW, 318, true);
      drawCompactStatsLine(
        ctx,
        run,
        W,
        rightX,
        H - 66,
        19,
        rightW
      );
    } else if (hasTrack && track) {
      drawTrackPanel(ctx, track, rightX, 92, rightW, 318, true);
      drawCompactStatsLine(
        ctx,
        run,
        W,
        rightX,
        H - 66,
        19,
        rightW
      );
    } else {
      const items = statsFor(run).slice(0, 4);
      const colX = [rightX, rightX + rightW / 2];
      const rowY = [170, 312];
      const sizes = { label: 17, value: 42, unit: 20 };
      items.forEach((item, index) => {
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
  } else if (hasTrack && track) {
    // Минимум инфографики + трек: линия поверх фона справа, без карты.
    const rightW = W - rightX - margin;
    drawTrackShape(ctx, track, rightX, 96, rightW, H - 176);
  }
}

function drawCard(
  canvas: HTMLCanvasElement,
  run: TrainingRunDetail,
  format: CardFormat,
  template: CardTemplate,
  chart: ChartData | null,
  track: TrackShape | null,
  logo: HTMLImageElement | null,
  photo: HTMLImageElement | null,
  title: string,
  minimalInfo: boolean,
  withoutBrand: boolean
): void {
  const dims = CARD_DIMS[format];
  const { w: W, h: H } = dims;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  drawBackground(ctx, W, H, photo, minimalInfo);

  if (format === 'landscape') {
    drawLandscape(
      ctx,
      run,
      template,
      chart,
      track,
      W,
      H,
      title,
      minimalInfo
    );
    drawFooter(ctx, W, H, 56, logo, format, withoutBrand);
    return;
  }

  const margin = format === 'story' ? 84 : format === 'portrait' ? 76 : 72;
  if (minimalInfo) {
    drawMinimalStack(
      ctx,
      run,
      format,
      template,
      chart,
      track,
      W,
      H,
      margin,
      title
    );
    drawFooter(ctx, W, H, margin, logo, format, withoutBrand);
    return;
  }

  drawHeader(ctx, run, W, margin, format, title);
  drawHero(ctx, run, W, margin, format);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  const dividerY =
    format === 'square' ? 576 : format === 'portrait' ? 745 : 960;
  ctx.beginPath();
  ctx.moveTo(margin, dividerY);
  ctx.lineTo(W - margin, dividerY);
  ctx.stroke();

  if (template === 'chart' && chart) {
    drawChartLayout(ctx, run, chart, W, margin, format);
  } else if (template === 'track' && track) {
    drawTrackLayout(ctx, run, track, W, margin, format);
  } else {
    drawStatsLayout(ctx, run, W, margin, format);
  }

  drawFooter(ctx, W, H, margin, logo, format, withoutBrand);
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

/**
 * Рисует карточку пробежки тем же движком и шаблонами, что и диалог
 * «Карточка для соцсетей» (векторный логотип, шрифты, фон из деталей).
 * Используется для автопубликации в VK: браузер готовит картинки и отдаёт
 * их на сервер в очередь.
 */
export async function renderRunCardBlob(input: {
  run: TrainingRunDetail;
  format: CardFormat;
  template?: CardTemplate;
  photoSrc?: string | null;
  minimalInfo?: boolean;
  withoutLogo?: boolean;
}): Promise<Blob | null> {
  const { run, format } = input;
  const template = input.template ?? 'stats';
  try {
    await document.fonts.ready;
    await Promise.all(
      [500, 600, 700, 800].map((weight) =>
        document.fonts.load(`${weight} 64px Inter`).catch(() => null)
      )
    );
  } catch {
    /* шрифт не критичен */
  }
  const logo = await loadLogo();
  let photo: HTMLImageElement | null = null;
  if (input.photoSrc) {
    photo = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = input.photoSrc as string;
    });
  }
  const metrics = availableChartMetrics(run);
  const metric = metrics[0] ?? null;
  const chart = template === 'chart' ? buildChart(run, metric) : null;
  if (template === 'chart' && !chart) return null;
  const rawTrack = template === 'track' ? normalizeTrack(run.detail?.latlng) : null;
  const track = rawTrack ? trimTrackEnds(rawTrack) : null;
  if (template === 'track' && !track) return null;
  const background = photo ?? (await loadImage(withBase(CARD_BACKGROUNDS[0].src)));
  const canvas = document.createElement('canvas');
  drawCard(
    canvas,
    run,
    format,
    template,
    chart,
    track,
    logo,
    background,
    defaultCardTitle(run),
    Boolean(input.minimalInfo),
    Boolean(input.withoutLogo)
  );
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.92)
  );
  canvas.width = 0;
  canvas.height = 0;
  return blob;
}

export default function ShareCardDialog({
  visible,
  onHide,
  run,
  allowHideLogo = false,
  initialPhotoSrc = null,
  isOwner = false,
  runPhotoBusy = false,
  runPhotoNotice = null,
  runPhotoError = null,
  onRunPhotoFile,
}: {
  visible: boolean;
  onHide: () => void;
  run: TrainingRunDetail | null;
  allowHideLogo?: boolean;
  initialPhotoSrc?: string | null;
  isOwner?: boolean;
  runPhotoBusy?: boolean;
  runPhotoNotice?: string | null;
  runPhotoError?: string | null;
  onRunPhotoFile?: (file: File) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const runPhotoInputRef = useRef<HTMLInputElement>(null);
  const photoUrlRef = useRef<string | null>(null);
  const [format, setFormat] = useState<CardFormat>('story');
  const [template, setTemplate] = useState<CardTemplate>('stats');
  const [chartMetric, setChartMetric] = useState<ChartMetric>('hr');
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [bgChoice, setBgChoice] = useState<string>(DEFAULT_BG);
  const [minimalInfo, setMinimalInfo] = useState(false);
  const [withoutLogo, setWithoutLogo] = useState(false);
  const [hideTrackEnds, setHideTrackEnds] = useState(true);
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoNotice, setVideoNotice] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [repaintTick, setRepaintTick] = useState(0);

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
  const track = useMemo(
    () => (run ? normalizeTrack(run.detail?.latlng) : null),
    [run]
  );
  const displayTrack = useMemo(
    () => (track ? (hideTrackEnds ? trimTrackEnds(track) : track) : null),
    [track, hideTrackEnds]
  );

  useEffect(() => {
    if (!visible) return;
    if (template === 'chart' && !chart) setTemplate('stats');
    if (template === 'track' && !track) setTemplate('stats');
  }, [visible, template, chart, track]);

  useEffect(() => {
    if (!visible) return;
    for (const item of CARD_BACKGROUNDS) {
      void loadImage(withBase(item.src));
    }
  }, [visible]);

  // Мобильные браузеры могут очищать canvas при уходе в фон. При возврате
  // перерисовываем карточку из состояния диалога, в том числе при
  // восстановлении потерянного GPU-контекста.
  useEffect(() => {
    if (!visible) return;
    let timers: number[] = [];
    const schedule = () => {
      setRepaintTick((value) => value + 1);
      timers.push(
        window.setTimeout(() => setRepaintTick((value) => value + 1), 180),
        window.setTimeout(() => setRepaintTick((value) => value + 1), 700),
        window.setTimeout(() => setRepaintTick((value) => value + 1), 1600)
      );
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') schedule();
    };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('webkitvisibilitychange', onVisibility);
    window.addEventListener('pageshow', schedule);
    window.addEventListener('focus', schedule);
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.addEventListener('pointerdown', schedule, { passive: true });
    window.addEventListener('touchstart', schedule, { passive: true });
    window.visualViewport?.addEventListener('resize', schedule);
    document.addEventListener('resume', schedule);
    const canvas = canvasRef.current;
    const onLost = (event: Event) => event.preventDefault();
    canvas?.addEventListener('contextlost', onLost);
    canvas?.addEventListener('contextrestored', schedule);
    // Некоторые мобильные браузеры (в т.ч. Яндекс Браузер) при возврате
    // из другого приложения очищают canvas без события. Раз в секунду
    // проверяем центр карточки — если он пуст, перерисовываем.
    const watchdog = window.setInterval(() => {
      const c = canvasRef.current;
      if (!c || !c.width || !c.height) return;
      try {
        const ctx = c.getContext('2d');
        if (!ctx) return;
        const px = ctx.getImageData(
          Math.floor(c.width / 2),
          Math.floor(c.height / 2),
          1,
          1
        ).data;
        if (px[3] === 0) schedule();
      } catch {
        schedule();
      }
    }, 900);
    return () => {
      window.clearInterval(watchdog);
      for (const timer of timers) window.clearTimeout(timer);
      timers = [];
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('webkitvisibilitychange', onVisibility);
      window.removeEventListener('pageshow', schedule);
      window.removeEventListener('focus', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
      window.removeEventListener('pointerdown', schedule);
      window.removeEventListener('touchstart', schedule);
      window.visualViewport?.removeEventListener('resize', schedule);
      document.removeEventListener('resume', schedule);
      canvas?.removeEventListener('contextlost', onLost);
      canvas?.removeEventListener('contextrestored', schedule);
    };
  }, [visible]);

  useEffect(() => {
    if (!visible || !run) return;
    let cancelled = false;
    const paint = async () => {
      const withTimeout = <T,>(value: Promise<T>, ms: number) =>
        Promise.race([
          value.catch(() => null),
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), ms)),
        ]);
      try {
        await withTimeout(document.fonts.ready, 500);
        await withTimeout(
          Promise.all(
            [500, 600, 700, 800].map((weight) =>
              document.fonts.load(`${weight} 64px Inter`).catch(() => null)
            )
          ),
          500
        );
      } catch {
        // Шрифт не критичен — отрисуем системным.
      }
      const logo = await loadLogo();
      let photoImg = background.photo;
      if (
        photoImg &&
        photoImg.src &&
        (!photoImg.complete || photoImg.naturalWidth === 0)
      ) {
        const src = photoImg.src;
        photoImg = await new Promise<HTMLImageElement | null>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });
      }
      const bgImage =
        photoImg ?? (background.src ? await loadImage(background.src) : null);
      if (cancelled || !canvasRef.current) return;
      try {
        drawCard(
          canvasRef.current,
          run,
          format,
          template,
          chart,
          displayTrack,
          logo,
          bgImage,
          cardTitle,
          minimalInfo,
          allowHideLogo && withoutLogo
        );
      } catch {
        /* при сбое отрисовки watchdog попробует ещё раз */
      }
    };
    void paint();
    return () => {
      cancelled = true;
    };
  }, [
    visible,
    run,
    format,
    template,
    chart,
    displayTrack,
    background,
    cardTitle,
    minimalInfo,
    withoutLogo,
    allowHideLogo,
    repaintTick,
  ]);

  useEffect(() => {
    if (!visible) {
      setNotice(null);
      setBgChoice(DEFAULT_BG);
      setPhoto(null);
      setWithoutLogo(false);
      setCustomTitle(null);
      setHideTrackEnds(true);
      if (photoUrlRef.current) {
        URL.revokeObjectURL(photoUrlRef.current);
        photoUrlRef.current = null;
      }
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || !initialPhotoSrc) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      setPhoto(img);
      setBgChoice('custom');
    };
    img.src = initialPhotoSrc;
    return () => {
      cancelled = true;
    };
  }, [visible, initialPhotoSrc]);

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

  const formatSlug: Record<CardFormat, string> = {
    story: 'stories',
    portrait: 'post-4x5',
    square: 'post-1x1',
    landscape: 'post-1.91x1',
  };
  const fileStem = run
    ? `smthrun-${run.summary.date.slice(0, 10)}-${formatSlug[format]}`
    : 'smthrun-card';

  const toBlob = useCallback(async (): Promise<Blob | null> => {
    if (!run) return null;
    try {
      await document.fonts.ready;
    } catch {
      /* шрифт не критичен */
    }
    const logo = await loadLogo();
    const bgImage =
      background.photo ??
      (background.src ? await loadImage(background.src) : null);
    const canvas = document.createElement('canvas');
    drawCard(
      canvas,
      run,
      format,
      template,
      chart,
      displayTrack,
      logo,
      bgImage,
      cardTitle,
      minimalInfo,
      allowHideLogo && withoutLogo
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png')
    );
    canvas.width = 0;
    canvas.height = 0;
    return blob;
  }, [
    run,
    format,
    template,
    chart,
    displayTrack,
    background,
    cardTitle,
    minimalInfo,
    allowHideLogo,
    withoutLogo,
  ]);

  const createVideo = async () => {
    if (!run || videoBusy || !isOwner) return;
    setVideoBusy(true);
    setVideoNotice(null);
    setVideoError(null);
    try {
      let photoForVideo: string | undefined;
      if (photo && photo.naturalWidth > 0 && photo.naturalHeight > 0) {
        try {
          const maxSide = 1600;
          const scale = Math.min(1, maxSide / Math.max(photo.naturalWidth, photo.naturalHeight));
          const w = Math.max(1, Math.round(photo.naturalWidth * scale));
          const h = Math.max(1, Math.round(photo.naturalHeight * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(photo, 0, 0, w, h);
            photoForVideo = canvas.toDataURL('image/jpeg', 0.86);
          }
        } catch {
          /* если не удалось — сервер возьмёт фото пробежки с сайта */
        }
      }
      await api.adminVideoCreate({
        kind: 'run',
        trackId: run.summary.trackId,
        themes: ['dark', 'light', 'tiktok'],
        template,
        metric: activeMetric ?? undefined,
        format,
        minimalInfo,
        withoutLogo,
        hideTrackEnds,
        background: bgChoice,
        photo: photoForVideo,
        title: cardTitle || undefined,
      });
      setVideoNotice(
        'Видео поставлено в очередь: тёмная, светлая и TikTok-версии. Готовые файлы появятся в ЛК → Видео.'
      );
    } catch {
      setVideoError('Не удалось поставить видео в очередь.');
    } finally {
      setVideoBusy(false);
    }
  };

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

  const tgCaps = getTelegramShareCaps();
  const tgInitData = tgCaps.initData;
  const canTelegramChatShare = tgCaps.canChat;
  const canTelegramStoryShare = tgCaps.canStory;
  const hintPlatform = shareHintPlatform();

  const renderCardBlob = useCallback(
    async (
      desiredFormat: CardFormat,
      mime = 'image/jpeg',
      quality = 0.9
    ): Promise<Blob | null> => {
      if (!run) return null;
      try {
        await document.fonts.ready;
      } catch {
        /* шрифт не критичен */
      }
      const logo = await loadLogo();
      const bgImage =
        background.photo ??
        (background.src ? await loadImage(background.src) : null);
      const canvas = document.createElement('canvas');
      drawCard(
        canvas,
        run,
        desiredFormat,
        template,
        chart,
        displayTrack,
        logo,
        bgImage,
        cardTitle,
        minimalInfo,
        allowHideLogo && withoutLogo
      );
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, mime, quality)
      );
      canvas.width = 0;
      canvas.height = 0;
      return blob;
    },
    [
      run,
      format,
      background,
      template,
      chart,
      displayTrack,
      cardTitle,
      minimalInfo,
      allowHideLogo,
      withoutLogo,
    ]
  );

  const shareTelegramChat = useCallback(async () => {
    if (!run || !canTelegramChatShare) return;
    setBusy(true);
    setNotice(null);
    try {
      // 9:16 в чате Telegram обрезается — для чата используем 4:5.
      const chatFormat: CardFormat =
        format === 'story' ? 'portrait' : format;
      const blob = await renderCardBlob(chatFormat, 'image/jpeg', 0.9);
      if (!blob) {
        setNotice('Не удалось подготовить карточку.');
        return;
      }
      const dims = CARD_DIMS[chatFormat];
      await shareCardToTelegramChat({
        kind: 'run',
        title: cardTitle || 'Пробежка',
        description: runShareDescription(run),
        blob,
        width: dims.w,
        height: dims.h,
        initData: tgInitData,
        onShared: () => setNotice('Карточка отправлена в Telegram.'),
      });
    } catch (err) {
      setNotice(telegramShareErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [
    run,
    canTelegramChatShare,
    renderCardBlob,
    format,
    cardTitle,
    tgInitData,
  ]);

  const shareTelegramStory = useCallback(async () => {
    if (!run || !canTelegramStoryShare) return;
    setBusy(true);
    setNotice(null);
    try {
      const imageBlob =
        format === 'story'
          ? await renderCardBlob('story', 'image/jpeg', 0.9)
          : await renderCardBlob(format, 'image/jpeg', 0.9);
      if (!imageBlob) {
        setNotice('Не удалось подготовить карточку.');
        return;
      }
      const storyBlob =
        format === 'story'
          ? imageBlob
          : await renderCardBlob('story', 'image/jpeg', 0.9);
      if (!storyBlob) {
        setNotice('Не удалось подготовить карточку для истории.');
        return;
      }
      const dims = CARD_DIMS[format];
      const storyDims = CARD_DIMS.story;
      await shareCardToTelegramStory({
        kind: 'run',
        title: cardTitle || 'Пробежка',
        description: runShareDescription(run),
        imageBlob,
        imageWidth: dims.w,
        imageHeight: dims.h,
        storyBlob,
        storyWidth: storyDims.w,
        storyHeight: storyDims.h,
        initData: tgInitData,
      });
      setNotice('Открыли редактор истории — опубликуй её в Telegram.');
    } catch (err) {
      setNotice(telegramShareErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [
    run,
    canTelegramStoryShare,
    renderCardBlob,
    format,
    cardTitle,
    tgInitData,
  ]);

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
          <div className="share-card-group share-card-group--wide">
            <span>Формат</span>
            <div className="share-card-chips">
              {CARD_FORMATS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={format === item.id ? 'is-on' : undefined}
                  title={item.hint}
                  onClick={() => setFormat(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <small className="share-card-format-hint">
              {CARD_FORMATS.find((item) => item.id === format)?.hint}
            </small>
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
              <button
                type="button"
                className={template === 'track' ? 'is-on' : undefined}
                disabled={!track}
                title={
                  track
                    ? 'Только линия GPS-трека, без карты и координат'
                    : 'В данных пробежки нет GPS-трека'
                }
                onClick={() => setTemplate('track')}
              >
                Трек
              </button>
            </div>
          </div>
          <div className="share-card-group">
            <span>Компоновка</span>
            <div className="share-card-chips">
              <button
                type="button"
                className={!minimalInfo ? 'is-on' : undefined}
                onClick={() => setMinimalInfo(false)}
              >
                Обычная
              </button>
              <button
                type="button"
                className={minimalInfo ? 'is-on' : undefined}
                title="Меньше цифр и графика — фото на фоне видно лучше"
                onClick={() => setMinimalInfo(true)}
              >
                Фото крупнее
              </button>
            </div>
          </div>
          <div className="share-card-group">
            <span>Бренд</span>
            {allowHideLogo ? (
              <div className="share-card-chips">
                <button
                  type="button"
                  className={withoutLogo ? 'is-on' : undefined}
                  title="Убрать логотип и адрес сайта с карточки"
                  onClick={() => setWithoutLogo((value) => !value)}
                >
                  Без логотипа
                </button>
              </div>
            ) : (
              <small className="share-card-format-hint">
                Без логотипа — в «СмитРан Про»
              </small>
            )}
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
          {template === 'track' && track && (
            <div className="share-card-group">
              <span>Приватность</span>
              <div className="share-card-chips">
                <button
                  type="button"
                  className={hideTrackEnds ? 'is-on' : undefined}
                  title="Обрезает начало и конец маршрута и не рисует точки старта и финиша"
                  onClick={() => setHideTrackEnds((value) => !value)}
                >
                  Скрыть старт и финиш
                </button>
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

        {isOwner && (
          <div className="share-card-group share-card-group--wide" style={{ marginTop: '0.6rem' }}>
            <span>Фото для карточек и автопубликации в VK</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <Button
                size="small"
                outlined
                disabled={runPhotoBusy}
                onClick={() => runPhotoInputRef.current?.click()}
              >
                <AppIcon name="add_photo_alternate" size={16} />
                <span>
                  {runPhotoBusy
                    ? 'Загружаем фото…'
                    : initialPhotoSrc
                      ? 'Заменить фото'
                      : 'Загрузить фото'}
                </span>
              </Button>
              <span className="prep-hint">
                Это же фото идёт в карточки и автопубликации
              </span>
            </div>
            <input
              ref={runPhotoInputRef}
              type="file"
              accept="image/*"
              className="share-card-file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file && onRunPhotoFile) onRunPhotoFile(file);
              }}
            />
            {runPhotoNotice && <div className="prep-hint">{runPhotoNotice}</div>}
            {runPhotoError && <div className="account-error">{runPhotoError}</div>}
          </div>
        )}

        <div className={`share-card-preview is-${format}`}>
          <canvas ref={canvasRef} aria-label="Предпросмотр карточки" />
        </div>

        {notice && <div className="prep-hint">{notice}</div>}
        {videoNotice && <div className="prep-hint">{videoNotice}</div>}
        {videoError && <div className="prep-hint">{videoError}</div>}

        <div className="share-card-actions">
          <Button
            size="small"
            disabled={busy}
            onClick={() => void download()}
          >
            <AppIcon name="download" size={16} />
            Скачать PNG
          </Button>
          {isOwner && (
            <Button
              size="small"
              outlined
              loading={videoBusy}
              disabled={busy || videoBusy}
              onClick={() => void createVideo()}
            >
              <AppIcon name="movie" size={16} />
              Создать видео
            </Button>
          )}
          {canTelegramChatShare && (
            <Button
              size="small"
              disabled={busy}
              onClick={() => void shareTelegramChat()}
            >
              <AppIcon name="send" size={16} />
              В чат Telegram
            </Button>
          )}
          {canTelegramStoryShare && (
            <Button
              size="small"
              text
              disabled={busy}
              onClick={() => void shareTelegramStory()}
            >
              <AppIcon name="auto_awesome" size={16} />
              В историю Telegram
            </Button>
          )}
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
          {hintPlatform === 'telegram' ? (
            <>
              В Telegram карточку можно отправить в чат или в историю — со
              ссылкой на приложение.
            </>
          ) : hintPlatform === 'browser' ? (
            <>
              Скачай PNG или поделись карточкой. Отправка в чат и историю с
              кнопкой доступна в Telegram Mini App.{' '}
              <a
                href="https://t.me/smthrun_bot"
                target="_blank"
                rel="noopener noreferrer"
              >
                Открыть @smthrun_bot
              </a>
              .
            </>
          ) : (
            <>Скачай PNG или поделись карточкой.</>
          )}
          {template === 'track'
            ? ` Трек рисуется только линией — без карты, улиц и координат.${
                hideTrackEnds && track
                  ? ' Начало и конец маршрута скрыты.'
                  : ''
              }`
            : ''}
          {bgChoice === 'custom' && photo
            ? ' Фото обрабатывается в браузере; при отправке в Telegram загружается только готовая карточка по приватной ссылке.'
            : ''}
        </div>
      </div>
    </Dialog>
  );
}
