// src/components/PeriodCardDialog.tsx
//
// Карточка итогов периода (неделя / месяц) для соцсетей: объём и факт
// против плана, столбики по дням или неделям, календарь-хитмап, факты.
// Owner-only; рисуем на canvas в форматах карточки пробежки.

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

import { api, type PeriodRecap, type RecapPeriod, type VideoRenderJob } from '../api';
import { shortKm, todayIso } from '../lib/format';
import { withBase } from '../lib/router';
import {
  getTelegramShareCaps,
  shareCardToTelegramChat,
  shareCardToTelegramStory,
  shareHintPlatform,
  telegramShareErrorMessage,
} from '../lib/shareCard';
import AppIcon from './AppIcon';
import {
  CARD_BACKGROUNDS,
  CARD_DIMS,
  CARD_FORMATS,
  DEFAULT_BG,
  type CardFormat,
} from './ShareCardDialog';

type PeriodView = 'bars' | 'heatmap';

function periodShareDescription(recap: PeriodRecap): string {
  const parts = [
    `${shortKm(recap.km)} км`,
    `пробежек: ${recap.runs}`,
    `дней с бегом: ${recap.activeDays}`,
  ];
  if (recap.avgPaceSec != null) {
    parts.push(`средний темп ${fmtPace(recap.avgPaceSec)}/км`);
  }
  return `${recap.label}: ${parts.join(' · ')}`;
}

const BG = '#12161f';
const GOLD = '#e8a838';
const WHITE = '#ffffff';
const MUTED = '#8b93a7';

const DATIVE_MONTHS = [
  'январю',
  'февралю',
  'марту',
  'апрелю',
  'маю',
  'июню',
  'июлю',
  'августу',
  'сентябрю',
  'октябрю',
  'ноябрю',
  'декабрю',
];

const PHASE_LABELS: Record<string, string> = {
  base: 'база',
  build: 'развитие',
  peak: 'пик',
  taper: 'тейпер',
  race: 'старт',
};

const WEEKDAY_LABELS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

// Дискретные уровни хитмэпа — те же, что в слайдах «Итогов года»:
// 0 — нет пробежки, 1–4 — насыщенность по доле от максимума периода.
const HEAT_COLORS = [
  'rgba(255, 255, 255, 0.06)',
  'rgba(232, 168, 56, 0.25)',
  'rgba(232, 168, 56, 0.45)',
  'rgba(232, 168, 56, 0.7)',
  '#f1c675',
];
// На фото/без подложки — те же цвета уровней, только пустые клетки темнее,
// чтобы сетка не терялась на снимке.
const HEAT_COLORS_FRAMELESS = [
  'rgba(10, 13, 19, 0.34)',
  'rgba(232, 168, 56, 0.25)',
  'rgba(232, 168, 56, 0.45)',
  'rgba(232, 168, 56, 0.7)',
  '#f1c675',
];

