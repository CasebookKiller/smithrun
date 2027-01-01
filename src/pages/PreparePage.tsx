// src/pages/PreparePage.tsx
//
// «Подготовка» вне забега: сводка пробежек, планируемые старты, оценка
// готовности и история ручных забегов. Панели раскрываются по нажатию.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';

import {
  api,
  type BillingState,
  type MedicalAckInfo,
  type PlannedRace,
  type RaceForecast,
  type ForecastHistoryItem,
  type Readiness,
} from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import PastRaces from '../components/PastRaces';
import TrainingPlanBlock from '../components/TrainingPlanBlock';
import KnowledgeCard from '../components/KnowledgeCard';
import TimeField from '../components/TimeField';
import DateField from '../components/DateField';
import SlideToConfirm from '../components/SlideToConfirm';
import MedicalWarning from '../components/MedicalWarning';
import { useIsMobile } from '../lib/useIsMobile';
import { useBodyScrollLock } from '../lib/useBodyScrollLock';
import { forecastVersionLabel } from '../lib/forecastVersion';

interface Props {
  brand: string;
  ultraProfilesEnabled?: boolean;
  proPlansEnabled?: boolean;
  focusRaceId?: string | null;
  onBack: () => void;
  onOpenAccount: () => void;
  onOpenTraining: () => void;
  onHome: () => void;
  /** Открыть форму нового старта, если предстоящих стартов нет. */
  autoCreate?: boolean;
  noindex?: boolean;
}

type Priority = 'A' | 'B' | 'C';

interface FormState {
  date: string;
  distance: number | null;
  customDistance: boolean;
  hours: number | null;
  minutes: number | null;
  name: string;
  priority: Priority;
  planRole: 'auto' | 'main' | 'checkpoint' | 'training';
  notes: string;
  medicalAck: boolean;
}

function raceRole(race: PlannedRace): 'main' | 'checkpoint' | 'training' {
  if (race.plan_role === 'main' || race.plan_role === 'checkpoint' || race.plan_role === 'training') {
    return race.plan_role;
  }
  return race.priority === 'A'
    ? 'main'
    : race.priority === 'C'
      ? 'training'
      : 'checkpoint';
}

const ROLE_LABELS: Record<'main' | 'checkpoint' | 'training', string> = {
  main: 'главный',
  checkpoint: 'контрольный',
  training: 'проходной',
};

interface ReadinessState {
  loading: boolean;
  data?: Readiness;
  error?: string;
}

const PRIORITY_OPTIONS: Array<{ label: string; value: Priority }> = [
  { label: 'A — главный', value: 'A' },
  { label: 'B — контрольный', value: 'B' },
  { label: 'C — проходной', value: 'C' },
];

const DISTANCE_PRESETS = [5, 10, 21.1, 42.2];
const ULTRA_DISTANCE_PRESETS = [50, 100];

function isPresetDistance(
  value: number | null,
  presets: number[] = DISTANCE_PRESETS
): boolean {
  return value != null && presets.some((preset) => preset === value);
}

function shortKm(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace('.', ',');
}

const LEVEL_LABELS: Record<Readiness['level'], string> = {
  ready: 'готов',
  almost: 'почти готов',
  low: 'мало формы',
};

function fmt(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
    : `${m}:${String(ss).padStart(2, '0')}`;
}

/** Время финиша/цели с единицами: «5 ч. 00 мин.», чтобы не путать с темпом. */
function fmtTarget(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h} ч.`);
  if (m > 0 || h > 0) {
    parts.push(`${String(m).padStart(h > 0 ? 2 : 1, '0')} мин.`);
  }
  if (ss > 0) parts.push(`${String(ss).padStart(2, '0')} сек.`);
  return parts.join(' ') || '0 мин.';
}



function km(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1).replace('.', ',')} км`;
}

