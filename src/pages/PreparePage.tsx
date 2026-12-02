// src/pages/PreparePage.tsx
//
// «Подготовка» вне забега: сводка Zepp, планируемые старты, оценка
// готовности и история ручных забегов. Панели раскрываются по нажатию.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';

import {
  api,
  type PlannedRace,
  type RaceSession,
  type Readiness,
  type TrainingSummary,
} from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import { getSummaryDays, saveSummaryDays } from '../lib/prefs';
import PastRaces from '../components/PastRaces';
import TrainingPlanBlock from '../components/TrainingPlanBlock';
import TimeField from '../components/TimeField';
import SlideToConfirm from '../components/SlideToConfirm';
import { useIsMobile } from '../lib/useIsMobile';

interface Props {
  brand: string;
  focusRaceId?: string | null;
  onBack: () => void;
  onOpenAccount: () => void;
  onOpenTraining: () => void;
  onHome: () => void;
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
  notes: string;
}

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
const PERIODS = [90, 182, 365];

function isPresetDistance(value: number | null): boolean {
  return value != null && DISTANCE_PRESETS.some((preset) => preset === value);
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

function fmtDelta(sec: number): string {
  const s = Math.abs(Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  if (h > 0) return `${h} ч. ${String(m).padStart(2, '0')} мин.`;
  if (m > 0) return `${m} мин.${ss > 0 ? ` ${ss} сек.` : ''}`;
  return `${ss} сек.`;
}

function km(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1).replace('.', ',')} км`;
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

function readinessText(data: Readiness, brand: string): string {
  const header = data.plannedRace
    ? `${data.plannedRace.name ?? 'Старт'} — ${fmtDay(data.plannedRace.date)}`
    : 'Оценка без привязки к старту';
  const target = data.targetTimeSec != null ? `, цель ${data.targetLabel}` : '';
  const lines = [
    `${brand} · готовность к старту`,
    header,
    `${km(data.distanceKm)}${target}`,
    `Оценка: ${data.score}/100 — ${LEVEL_LABELS[data.level]}`,
    data.verdict,
    `Текущая оценка: ${data.predictedLabel}`,
    `Объём за ${data.summary.days} дней: ${km(data.summary.weeklyKm)}/нед, длинная ${
      data.summary.longest ? km(data.summary.longest.distanceKm) : '—'
    }, ${data.summary.daysPerWeek} дн/нед`,
  ];
  if (data.projection) {
    lines.push(
      `К старту через ${data.projection.weeks} нед. при росте объёма около 6–8% в неделю (каждая 4-я неделя разгрузочная) ожидается ${data.projection.projectedLabel} · −${data.projection.improvementPct}%`
    );
  } else if (data.plan) {
    lines.push(
      `К старту через ${data.plan.weeksAvailable} нед. при росте объёма около 6–8% в неделю (каждая 4-я неделя разгрузочная) ожидается ${data.plan.projectedLabel} · −${data.plan.improvementPct}%`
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
  if (data.advice.length > 0) {
    lines.push('', 'Рекомендации:', ...data.advice.map((item) => `• ${item}`));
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

  const forecastLine = `${LEVEL_LABELS[data.level]} · текущая оценка ${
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

  let ay = sy + 40;
  if (data.advice.length > 0) {
    ctx.font = font(600, 36);
    ctx.fillStyle = '#e8a838';
    ctx.fillText('Рекомендации', innerLeft, ay);
    ay += 52;
    for (const item of data.advice.slice(0, plan ? 3 : 4)) {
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
      `К старту через ${plan.weeksAvailable} нед. при росте объёма около 6–8% в неделю (каждая 4-я неделя разгрузочная) ожидается ${plan.projectedLabel} · −${plan.improvementPct}%`,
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
  ctx.fillText(`${brand} · smith.run`, left, 1745);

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
    return 'Zepp не подключён — подключи его в аккаунте.';
  }
  if (code === 'no_history') return 'В Zepp нет пробежек за последние 120 дней.';
  if (code === 'zepp_fetch_failed') return 'Zepp не ответил — попробуй позже.';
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
    priority: 'C',
    notes: '',
  };
}

function ReadinessBlock({
  data,
  brand,
  autoOpenPlan = false,
}: {
  data: Readiness;
  brand: string;
  autoOpenPlan?: boolean;
}) {
  const [busy, setBusy] = useState<'text' | 'image' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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

  return (
    <div className="prep-readiness">
      <details className="prep-readiness-fold" open={autoOpenPlan}>
        <summary className="prep-readiness-head">
        <div className={`prep-score prep-score--${data.level}`}>{data.score}</div>
        <div className="prep-readiness-text">
          <strong>{data.verdict}</strong>
          <span>
            {LEVEL_LABELS[data.level]} · текущая оценка {data.predictedLabel}
            {data.targetTimeSec != null ? ` при цели ${data.targetLabel}` : ''}
          </span>
        </div>
          <AppIcon name="expand_more" size={18} className="prep-chevron" />
        </summary>

        <div className="prep-readiness-body">
          <div className="prep-score-bar">
        <span style={{ width: `${data.score}%` }} />
      </div>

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

      {data.projection && (
        <div className="prep-projection-note">
          {`К старту через ${data.projection.weeks} нед. при росте объёма около 6–8% в неделю (каждая 4-я неделя разгрузочная) ожидается ${data.projection.projectedLabel} · −${data.projection.improvementPct}%`}
        </div>
      )}

      {data.advice.length > 0 && (
        <>
          <div className="prep-subtitle">Рекомендации</div>
          <ul className="prep-advice">
            {data.advice.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      )}

      {data.plan && (
        <TrainingPlanBlock plan={data.plan} autoOpen={autoOpenPlan} />
      )}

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
  focusRaceId,
  onBack,
  onOpenAccount,
  onOpenTraining,
  onHome,
}: Props) {
  const [summary, setSummary] = useState<TrainingSummary | null>(null);
  const [summaryDays, setSummaryDays] = useState(getSummaryDays);
  const [summaryHelp, setSummaryHelp] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [planned, setPlanned] = useState<PlannedRace[]>([]);
  const [plannedLoading, setPlannedLoading] = useState(true);
  const [races, setRaces] = useState<RaceSession[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(newForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);

  const [readiness, setReadiness] = useState<Record<string, ReadinessState>>(
    {}
  );
  const [periods, setPeriods] = useState<Record<string, number>>({});
  const [helpId, setHelpId] = useState<string | null>(null);
  const isMobile = useIsMobile(900);
  const [fabOpen, setFabOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [tab, setTab] = useState<'starts' | 'results' | 'ai'>('starts');

  const periodFor = (race: PlannedRace): number => {
    const saved =
      readiness[race.id]?.data?.days ??
      readiness[race.id]?.data?.summary.days;
    return (
      periods[race.id] ??
      (saved != null && PERIODS.includes(saved) ? saved : 90)
    );
  };

  const cyclePeriod = (race: PlannedRace) => {
    const current = periodFor(race);
    const index = PERIODS.indexOf(current);
    const next = PERIODS[(index + 1) % PERIODS.length];
    setPeriods((prev) => ({ ...prev, [race.id]: next }));
  };

  const loadSummary = useCallback(async (days: number) => {
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const res = await api.trainingSummary(days);
      setSummary(res.summary);
    } catch (err) {
      setSummaryError(errorText(err));
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadPlanned = useCallback(async () => {
    setPlannedLoading(true);
    try {
      const res = await api.plannedRaces();
      setPlanned(res.items);
      setReadiness((prev) => {
        const next = { ...prev };
        for (const race of res.items) {
          if (race.readiness && !next[race.id]) {
            next[race.id] = {
              loading: false,
              data: {
                ...race.readiness,
                plan: race.readiness.plan ?? race.training_plan,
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

  const loadRaces = useCallback(async () => {
    try {
      const res = await api.raceList();
      setRaces(res.items);
    } catch {
      /* история не критична */
    }
  }, []);

  useEffect(() => {
    saveSummaryDays(summaryDays);
    void loadSummary(summaryDays);
  }, [loadSummary, summaryDays]);

  useEffect(() => {
    void loadPlanned();
    void loadRaces();
  }, [loadPlanned, loadRaces]);

  const { upcoming, past } = useMemo(() => {
    const today = todayIso();
    return {
      upcoming: planned.filter((race) => race.date >= today),
      past: planned.filter((race) => race.date < today).reverse(),
    };
  }, [planned]);

  const finishedRaces = useMemo(
    () =>
      races.filter(
        (race) =>
          race.status === 'finished' && race.session_type !== 'training'
      ),
    [races]
  );

  const openCreate = () => {
    setEditingId(null);
    setForm(newForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (race: PlannedRace) => {
    const target = race.target_time_sec ?? 0;
    setEditingId(race.id);
    setForm({
      date: race.date.slice(0, 10),
      distance: Number(race.distance_km),
      customDistance: !isPresetDistance(Number(race.distance_km)),
      hours: Math.floor(target / 3600),
      minutes: Math.floor((target % 3600) / 60),
      name: race.name ?? '',
      priority: race.priority,
      notes: race.notes ?? '',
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
        notes: form.notes.trim() || null,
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
      setFormOpen(false);
      setEditingId(null);
      await loadPlanned();
    } catch {
      setFormError('Не удалось сохранить старт.');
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
    const days = periodFor(race);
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
      setPeriods((prev) => ({
        ...prev,
        [race.id]: res.readiness.days ?? days,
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
                    <InputText
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Название старта"
                      maxLength={120}
                      className="w-full"
                    />
                    <div className="prep-form-date">
                      <span className="prep-form-label">Дата старта</span>
                      <input
                        type="date"
                        className="editor-datetime"
                        value={form.date}
                        onChange={(e) => setForm({ ...form, date: e.target.value })}
                      />
                    </div>
    
                    <div className="prep-form-row prep-form-distance-row">
                      <div className="prep-distance">
                        <span className="prep-form-label">Дистанция</span>
                        <div className="prep-chips">
                          {DISTANCE_PRESETS.map((preset) => {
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
                        {form.customDistance && (
                          <InputNumber
                            value={form.distance}
                            onValueChange={(e) =>
                              setForm({ ...form, distance: e.value ?? null })
                            }
                            allowEmpty
                            min={1}
                            max={500}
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
                      <Dropdown
                        value={form.priority}
                        options={PRIORITY_OPTIONS}
                        onChange={(e) =>
                          setForm({ ...form, priority: e.value as Priority })
                        }
                        className="prep-priority-select"
                      />
                    </div>
    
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

  const renderRace = (race: PlannedRace, isPast: boolean) => {
    const state = readiness[race.id];
    const period = periodFor(race);
    return (
      <article
        id={`race-${race.id}`}
        key={race.id}
        className={`prep-race prep-race--${race.priority}${
          isPast ? ' is-past' : ''
        }`}
      >
        <div className="prep-race-head">
          <span className="prep-priority">{race.priority}</span>
          <div className="prep-race-title">
            <strong>{race.name ?? 'Старт'}</strong>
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

        {race.notes && <p className="prep-notes">{race.notes}</p>}

        <div className="prep-period">
          <span className="prep-form-label">Период оценки</span>
          <button
            type="button"
            className="prep-chip is-active prep-period-cycle"
            title="Переключить 90 / 182 / 365 дней"
            onClick={() => cyclePeriod(race)}
          >
            {period} дн.
          </button>
          <button
            type="button"
            className="prep-help-btn"
            aria-label="Что значит период оценки"
            aria-expanded={helpId === race.id}
            title="Что значит период оценки"
            onClick={() =>
              setHelpId((prev) => (prev === race.id ? null : race.id))
            }
          >
            <AppIcon name="help" size={16} />
          </button>
        </div>

        {helpId === race.id && (
          <div className="prep-help-pop" role="note">
            <b>Период</b> — за какой срок берём тренировки Zepp для расчёта.
            <ul>
              <li>
                <b>90 дней</b> — текущая форма: быстрее видно паузы и свежий
                объём.
              </li>
              <li>
                <b>182 дня</b> — полгода: баланс текущей формы и базы.
              </li>
              <li>
                <b>365 дней</b> — год: общая база и регулярность, сглаживает
                сезонные провалы.
              </li>
            </ul>
            Влияет на объём, длинную, темп и регулярность, а также на текущую
            оценку и советы ИИ.
          </div>
        )}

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
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="emoji_events" label="Забеги" onClick={onHome} />
        <div className="header-spacer" />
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
            { key: 'ai', label: 'ИИ' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              className={`prep-tab${tab === item.key ? ' is-active' : ''}`}
              onClick={() =>
                setTab(item.key as 'starts' | 'results' | 'ai')
              }
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'starts' && (
        <>
        <details className="prep-summary prep-summary-fold">
          <summary className="prep-summary-head">
            <span className="prep-summary-title">
              <AppIcon name="smart_toy" size={18} /> Сводка за период
            </span>
            <span className="prep-summary-note">
              используется ИИ для оценки спортивной формы
            </span>
            <AppIcon name="expand_more" size={18} className="prep-chevron" />
          </summary>
          <div className="prep-summary-body">
            <div className="prep-period">
              <span className="prep-form-label">Период:</span>
              {PERIODS.map((days) => (
                <button
                  key={days}
                  type="button"
                  className={`prep-chip${summaryDays === days ? ' is-active' : ''}`}
                  onClick={() => setSummaryDays(days)}
                >
                  {days} дн.
                </button>
              ))}
              <button
                type="button"
                className="prep-help-btn"
                aria-label="Что значит период оценки"
                aria-expanded={summaryHelp}
                title="Что значит период оценки"
                onClick={() => setSummaryHelp((prev) => !prev)}
              >
                <AppIcon name="help" size={16} />
              </button>
            </div>

          {summaryHelp && (
            <div className="prep-help-pop" role="note">
              Период сводки — за какой срок считаем пробежки, километры,
              длинную, темп и регулярность. На оценку готовности не влияет: у
              каждого старта свой период.
            </div>
          )}

          {summaryLoading && (
            <div className="prep-loading">Загружаем сводку из Zepp…</div>
          )}
          {!summaryLoading && summaryError && (
            <div className="prep-empty">
              <AppIcon name="watch" size={28} />
              <span>{summaryError}</span>
              <Button size="small" text onClick={onOpenAccount}>
                Открыть аккаунт
              </Button>
            </div>
          )}
          {!summaryLoading && !summaryError && summary && (
            <>
              <div className="prep-stats">
                <div className="prep-stat">
                  <span className="prep-stat-value">{summary.runs}</span>
                  <span className="prep-stat-label">пробежек</span>
                </div>
                <div className="prep-stat">
                  <span className="prep-stat-value">
                    {summary.totalKm}
                  </span>
                  <span className="prep-stat-label">км всего</span>
                </div>
                <div className="prep-stat">
                  <span className="prep-stat-value">
                    {summary.longest ? km(summary.longest.distanceKm) : '—'}
                  </span>
                  <span className="prep-stat-label">длинная</span>
                </div>
                <div className="prep-stat">
                  <span className="prep-stat-value">
                    {summary.avgPaceLabel}
                  </span>
                  <span className="prep-stat-label">средний темп</span>
                </div>
              </div>
              <div className="prep-summary-line">
                {summary.days} дней · тренировок в {summary.daysWithTraining}{' '}
                дн · {km(summary.weeklyKm)}/нед · {summary.daysPerWeek} дн/нед
              </div>
            </>
          )}
          </div>
        </details>

        <details className="prep-panel" open>
          <summary className="prep-panel-head">
            <AppIcon name="flag" size={18} />
            <span>Планируемые старты</span>
            <span className="prep-panel-count">
              {plannedLoading ? '…' : upcoming.length}
            </span>
            <AppIcon name="expand_more" size={18} className="prep-chevron" />
          </summary>

          <div className="prep-panel-body">
            <div className="prep-toolbar">
              <span className="prep-hint">
                {upcoming.length === 0
                  ? 'Нет предстоящих стартов'
                  : `${upcoming.length} впереди`}
              </span>
              <Button size="small" onClick={openCreate}>
                <AppIcon name="add" size={17} />
                Добавить старт
              </Button>
            </div>

            {upcoming.map((race) => renderRace(race, false))}
            {past.length > 0 && (
              <>
                <div className="prep-subtitle">Прошедшие</div>
                {past.map((race) => renderRace(race, true))}
              </>
            )}
          </div>
        </details>
        </>
        )}

        {tab === 'results' && <PastRaces />}

        {tab === 'ai' && (
        <details className="prep-panel">
          <summary className="prep-panel-head">
            <AppIcon name="military_tech" size={18} />
            <span>Забеги с ИИ</span>
            <span className="prep-panel-count">{finishedRaces.length}</span>
            <AppIcon name="expand_more" size={18} className="prep-chevron" />
          </summary>
          <div className="prep-panel-body">
            {finishedRaces.length === 0 ? (
              <div className="prep-hint">
                Забегов с ИИ пока нет — запусти таймер на экране забега.
              </div>
            ) : (
              finishedRaces.map((race) => {
                const elapsed = race.finished_at
                  ? Math.round(
                      (new Date(race.finished_at).getTime() -
                        new Date(race.started_at).getTime()) /
                        1000
                    )
                  : null;
                const delta =
                  elapsed != null && race.target_time_sec != null
                    ? elapsed - race.target_time_sec
                    : null;
                return (
                  <div className="prep-run prep-run--race" key={race.id}>
                    <span className="prep-run-date">
                      {fmtShort(race.started_at)}
                    </span>
                    <span className="prep-run-name">
                      {race.name ?? 'Забег'}
                    </span>
                    <span className="prep-run-km">
                      {km(Number(race.distance_km))}
                    </span>
                    <span>{fmtTarget(elapsed)}</span>
                    <span className={delta != null && delta > 0 ? 'is-over' : ''}>
                      {delta == null
                        ? ''
                        : `${delta > 0 ? '+' : '−'}${fmtDelta(delta)}`}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </details>
        )}
      </main>

      {isMobile && (
        <div className="prep-fab">
          {fabOpen && (
            <div className="prep-fab-menu">
              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  openCreate();
                }}
              >
                <AppIcon name="add" size={16} />
                Новый старт
              </button>
              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  window.dispatchEvent(
                    new Event('smithrun:new-race-result')
                  );
                }}
              >
                <AppIcon name="flag" size={16} />
                Прошедший забег
              </button>
            </div>
          )}
          <button
            type="button"
            className="prep-fab-main"
            aria-label="Добавить"
            onClick={() => setFabOpen((prev) => !prev)}
          >
            <AppIcon name={fabOpen ? 'close' : 'add'} size={24} />
          </button>
        </div>
      )}

      <Dialog
        visible={formOpen}
        onHide={() => {
          setFormOpen(false);
          setEditingId(null);
          setFormError(null);
        }}
        header={editingId ? 'Правка старта' : 'Новый старт'}
        className={isMobile ? 'race-dialog race-dialog--mobile' : 'race-dialog'}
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