function heatLevel(km: number, maxKm: number): number {
  if (km <= 0) return 0;
  const ratio = maxKm > 0 ? km / maxKm : 0;
  return ratio > 0.65 ? 4 : ratio > 0.35 ? 3 : ratio > 0.15 ? 2 : 1;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function fmtDuration(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const total = Math.max(0, Math.round(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}

function fmtPace(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return '—';
  const total = Math.round(sec);
  return `${Math.floor(total / 60)}:${pad2(total % 60)}`;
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

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function shiftMonth(iso: string, delta: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + delta);
  return date.toISOString().slice(0, 10);
}

function mondayOfIso(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  const shift = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - shift);
  return date.toISOString().slice(0, 10);
}

function countDays(start: string, end: string): number {
  return (
    Math.round(
      (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) /
        86400_000
    ) + 1
  );
}

function pluralRuns(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'пробежка';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return 'пробежки';
  }
  return 'пробежек';
}

function prevMonthTo(start: string): string {
  const month = Number(start.slice(5, 7));
  const index = (((month - 2) % 12) + 12) % 12;
  return `к ${DATIVE_MONTHS[index]}`;
}

function buildSubline(recap: PeriodRecap): string {
  const parts: string[] = [];
  if (recap.period === 'week') {
    if (recap.planKm != null) {
      parts.push(`план ${shortKm(recap.planKm)} км`);
      if (recap.completionPct != null) parts.push(`${recap.completionPct}%`);
    } else if (recap.runs > 0) {
      parts.push(`${recap.runs} ${pluralRuns(recap.runs)}`);
    }
  } else {
    const prevPhrase =
      recap.period === 'month'
        ? prevMonthTo(recap.start)
        : recap.period === 'quarter'
          ? 'к прошлому кварталу'
          : recap.period === 'half'
            ? 'к прошлому полугодию'
            : 'к прошлому году';
    if (recap.deltaPct != null) {
      const abs = Math.abs(recap.deltaPct);
      parts.push(
        `${recap.deltaPct > 0 ? '+' : '−'}${String(abs).replace('.', ',')}% ${prevPhrase}`
      );
    }
    if (recap.completionPct != null) {
      parts.push(`план ${recap.completionPct}%`);
    }
    if (parts.length === 0 && recap.runs > 0) {
      parts.push(`${recap.runs} ${pluralRuns(recap.runs)}`);
    }
  }
  if (parts.length === 0) return recap.runs === 0 ? 'Нет пробежек' : '';
  return parts.join(' · ');
}

interface Fact {
  label: string;
  value: string;
  unit: string;
}

function buildFacts(recap: PeriodRecap): Fact[] {
  const facts: Fact[] = [
    { label: 'Пробежек', value: String(recap.runs), unit: '' },
  ];
  if (recap.longestKm != null) {
    facts.push({
      label: 'Длинная',
      value: shortKm(recap.longestKm),
      unit: 'км',
    });
  }
  if (recap.period === 'month' && recap.bestWeekKm != null) {
    facts.push({
      label: 'Лучшая неделя',
      value: shortKm(recap.bestWeekKm),
      unit: 'км',
    });
  }
  if (recap.bestMonthKm != null) {
    facts.push({
      label: 'Лучший месяц',
      value: shortKm(recap.bestMonthKm),
      unit: 'км',
    });
  }
  if (recap.qualityPlan > 0) {
    facts.push({
      label: 'Качественных',
      value: `${recap.qualityDone}/${recap.qualityPlan}`,
      unit: 'из плана',
    });
  } else if (recap.qualityRuns > 0) {
    facts.push({
      label: 'Качественных',
      value: String(recap.qualityRuns),
      unit: '',
    });
  }
  if (facts.length < 4 && recap.elevationGain > 0) {
    facts.push({
      label: 'Набор высоты',
      value: String(recap.elevationGain),
      unit: 'м',
    });
  }
  return facts.slice(0, 4);
}

function panelInfo(recap: PeriodRecap): string {
  let text = `активных ${recap.activeDays} из ${recap.daysTotal}`;
  if (recap.avgHr != null) text += ` · пульс ${recap.avgHr}`;
  return text;
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  photo: HTMLImageElement | null,
  minimalInfo: boolean
): void {
  if (photo && photo.naturalWidth > 0 && photo.naturalHeight > 0) {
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
    ctx.drawImage(logo, margin, top, cfg.logoH * ratio, cfg.logoH);
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = MUTED;
  setFont(ctx, 500, cfg.font);
  ctx.fillText('smthrun.ru', W - margin, top + cfg.logoH / 2);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
}

function drawKicker(
  ctx: CanvasRenderingContext2D,
  recap: PeriodRecap,
  W: number,
  margin: number,
  title: string,
  y: number,
  kickerSize: number,
  titleSize: number,
  gap: number
): void {
  const periodKicker: Record<RecapPeriod, string> = {
    week: 'НЕДЕЛЯ',
    month: 'МЕСЯЦ',
    quarter: 'КВАРТАЛ',
    half: 'ПОЛГОДИЕ',
    year: 'ГОД',
  };
  const phase =
    recap.period === 'week' && recap.phase
      ? PHASE_LABELS[recap.phase] ?? recap.phase
      : null;
  const kicker = `${periodKicker[recap.period] ?? 'ПЕРИОД'}${
    phase ? ` · ${phase}` : ''
  }`.toUpperCase();
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  setFont(ctx, 700, kickerSize);
  ctx.fillText(truncate(ctx, kicker, W - margin * 2), margin, y);
  if (title) {
    ctx.fillStyle = WHITE;
    setFont(ctx, 700, titleSize);
    ctx.fillText(truncate(ctx, title, W - margin * 2), margin, y + gap);
  }
}

function drawHero(
  ctx: CanvasRenderingContext2D,
  recap: PeriodRecap,
  W: number,
  margin: number,
  cfg: {
    baseline: number;
    distance: number;
    unit: number;
    unitGap: number;
    sublineY: number;
    subline: number;
    rowY: number;
    duration: number;
    pace: number;
    widthPad: number;
  }
): void {
  const distance = shortKm(recap.km);
  setFont(ctx, 800, cfg.distance);
  const maxDistW = W - margin * 2 - cfg.widthPad;
  while (
    ctx.measureText(distance).width > maxDistW &&
    cfg.distance > 90
  ) {
    cfg.distance -= 8;
    setFont(ctx, 800, cfg.distance);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = WHITE;
  ctx.fillText(distance, margin, cfg.baseline);
  const distW = ctx.measureText(distance).width;
  ctx.fillStyle = MUTED;
  setFont(ctx, 700, cfg.unit);
  ctx.fillText('км', margin + distW + cfg.unitGap, cfg.baseline);

  const subline = buildSubline(recap);
  if (subline) {
    ctx.fillStyle = GOLD;
    setFont(ctx, 600, cfg.subline);
    ctx.fillText(
      truncate(ctx, subline, W - margin * 2),
      margin,
      cfg.sublineY
    );
  }

  ctx.fillStyle = WHITE;
  setFont(ctx, 700, cfg.duration);
  ctx.fillText(fmtDuration(recap.seconds), margin, cfg.rowY);
  ctx.textAlign = 'right';
  ctx.fillStyle = GOLD;
  setFont(ctx, 700, cfg.pace);
  ctx.fillText(
    recap.avgPaceSec != null ? `${fmtPace(recap.avgPaceSec)} /км` : '—',
    W - margin,
    cfg.rowY
  );
  ctx.textAlign = 'left';
}

function drawPanelFrame(
  ctx: CanvasRenderingContext2D,
  label: string,
  rightInfo: string,
  x: number,
  y: number,
  w: number,
  h: number,
  compact: boolean,
  frameless = false
): { plotX: number; plotW: number; top: number; bottom: number; labelSize: number } {
  if (!frameless) {
    ctx.fillStyle = 'rgba(12, 16, 23, 0.52)';
    roundRect(ctx, x, y, w, h, 26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 26);
    ctx.stroke();
  }

  const padX = compact ? 24 : 34;
  const padTop = compact ? 16 : 26;
  const labelSize = compact ? 20 : 28;
  ctx.save();
  if (frameless) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 8;
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = frameless ? '#f0f2f5' : MUTED;
  setFont(ctx, 600, labelSize);
  const labelText = label.toUpperCase();
  ctx.fillText(labelText, x + padX, y + padTop + labelSize);
  const labelW = ctx.measureText(labelText).width;
  if (rightInfo) {
    ctx.textAlign = 'right';
    setFont(ctx, 500, labelSize - 2);
    ctx.fillText(
      truncate(ctx, rightInfo, Math.max(40, w - padX * 2 - labelW - 18)),
      x + w - padX,
      y + padTop + labelSize
    );
    ctx.textAlign = 'left';
  }
  ctx.restore();
  const plotX = x + padX;
  const plotW = w - padX * 2;
  const top = y + (compact ? 16 + labelSize + 22 : padTop + labelSize + 40);
  const bottom = y + h - (frameless ? 4 : compact ? 16 : 28);
  return { plotX, plotW, top, bottom, labelSize };
}

function drawBarsPanel(
  ctx: CanvasRenderingContext2D,
  data: Array<{ label: string; actualKm: number; planKm: number }>,
  header: string,
  rightInfo: string,
  x: number,
  y: number,
  w: number,
  h: number,
  compact: boolean,
  frameless = false
): void {
  const frame = drawPanelFrame(
    ctx,
    header,
    rightInfo,
    x,
    y,
    w,
    h,
    compact,
    frameless
  );
  if (data.length === 0) return;
  const slot = frame.plotW / data.length;
  const labelFont = Math.max(
    11,
    Math.min(compact ? 17 : 22, slot * 0.42)
  );
  const labelY = frame.bottom;
  const plotBottom = labelY - (compact ? 22 : 30);
  const plotTop = frame.top;
  const plotH = Math.max(10, plotBottom - plotTop);
  const maxVal = Math.max(
    1,
    ...data.map((item) => Math.max(item.actualKm, item.planKm))
  );
  const hasPlan = data.some((item) => item.planKm > 0);
  const planW = Math.min(compact ? 26 : 40, slot * 0.46);
  const actualW = hasPlan
    ? Math.min(compact ? 16 : 24, slot * 0.26)
    : Math.min(compact ? 30 : 44, slot * 0.44);

  data.forEach((item, index) => {
    const cx = frame.plotX + slot * (index + 0.5);
    if (hasPlan && item.planKm > 0) {
      const barH = (item.planKm / maxVal) * plotH;
      ctx.fillStyle = frameless
        ? 'rgba(10, 13, 19, 0.44)'
        : 'rgba(255, 255, 255, 0.15)';
      roundRect(ctx, cx - planW / 2, plotBottom - barH, planW, barH, 5);
      ctx.fill();
    }
    if (item.actualKm > 0) {
      const barH = (item.actualKm / maxVal) * plotH;
      ctx.fillStyle = GOLD;
      if (frameless) {
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
        ctx.shadowBlur = 8;
      }
      roundRect(
        ctx,
        cx - actualW / 2,
        plotBottom - barH,
        actualW,
        barH,
        Math.min(5, actualW / 2)
      );
      ctx.fill();
      if (frameless) ctx.restore();
    }
    ctx.save();
    if (frameless) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
      ctx.shadowBlur = 6;
    }
    ctx.fillStyle = frameless ? '#f0f2f5' : MUTED;
    setFont(ctx, 500, labelFont);
    ctx.textAlign = 'center';
    ctx.fillText(item.label, cx, labelY);
    ctx.restore();
  });
  ctx.strokeStyle = frameless
    ? 'rgba(255, 255, 255, 0.34)'
    : 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(frame.plotX, plotBottom);
  ctx.lineTo(frame.plotX + frame.plotW, plotBottom);
  ctx.stroke();
  ctx.textAlign = 'left';
}

function drawCalendarPanel(
  ctx: CanvasRenderingContext2D,
  recap: PeriodRecap,
  rightInfo: string,
  x: number,
  y: number,
  w: number,
  h: number,
  compact: boolean,
  frameless = false
): void {
  const frame = drawPanelFrame(
    ctx,
    recap.period === 'month' ? 'Календарь по дням' : 'Хитмэп по дням',
    rightInfo,
    x,
    y,
    w,
    h,
    compact,
    frameless
  );
  const headerH = compact ? 20 : 28;
  const weekdayFont = compact ? 15 : 19;
  const areaW = frame.plotW;
  const cellW = areaW / 7;
  ctx.save();
  if (frameless) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 6;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = frameless ? '#f0f2f5' : MUTED;
  setFont(ctx, 600, weekdayFont);
  WEEKDAY_LABELS.forEach((label, index) => {
    ctx.fillText(
      label,
      frame.plotX + cellW * (index + 0.5),
      frame.top + weekdayFont
    );
  });

  const gridTop = frame.top + headerH;
  const offset =
    (new Date(`${recap.start}T00:00:00Z`).getUTCDay() + 6) % 7;
  const rows = Math.max(1, Math.ceil((offset + recap.daysTotal) / 7));
  const gridH = Math.max(1, frame.bottom - gridTop);
  const cellH = gridH / rows;
  // Для недели одна строка — не растягиваем ячейки на всю высоту панели.
  const singleRowCell =
    rows === 1 ? Math.min(cellW, cellH) : null;
  const gap = Math.min(
    6,
    Math.max(
      2,
      Math.min(singleRowCell ?? cellW, singleRowCell ?? cellH) * 0.12
    )
  );
  const maxKm = Math.max(1, ...recap.daily.map((day) => day.actualKm));

  recap.daily.forEach((day, index) => {
    const gridIndex = offset + index;
    const col = gridIndex % 7;
    const row = Math.floor(gridIndex / 7);
    const cw =
      singleRowCell != null ? singleRowCell - gap * 2 : cellW - gap * 2;
    const ch =
      singleRowCell != null ? singleRowCell - gap * 2 : cellH - gap * 2;
    const cx =
      singleRowCell != null
        ? frame.plotX + col * cellW + (cellW - (singleRowCell - gap * 2)) / 2
        : frame.plotX + col * cellW + gap;
    const cy =
      singleRowCell != null
        ? frameless
          ? gridTop + gap
          : gridTop + (gridH - (singleRowCell - gap * 2)) / 2
        : gridTop + row * cellH + gap;
    const level = heatLevel(day.actualKm, maxKm);
    ctx.fillStyle =
      level === 0
        ? frameless
          ? 'rgba(10, 13, 19, 0.32)'
          : 'rgba(255, 255, 255, 0.04)'
        : frameless
          ? HEAT_COLORS_FRAMELESS[level]
          : HEAT_COLORS[level];
    roundRect(ctx, cx, cy, cw, ch, Math.min(9, Math.min(cw, ch) * 0.22));
    ctx.fill();
    const dayNum = Number(day.date.slice(8, 10));
    ctx.save();
    ctx.fillStyle =
      level >= 3
        ? '#10141c'
        : level > 0
          ? WHITE
          : frameless
            ? '#d5dae3'
            : MUTED;
    if (frameless) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
      ctx.shadowBlur = 5;
    }
    setFont(ctx, day.actualKm > 0 ? 700 : 500, Math.min(compact ? 22 : 30, Math.min(cw, ch) * 0.38));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(dayNum), cx + cw / 2, cy + ch / 2);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  });
  ctx.textAlign = 'left';
}