function fmtPct(value: number | string): string {
  return String(value).replace('.', ',');
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function fmtDay(value: string): string {
  const day = value.slice(0, 10);
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function fmtShort(value: string): string {
  const day = value.slice(0, 10);
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

const LEVEL_COLORS: Record<Readiness['level'], string> = {
  ready: '#8ed08e',
  almost: '#e8a838',
  low: '#ff8b8b',
};

function readinessFileName(data: Readiness): string {
  return `gotovnost-${data.plannedRace?.date ?? todayIso()}`;
}

function readinessWarnings(data: Readiness): {
  warnings: string[];
  advice: string[];
} {
  const warnings = [...(data.warnings ?? [])];
  const advice: string[] = [];
  for (const item of data.advice) {
    const slower = item.indexOf('медленнее цели на');
    if (item.trim().startsWith('Прогноз') && slower !== -1) {
      if (data.targetTimeSec != null) {
        const compareSec =
          data.projection?.projectedSec ?? data.predictedSec;
        const gap = compareSec - data.targetTimeSec;
        if (gap > 0) {
          const text = `Прогноз медленнее цели на ${fmtTarget(gap)}`;
          if (!warnings.includes(text)) warnings.push(text);
        }
      }
    } else {
      advice.push(item);
    }
  }
  return { warnings, advice };
}

function readinessText(data: Readiness, brand: string): string {
  const header = data.plannedRace
    ? `${data.plannedRace.name ?? 'Старт'} — ${fmtDay(data.plannedRace.date)}`
    : 'Оценка без привязки к старту';
  const target = data.targetTimeSec != null ? `, цель ${data.targetLabel}` : '';
  const lines = [
    `${brand} · готовность к старту`,
    header,
    `${km(data.distanceKm)}${target}`,
    `Готовность к старту: ${data.score}/100 — ${LEVEL_LABELS[data.level]}`,
    data.verdict,
    `Текущая оценка: ${data.predictedLabel}`,
    `Объём за ${data.summary.days} дней: ${km(data.summary.weeklyKm)}/нед, длинная ${
      data.summary.longest ? km(data.summary.longest.distanceKm) : '—'
    }, ${data.summary.daysPerWeek} дн/нед`,
  ];
  if (data.projection) {
    lines.push(
      `Сценарий к старту через ${data.projection.weeks} нед.: ожидаемо ${data.projection.projectedLabel} · −${fmtPct(data.projection.improvementPct)}%${data.projection.optimisticLabel ? `; оптимистично ${data.projection.optimisticLabel}` : ''}`
    );
  } else if (data.plan) {
    lines.push(
      `Сценарий к старту через ${data.plan.weeksAvailable} нед.: ожидаемо ${data.plan.projectedLabel} · −${fmtPct(data.plan.improvementPct)}%${data.plan.projectedOptimisticLabel ? `; оптимистично ${data.plan.projectedOptimisticLabel}` : ''}`
    );
  }
  if (data.plan) {
    lines.push(
      '',
      `До забега — ${data.plan.weeksAvailable} нед. (пик ${data.plan.peakKm} км/нед):`,
      ...data.plan.weeks.map(
        (week) =>
          `${fmtShort(week.startDate)} · ${week.km} км · длинная ${week.longKm} км · ${week.quality}`
      )
    );
    if (data.plan.warnings.length > 0) {
      lines.push('', 'Ограничения:', ...data.plan.warnings.map((w) => `• ${w}`));
    }
  }
  const normalized = readinessWarnings(data);
  if (normalized.warnings.length > 0) {
    lines.push('', ...normalized.warnings);
  }
  if (normalized.advice.length > 0) {
    lines.push(
      '',
      'Рекомендации:',
      ...normalized.advice.map((item) => `• ${item}`)
    );
  }
  lines.push('', `Рассчитано ${new Date().toLocaleDateString('ru-RU')}`);
  return lines.join('\n');
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function copyReadinessText(
  data: Readiness,
  brand: string
): Promise<'copied' | 'downloaded'> {
  const text = readinessText(data, brand);
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    /* пробуем старый способ */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    if (ok) return 'copied';
  } catch {
    /* сохраняем файлом */
  }
  downloadBlob(
    new Blob([text], { type: 'text/plain;charset=utf-8' }),
    `${readinessFileName(data)}.txt`
  );
  return 'downloaded';
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && ctx.measureText(candidate).width > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);

  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines && shown.length > 0) {
    let last = shown[shown.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    shown[shown.length - 1] = `${last.trimEnd()}…`;
  }

  shown.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return y + shown.length * lineHeight;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderReadinessCard(
  data: Readiness,
  brand: string
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const font = (weight: number, size: number) =>
    `${weight} ${size}px Inter, system-ui, sans-serif`;

  const background = ctx.createLinearGradient(0, 0, 1080, 1920);
  background.addColorStop(0, '#131926');
  background.addColorStop(1, '#0b0e14');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 1080, 1920);

  // Карточка с полями сверху/снизу под интерфейс сторис.
  roundedRect(ctx, 48, 150, 984, 1620, 40);
  ctx.fillStyle = 'rgba(23, 28, 38, 0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const left = 96;
  const right = 984;

  const header = data.plannedRace
    ? `${data.plannedRace.name ?? 'Старт'} · ${fmtDay(data.plannedRace.date)}`
    : 'Оценка готовности';
  ctx.font = font(500, 23);
  ctx.fillStyle = '#8b93a7';
  ctx.fillText(header, left, 240);

  const meta = `${km(data.distanceKm)}${
    data.targetTimeSec != null
      ? ` · цель ${data.targetLabel}`
      : ' · цель не задана'
  }`;
  ctx.font = font(600, 36);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(meta, left, 298);

  // Блок анализа.
  roundedRect(ctx, 72, 360, 936, 1350, 24);
  ctx.fillStyle = 'rgba(15, 19, 27, 0.6)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const innerLeft = 120;
  const innerRight = 960;
  const innerWidth = innerRight - innerLeft;
  const accent = LEVEL_COLORS[data.level];

  ctx.beginPath();
  ctx.arc(200, 520, 86, 0, Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = font(700, 64);
  ctx.fillStyle = accent;
  ctx.fillText(String(data.score), 200, 542);
  ctx.textAlign = 'left';

  ctx.font = font(600, 36);
  ctx.fillStyle = '#e7e9ee';
  const verdictEnd = wrapCanvasText(
    ctx,
    data.verdict,
    320,
    478,
    620,
    44,
    2
  );

  const forecastLine = `Готовность к старту ${data.score}/100 · ${LEVEL_LABELS[data.level]} · текущая оценка ${
    data.predictedLabel
  }${data.targetTimeSec != null ? ` при цели ${data.targetLabel}` : ''}`;
  const forecastEnd = wrapCanvasText(
    ctx,
    forecastLine,
    320,
    Math.max(verdictEnd + 30, 590),
    620,
    30,
    2
  );

  const barY = Math.max(forecastEnd + 40, 720);
  const barH = 10;
  roundedRect(ctx, innerLeft, barY, innerWidth, barH, 5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  const fillWidth = Math.max(8, (innerWidth * data.score) / 100);
  roundedRect(ctx, innerLeft, barY, fillWidth, barH, 5);
  const barGradient = ctx.createLinearGradient(
    innerLeft,
    0,
    innerLeft + innerWidth,
    0
  );
  barGradient.addColorStop(0, '#e8a838');
  barGradient.addColorStop(1, '#8ed08e');
  ctx.fillStyle = barGradient;
  ctx.fill();

  const stats: Array<[string, string]> = [
    ['Недельный объём', km(data.summary.weeklyKm)],
    [
      'Длинная',
      data.summary.longest ? km(data.summary.longest.distanceKm) : '—',
    ],
    ['Регулярность', `${data.summary.daysPerWeek} дн/нед`],
    [`Пробежек за ${data.summary.days} дней`, String(data.summary.runs)],
  ];
  let sy = barY + 70;
  for (const [label, value] of stats) {
    ctx.font = font(500, 33);
    ctx.fillStyle = '#8b93a7';
    ctx.fillText(label, innerLeft, sy);
    ctx.font = font(600, 35);
    ctx.fillStyle = '#e7e9ee';
    ctx.textAlign = 'right';
    ctx.fillText(value, innerRight, sy);
    ctx.textAlign = 'left';
    sy += 72;
  }

  const plan = data.plan;
  const normalized = readinessWarnings(data);

  let ay = sy + 40;
  if (normalized.advice.length > 0) {
    ctx.font = font(600, 36);
    ctx.fillStyle = '#e8a838';
    ctx.fillText('Рекомендации', innerLeft, ay);
    ay += 52;
    for (const item of normalized.advice.slice(0, plan ? 3 : 4)) {
      ctx.beginPath();
      ctx.arc(innerLeft + 12, ay - 8, 7, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.font = font(500, 32);
      ctx.fillStyle = '#d7dbe4';
      const next = wrapCanvasText(
        ctx,
        item,
        innerLeft + 32,
        ay,
        innerWidth - 32,
        39,
        2
      );
      ay = Math.max(ay + 50, next + 10);
    }
  }

  if (plan) {
    const planTop = ay + 30;
    ctx.font = font(600, 32);
    ctx.fillStyle = '#e8a838';
    ctx.fillText(
      `До забега — ${plan.weeksAvailable} нед.`,
      innerLeft,
      planTop
    );
    ctx.font = font(500, 23);
    ctx.fillStyle = '#8b93a7';
    ctx.fillText(
      `Пик ${plan.peakKm} км/нед · ${km(plan.peakLongKm)}`,
      innerLeft,
      planTop + 30
    );
    ctx.font = font(500, 19);
    ctx.fillStyle = '#8ed08e';
    wrapCanvasText(
      ctx,
      `Сценарий к старту через ${plan.weeksAvailable} нед.: ожидаемо ${plan.projectedLabel} · −${plan.improvementPct}%${plan.projectedOptimisticLabel ? `; оптимистично ${plan.projectedOptimisticLabel}` : ''}`,
      innerLeft,
      planTop + 64,
      innerWidth,
      24,
      3
    );
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerLeft, 1640);
  ctx.lineTo(innerRight, 1640);
  ctx.stroke();

  const footnote = `${data.ai ? 'Советы тренера с ИИ' : 'Расчёт без ИИ'} · пробежек в истории: ${data.runsUsed}`;
  const saved = data.savedAt
    ? `сохранено ${new Date(data.savedAt).toLocaleString('ru-RU', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })}`
    : `рассчитано ${new Date().toLocaleDateString('ru-RU')}`;
  ctx.font = font(500, 20);
  ctx.fillStyle = '#8b93a7';
  ctx.fillText(footnote, innerLeft, 1676);
  ctx.textAlign = 'right';
  ctx.fillText(saved, innerRight, 1676);
  ctx.textAlign = 'left';

  ctx.font = font(500, 20);
  ctx.fillStyle = '#8b93a7';
  ctx.fillText(brand, left, 1745);

  return canvas;
}

async function shareReadinessImage(
  data: Readiness,
  brand: string
): Promise<'shared' | 'saved' | 'cancelled'> {
  const canvas = renderReadinessCard(data, brand);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.92)
  );
  if (!blob) throw new Error('jpeg_failed');

  const filename = `${readinessFileName(data)}.jpg`;
  const file = new File([blob], filename, { type: 'image/jpeg' });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };

  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({
        files: [file],
        title: 'Анализ готовности',
        text: data.verdict,
      });
      return 'shared';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'cancelled';
      /* иначе сохраняем файлом */
    }
  }

  downloadBlob(blob, filename);
  return 'saved';
}

function daysUntil(day: string): number {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400_000);
}

function leftLabel(day: string): string {
  const left = daysUntil(day);
  if (left === 0) return 'сегодня';
  if (left === 1) return 'завтра';
  if (left > 1) return `через ${left} дн.`;
  if (left === -1) return 'вчера';
  return `${Math.abs(left)} дн. назад`;
}

function errorText(err: unknown): string {
  const code = (err as Error)?.message ?? '';
  if (
    code === 'zepp_not_linked' ||
    code === 'zepp_not_configured' ||
    code === 'zepp_meta_incomplete' ||
    code === 'cannot_decrypt'
  ) {
    return 'Нет подключённого устройства — подключи Zepp, Intervals.icu, Garmin, COROS, Polar или Suunto в аккаунте или импортируй Strava-архив.';
  }
  if (code === 'no_history') return 'В устройстве нет пробежек за последние 120 дней.';
  if (code === 'zepp_fetch_failed') return 'Устройство не ответило — попробуй позже.';
  return 'Не получилось — попробуй ещё раз.';
}

function newForm(): FormState {
  return {
    date: '',
    distance: 21.1,
    customDistance: false,
    hours: 0,
    minutes: 0,
    name: '',
    priority: 'B',
    planRole: 'checkpoint',
    notes: '',
    medicalAck: false,
  };
}