function drawWeeksHeatmapPanel(
  ctx: CanvasRenderingContext2D,
  recap: PeriodRecap,
  rightInfo: string,
  x: number,
  y: number,
  w: number,
  h: number,
  compact: boolean,
  frameless = false
): void {
  const frame = drawPanelFrame(
    ctx,
    'Хитмэп по дням',
    rightInfo,
    x,
    y,
    w,
    h,
    compact,
    frameless
  );
  const gridStart = mondayOfIso(recap.start);
  const totalGridDays = Math.max(1, countDays(gridStart, recap.end));
  const cols = Math.ceil(totalGridDays / 7);
  const byDate = new Map(
    recap.daily.map((day) => [day.date, day.actualKm] as const)
  );
  const maxKm = Math.max(1, ...recap.daily.map((day) => day.actualKm));

  const colSpan = frame.plotW / cols;
  const monthFontRaw = Math.min(compact ? 15 : 20, colSpan * 4.3 * 0.32);
  const monthFont = Math.max(9, monthFontRaw);
  const showMonthLabels = monthFontRaw >= 9;
  const labelsH = showMonthLabels ? monthFont + (compact ? 10 : 14) : 0;
  const gridTop = frame.top + labelsH;
  const gridHeight = Math.max(12, frame.bottom - gridTop);
  const gap = cols > 30 ? 1.5 : cols > 18 ? 2 : 3;
  const cell = Math.max(
    1.5,
    Math.min(
      (frame.plotW - gap * (cols - 1)) / cols,
      (gridHeight - gap * 6) / 7
    )
  );
  const gridW = cell * cols + gap * (cols - 1);
  const gridH = cell * 7 + gap * 6;
  const ox = frame.plotX + Math.max(0, (frame.plotW - gridW) / 2);
  // В режиме без подложки прижимаем хитмэп к подписям сверху —
  // заголовок и сетка читаются вместе, а фото остаётся открытым снизу.
  const oy = frameless
    ? gridTop
    : gridTop + Math.max(0, (gridHeight - gridH) / 2);

  // Дни периода.
  recap.daily.forEach((day) => {
    const index = countDays(gridStart, day.date) - 1;
    if (index < 0) return;
    const col = Math.floor(index / 7);
    const row = index % 7;
    const cx = ox + col * (cell + gap);
    const cy = oy + row * (cell + gap);
    const level = heatLevel(day.actualKm, maxKm);
    ctx.fillStyle =
      level === 0
        ? frameless
          ? 'rgba(10, 13, 19, 0.34)'
          : 'rgba(255, 255, 255, 0.06)'
        : frameless
          ? HEAT_COLORS_FRAMELESS[level]
          : HEAT_COLORS[level];
    const r = Math.min(3, cell * 0.25);
    if (r > 0.6) {
      roundRect(ctx, cx, cy, cell, cell, r);
      ctx.fill();
    } else {
      ctx.fillRect(cx, cy, cell, cell);
    }
  });

  // Подписи месяцев над первым днём месяца.
  if (showMonthLabels && recap.months.length > 0) {
    ctx.save();
    ctx.fillStyle = frameless ? '#f0f2f5' : MUTED;
    if (frameless) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
      ctx.shadowBlur = 6;
    }
    setFont(ctx, 600, monthFont);
    ctx.textAlign = 'left';
    for (const month of recap.months) {
      const monthStart = month.start < recap.start ? recap.start : month.start;
      const index = countDays(gridStart, monthStart) - 1;
      const col = Math.max(0, Math.floor(index / 7));
      const mx = ox + col * (cell + gap);
      ctx.fillText(
        truncate(ctx, month.label, Math.max(cell * 4.2, 20)),
        mx,
        frame.top + monthFont
      );
    }
    ctx.restore();
  }
  ctx.textAlign = 'left';
}