export function ReadinessBlock({
  data,
  brand,
  autoOpenPlan = false,
  hideKey = false,
}: {
  data: Readiness;
  brand: string;
  autoOpenPlan?: boolean;
  hideKey?: boolean;
}) {
  const [busy, setBusy] = useState<'text' | 'image' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [history, setHistory] = useState<ForecastHistoryItem[]>([]);

  useEffect(() => {
    const raceId = data.plannedRace?.id;
    if (!raceId) {
      setHistory([]);
      return;
    }
    let alive = true;
    api
      .trainingForecastHistory({ plannedRaceId: raceId, limit: 12 })
      .then((res) => {
        if (alive) setHistory(res.items);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [data.plannedRace?.id, data.predictedSec, data.projection?.projectedSec]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  const copyText = async () => {
    setBusy('text');
    try {
      const result = await copyReadinessText(data, brand);
      setNotice(
        result === 'copied' ? 'Текст скопирован' : 'Текст сохранён в файл'
      );
    } catch {
      setNotice('Не удалось скопировать');
    } finally {
      setBusy(null);
    }
  };

  const shareImage = async () => {
    setBusy('image');
    try {
      const result = await shareReadinessImage(data, brand);
      if (result === 'cancelled') return;
      setNotice(
        result === 'shared' ? 'Картинка отправлена' : 'JPEG сохранён'
      );
    } catch {
      setNotice('Не удалось сделать картинку');
    } finally {
      setBusy(null);
    }
  };

  const normalized = readinessWarnings(data);

  return (
    <div className="prep-readiness">
      <details className="prep-readiness-fold" open={autoOpenPlan}>
        <summary className="prep-readiness-head">
        <div className={`prep-score prep-score--${data.level}`}>{data.score}</div>
        <div className="prep-readiness-text">
          <strong>{data.verdict}</strong>
          <span>
            {data.score}/100 — готовность к старту ·{' '}
            {LEVEL_LABELS[data.level]}
          </span>
          <span
            className={`readiness-role${
              data.isMainRace ? ' is-main' : ''
            }`}
          >
            {data.manualPlanVersion != null
              ? `ручной план · v${data.manualPlanVersion}`
              : data.isMainRace
                ? 'главный старт · активный план'
                : data.mainRace
                  ? `прогноз для этого старта · план под ${data.mainRace.distanceKm} км`
                  : 'прогноз для этого старта'}
          </span>
        </div>
          <AppIcon name="expand_more" size={18} className="prep-chevron" />
        </summary>

        <div className="prep-readiness-body">
          <div className="prep-score-bar">
        <span style={{ width: `${data.score}%` }} />
      </div>

      {!hideKey && (
      <div className="readiness-key">
        <div className="readiness-key-item">
          <span>Сейчас</span>
          <b>{data.predictedLabel}</b>
        </div>
        {data.targetTimeSec != null && (
          <div className="readiness-key-item">
            <span>Цель</span>
            <b>{data.targetLabel}</b>
          </div>
        )}
        {(data.projection || data.plan) && (
          <div className="readiness-key-item is-projection">
            <span>Ожидаемо к старту</span>
            <b>
              {data.projection
                ? data.projection.projectedLabel
                : data.plan?.projectedLabel}
            </b>
            <em>
              −
              {fmtPct(
                data.projection
                  ? data.projection.improvementPct
                  : data.plan?.improvementPct ?? 0
              )}
              %
            </em>
            {data.projection?.optimisticLabel &&
              data.projection.optimisticLabel !==
                data.projection.projectedLabel && (
                <span className="readiness-opt">
                  оптимистично {data.projection.optimisticLabel}
                  {data.projection.optimisticImprovementPct != null
                    ? ` (−${fmtPct(data.projection.optimisticImprovementPct)}%)`
                    : ''}
                </span>
              )}
          </div>
        )}
      </div>
      )}

      {data.scoreTrace && (
        <details className="readiness-trace" open>
          <summary>
            Как посчитана оценка {data.score}/100 — по шагам
          </summary>
          <div className="readiness-trace-body">
            <div className="readiness-trace-step">
              <b>1. Итог</b>
              <span>
                {data.scoreTrace.parts
                  .map(
                    (part) =>
                      `${part.label}: ${part.score ?? '—'} × ${part.weight}% = ${
                        part.contribution ?? '—'
                      }`
                  )
                  .join(' + ')}{' '}
                → сумма {data.scoreTrace.weightedSum} / вес{' '}
                {data.scoreTrace.totalWeight} ={' '}
                <strong>{data.scoreTrace.score}</strong>
              </span>
            </div>
            <div className="readiness-trace-step">
              <b>2. Из чего складываются компоненты</b>
              <ul className="readiness-trace-list">
                {data.scoreTrace.parts.map((part) => (
                  <li key={part.key}>
                    <span>{part.label}</span>
                    <b>
                      {part.score ?? '—'}
                      {part.weight != null ? ` · вес ${part.weight}%` : ''}
                    </b>
                    <em>
                      {part.detail}
                      {part.target != null
                        ? ` · ориентир ${part.target} ${part.targetUnit}`
                        : ''}
                    </em>
                  </li>
                ))}
              </ul>
            </div>
            <div className="readiness-trace-step">
              <b>3. Откуда прогноз времени</b>
              <span>
                Сейчас по модели формы: <strong>{data.predictedLabel}</strong>
                {data.projection ? (
                  <>
                    {' · '}к старту через {data.projection.weeks} нед.:{' '}
                    <strong>{data.projection.projectedLabel}</strong> (−
                    {fmtPct(data.projection.improvementPct)}% к сегодняшнему)
                    {data.projection.optimisticLabel
                      ? ` · оптимистично ${data.projection.optimisticLabel}`
                      : ''}
                    {data.projection.ceilingPct != null
                      ? ` · потолок роста ${fmtPct(data.projection.ceilingPct)}%`
                      : ''}
                    {data.projection.ctlStart != null &&
                    data.projection.ctlPeak != null
                      ? ` · CTL ${fmtPct(data.projection.ctlStart)} → ${fmtPct(
                          data.projection.ctlPeak
                        )}`
                      : ''}
                  </>
                ) : (
                  ' · план к дате старта пока не построен'
                )}
              </span>
            </div>
            {data.planSummary && (
              <div className="readiness-trace-step">
                <b>4. Откуда вклад плана</b>
                <span>
                  Недель: <strong>{data.planSummary.weeks}</strong> · средний
                  объём <strong>{data.planSummary.avgWeeklyKm} км/нед</strong> ·
                  пик <strong>{data.planSummary.peakWeeklyKm} км</strong> ·
                  длинная <strong>{data.planSummary.peakLongKm} км</strong> ·
                  качество <strong>{data.planSummary.qualityPerWeek}/нед</strong>
                </span>
              </div>
            )}
          </div>
        </details>
      )}

      {data.dataQuality && (() => {
        const targetKey =
          Math.abs(data.distanceKm - 5) < 0.6
            ? '5'
            : Math.abs(data.distanceKm - 21.1) < 1
              ? '21'
              : null;
        const checks = data.dataQuality.checks.filter(
          (check) =>
            !check.key.startsWith('backtest_') ||
            (targetKey != null && check.key === `backtest_${targetKey}`)
        );
        const missing = checks.filter((check) => !check.ok);
        const label =
          data.dataQuality.level === 'ok'
            ? 'Достаточно данных'
            : data.dataQuality.level === 'partial'
              ? 'Неполные данные'
              : 'Мало данных';
        return (
          <div
            className={`readiness-data readiness-data--${data.dataQuality.level}`}
          >
            <div className="readiness-data-head">
              <AppIcon name="verified" size={16} />
              <b>{label}</b>
              <span>
                {data.predictionCalibrated
                  ? 'прогноз откалиброван'
                  : 'прогноз — прикидка'}
              </span>
            </div>
            {missing.length > 0 && (
              <ul>
                {missing.map((check) => (
                  <li key={check.key}>
                    <span>
                      {check.label.replace(/(\d+)\.(\d+)/g, '$1,$2')}:{' '}
                      {check.have}/{check.need}
                    </span>
                    <em>{check.hint}</em>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })()}

      <div className="prep-readiness-grid">
        <span>Недельный объём</span>
        <strong>{km(data.summary.weeklyKm)}</strong>
        <span>Длинная</span>
        <strong>
          {data.summary.longest ? km(data.summary.longest.distanceKm) : '—'}
        </strong>
        <span>Регулярность</span>
        <strong>{data.summary.daysPerWeek} дн/нед</strong>
        <span>Пробежек за {data.summary.days} дней</span>
        <strong>{data.summary.runs}</strong>
      </div>

      {data.formState && data.formState.penaltyPct > 0 && (
        <div className="prep-warning-note">
          {data.formState.illnessActive
            ? 'Учтена болезнь'
            : `Учтён перерыв ${data.formState.daysSinceRun ?? 0} дн.`}
          {' — '}прогноз снижен на {data.formState.penaltyPct}%.
        </div>
      )}

      {data.projectionStale && (
        <div className="prep-warning-note">
          Проекция устарела — нажмите «Оценить», чтобы пересчитать.
        </div>
      )}

      {history.length > 1 && (
        <details className="readiness-history">
          <summary>
            История прогнозов <span>{history.length}</span>
          </summary>
          <div className="readiness-history-list">
            {history.slice(0, 10).map((item) => (
              <div
                key={item.id}
                className={`readiness-history-row${item.anomaly ? ' is-anomaly' : ''}`}
              >
                <span>
                  {new Date(item.createdAt).toLocaleString('ru-RU', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                {item.modelVersion && (
                  <span className="readiness-history-ver">
                    {forecastVersionLabel(item.modelVersion)}
                  </span>
                )}
                <b>{fmtTarget(item.predictedSec)}</b>
                {item.projectionSec != null && (
                  <span className="readiness-history-proj">
                    ожидаемо к старту {fmtTarget(item.projectionSec)}
                  </span>
                )}
                {item.deltaPct != null && (
                  <em>
                    {item.deltaPct > 0 ? '+' : ''}
                    {item.deltaPct.toFixed(1)}%
                  </em>
                )}
                {item.anomaly && <strong>скачок</strong>}
              </div>
            ))}
          </div>
        </details>
      )}

      {data.projection && (
        <div className="prep-projection-note">
          Сценарий при выполнении плана через {data.projection.weeks} нед.
          {data.projection.assumption ? ` ${data.projection.assumption}` : ''}
        </div>
      )}

      {normalized.warnings.map((warning) => (
        <div className="prep-warning-note" key={warning}>
          {warning}
        </div>
      ))}

      {normalized.advice.length > 0 && (
        <>
          <div className="prep-subtitle">Рекомендации</div>
          <ul className="prep-advice">
            {normalized.advice.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      )}

      {data.plan &&
        (data.isMainRace ? (
          <TrainingPlanBlock plan={data.plan} autoOpen={autoOpenPlan} />
        ) : (
          <>
            <div className="prep-preview-note">
              Если бы этот старт был главным — предпросмотр плана
            </div>
            <TrainingPlanBlock plan={data.plan} autoOpen={false} />
          </>
        ))}

      <div className="prep-share-actions">
        <Button
          size="small"
          text
          disabled={busy !== null}
          onClick={() => void copyText()}
        >
          <AppIcon name="content_copy" size={17} />
          {busy === 'text' ? 'Копируем…' : 'Текст'}
        </Button>
        <Button
          size="small"
          text
          disabled={busy !== null}
          onClick={() => void shareImage()}
        >
          <AppIcon name="image" size={17} />
          {busy === 'image' ? 'Готовим…' : 'JPEG'}
        </Button>
        {notice && <span className="prep-share-note">{notice}</span>}
      </div>

      <div className="prep-footnote">
        {data.ai ? 'Советы тренера с ИИ' : 'Расчёт без ИИ'} · пробежек в
        истории: {data.runsUsed}
        {data.savedAt && (
          <>
            {' · сохранено '}
            {new Date(data.savedAt).toLocaleString('ru-RU', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </>
        )}
      </div>
        </div>
      </details>
    </div>
  );
}

export default function PreparePage({
  brand,
  ultraProfilesEnabled = false,
  proPlansEnabled = false,
  focusRaceId,
  onBack,
  onOpenAccount,
  onOpenTraining,
  onHome,
  autoCreate = false,
  noindex = false,
}: Props) {
  useEffect(() => {
    if (!noindex) return;
    let meta = document.head.querySelector<HTMLMetaElement>(
      'meta[name="robots"]'
    );
    const created = !meta;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      meta.content = 'noindex,nofollow';
      document.head.appendChild(meta);
    } else {
      meta.content = 'noindex,nofollow';
    }
    return () => {
      if (created && meta) meta.remove();
    };
  }, [noindex]);
  const [planned, setPlanned] = useState<PlannedRace[]>([]);
  const [forecasts, setForecasts] = useState<RaceForecast[]>([]);
  const [plannedLoading, setPlannedLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(newForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [medicalAck, setMedicalAck] = useState<MedicalAckInfo | null>(null);

  const [readiness, setReadiness] = useState<Record<string, ReadinessState>>(
    {}
  );
  const isMobile = useIsMobile(900);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [tab, setTab] = useState<'starts' | 'results'>('starts');
  const [billingAccess, setBillingAccess] = useState<BillingState | null>(
    null
  );
  const [accessLoading, setAccessLoading] = useState(proPlansEnabled);
  const [paywall, setPaywall] = useState<{
    error: string;
    reason: string;
  } | null>(null);
  useBodyScrollLock(formOpen || paywall != null);

  useEffect(() => {
    if (!proPlansEnabled) {
      setBillingAccess(null);
      setAccessLoading(false);
      return;
    }
    let alive = true;
    setAccessLoading(true);
    api
      .billingMe()
      .then((res) => {
        if (alive) setBillingAccess(res);
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setAccessLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [proPlansEnabled]);

  const isProAccess =
    !proPlansEnabled ||
    (billingAccess?.hasProAccess ?? billingAccess?.isPro) === true;
  const ultraAllowed = ultraProfilesEnabled && isProAccess;
  const distancePresets = ultraAllowed
    ? [...DISTANCE_PRESETS, ...ULTRA_DISTANCE_PRESETS]
    : DISTANCE_PRESETS;

  const paywallText = (reason: string): string => {
    switch (reason) {
      case 'intermediate_starts':
        return 'Промежуточные B/C-старты и несколько активных планов доступны в «СмитРан Про». В бесплатном «Старте» — только главный старт.';
      case 'long_limit':
        return 'В бесплатном «Старте» можно вести только один активный план на полумарафон или марафон. Для второго длинного плана нужен «СмитРан Про».';
      case 'mixed_limit':
        return 'В бесплатном «Старте» — один длинный план (полумарафон или марафон) ИЛИ до трёх планов на 10 км. Сейчас уже есть другой активный план — для нескольких планов нужен «СмитРан Про».';
      case 'ultra_profiles':
        return 'Ультра-дистанции больше 42,2 км доступны в «СмитРан Про».';
      case 'mid_limit':
        return 'В бесплатном «Старте» доступно до трёх активных планов на 10 км. Четвёртый и дальнейшие планы — в «СмитРан Про».';
      default:
        return 'Этот сценарий доступен в «СмитРан Про». Оформите подписку в Аккаунте, чтобы снять лимиты бесплатного тарифа.';
    }
  };

  const loadPlanned = useCallback(async () => {
    setPlannedLoading(true);
    try {
      const [res, forecastRes] = await Promise.all([
        api.plannedRaces(),
        api.trainingForecasts().catch(() => null),
      ]);
      setPlanned(res.items);
      setForecasts(forecastRes?.items ?? []);
      setReadiness((prev) => {
        const next = { ...prev };
        for (const race of res.items) {
          if (race.readiness && !next[race.id]) {
            const stale = race.projection_stale === true;
            next[race.id] = {
              loading: false,
              data: {
                ...race.readiness,
                projection: stale ? null : race.readiness.projection,
                plan: stale
                  ? null
                  : race.readiness.plan ?? race.training_plan,
                projectionStale: stale,
              },
            };
          }
        }
        return next;
      });
    } catch {
      setFormError('Не удалось загрузить планируемые старты.');
    } finally {
      setPlannedLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPlanned();
  }, [loadPlanned]);

  useEffect(() => {
    let alive = true;
    api
      .profile()
      .then((res) => {
        if (alive) setMedicalAck(res.profile.medicalAck ?? null);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const { upcoming, past } = useMemo(() => {
    const today = todayIso();
    return {
      upcoming: planned.filter((race) => race.date >= today),
      past: planned.filter((race) => race.date < today).reverse(),
    };
  }, [planned]);

  // Переход из плана: прокрутить к нужному старту.
  useEffect(() => {
    if (!focusRaceId || plannedLoading) return;
    const target = document.getElementById(`race-${focusRaceId}`);
    if (!target) return;
    const timer = window.setTimeout(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [focusRaceId, plannedLoading, planned]);

  const openCreate = () => {
    setEditingId(null);
    const base = newForm();
    if (
      proPlansEnabled &&
      billingAccess &&
      !(billingAccess.hasProAccess ?? billingAccess.isPro)
    ) {
      base.priority = 'A';
      base.planRole = 'main';
    }
    setForm(base);
    setFormError(null);
    setFormOpen(true);
  };

  // Из онбординга: если стартов ещё нет, сразу открываем форму.
  const autoCreateDone = useRef(false);
  useEffect(() => {
    if (
      !autoCreate ||
      plannedLoading ||
      accessLoading ||
      autoCreateDone.current
    ) {
      return;
    }
    autoCreateDone.current = true;
    if (planned.length === 0) openCreate();
  }, [autoCreate, plannedLoading, accessLoading, planned.length]);

  const openEdit = (race: PlannedRace) => {
    const target = race.target_time_sec ?? 0;
    setEditingId(race.id);
    setForm({
      date: race.date.slice(0, 10),
      distance: Number(race.distance_km),
      customDistance: !isPresetDistance(
        Number(race.distance_km),
        distancePresets
      ),
      hours: Math.floor(target / 3600),
      minutes: Math.floor((target % 3600) / 60),
      name: race.name ?? '',
      priority: race.priority,
      planRole: race.plan_role
        ? race.plan_role
        : race.priority === 'A'
          ? 'main'
          : race.priority === 'C'
            ? 'training'
            : 'checkpoint',
      notes: race.notes ?? '',
      medicalAck: false,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const save = async () => {
    if (!form.date || !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
      setFormError('Укажи дату старта.');
      return;
    }
    if (!form.distance || form.distance <= 0) {
      setFormError('Укажи дистанцию.');
      return;
    }
    if (form.distance > 42.5 && !ultraAllowed) {
      setFormError(
        'Ультра-дистанции (больше 42,2 км) — экспериментальный профиль, он пока выключен.'
      );
      return;
    }
    const needsMedicalAck = form.distance >= 10;
    const alreadyAcked = medicalAck?.acknowledged === true;
    if (needsMedicalAck && !alreadyAcked && !form.medicalAck) {
      setFormError('Подтвердите ознакомление с медицинским предупреждением.');
      return;
    }
    const targetSec =
      (form.hours ?? 0) * 3600 + (form.minutes ?? 0) * 60;

    setSaveBusy(true);
    setFormError(null);
    try {
      const payload = {
        date: form.date,
        distanceKm: form.distance,
        targetTimeSec: targetSec > 0 ? targetSec : null,
        name: form.name.trim() || null,
        priority: form.priority,
        planRole: form.planRole,
        notes: form.notes.trim() || null,
        ...(needsMedicalAck && !alreadyAcked ? { medicalAck: true } : {}),
      };
      if (editingId) {
        await api.plannedRaceUpdate(editingId, payload);
        setReadiness((prev) => {
          const next = { ...prev };
          delete next[editingId];
          return next;
        });
      } else {
        await api.plannedRaceCreate(payload);
      }
      if (needsMedicalAck && !alreadyAcked) {
        const prof = await api.profile().catch(() => null);
        if (prof) setMedicalAck(prof.profile.medicalAck ?? null);
      }
      setFormOpen(false);
      setEditingId(null);
      await loadPlanned();
    } catch (err) {
      const code = (err as { message?: string }).message ?? '';
      const reason =
        (err as { payload?: { reason?: string } }).payload?.reason ?? '';
      if (code === 'plan_limit_reached' || code === 'pro_required') {
        setPaywall({ error: code, reason });
        setFormError(null);
      } else {
        setFormError(
          code === 'medical_ack_required'
            ? 'Подтвердите ознакомление с медицинским предупреждением.'
            : code === 'ultra_disabled'
              ? 'Ультра-дистанции (больше 42,2 км) — экспериментальный профиль, он пока выключен.'
              : 'Не удалось сохранить старт.'
        );
      }
    } finally {
      setSaveBusy(false);
    }
  };

  const remove = async (race: PlannedRace) => {
    try {
      await api.plannedRaceDelete(race.id);
      setPlanned((prev) => prev.filter((item) => item.id !== race.id));
      setReadiness((prev) => {
        const next = { ...prev };
        delete next[race.id];
        return next;
      });
    } catch {
      setFormError('Не удалось удалить старт.');
    }
  };

  const deleteEditing = async () => {
    const race = planned.find((item) => item.id === editingId);
    if (!race) return;
    setDeleteBusy(true);
    try {
      await remove(race);
      setFormOpen(false);
      setEditingId(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const assess = async (race: PlannedRace) => {
    const days = 90;
    setReadiness((prev) => ({
      ...prev,
      [race.id]: { loading: true },
    }));
    try {
      const res = await api.trainingReadiness({
        plannedRaceId: race.id,
        days,
      });
      setReadiness((prev) => ({
        ...prev,
        [race.id]: { loading: false, data: res.readiness },
      }));
      setPlanned((prev) =>
        prev.map((item) =>
          item.id === race.id
            ? {
                ...item,
                readiness: res.readiness,
                readiness_at: res.readiness.savedAt ?? null,
              }
            : item
        )
      );
    } catch (err) {
      setReadiness((prev) => ({
        ...prev,
        [race.id]: { loading: false, error: errorText(err) },
      }));
    }
  };

  const raceForm = (
    <div className="prep-form">
                    <label className="prep-form-field">
                      <span className="prep-form-label">Название старта</span>
                      <InputText
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="Например, Московский марафон"
                        maxLength={120}
                        className="w-full"
                      />
                    </label>
                    <div className="prep-form-date">
                      <span className="prep-form-label">Дата старта</span>
                      <DateField
                        value={form.date}
                        onChange={(date) => setForm({ ...form, date })}
                        placeholder="Выберите дату"
                      />
                    </div>
    
                    <div className="prep-form-row prep-form-distance-row">
                      <div className="prep-distance">
                        <span className="prep-form-label">Дистанция</span>
                        <div className="prep-chips">
                          {distancePresets.map((preset) => {
                            const active =
                              !form.customDistance && form.distance === preset;
                            return (
                              <button
                                key={preset}
                                type="button"
                                className={`prep-chip${active ? ' is-active' : ''}`}
                                onClick={() =>
                                  setForm({
                                    ...form,
                                    distance: preset,
                                    customDistance: false,
                                  })
                                }
                              >
                                {shortKm(preset)} км
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            className={`prep-chip${form.customDistance ? ' is-active' : ''}`}
                            onClick={() =>
                              setForm({ ...form, customDistance: true })
                            }
                          >
                            Другое
                          </button>
                        </div>
                        {ultraAllowed && (
                          <span className="prep-hint">
                            50 и 100 км — экспериментальные ультра-профили.
                          </span>
                        )}
                        {form.customDistance && (
                          <InputNumber
                            value={form.distance}
                            onValueChange={(e) =>
                              setForm({ ...form, distance: e.value ?? null })
                            }
                            allowEmpty
                            min={1}
                            max={ultraAllowed ? 500 : 42.2}
                            step={0.1}
                            minFractionDigits={0}
                            maxFractionDigits={2}
                            suffix=" км"
                            locale="ru-RU"
                            useGrouping={false}
                            placeholder="Например, 15,5"
                            inputClassName="prep-number"
                            autoFocus
                          />
                        )}
                      </div>
                      <label className="prep-role-field">
                        <span className="prep-form-label">Роль в плане</span>
                        <Dropdown
                          value={form.planRole}
                          options={[
                            { label: 'Авто — по приоритету', value: 'auto' },
                            { label: 'A — главный', value: 'main' },
                            { label: 'B — контрольный', value: 'checkpoint' },
                            { label: 'C — проходной', value: 'training' },
                          ]}
                          onChange={(e) => {
                            const planRole = e.value as FormState['planRole'];
                            if (planRole === 'auto') {
                              setForm({ ...form, planRole });
                              return;
                            }
                            setForm({
                              ...form,
                              planRole,
                              priority:
                                planRole === 'main'
                                  ? 'A'
                                  : planRole === 'checkpoint'
                                    ? 'B'
                                    : 'C',
                            });
                          }}
                          className="prep-priority-select"
                        />
                      </label>
                    </div>
    
                    {form.distance != null && form.distance >= 10 && (
                      <MedicalWarning
                        acknowledgedAt={
                          medicalAck?.acknowledged ? medicalAck.ackAt : null
                        }
                        checked={form.medicalAck}
                        onCheckedChange={(checked) => {
                          setForm({ ...form, medicalAck: checked });
                          if (checked && formError) setFormError(null);
                        }}
                      />
                    )}
    
                    <div className="prep-form-row prep-form-target">
                      <span className="prep-form-label">Цель:</span>
                      <TimeField
                        value={form.hours}
                        max={23}
                        label="ч"
                        ariaLabel="Часы"
                        onValue={(v) => setForm({ ...form, hours: v })}
                      />
                      <TimeField
                        value={form.minutes}
                        max={59}
                        label="мин"
                        ariaLabel="Минуты"
                        onValue={(v) => setForm({ ...form, minutes: v })}
                      />
                    </div>
    
                    <textarea
                      className="prep-textarea"
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder="Заметки: трасса, питание, что важно"
                      rows={2}
                      maxLength={2000}
                    />
    
                    {formError && <div className="prep-error">{formError}</div>}
    
                    <div className="prep-form-actions">
                      <Button
                        size="small"
                        text
                        onClick={() => {
                          setFormOpen(false);
                          setEditingId(null);
                          setFormError(null);
                        }}
                      >
                        Отмена
                      </Button>
                      <Button
                        size="small"
                        disabled={saveBusy}
                        onClick={() => void save()}
                      >
                        {saveBusy ? 'Сохраняем…' : 'Сохранить'}
                      </Button>
                    </div>

                    {editingId && (
                      <div className="prep-delete">
                        <div className="prep-form-label">Удаление старта</div>
                        <div className="account-hint">
                          Сдвинь ползунок до конца — старт удалится вместе с
                          сохранённой оценкой.
                        </div>
                        <SlideToConfirm
                          label="Сдвинь, чтобы удалить"
                          busyLabel="Удаляем…"
                          busy={deleteBusy}
                          color="#e05a5a"
                          onConfirm={deleteEditing}
                        />
                      </div>
                    )}
                  </div>
  );

  const forecastsByRace = useMemo(() => {
    const map: Record<string, RaceForecast[]> = {};
    for (const forecast of forecasts) {
      (map[forecast.planned_race_id] ??= []).push(forecast);
    }
    return map;
  }, [forecasts]);

  const renderRace = (race: PlannedRace, isPast: boolean) => {
    const state = readiness[race.id];
    return (
      <article
        id={`race-${race.id}`}
        key={race.id}
        className={`prep-race prep-race--${
          raceRole(race) === 'main'
            ? 'A'
            : raceRole(race) === 'checkpoint'
              ? 'B'
              : 'C'
        }${isPast ? ' is-past' : ''}${
          focusRaceId === race.id ? ' is-focused' : ''
        }`}
      >
        <div className="prep-race-head">
          <span
            className={`prep-priority prep-priority--${
              raceRole(race) === 'main'
                ? 'A'
                : raceRole(race) === 'checkpoint'
                  ? 'B'
                  : 'C'
            }`}
            title={
              race.plan_role === 'auto' || !race.plan_role
                ? 'Роль определена по приоритету — можно задать явно'
                : ROLE_LABELS[raceRole(race)]
            }
          >
            {raceRole(race) === 'main'
              ? 'A'
              : raceRole(race) === 'checkpoint'
                ? 'B'
                : 'C'}
            {(race.plan_role === 'auto' || !race.plan_role) && (
              <AppIcon
                name="autorenew"
                size={10}
                className="prep-priority-auto"
              />
            )}
          </span>
          <div className="prep-race-title">
            <strong title={race.name ?? undefined}>
              {race.name ?? 'Старт'}
            </strong>
            <span className="prep-race-date">
              {fmtDay(race.date)} · {leftLabel(race.date)}
            </span>
          </div>
          <div className="prep-race-icons">
            <Button
              rounded
              text
              aria-label="Править"
              onClick={() => openEdit(race)}
            >
              <AppIcon name="edit" size={18} />
            </Button>
          </div>
        </div>

        <div className="prep-race-meta">
          <span>{km(Number(race.distance_km))}</span>
          {race.target_time_sec != null && (
            <span>цель {fmtTarget(race.target_time_sec)}</span>
          )}
        </div>

        {!isPast &&
          (forecastsByRace[race.id]?.length ?? 0) > 0 &&
          (() => {
            const all = forecastsByRace[race.id];
            const current = all.filter((f) => f.is_current !== false);
            const archived = all.filter((f) => f.is_current === false);
            const shown = current.length > 0 ? current : all;
            return (
              <div className="prep-race-forecast">
                <span className="prep-race-forecast-label">
                  Зафиксированный прогноз
                </span>
                {shown[0]?.forecast_at && (
                  <span className="prep-race-forecast-at">
                    {fmtShort(shown[0].forecast_at ?? '')}
                  </span>
                )}
                {shown.map((forecast) => (
                  <span
                    key={forecast.id}
                    className="prep-race-forecast-item"
                  >
                    <em>
                      {forecast.model_version.startsWith('lab')
                        ? 'кандидат'
                        : 'текущая'}
                      {' · '}
                      {forecastVersionLabel(forecast.model_version)}
                    </em>
                    <b>
                      {forecast.predicted_sec
                        ? fmt(forecast.predicted_sec)
                        : 'нет данных'}
                    </b>
                    {forecast.interval_pct != null && (
                      <span>
                        ±{Number(forecast.interval_pct).toFixed(1)}%
                      </span>
                    )}
                    {forecast.error_pct != null && (
                      <span className="prep-race-forecast-error">
                        факт: {Number(forecast.error_pct) > 0 ? '+' : ''}
                        {Number(forecast.error_pct).toFixed(1)}%
                      </span>
                    )}
                  </span>
                ))}
                {current.length > 0 && archived.length > 0 && (
                  <span className="prep-race-forecast-hint">
                    Архив:{' '}
                    {archived
                      .map(
                        (item) =>
                          `${forecastVersionLabel(item.model_version)} ${
                            item.predicted_sec
                              ? fmt(item.predicted_sec)
                              : '—'
                          }`
                      )
                      .join(' · ')}
                  </span>
                )}
                {shown[0]?.expected_sec != null && (
                  <span className="prep-race-forecast-hint">
                    Сценарий к старту: ожидаемо {fmt(shown[0].expected_sec)}
                    {shown[0].expected_gain_pct != null
                      ? ` (−${fmtPct(shown[0].expected_gain_pct)}%)`
                      : ''}
                    {shown[0].optimistic_sec != null
                      ? ` · оптимистично ${fmt(shown[0].optimistic_sec)}`
                      : ''}
                    {shown[0].optimistic_gain_pct != null
                      ? ` (−${fmtPct(shown[0].optimistic_gain_pct)}%)`
                      : ''}
                    {shown[0].scenario_at
                      ? `, зафиксирован ${fmtShort(shown[0].scenario_at)}`
                      : ''}
                  </span>
                )}
                <span className="prep-race-forecast-hint">
                  Не пересчитывается — нужно для честной проверки после забега.
                </span>
              </div>
            );
          })()}

        {race.notes && <p className="prep-notes">{race.notes}</p>}


        <div className="prep-race-actions-row">
          <Button
            size="small"
            outlined
            disabled={state?.loading}
            onClick={() => void assess(race)}
          >
            <AppIcon name="insights" size={17} />
            {state?.loading
              ? 'Считаем…'
              : state?.data
                ? 'Обновить оценку'
                : 'Оценить готовность'}
          </Button>
        </div>

        {state?.error && <div className="prep-error">{state.error}</div>}
        {state?.data && (
          <ReadinessBlock
            data={state.data}
            brand={brand}
            autoOpenPlan={focusRaceId === race.id}
          />
        )}
      </article>
    );
  };

  return (
    <div className="timeline">
      <h1 className="sr-only">Забеги</h1>
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="emoji_events" label="Забеги" onClick={onHome} />
        <div className="header-spacer" />
        {(tab === 'starts' || tab === 'results') && (
          <Button
            rounded
            text
            className="header-add-btn"
            aria-label="Добавить"
            onClick={() => {
              if (tab === 'starts') {
                openCreate();
              } else {
                window.dispatchEvent(new Event('smithrun:new-race-result'));
              }
            }}
          >
            <AppIcon name="add" size={22} />
          </Button>
        )}
        <Button rounded text aria-label="Тренировки" onClick={onOpenTraining}>
          <AppIcon name="sprint" size={20} />
        </Button>
        <Button rounded text aria-label="Аккаунт" onClick={onOpenAccount}>
          <AppIcon name="manage_accounts" size={20} />
        </Button>
      </header>

      <main className="timeline-main prep-main">
        <div className="prep-tabs">
          {[
            { key: 'starts', label: 'Старты' },
            { key: 'results', label: 'Результаты' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              className={`prep-tab${tab === item.key ? ' is-active' : ''}`}
              onClick={() =>
                setTab(item.key as 'starts' | 'results')
              }
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'starts' && (
        <>
        {proPlansEnabled && billingAccess && !isProAccess && (
          <div className="prep-panel billing-start-hint">
            <div className="billing-start-hint-body">
              <span className="billing-start-hint-icon" aria-hidden="true">
                <AppIcon name="military_tech" size={18} />
              </span>
              <div className="billing-start-hint-text">
                <b>Тариф «Старт»</b>
                <span>
                  5 км без лимита · один активный план на полумарафон или
                  марафон · до трёх планов на 10 км. Промежуточные B/C и
                  дополнительные планы — в «СмитРан Про».
                </span>
              </div>
              <Button size="small" text onClick={onOpenAccount}>
                <span>СмитРан Про</span>
                <AppIcon name="chevron_right" size={16} />
              </Button>
            </div>
          </div>
        )}
        <section className="prep-panel">
          <div className="prep-panel-head">
            <AppIcon name="flag" size={18} />
            <h2 className="prep-panel-title">Планируемые старты</h2>
            <span className="prep-panel-count">
              {plannedLoading ? '…' : upcoming.length}
            </span>
          </div>

          <div className="prep-panel-body">
            {plannedLoading ? (
              <div className="prep-toolbar">
                <span className="prep-hint">Загружаем…</span>
              </div>
            ) : upcoming.length === 0 ? (
              <div className="empty-state empty-state--inline prep-empty-race">
                <AppIcon name="flag" size={32} />
                <div>
                  Пока нет планируемых стартов. Добавь старт — под него
                  построятся прогноз и план подготовки.
                </div>
                <Button size="small" onClick={openCreate}>
                  <AppIcon name="add" size={16} />
                  <span>Добавить старт</span>
                </Button>
              </div>
            ) : (
              <>
                <div className="prep-toolbar">
                  <span className="prep-hint">
                    {upcoming.length} впереди
                  </span>
                </div>
                {upcoming.map((race) => renderRace(race, false))}
              </>
            )}
            {past.length > 0 && (
              <>
                <div className="prep-subtitle">Прошедшие</div>
                {past.map((race) => renderRace(race, true))}
              </>
            )}
          </div>
        </section>
        </>
        )}

        {tab === 'results' && <PastRaces />}

        <KnowledgeCard />
      </main>

      <Dialog
        visible={paywall != null}
        onHide={() => setPaywall(null)}
        header="Нужен «СмитРан Про»"
        className="paywall-dialog mobile-compact-dialog"
        style={{ width: '440px', maxWidth: '94vw' }}
        modal
        footer={
          <div className="account-actions">
            <Button text onClick={() => setPaywall(null)}>
              Отмена
            </Button>
            <Button
              onClick={() => {
                setPaywall(null);
                onOpenAccount();
              }}
            >
              <AppIcon name="military_tech" size={16} />
              <span>Открыть Аккаунт</span>
            </Button>
          </div>
        }
      >
        <div className="account-hint">
          {paywall ? paywallText(paywall.reason) : ''}
        </div>
      </Dialog>

      <Dialog
        visible={formOpen}
        onHide={() => {
          setFormOpen(false);
          setEditingId(null);
          setFormError(null);
        }}
        header={editingId ? 'Правка старта' : 'Новый старт'}
        className={`${isMobile ? 'race-dialog race-dialog--mobile' : 'race-dialog'} mobile-compact-dialog`}
        style={
          isMobile
            ? { width: '100vw', height: '100dvh', maxWidth: '100vw' }
            : { width: '720px', maxWidth: '96vw' }
        }
        modal
      >
        {raceForm}
      </Dialog>
    </div>
  );
}