function drawStat(
  ctx: CanvasRenderingContext2D,
  fact: Fact,
  x: number,
  y: number,
  sizes: { label: number; value: number; unit: number }
): void {
  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  setFont(ctx, 600, sizes.label);
  ctx.fillText(fact.label.toUpperCase(), x, y);
  ctx.fillStyle = WHITE;
  setFont(ctx, 700, sizes.value);
  ctx.fillText(fact.value, x, y + sizes.value * 1.12);
  if (fact.unit) {
    const valueW = ctx.measureText(fact.value).width;
    ctx.fillStyle = MUTED;
    setFont(ctx, 600, sizes.unit);
    ctx.fillText(
      fact.unit,
      x + valueW + sizes.unit * 0.35,
      y + sizes.value * 1.12
    );
  }
}

function drawFacts(
  ctx: CanvasRenderingContext2D,
  facts: Fact[],
  W: number,
  margin: number,
  format: CardFormat
): void {
  if (facts.length === 0) return;
  const cfg =
    format === 'story'
      ? {
          rowY: [1454, 1586],
          sizes: { label: 24, value: 56, unit: 26 },
        }
      : format === 'portrait'
        ? {
            rowY: [1042, 1138],
            sizes: { label: 20, value: 44, unit: 22 },
          }
        : {
            rowY: [826, 914],
            sizes: { label: 18, value: 38, unit: 20 },
          };
  const colX = [margin, W / 2];
  facts.slice(0, 4).forEach((fact, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    drawStat(ctx, fact, colX[col], cfg.rowY[row], cfg.sizes);
  });
}

function drawPeriodPanel(
  ctx: CanvasRenderingContext2D,
  recap: PeriodRecap,
  view: PeriodView,
  x: number,
  y: number,
  w: number,
  h: number,
  compact: boolean,
  frameless = false
): void {
  const info = panelInfo(recap);
  if (view === 'heatmap') {
    if (recap.period === 'week' || recap.period === 'month') {
      drawCalendarPanel(ctx, recap, info, x, y, w, h, compact, frameless);
    } else {
      drawWeeksHeatmapPanel(ctx, recap, info, x, y, w, h, compact, frameless);
    }
    return;
  }
  if (recap.period === 'week') {
    const data = recap.daily.map((day, index) => ({
      label: WEEKDAY_LABELS[index] ?? '',
      actualKm: day.actualKm,
      planKm: day.planKm,
    }));
    drawBarsPanel(
      ctx,
      data,
      'План и факт по дням',
      info,
      x,
      y,
      w,
      h,
      compact,
      frameless
    );
    return;
  }
  if (
    recap.period === 'month' ||
    recap.period === 'quarter' ||
    recap.period === 'half'
  ) {
    const data = recap.weeks.map((week) => ({
      label: week.label,
      actualKm: week.actualKm,
      planKm: week.planKm,
    }));
    drawBarsPanel(ctx, data, 'По неделям', info, x, y, w, h, compact, frameless);
    return;
  }
  const data = recap.months.map((month) => ({
    label: month.label,
    actualKm: month.actualKm,
    planKm: month.planKm,
  }));
  drawBarsPanel(ctx, data, 'По месяцам', info, x, y, w, h, compact, frameless);
}

function drawPeriodCard(
  canvas: HTMLCanvasElement,
  recap: PeriodRecap,
  format: CardFormat,
  view: PeriodView,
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
  const facts = buildFacts(recap);

  if (format === 'landscape') {
    const margin = 56;
    const rightX = 590;
    const leftW = 520;
    drawKicker(ctx, recap, leftW + margin * 2, margin, title, 72, 21, 36, 52);
    drawHero(ctx, recap, margin + leftW, margin, {
      baseline: 306,
      distance: 136,
      unit: 40,
      unitGap: 12,
      sublineY: 362,
      subline: 27,
      rowY: 430,
      duration: 50,
      pace: 32,
      widthPad: 70,
    });
    const rightW = W - rightX - margin;
    if (!minimalInfo) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(556, 84);
      ctx.lineTo(556, H - 96);
      ctx.stroke();
      drawPeriodPanel(ctx, recap, view, rightX, 82, rightW, 332, true);
      const line = facts
        .slice(0, 3)
        .map(
          (fact) =>
            `${fact.label.toLowerCase()} ${fact.value}${
              fact.unit ? ` ${fact.unit}` : ''
            }`
        )
        .join(' · ');
      if (line) {
        ctx.fillStyle = MUTED;
        setFont(ctx, 500, 19);
        ctx.textAlign = 'left';
        ctx.fillText(truncate(ctx, line, rightW), rightX, H - 92);
      }
    } else {
      // «Фото крупнее»: столбики или хитмэп без подложки, прямо на фоне.
      drawPeriodPanel(ctx, recap, view, rightX, 84, rightW, 398, true, true);
    }
    drawFooter(ctx, W, H, margin, logo, format, withoutBrand);
    return;
  }

  const margin = format === 'story' ? 84 : format === 'portrait' ? 76 : 72;

  if (minimalInfo) {
    const cfg =
      format === 'story'
        ? {
            kickerY: 200,
            kicker: 26,
            title: 44,
            gap: 62,
            baseline: 1470,
            distance: 220,
            unit: 66,
            unitGap: 22,
            sublineY: 1554,
            subline: 44,
            rowY: 1640,
            duration: 76,
            pace: 50,
            widthPad: 120,
          }
        : format === 'portrait'
          ? {
              kickerY: 140,
              kicker: 24,
              title: 40,
              gap: 56,
              baseline: 1030,
              distance: 176,
              unit: 54,
              unitGap: 18,
              sublineY: 1104,
              subline: 36,
              rowY: 1180,
              duration: 58,
              pace: 38,
              widthPad: 100,
            }
          : {
              kickerY: 90,
              kicker: 22,
              title: 36,
              gap: 50,
              baseline: 810,
              distance: 156,
              unit: 46,
              unitGap: 16,
              sublineY: 874,
              subline: 30,
              rowY: 940,
              duration: 48,
              pace: 34,
              widthPad: 90,
            };
    drawKicker(
      ctx,
      recap,
      W,
      margin,
      title,
      cfg.kickerY,
      cfg.kicker,
      cfg.title,
      cfg.gap
    );
    drawHero(ctx, recap, W, margin, {
      baseline: cfg.baseline,
      distance: cfg.distance,
      unit: cfg.unit,
      unitGap: cfg.unitGap,
      sublineY: cfg.sublineY,
      subline: cfg.subline,
      rowY: cfg.rowY,
      duration: cfg.duration,
      pace: cfg.pace,
      widthPad: cfg.widthPad,
    });
    const panelCfg =
      format === 'story'
        ? { y: 330, h: 930 }
        : format === 'portrait'
          ? { y: 250, h: 610 }
          : { y: 190, h: 470 };
    // «Фото крупнее»: столбики или хитмэп без подложки, прямо на фото.
    drawPeriodPanel(
      ctx,
      recap,
      view,
      margin,
      panelCfg.y,
      W - margin * 2,
      panelCfg.h,
      true,
      true
    );
    drawFooter(ctx, W, H, margin, logo, format, withoutBrand);
    return;
  }

  if (format === 'story') {
    drawKicker(ctx, recap, W, margin, title, 214, 32, 56, 82);
    drawHero(ctx, recap, W, margin, {
      baseline: 690,
      distance: 270,
      unit: 82,
      unitGap: 24,
      sublineY: 776,
      subline: 50,
      rowY: 874,
      duration: 92,
      pace: 62,
      widthPad: 170,
    });
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(margin, 948);
    ctx.lineTo(W - margin, 948);
    ctx.stroke();
    drawPeriodPanel(ctx, recap, view, margin, 990, W - margin * 2, 410, false);
  } else if (format === 'portrait') {
    drawKicker(ctx, recap, W, margin, title, 150, 28, 48, 72);
    drawHero(ctx, recap, W, margin, {
      baseline: 500,
      distance: 210,
      unit: 64,
      unitGap: 20,
      sublineY: 568,
      subline: 40,
      rowY: 650,
      duration: 74,
      pace: 50,
      widthPad: 140,
    });
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(margin, 710);
    ctx.lineTo(W - margin, 710);
    ctx.stroke();
    drawPeriodPanel(ctx, recap, view, margin, 748, W - margin * 2, 250, true);
  } else {
    drawKicker(ctx, recap, W, margin, title, 98, 26, 44, 64);
    drawHero(ctx, recap, W, margin, {
      baseline: 352,
      distance: 180,
      unit: 54,
      unitGap: 18,
      sublineY: 414,
      subline: 34,
      rowY: 488,
      duration: 62,
      pace: 42,
      widthPad: 120,
    });
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(margin, 538);
    ctx.lineTo(W - margin, 538);
    ctx.stroke();
    drawPeriodPanel(ctx, recap, view, margin, 570, W - margin * 2, 210, true);
  }

  drawFacts(ctx, facts, W, margin, format);
  drawFooter(ctx, W, H, margin, logo, format, withoutBrand);
}

export default function PeriodCardDialog({
  visible,
  onHide,
  initialPeriod = 'week',
  initialAnchor,
  allowHideLogo = false,
  isOwner = false,
}: {
  visible: boolean;
  onHide: () => void;
  initialPeriod?: RecapPeriod;
  initialAnchor?: string;
  allowHideLogo?: boolean;
  isOwner?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoUrlRef = useRef<string | null>(null);
  const [period, setPeriod] = useState<RecapPeriod>(initialPeriod);
  const [view, setView] = useState<PeriodView>('bars');
  const [anchor, setAnchor] = useState(initialAnchor ?? todayIso());
  const [recap, setRecap] = useState<PeriodRecap | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [format, setFormat] = useState<CardFormat>('story');
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [photoData, setPhotoData] = useState<string | null>(null);
  const [bgChoice, setBgChoice] = useState<string>(DEFAULT_BG);
  const [minimalInfo, setMinimalInfo] = useState(false);
  const [withoutLogo, setWithoutLogo] = useState(false);
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoDeleteBusy, setVideoDeleteBusy] = useState(false);
  const [videoJob, setVideoJob] = useState<VideoRenderJob | null>(null);
  const [videoNotice, setVideoNotice] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [repaintTick, setRepaintTick] = useState(0);

  const defaultTitle = recap?.label ?? '';
  const cardTitle = (customTitle ?? defaultTitle).trim();
  const background = useMemo(() => {
    if (bgChoice === 'dark') {
      return {
        src: null as string | null,
        photo: null as HTMLImageElement | null,
      };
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

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setCustomTitle(null);
    api
      .trainingRecap(period, anchor)
      .then((res) => {
        if (cancelled) return;
        setRecap(res.recap);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError('Не удалось загрузить итоги периода.');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, period, anchor]);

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
        window.setTimeout(() => setRepaintTick((value) => value + 1), 180)
      );
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') schedule();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', schedule);
    window.addEventListener('focus', schedule);
    document.addEventListener('resume', schedule);
    const canvas = canvasRef.current;
    const onLost = (event: Event) => event.preventDefault();
    canvas?.addEventListener('contextlost', onLost);
    canvas?.addEventListener('contextrestored', schedule);
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
      timers = [];
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', schedule);
      window.removeEventListener('focus', schedule);
      document.removeEventListener('resume', schedule);
      canvas?.removeEventListener('contextlost', onLost);
      canvas?.removeEventListener('contextrestored', schedule);
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      setNotice(null);
      setBgChoice(DEFAULT_BG);
      setPhoto(null);
      setPhotoData(null);
      setWithoutLogo(false);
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

  useEffect(() => {
    if (!visible || !recap) return;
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
      const logo = await loadImage(withBase('/logo-smithrun.svg'));
      const bgImage =
        background.photo ??
        (background.src ? await loadImage(background.src) : null);
      if (cancelled || !canvasRef.current) return;
      drawPeriodCard(
        canvasRef.current,
        recap,
        format,
        view,
        logo,
        bgImage,
        cardTitle,
        minimalInfo,
        allowHideLogo && withoutLogo
      );
    };
    void paint();
    return () => {
      cancelled = true;
    };
  }, [
    visible,
    recap,
    format,
    view,
    background,
    cardTitle,
    minimalInfo,
    withoutLogo,
    allowHideLogo,
    repaintTick,
  ]);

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
      try {
        const maxSide = 1600;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          setPhotoData(canvas.toDataURL('image/jpeg', 0.86));
        }
      } catch {
        setPhotoData(null);
      }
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
  const fileStem = recap
    ? `smthrun-recap-${recap.period}-${recap.start}-${formatSlug[format]}`
    : `smthrun-recap-${period}-${formatSlug[format]}`;

  const toBlob = useCallback(async (): Promise<Blob | null> => {
    if (!recap) return null;
    try {
      await document.fonts.ready;
    } catch {
      /* шрифт не критичен */
    }
    const logo = await loadImage(withBase('/logo-smithrun.svg'));
    const bgImage =
      background.photo ??
      (background.src ? await loadImage(background.src) : null);
    const canvas = document.createElement('canvas');
    drawPeriodCard(
      canvas,
      recap,
      format,
      view,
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
    recap,
    format,
    view,
    background,
    cardTitle,
    minimalInfo,
    allowHideLogo,
    withoutLogo,
  ]);

  const loadVideoJob = useCallback(async () => {
    if (!isOwner || !recap) return;
    try {
      const res = await api.adminVideoJobs();
      const year = Number(recap.start.slice(0, 4));
      const match = res.items.find((job) => {
        if (period === 'year') {
          return (
            job.kind === 'year' &&
            Number(job.params?.year) === year &&
            !job.params?.slide
          );
        }
        return (
          job.kind === period &&
          String(job.params?.anchor ?? '') === recap.start
        );
      });
      setVideoJob(match ?? null);
    } catch {
      /* очередь видео не критична для диалога */
    }
  }, [isOwner, recap, period]);

  useEffect(() => {
    if (!visible || !isOwner || !recap) return;
    void loadVideoJob();
  }, [visible, isOwner, recap, loadVideoJob]);

  useEffect(() => {
    if (
      !visible ||
      !isOwner ||
      !videoJob ||
      (videoJob.status !== 'queued' && videoJob.status !== 'rendering')
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      void loadVideoJob();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [visible, isOwner, videoJob, loadVideoJob]);

  const createVideo = async () => {
    if (!recap || videoBusy || !isOwner) return;
    const kind =
      period === 'week' ||
      period === 'month' ||
      period === 'quarter' ||
      period === 'half' ||
      period === 'year'
        ? period
        : null;
    setVideoBusy(true);
    setVideoNotice(null);
    setVideoError(null);
    if (!kind) {
      setVideoError('Видео пока недоступно для этого периода.');
      setVideoBusy(false);
      return;
    }
    try {
      const res =
        kind === 'year'
          ? await api.adminVideoCreate({
              kind: 'year',
              year: Number(recap.start.slice(0, 4)),
              themes: ['dark', 'light', 'tiktok'],
              view,
              format,
              minimalInfo,
              withoutLogo,
              background: bgChoice,
              photo: photoData ?? undefined,
              title: cardTitle || undefined,
            })
          : await api.adminVideoCreate({
              kind,
              anchor: recap.start,
              themes: ['dark', 'light', 'tiktok'],
              view,
              format,
              minimalInfo,
              withoutLogo,
              background: bgChoice,
              photo: photoData ?? undefined,
              title: cardTitle || undefined,
            });
      setVideoJob(res.item);
      setVideoNotice(
        'Видео поставлено в очередь: тёмная, светлая и TikTok-версии.'
      );
    } catch {
      setVideoError('Не удалось поставить видео в очередь.');
    } finally {
      setVideoBusy(false);
    }
  };

  const deleteVideo = async () => {
    if (!videoJob || videoDeleteBusy) return;
    setVideoDeleteBusy(true);
    setVideoError(null);
    try {
      await api.adminVideoDelete(videoJob.id);
      setVideoJob(null);
      setVideoNotice('Видео удалено с сервера.');
    } catch {
      setVideoError('Не удалось удалить видео (возможно, оно ещё рендерится).');
    } finally {
      setVideoDeleteBusy(false);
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

  const renderPeriodBlob = useCallback(
    async (
      desiredFormat: CardFormat,
      mime = 'image/jpeg',
      quality = 0.9
    ): Promise<Blob | null> => {
      if (!recap) return null;
      try {
        await document.fonts.ready;
      } catch {
        /* шрифт не критичен */
      }
      const logo = await loadImage(withBase('/logo-smithrun.svg'));
      const bgImage =
        background.photo ??
        (background.src ? await loadImage(background.src) : null);
      const canvas = document.createElement('canvas');
      drawPeriodCard(
        canvas,
        recap,
        desiredFormat,
        view,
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
      recap,
      format,
      background,
      view,
      cardTitle,
      minimalInfo,
      allowHideLogo,
      withoutLogo,
    ]
  );

  const shareTelegramChat = useCallback(async () => {
    if (!recap || !canTelegramChatShare) return;
    setBusy(true);
    setNotice(null);
    try {
      // 9:16 в чате Telegram обрезается — для чата используем 4:5.
      const chatFormat: CardFormat =
        format === 'story' ? 'portrait' : format;
      const blob = await renderPeriodBlob(chatFormat, 'image/jpeg', 0.9);
      if (!blob) {
        setNotice('Не удалось подготовить карточку.');
        return;
      }
      const dims = CARD_DIMS[chatFormat];
      await shareCardToTelegramChat({
        kind: period === 'year' ? 'year' : 'period',
        title: cardTitle || recap.label,
        description: periodShareDescription(recap),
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
    recap,
    canTelegramChatShare,
    renderPeriodBlob,
    format,
    cardTitle,
    period,
    tgInitData,
  ]);

  const shareTelegramStory = useCallback(async () => {
    if (!recap || !canTelegramStoryShare) return;
    setBusy(true);
    setNotice(null);
    try {
      const imageBlob =
        format === 'story'
          ? await renderPeriodBlob('story', 'image/jpeg', 0.9)
          : await renderPeriodBlob(format, 'image/jpeg', 0.9);
      if (!imageBlob) {
        setNotice('Не удалось подготовить карточку.');
        return;
      }
      const storyBlob =
        format === 'story'
          ? imageBlob
          : await renderPeriodBlob('story', 'image/jpeg', 0.9);
      if (!storyBlob) {
        setNotice('Не удалось подготовить карточку для истории.');
        return;
      }
      const dims = CARD_DIMS[format];
      const storyDims = CARD_DIMS.story;
      await shareCardToTelegramStory({
        kind: period === 'year' ? 'year' : 'period',
        title: cardTitle || recap.label,
        description: periodShareDescription(recap),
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
    recap,
    canTelegramStoryShare,
    renderPeriodBlob,
    format,
    cardTitle,
    period,
    tgInitData,
  ]);

  const shiftPeriod = (iso: string, direction: 1 | -1): string => {
    if (period === 'week') return addDays(iso, 7 * direction);
    if (period === 'month') return shiftMonth(iso, direction);
    if (period === 'quarter') return shiftMonth(iso, 3 * direction);
    if (period === 'half') return shiftMonth(iso, 6 * direction);
    return shiftMonth(iso, 12 * direction);
  };
  const goPrev = () => setAnchor((prev) => shiftPeriod(prev, -1));
  const goNext = () => setAnchor((prev) => shiftPeriod(prev, 1));

  return (
    <Dialog
      visible={visible}
      onHide={onHide}
      header="Итоги периода"
      className="share-card-dialog period-card-dialog mobile-compact-dialog"
      style={{ width: '470px', maxWidth: '96vw' }}
      modal
      dismissableMask
    >
      <div className="share-card">
        <div className="period-card-nav">
          <Button
            size="small"
            text
            aria-label="Предыдущий период"
            disabled={loading}
            onClick={goPrev}
          >
            <AppIcon name="chevron_left" size={20} />
          </Button>
          <span className="period-card-nav-label">
            {recap?.label ?? (loading ? 'Загружаем…' : '—')}
          </span>
          <Button
            size="small"
            text
            aria-label="Следующий период"
            disabled={loading}
            onClick={goNext}
          >
            <AppIcon name="chevron_right" size={20} />
          </Button>
          <Button
            size="small"
            text
            disabled={loading}
            onClick={() => setAnchor(todayIso())}
          >
            Сейчас
          </Button>
        </div>

        <div className="share-card-controls">
          <div className="share-card-group share-card-group--wide">
            <span>Период</span>
            <div className="share-card-chips">
              <button
                type="button"
                className={period === 'week' ? 'is-on' : undefined}
                onClick={() => setPeriod('week')}
              >
                Неделя
              </button>
              <button
                type="button"
                className={period === 'month' ? 'is-on' : undefined}
                onClick={() => setPeriod('month')}
              >
                Месяц
              </button>
              <button
                type="button"
                className={period === 'quarter' ? 'is-on' : undefined}
                onClick={() => setPeriod('quarter')}
              >
                Квартал
              </button>
              <button
                type="button"
                className={period === 'half' ? 'is-on' : undefined}
                onClick={() => setPeriod('half')}
              >
                Полгода
              </button>
              <button
                type="button"
                className={period === 'year' ? 'is-on' : undefined}
                onClick={() => setPeriod('year')}
              >
                Год
              </button>
            </div>
          </div>
          <div className="share-card-group share-card-group--wide">
            <span>Вид</span>
            <div className="share-card-chips">
              <button
                type="button"
                className={view === 'bars' ? 'is-on' : undefined}
                onClick={() => setView('bars')}
              >
                {period === 'week'
                  ? 'Столбики по дням'
                  : period === 'year'
                    ? 'Столбики по месяцам'
                    : 'Столбики по неделям'}
              </button>
              <button
                type="button"
                className={view === 'heatmap' ? 'is-on' : undefined}
                onClick={() => setView('heatmap')}
              >
                {period === 'month' ? 'Календарь-хитмэп' : 'Хитмэп'}
              </button>
            </div>
          </div>
          <div className="share-card-group share-card-group--wide">
            <span>Заголовок на карточке</span>
            <InputText
              value={customTitle ?? defaultTitle}
              maxLength={70}
              placeholder={defaultTitle}
              aria-label="Заголовок на карточке"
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
                title="Меньше цифр и графика — фон или фото видно лучше"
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

        {error && <div className="prep-hint">{error}</div>}
        {loading && !recap && (
          <div className="prep-hint">Загружаем итоги…</div>
        )}
        <div className={`share-card-preview is-${format}`}>
          <canvas ref={canvasRef} aria-label="Предпросмотр карточки итогов" />
        </div>

        {notice && <div className="prep-hint">{notice}</div>}
        {videoNotice && <div className="prep-hint">{videoNotice}</div>}
        {videoError && <div className="prep-hint">{videoError}</div>}
        {isOwner && videoJob && (
          <div className="prep-hint" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <span>
              Видео: {videoJob.status === 'queued' ? 'в очереди' : videoJob.status === 'rendering' ? `рендерится ${videoJob.progress}%` : videoJob.status === 'done' ? 'готово' : 'ошибка'}
            </span>
            {(videoJob.result?.videos ?? []).map((video) => (
              <a key={video.slug} href={video.url} target="_blank" rel="noreferrer">
                {video.theme === 'light' ? 'светлая' : video.theme === 'tiktok' ? 'TikTok' : 'тёмная'} MP4
              </a>
            ))}
            <Button
              size="small"
              text
              severity="danger"
              icon="pi pi-trash"
              loading={videoDeleteBusy}
              disabled={videoDeleteBusy || videoJob.status === 'rendering'}
              onClick={() => void deleteVideo()}
            >
              Удалить видео
            </Button>
          </div>
        )}

        <div className="share-card-actions">
          <Button
            size="small"
            disabled={busy || loading || !recap}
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
              disabled={
                busy ||
                loading ||
                !recap ||
                videoBusy ||
                videoJob?.status === 'queued' ||
                videoJob?.status === 'rendering'
              }
              onClick={() => void createVideo()}
            >
              <AppIcon name="movie" size={16} />
              {videoJob?.status === 'queued' || videoJob?.status === 'rendering'
                ? 'Видео в очереди…'
                : 'Создать видео'}
            </Button>
          )}
          {canTelegramChatShare && (
            <Button
              size="small"
              disabled={busy || loading || !recap}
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
              disabled={busy || loading || !recap}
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
              disabled={busy || loading || !recap}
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
          Итоги считаются по сохранённым пробежкам и активному плану.{' '}
          {hintPlatform === 'telegram' ? (
            <>В Telegram карточку можно отправить в чат или в историю — со ссылкой на приложение.</>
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
        </div>
      </div>
    </Dialog>
  );
}
