// src/pages/ReportPage.tsx
//
// Печатный PDF-отчёт: анализ формы, план подготовки и прогноз при
// выполнении плана. Открывается по #/print/report, печатается через
// window.print() (сохранение в PDF средствами браузера).

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import QRCode from 'qrcode';

import {
  api,
  type FormModelCheck,
  type FormModelData,
  type GlobalPlan,
  type GlobalPlanRace,
  type PlanSession,
  type PlanWeek,
  type Readiness,
  type ReferralInfo,
  type SleepSummary,
  type TrainingLoad,
  type TrainingPlan,
  type TrainingSummary,
} from '../api';
import AppIcon from '../components/AppIcon';
import {
  PLAN_PHASE_COLORS,
  PLAN_PHASE_LABELS,
} from '../lib/phaseColors';
import { withBase } from '../lib/router';
import {
  fmtDay,
  fmtSec,
  fmtShort,
  fmtTarget,
  km,
  shortKm,
  todayIso,
} from '../lib/format';

const APP_URL = 'https://smthrun.ru';

const PHASE_LABELS: Record<string, string> = {
  base: 'база',
  build: 'развитие',
  peak: 'пик',
  taper: 'тейпер',
  race: 'старт',
};

const DAY_LABELS: Record<string, string> = {
  mon: 'Пн',
  tue: 'Вт',
  wed: 'Ср',
  thu: 'Чт',
  fri: 'Пт',
  sat: 'Сб',
  sun: 'Вс',
};

const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const DAY_TYPE_SHORT: Record<string, string> = {
  long: 'длинная',
  quality: 'кач',
  easy: 'легко',
  strength: 'сил',
  race: 'старт',
};

const LEVEL_LABELS: Record<Readiness['level'], string> = {
  ready: 'высокая готовность',
  almost: 'почти готов',
  low: 'низкая готовность',
};

type ReportWeek = PlanWeek & {
  races?: GlobalPlanRace[];
  isMainRace?: boolean;
};

function fmtPct(value: number | string): string {
  return String(value).replace('.', ',');
}

function fmtDurationMin(min: number | null | undefined): string {
  if (min == null || !Number.isFinite(min)) return '—';
  const total = Math.round(min);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h <= 0) return `${m} мин`;
  return `${h} ч ${String(m).padStart(2, '0')} мин`;
}

function fmtDelta(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const s = Math.abs(Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  if (h > 0) return `${h} ч ${String(m).padStart(2, '0')} мин`;
  if (m > 0) return `${m} мин${ss > 0 ? ` ${ss} сек` : ''}`;
  return `${ss} сек`;
}

function dateLong(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function uniqueStrings(items: string[]): string[] {
  return [...new Set(items.filter((item) => item && item.trim()))];
}

function weekSessions(week: ReportWeek): PlanSession[] {
  if (week.sessions && week.sessions.length > 0) return week.sessions;
  const list: PlanSession[] = [];
  if (week.longKm > 0) {
    list.push({
      day: week.longDay ?? 'sun',
      type: 'long',
      km: week.longKm,
      label: 'длинная',
    });
  }
  if (week.qualitySessions && week.qualitySessions.length > 0) {
    for (const item of week.qualitySessions) {
      list.push({
        day: item.day,
        type: 'quality',
        km: null,
        label: item.label,
      });
    }
  } else if (week.qualityDay && week.quality) {
    list.push({
      day: week.qualityDay,
      type: 'quality',
      km: null,
      label: week.quality,
    });
  }
  return list;
}

const RACE_PRIORITY_COLORS: Record<string, string> = {
  A: '#e8a838',
  B: '#9fb4ff',
  C: '#8b93a7',
};

function PlanActualWeeksChart({ weeks }: { weeks: ReportWeek[] }) {
  const today = todayIso();
  const items = useMemo(
    () =>
      weeks.map((week) => {
        const sessions = weekSessions(week);
        const planKm =
          week.km ??
          sessions.reduce(
            (sum, session) =>
              sum +
              (session.type === 'strength' ? 0 : Number(session.km) || 0),
            0
          );
        const actualKm =
          Math.round(
            sessions.reduce(
              (sum, session) => sum + (session.actualKm ?? 0),
              0
            ) * 10
          ) / 10;
        const hasActual = sessions.some(
          (session) => session.actualKm != null
        );
        const order = ['A', 'B', 'C'];
        const race = [...(week.races ?? [])].sort(
          (a, b) =>
            order.indexOf(a.priority) - order.indexOf(b.priority)
        )[0];
        const raceKm = race
          ? Number(race.distanceKm) || 0
          : week.isMainRace || week.phase === 'race'
            ? week.longKm
            : 0;
        const racePriority = race
          ? race.priority
          : week.isMainRace || week.phase === 'race'
            ? 'A'
            : null;
        return {
          week: week.week,
          phase: week.phase,
          planKm,
          actualKm,
          hasActual,
          raceKm,
          racePriority,
          isFuture: week.startDate > today,
        };
      }),
    [weeks, today]
  );
  if (items.length === 0) return null;
  const W = 760;
  const H = 195;
  const padX = 8;
  const padT = 12;
  const padB = 28;
  const plotW = W - padX * 2;
  const plotH = H - padT - padB;
  const maxVal = Math.max(
    1,
    ...items.map((item) => Math.max(item.planKm, item.actualKm))
  );
  const maxPlanKm = Math.max(1, ...items.map((item) => item.planKm));
  const slot = plotW / items.length;
  const planW = Math.min(18, slot * 0.74);
  const actualW = Math.min(11, slot * 0.42);
  const baselineY = padT + plotH;

  return (
    <figure className="report-chart report-plan-chart">
      <figcaption className="report-plan-caption">
        <span>План и факт по неделям, км</span>
        <span className="report-plan-legend">
          {(
            Object.keys(PLAN_PHASE_LABELS) as Array<
              keyof typeof PLAN_PHASE_LABELS
            >
          ).map((phase) => (
            <span key={phase}>
              <i style={{ background: PLAN_PHASE_COLORS[phase] }} />
              {PLAN_PHASE_LABELS[phase]}
            </span>
          ))}
          <span>
            <i className="is-actual" />
            факт
          </span>
          <span>
            <i className="is-race-frame" />
            рамка старта
          </span>
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="План и факт по неделям"
      >
        <line
          x1={padX}
          x2={W - padX}
          y1={baselineY}
          y2={baselineY}
          stroke="#c9ced8"
        />
        {items.map((item, index) => {
          const cx = padX + slot * (index + 0.5);
          const planH = (item.planKm / maxVal) * plotH;
          const actualH = item.hasActual
            ? (item.actualKm / maxVal) * plotH
            : 0;
          const planX = cx - planW / 2;
          const frameH =
            item.raceKm > 0 ? (item.raceKm / maxPlanKm) * plotH : 0;
          const frameColor = item.racePriority
            ? RACE_PRIORITY_COLORS[item.racePriority] ?? '#8b93a7'
            : null;
          return (
            <g key={item.week}>
              <rect
                x={planX}
                y={baselineY - planH}
                width={planW}
                height={Math.max(1, planH)}
                rx="2"
                fill={PLAN_PHASE_COLORS[item.phase] ?? '#4a6fa5'}
                opacity={item.isFuture ? 0.28 : 0.55}
              />
              {item.hasActual && item.actualKm > 0 && (
                <rect
                  x={cx - actualW / 2}
                  y={baselineY - actualH}
                  width={actualW}
                  height={Math.max(1, actualH)}
                  rx="1.5"
                  fill="#ffc24b"
                />
              )}
              {frameColor && frameH > 0 && (
                <rect
                  x={cx - planW / 2 - 1.6}
                  y={baselineY - frameH - 1}
                  width={planW + 3.2}
                  height={frameH}
                  rx="2.5"
                  fill="none"
                  stroke={frameColor}
                  strokeWidth="2.2"
                />
              )}
              {(item.week % 4 === 0 || index === items.length - 1) && (
                <text
                  x={cx}
                  y={H - 8}
                  textAnchor="middle"
                  fontSize="8.5"
                  fill="#7a8294"
                >
                  {item.week}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function RaceBlocks({
  races,
  weeks,
  mainRaceId,
}: {
  races: GlobalPlanRace[];
  weeks: ReportWeek[];
  mainRaceId: string | null;
}) {
  if (races.length === 0) return null;
  return (
    <div className="report-race-blocks">
      {races.map((race) => {
        const week = weeks.find(
          (item) =>
            race.date >= item.startDate && race.date <= item.endDate
        );
        const isMain = race.id === mainRaceId;
        const role = isMain
          ? 'главный старт'
          : race.priority === 'C'
            ? 'проходной старт'
            : 'контрольный старт';
        return (
          <div
            className={`report-race-block priority-${race.priority}${
              isMain ? ' is-main' : ''
            }`}
            key={`race-block-${race.id}`}
          >
            <div className="report-race-block-top">
              <b>{race.name ?? 'Старт'}</b>
              <span
                className={`report-race-priority priority-${race.priority}`}
              >
                {race.priority}
              </span>
            </div>
            <div className="report-race-block-meta">
              {fmtDay(race.date)} · {km(race.distanceKm)} · {role}
            </div>
            {week && (
              <div className="report-race-block-week">
                Неделя {week.week} ·{' '}
                {PHASE_LABELS[week.phase] ?? week.phase} · {week.km} км ·
                длинная {shortKm(week.longKm)} км
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ProjectionChart({
  curve,
  currentSec,
}: {
  curve: Array<{ week: number; date: string; projectedSec: number }>;
  currentSec: number | null;
}) {
  if (curve.length < 2) return null;
  const W = 760;
  const H = 180;
  const padL = 52;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const values = curve.map((point) => point.projectedSec);
  if (currentSec != null) values.push(currentSec);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const xOf = (index: number) =>
    padL + (index / (curve.length - 1)) * plotW;
  const yOf = (value: number) =>
    padT + ((max - value) / range) * plotH;
  const line = curve
    .map((point, index) => `${xOf(index).toFixed(1)},${yOf(point.projectedSec).toFixed(1)}`)
    .join(' ');
  const area = `${padL},${padT + plotH} ${line} ${W - padR},${padT + plotH}`;
  const ticks = [0, 0.33, 0.66, 1];
  const last = curve[curve.length - 1];

  return (
    <figure className="report-chart">
      <figcaption>
        Прогноз по неделям плана
        {currentSec != null
          ? ` · пунктир — текущий уровень (${fmtSec(currentSec)})`
          : ''}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Прогноз по неделям">
        {ticks.map((ratio) => {
          const y = padT + plotH * ratio;
          const value = max - range * ratio;
          return (
            <g key={ratio}>
              <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="#e6e8ed" />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                fontSize="9"
                fill="#7a8294"
              >
                {fmtSec(value)}
              </text>
            </g>
          );
        })}
        {currentSec != null && (
          <line
            x1={padL}
            x2={W - padR}
            y1={yOf(currentSec)}
            y2={yOf(currentSec)}
            stroke="#9aa3b5"
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />
        )}
        <polygon points={area} fill="rgba(232, 168, 56, 0.12)" />
        <polyline
          points={line}
          fill="none"
          stroke="#e8a838"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {curve.map((point, index) =>
          index % 4 === 0 || index === curve.length - 1 ? (
            <circle
              key={point.week}
              cx={xOf(index)}
              cy={yOf(point.projectedSec)}
              r={index === curve.length - 1 ? 3.6 : 2.1}
              fill={index === curve.length - 1 ? '#e8a838' : '#ffffff'}
              stroke="#e8a838"
              strokeWidth="1.4"
            />
          ) : null
        )}
        {[0, Math.floor((curve.length - 1) / 2), curve.length - 1]
          .filter((value, index, arr) => arr.indexOf(value) === index)
          .map((index) => (
            <text
              key={index}
              x={xOf(index)}
              y={H - 9}
              textAnchor={index === 0 ? 'start' : index === curve.length - 1 ? 'end' : 'middle'}
              fontSize="9"
              fill="#7a8294"
            >
              нед. {curve[index].week}
            </text>
          ))}
      </svg>
    </figure>
  );
}

function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="report-kpi">
      <span>{label}</span>
      <b>{value}</b>
      {hint && <small>{hint}</small>}
    </div>
  );
}

export default function ReportPage({
  brand,
  onBack,
}: {
  brand: string;
  onBack: () => void;
}) {
  const [globalPlan, setGlobalPlan] = useState<GlobalPlan | null>(null);
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [trainingSummary, setTrainingSummary] =
    useState<TrainingSummary | null>(null);
  const [load, setLoad] = useState<TrainingLoad | null>(null);
  const [sleep, setSleep] = useState<SleepSummary | null>(null);
  const [formModel, setFormModel] = useState<FormModelData | null>(null);
  const [referral, setReferral] = useState<ReferralInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [qrApp, setQrApp] = useState('');
  const [qrRef, setQrRef] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [pdfRender, setPdfRender] = useState(false);
  const pdfRootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const gpRes = await api.globalPlan();
        const main = gpRes.plan.mainRace;
        const [rdRes, summaryRes, loadRes, sleepRes, formRes, refRes] =
          await Promise.all([
            api
              .trainingReadiness({ plannedRaceId: main.id })
              .catch(() => null),
            api.trainingSummary(90).catch(() => null),
            api.trainingLoad(90).catch(() => null),
            api.trainingSleep(30).catch(() => null),
            api.trainingFormModel().catch(() => null),
            api.referral().catch(() => null),
          ]);
        if (!alive) return;
        setGlobalPlan(gpRes.plan);
        setReadiness(rdRes?.readiness ?? null);
        setTrainingSummary(summaryRes?.summary ?? null);
        setLoad(loadRes);
        setSleep(sleepRes);
        setFormModel(formRes?.model ?? null);
        setReferral(refRes?.referral ?? null);
      } catch {
        if (alive) {
          setError('Не удалось построить отчёт. Нужны главный старт и история пробежек.');
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [retryTick]);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(APP_URL, {
      margin: 1,
      width: 480,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f131b', light: '#ffffff' },
    })
      .then((url) => {
        if (alive) setQrApp(url);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const link = referral?.link;
    if (!link) {
      setQrRef('');
      return;
    }
    let alive = true;
    QRCode.toDataURL(link, {
      margin: 1,
      width: 480,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f131b', light: '#ffffff' },
    })
      .then((url) => {
        if (alive) setQrRef(url);
      })
      .catch(() => {
        if (alive) setQrRef('');
      });
    return () => {
      alive = false;
    };
  }, [referral?.link]);

  const plan = readiness?.plan ?? null;
  const mainRace = globalPlan?.mainRace ?? null;
  const today = todayIso();
  const weeks: ReportWeek[] = useMemo(() => {
    if (globalPlan) return globalPlan.weeks;
    return (plan?.weeks ?? []).map((week) => ({
      ...week,
      races: [],
      isMainRace: week.phase === 'race',
    }));
  }, [globalPlan, plan]);
  const currentIndex = useMemo(() => {
    const index = weeks.findIndex(
      (week) => today >= week.startDate && today <= week.endDate
    );
    return index >= 0 ? index : 0;
  }, [weeks, today]);

  const summary = trainingSummary ?? readiness?.summary ?? null;
  const loadCurrent = load?.current ?? null;
  const sleepWeek = sleep?.week ?? null;
  const checks: FormModelCheck[] =
    formModel?.dataQuality?.checks ?? readiness?.dataQuality?.checks ?? [];
  const projection = readiness?.projection ?? null;
  const predictedLabel = readiness?.predictedLabel ?? '—';
  const projectedLabel =
    projection?.projectedLabel ?? plan?.projectedLabel ?? '—';
  const improvementSec =
    projection?.improvementSec ?? plan?.improvementSec ?? null;
  const improvementPct =
    projection?.improvementPct ?? plan?.improvementPct ?? null;
  const projectionVersion =
    projection?.version ?? plan?.projectionVersion ?? null;
  const warnings = uniqueStrings([
    ...(readiness?.warnings ?? []),
    ...(plan?.warnings ?? []),
  ]);
  const advice = uniqueStrings(readiness?.advice ?? []);
  const assumptions = uniqueStrings(plan?.assumptions ?? []);
  const races = globalPlan?.races ?? [];
  const generatedLabel = new Date().toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const saveReportPdf = () => {
    if (pdfBusy) return;
    setPdfNotice(null);
    setPdfBusy(true);
    setPdfRender(true);
  };

  useEffect(() => {
    if (!pdfRender) return;
    let cancelled = false;
    const run = async () => {
      try {
        await document.fonts.ready;
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
        const root = pdfRootRef.current;
        const pages = root
          ? Array.from(root.querySelectorAll<HTMLElement>('.pdf-page'))
          : [];
        if (!root || pages.length === 0) {
          throw new Error('pdf_pages_missing');
        }
        const [html2canvasMod, jspdfMod] = await Promise.all([
          import('html2canvas'),
          import('jspdf'),
        ]);
        const html2canvas = html2canvasMod.default;
        const { jsPDF } = jspdfMod;
        const pdf = new jsPDF({
          unit: 'mm',
          format: 'a4',
          orientation: 'portrait',
          compress: true,
        });
        for (let i = 0; i < pages.length; i += 1) {
          if (cancelled) return;
          const canvas = await html2canvas(pages[i], {
            scale: 2,
            backgroundColor: '#ffffff',
            useCORS: true,
            logging: false,
            width: 794,
            height: 1123,
            windowWidth: 1280,
            windowHeight: 1123,
            scrollX: 0,
            scrollY: 0,
          });
          const image = canvas.toDataURL('image/jpeg', 0.95);
          if (i > 0) pdf.addPage();
          pdf.addImage(image, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
        }
        pdf.save(`smthrun-report-${todayIso()}.pdf`);
      } catch {
        if (!cancelled) {
          setPdfNotice(
            'Не удалось сохранить PDF автоматически — открываю печать.'
          );
          window.print();
        }
      } finally {
        if (!cancelled) {
          setPdfRender(false);
          setPdfBusy(false);
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [pdfRender]);

  if (loading) {
    return (
      <div className="report-shell">
        <div className="report-topbar">
          <Button text onClick={onBack}>
            <AppIcon name="arrow_back" size={18} />
            Назад
          </Button>
        </div>
        <div className="report-loading">Собираем отчёт…</div>
      </div>
    );
  }

  if (error || !globalPlan || !mainRace) {
    return (
      <div className="report-shell">
        <div className="report-topbar">
          <Button text onClick={onBack}>
            <AppIcon name="arrow_back" size={18} />
            Назад
          </Button>
        </div>
        <div className="report-loading">
          <p>{error ?? 'Нет данных для отчёта.'}</p>
          <Button size="small" onClick={() => setRetryTick((v) => v + 1)}>
            <AppIcon name="refresh" size={16} />
            Повторить
          </Button>
        </div>
      </div>
    );
  }

  const targetLabel =
    mainRace.targetTimeSec != null ? fmtTarget(mainRace.targetTimeSec) : '—';

  type PdfPageSpec =
    | { kind: 'cover' }
    | { kind: 'analysis' }
    | {
        kind: 'plan-table';
        rows: ReportWeek[];
        continuation: boolean;
      }
    | {
        kind: 'plan-days';
        items: ReportWeek[];
        continuation: boolean;
      }
    | { kind: 'forecast' }
    | { kind: 'share' };

  const buildPdfPages = () => {
    const weekTableChunks: ReportWeek[][] = [];
    if (weeks.length > 0) {
      weekTableChunks.push(weeks.slice(0, 22));
      for (let i = 22; i < weeks.length; i += 30) {
        weekTableChunks.push(weeks.slice(i, i + 30));
      }
    }
    const dayChunks: ReportWeek[][] = [];
    for (let i = 0; i < weeks.length; i += 10) {
      dayChunks.push(weeks.slice(i, i + 10));
    }
    const pdfPages: PdfPageSpec[] = [
      { kind: 'cover' },
      { kind: 'analysis' },
      ...weekTableChunks.map((rows, index) => ({
        kind: 'plan-table' as const,
        rows,
        continuation: index > 0,
      })),
      ...dayChunks.map((items, index) => ({
        kind: 'plan-days' as const,
        items,
        continuation: index > 0,
      })),
      { kind: 'forecast' },
      { kind: 'share' },
    ];
    const totalPages = pdfPages.length;
    const logoSrc = withBase('/logo-smithrun.png');

    const pageHeader = (label: string) => (
      <div className="pdf-page-header">
        <img src={logoSrc} alt="smith.run" />
        <span>{label}</span>
      </div>
    );
    const pageFooter = (pageNo: number) => (
      <div className="pdf-page-footer">
        <span>
          {brand} · smthrun.ru · {generatedLabel}
        </span>
        <span>
          {pageNo} / {totalPages}
        </span>
      </div>
    );

    return (
      <div className="pdf-export-root" ref={pdfRootRef} aria-hidden="true">
        {pdfPages.map((spec, index) => {
          const pageNo = index + 1;
          if (spec.kind === 'cover') {
            return (
              <div className="pdf-page pdf-cover" key={`pdf-${index}`}>
                <div className="pdf-cover-inner">
                  <div className="pdf-cover-top">
                    <img
                      className="pdf-cover-logo"
                      src={logoSrc}
                      alt="smith.run"
                    />
                    <div className="pdf-cover-date">
                      <span>Отчёт о подготовке</span>
                      <b>{generatedLabel}</b>
                    </div>
                  </div>

                  <div className="pdf-cover-main">
                    <span className="pdf-cover-kicker">
                      Персональный отчёт
                    </span>
                    <h1>
                      Анализ формы,
                      <br />
                      план подготовки
                      <br />и прогноз
                    </h1>
                    <p className="pdf-cover-lead">
                      {brand} · персональный разбор по вашим пробежкам, плану
                      и модели прогноза.
                    </p>

                    <div className="pdf-cover-race">
                      <div>
                        <span>Главный старт</span>
                        <b>{mainRace.name ?? 'Старт'}</b>
                      </div>
                      <div>
                        <span>Дата</span>
                        <b>{fmtDay(mainRace.date)}</b>
                      </div>
                      <div>
                        <span>Дистанция</span>
                        <b>{km(mainRace.distanceKm)}</b>
                      </div>
                      <div>
                        <span>Цель</span>
                        <b>{targetLabel}</b>
                      </div>
                    </div>

                    <div className="pdf-cover-highlights">
                      <div>
                        <span>Текущий прогноз</span>
                        <b>{predictedLabel}</b>
                        <small>на {km(mainRace.distanceKm)} сейчас</small>
                      </div>
                      <div>
                        <span>При выполнении плана</span>
                        <b>{projectedLabel}</b>
                        <small>
                          {improvementPct != null
                            ? `выигрыш ${fmtDelta(
                                improvementSec
                              )} · ${fmtPct(Math.abs(improvementPct))}%`
                            : 'с учётом подготовки'}
                        </small>
                      </div>
                      <div>
                        <span>До старта</span>
                        <b>{plan?.weeksAvailable ?? weeks.length} нед.</b>
                        <small>
                          {plan
                            ? `пик ${plan.peakKm} км/нед · длинная ${plan.peakLongKm} км`
                            : 'персональный план'}
                        </small>
                      </div>
                    </div>

                    <div className="pdf-cover-sections">
                      <span>
                        <b>1</b> Анализ формы: прогноз, объём, нагрузка, сон и
                        выводы
                      </span>
                      <span>
                        <b>2</b> План подготовки: все недели и каждый день
                      </span>
                      <span>
                        <b>3</b> Прогноз при выполнении плана и риски
                      </span>
                    </div>
                  </div>

                  <div className="pdf-cover-qrs">
                    <div className="pdf-cover-qr-card">
                      <div className="pdf-cover-qr-box">
                        {qrApp ? <img src={qrApp} alt="QR" /> : null}
                      </div>
                      <div>
                        <b>Открыть в приложении</b>
                        <a href={APP_URL}>
                          {APP_URL.replace('https://', '')}
                        </a>
                        <small>Наведи камеру телефона на QR-код</small>
                      </div>
                    </div>
                    {referral && (
                      <div className="pdf-cover-qr-card">
                        <div className="pdf-cover-qr-box">
                          {qrRef ? <img src={qrRef} alt="QR" /> : null}
                        </div>
                        <div>
                          <b>Пригласить друга</b>
                          <span className="pdf-cover-code">
                            Код: {referral.code}
                          </span>
                          <small>{referral.link}</small>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="pdf-cover-footer">
                    <span>
                      {brand} · {APP_URL.replace('https://', '')}
                    </span>
                    <span>
                      1 / {totalPages}
                    </span>
                  </div>
                </div>
              </div>
            );
          }

          if (spec.kind === 'analysis') {
            return (
              <div className="pdf-page" key={`pdf-${index}`}>
                {pageHeader('Отчёт о подготовке')}
                <div className="pdf-page-body">
                  <h2 className="pdf-h2">1. Анализ формы</h2>
                  <div className="report-kpi-grid">
                    <KpiCard
                      label="Оценка готовности"
                      value={
                        readiness?.score != null
                          ? `${readiness.score}/100`
                          : '—'
                      }
                      hint={
                        readiness?.level
                          ? LEVEL_LABELS[readiness.level]
                          : undefined
                      }
                    />
                    <KpiCard
                      label="Объём"
                      value={
                        summary ? `${shortKm(summary.totalKm)} км` : '—'
                      }
                      hint={
                        summary
                          ? `за ${summary.days} дн. · ${fmtPct(
                              Math.round(summary.weeklyKm * 10) / 10
                            )} км/нед`
                          : undefined
                      }
                    />
                    <KpiCard
                      label="Пробежек / регулярность"
                      value={
                        summary
                          ? `${summary.runs} · ${fmtPct(
                              summary.daysPerWeek
                            )} дн/нед`
                          : '—'
                      }
                      hint={
                        summary
                          ? `активных дней: ${summary.daysWithTraining}`
                          : undefined
                      }
                    />
                    <KpiCard
                      label="Длинная"
                      value={
                        summary?.longest
                          ? km(summary.longest.distanceKm)
                          : '—'
                      }
                      hint={
                        summary?.longest
                          ? fmtDay(summary.longest.date)
                          : undefined
                      }
                    />
                    <KpiCard
                      label="Средний темп"
                      value={summary?.avgPaceLabel ?? '—'}
                      hint={
                        summary?.avgHr != null
                          ? `средний пульс ${summary.avgHr} уд/мин`
                          : undefined
                      }
                    />
                    <KpiCard
                      label="Пульсовые ориентиры"
                      value={
                        summary?.zones?.hrMax != null
                          ? `HRmax ${summary.zones.hrMax}`
                          : '—'
                      }
                      hint={
                        summary?.zones?.restingHr != null
                          ? `пульс покоя ${summary.zones.restingHr}`
                          : undefined
                      }
                    />
                    <KpiCard
                      label="Нагрузка"
                      value={
                        loadCurrent
                          ? `CTL ${Math.round(
                              loadCurrent.ctl
                            )} / ATL ${Math.round(loadCurrent.atl)}`
                          : '—'
                      }
                      hint={
                        loadCurrent
                          ? `TSB ${Math.round(loadCurrent.tsb)} · ${
                              loadCurrent.status?.label ?? ''
                            }`
                          : undefined
                      }
                    />
                    <KpiCard
                      label="Сон за 7 дней"
                      value={
                        sleepWeek
                          ? fmtDurationMin(sleepWeek.avgDurationMin)
                          : '—'
                      }
                      hint={
                        sleepWeek
                          ? [
                              sleepWeek.avgScore != null
                                ? `оценка ${Math.round(sleepWeek.avgScore)}`
                                : null,
                              sleepWeek.avgRestingHr != null
                                ? `пульс покоя ${Math.round(
                                    sleepWeek.avgRestingHr
                                  )}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || undefined
                          : 'нет данных сна'
                      }
                    />
                    {formModel?.durability && (
                      <KpiCard
                        label="Выносливость"
                        value={`CS ${formModel.durability.csMps.toFixed(
                          2
                        )} м/с`}
                        hint={`D' ${Math.round(
                          formModel.durability.dPrimeM
                        )} м · длинных ${formModel.durability.longRuns}`}
                      />
                    )}
                  </div>

                  <PlanActualWeeksChart weeks={weeks} />

                  {(readiness?.verdict || advice.length > 0) && (
                    <div className="report-block">
                      <h3>Что показывает форма</h3>
                      {readiness?.verdict && (
                        <p className="report-verdict">
                          {readiness.verdict}
                        </p>
                      )}
                      {advice.length > 0 && (
                        <ul className="report-list">
                          {advice.slice(0, 6).map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {checks.length > 0 && (
                    <div className="report-block">
                      <h3>Достаточность данных для модели</h3>
                      <div className="report-checks">
                        {checks.map((check) => (
                          <div
                            className={`report-check${
                              check.ok ? ' is-ok' : ''
                            }`}
                            key={check.key}
                          >
                            <b>{check.ok ? '✓' : '•'}</b>
                            <span>
                              {check.label}: {check.have}/{check.need}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {formModel &&
                    (formModel.detrainingPct > 0 ||
                      formModel.penaltyPct > 0 ||
                      formModel.illnessActive) && (
                      <p className="report-note">
                        Поправки модели:{' '}
                        {[
                          formModel.detrainingPct > 0
                            ? `детренированность ${fmtPct(
                                formModel.detrainingPct
                              )}%`
                            : null,
                          formModel.penaltyPct > 0
                            ? `штраф ${fmtPct(formModel.penaltyPct)}%`
                            : null,
                          formModel.illnessActive
                            ? 'активна отметка о болезни'
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                        .
                      </p>
                    )}
                </div>
                {pageFooter(pageNo)}
              </div>
            );
          }

          if (spec.kind === 'plan-table') {
            return (
              <div className="pdf-page" key={`pdf-${index}`}>
                {pageHeader('2. План подготовки')}
                <div className="pdf-page-body">
                  <h2 className="pdf-h2">
                    {spec.continuation
                      ? '2. План подготовки · продолжение'
                      : '2. План подготовки'}
                  </h2>
                  {!spec.continuation && (
                    <>
                      <div className="report-kpi-grid report-kpi-grid--compact">
                        <KpiCard
                          label="Недель до старта"
                          value={`${plan?.weeksAvailable ?? weeks.length}`}
                        />
                        <KpiCard
                          label="Пик объёма"
                          value={plan ? `${plan.peakKm} км/нед` : '—'}
                        />
                        <KpiCard
                          label="Пик длинной"
                          value={plan ? `${plan.peakLongKm} км` : '—'}
                        />
                        <KpiCard
                          label="Текущий объём"
                          value={
                            plan
                              ? `${fmtPct(plan.currentWeeklyKm)} км/нед`
                              : '—'
                          }
                        />
                      </div>

                      <RaceBlocks
                        races={races}
                        weeks={weeks}
                        mainRaceId={mainRace?.id ?? null}
                      />

                      {warnings.length > 0 && (
                        <div className="report-warnings">
                          <b>На что обратить внимание</b>
                          <ul>
                            {warnings.map((warning) => (
                              <li key={warning}>{warning}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <h3>Недели плана</h3>
                    </>
                  )}
                  <table className="report-table pdf-table">
                    <thead>
                      <tr>
                        <th>№</th>
                        <th>Даты</th>
                        <th>Фаза</th>
                        <th>Объём</th>
                        <th>Длинная</th>
                        <th>Качество и старты</th>
                      </tr>
                    </thead>
                    <tbody>
                      {spec.rows.map((week) => {
                        const raceNames = (week.races ?? []).map(
                          (race) =>
                            `${race.name ?? 'Старт'} (${race.priority})`
                        );
                        const quality = week.quality
                          ? [week.quality, ...raceNames].join(' · ')
                          : raceNames.join(' · ');
                        return (
                          <tr
                            key={`${week.week}-${week.startDate}`}
                            className={
                              week.isMainRace || week.phase === 'race'
                                ? 'is-race'
                                : week.week === weeks[currentIndex]?.week
                                  ? 'is-current'
                                  : undefined
                            }
                          >
                            <td>{week.week}</td>
                            <td>
                              {fmtShort(week.startDate)} —{' '}
                              {fmtShort(week.endDate)}
                            </td>
                            <td>{PHASE_LABELS[week.phase] ?? week.phase}</td>
                            <td>{week.km} км</td>
                            <td>{week.longKm} км</td>
                            <td>{quality}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {pageFooter(pageNo)}
              </div>
            );
          }

          if (spec.kind === 'plan-days') {
            return (
              <div className="pdf-page" key={`pdf-${index}`}>
                {pageHeader('2. План подготовки по дням')}
                <div className="pdf-page-body">
                  <h2 className="pdf-h2">
                    {spec.continuation
                      ? 'План по дням · продолжение'
                      : 'План по дням: все недели'}
                  </h2>
                  <div className="report-upcoming-grid pdf-day-grid">
                    {spec.items.map((week) => {
                      const sessions = weekSessions(week).sort(
                        (a, b) =>
                          DAY_ORDER.indexOf(a.day) -
                          DAY_ORDER.indexOf(b.day)
                      );
                      const isRace =
                        week.isMainRace || week.phase === 'race';
                      const isCurrent =
                        week.week === weeks[currentIndex]?.week;
                      return (
                        <div
                          className={`report-upcoming-week${
                            isRace
                              ? ' is-race'
                              : isCurrent
                                ? ' is-current'
                                : ''
                          }`}
                          key={`pdf-days-${week.week}-${week.startDate}`}
                        >
                          <div className="report-upcoming-head">
                            <b>Неделя {week.week}</b>
                            <span>
                              {fmtShort(week.startDate)} —{' '}
                              {fmtShort(week.endDate)}
                            </span>
                          </div>
                          <div className="report-upcoming-meta">
                            {PHASE_LABELS[week.phase] ?? week.phase} ·{' '}
                            {week.km} км · длинная {week.longKm} км
                          </div>
                          <ul>
                            {sessions.map((session, sessionIndex) => (
                              <li
                                key={`${week.week}-${session.day}-${session.type}-${sessionIndex}`}
                              >
                                <b>{DAY_LABELS[session.day] ?? session.day}</b>
                                <span>
                                  {session.km != null
                                    ? `${shortKm(session.km)} км`
                                    : ''}
                                  {session.km != null && session.label
                                    ? ' · '
                                    : ''}
                                  {session.label ?? session.type}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </div>
                {pageFooter(pageNo)}
              </div>
            );
          }

          if (spec.kind === 'forecast') {
            return (
              <div className="pdf-page" key={`pdf-${index}`}>
                {pageHeader('3. Прогноз при выполнении плана')}
                <div className="pdf-page-body">
                  <h2 className="pdf-h2">
                    3. Прогноз при выполнении плана
                  </h2>
                  <div className="report-forecast">
                    <KpiCard
                      label="Сейчас"
                      value={predictedLabel}
                      hint={`на ${km(mainRace.distanceKm)}`}
                    />
                    <div className="report-forecast-arrow">→</div>
                    <KpiCard
                      label="При выполнении плана"
                      value={projectedLabel}
                      hint={
                        improvementPct != null
                          ? `быстрее на ${fmtDelta(
                              improvementSec
                            )} · ${fmtPct(Math.abs(improvementPct))}%`
                          : 'с учётом планового объёма'
                      }
                    />
                    <div className="report-forecast-arrow">→</div>
                    <KpiCard
                      label="Цель на старте"
                      value={targetLabel}
                      hint={mainRace.name ?? undefined}
                    />
                  </div>

                  {plan?.curve && plan.curve.length > 1 && (
                    <ProjectionChart
                      curve={plan.curve}
                      currentSec={readiness?.predictedSec ?? null}
                    />
                  )}

                  {assumptions.length > 0 && (
                    <div className="report-block">
                      <h3>Что учтено в прогнозе</h3>
                      <ul className="report-list">
                        {assumptions.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {warnings.length > 0 && (
                    <div className="report-block">
                      <h3>Риски и ограничения</h3>
                      <ul className="report-list report-list--warn">
                        {warnings.map((item) => (
                          <li key={`pdf-risk-${item}`}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className="report-note">
                    Прогноз вероятностный и предполагает регулярное выполнение
                    плана.
                    {projectionVersion
                      ? ` Версия проекции: ${projectionVersion}.`
                      : ''}
                  </p>
                </div>
                {pageFooter(pageNo)}
              </div>
            );
          }

          return (
            <div className="pdf-page pdf-share-page" key={`pdf-${index}`}>
              {pageHeader(`Открыть в ${brand}`)}
              <div className="pdf-page-body pdf-share-body">
                <h2 className="pdf-h2">
                  Открыть в {brand} и пригласить друга
                </h2>
                <p className="report-lead">
                  Отчёт можно сохранить и поделиться им. QR-коды ведут в
                  приложение и на регистрацию по персональному коду.
                </p>
                <div className="pdf-share-cards">
                  <div className="pdf-share-card-dark">
                    <h3>Открыть в {brand}</h3>
                    <div className="pdf-share-qr-box">
                      {qrApp ? (
                        <img src={qrApp} alt="QR-код: открыть приложение" />
                      ) : null}
                    </div>
                    <a href={APP_URL}>{APP_URL.replace('https://', '')}</a>
                    <p>
                      Наведи камеру телефона — приложение откроется сразу.
                    </p>
                  </div>
                  {referral && (
                    <div className="pdf-share-card-dark">
                      <h3>Пригласить друга</h3>
                      <div className="pdf-share-qr-box">
                        {qrRef ? (
                          <img
                            src={qrRef}
                            alt="QR-код: пригласить друга"
                          />
                        ) : null}
                      </div>
                      <div className="pdf-share-code">
                        Код приглашения
                        <b>{referral.code}</b>
                      </div>
                      <a href={referral.link}>{referral.link}</a>
                      <p>
                        Друг отсканирует QR или введёт код при регистрации.
                        {referral.invitedCount > 0
                          ? ` Уже пришло по коду: ${referral.invitedCount}.`
                          : ''}
                      </p>
                    </div>
                  )}
                </div>
                <div className="pdf-share-note">
                  <b>
                    {brand} · {APP_URL.replace('https://', '')}
                  </b>
                  <span>
                    Персональный отчёт: анализ формы, план подготовки и прогноз
                    при выполнении плана. Сохраните PDF и поделитесь им — QR
                    открывает приложение, а код приглашает друзей.
                  </span>
                </div>
              </div>
              {pageFooter(pageNo)}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="report-shell">
      <div className="report-topbar">
        <Button text onClick={onBack}>
          <AppIcon name="arrow_back" size={18} />
          Назад
        </Button>
        <div className="report-topbar-actions">
          {pdfNotice && (
            <span className="report-screen-hint">{pdfNotice}</span>
          )}
          <Button
            disabled={pdfBusy || !qrApp || (referral != null && !qrRef)}
            onClick={saveReportPdf}
          >
            <AppIcon name="download" size={16} />
            {pdfBusy ? 'Сохраняем PDF…' : 'Скачать PDF'}
          </Button>
        </div>
      </div>

      <article className="report-doc">
        <header className="report-cover">
          <div className="report-cover-top">
            <img
              className="report-logo"
              src={withBase('/logo-smithrun.svg')}
              alt="smith.run"
            />
            <div className="report-cover-date">
              <span>Отчёт о подготовке</span>
              <b>{generatedLabel}</b>
            </div>
          </div>
          <h1>Анализ формы, план подготовки и прогноз</h1>
          <p className="report-lead">
            {brand} · персональный разбор по вашим пробежкам, плану и модели
            прогноза.
          </p>

          <div className="report-race-card">
            <div>
              <span>Главный старт</span>
              <b>{mainRace.name ?? 'Старт'}</b>
            </div>
            <div>
              <span>Дата</span>
              <b>{fmtDay(mainRace.date)}</b>
            </div>
            <div>
              <span>Дистанция</span>
              <b>{km(mainRace.distanceKm)}</b>
            </div>
            <div>
              <span>Цель</span>
              <b>{targetLabel}</b>
            </div>
          </div>

          <div className="report-highlights">
            <KpiCard
              label="Текущий прогноз"
              value={predictedLabel}
              hint={`на ${km(mainRace.distanceKm)} сейчас`}
            />
            <KpiCard
              label="Прогноз при выполнении плана"
              value={projectedLabel}
              hint={
                improvementPct != null
                  ? `выигрыш ${fmtDelta(improvementSec)} · ${fmtPct(
                      Math.abs(improvementPct)
                    )}%`
                  : 'с учётом подготовки'
              }
            />
            <KpiCard
              label="До старта"
              value={`${plan?.weeksAvailable ?? weeks.length} нед.`}
              hint={
                plan
                  ? `пик ${plan.peakKm} км/нед · длинная ${plan.peakLongKm} км`
                  : undefined
              }
            />
          </div>

          <div className="report-cover-qr">
            <div className="report-qr report-qr--small">
              {qrApp ? (
                <img src={qrApp} alt="QR-код: открыть приложение" />
              ) : null}
            </div>
            <div className="report-cover-qr-text">
              <b>Открыть в приложении</b>
              <a href={APP_URL}>{APP_URL.replace('https://', '')}</a>
              <span>Наведи камеру телефона на QR-код</span>
            </div>
          </div>
        </header>

        <section className="report-section">
          <h2>1. Анализ формы</h2>
          <div className="report-kpi-grid">
            <KpiCard
              label="Оценка готовности"
              value={readiness?.score != null ? `${readiness.score}/100` : '—'}
              hint={
                readiness?.level ? LEVEL_LABELS[readiness.level] : undefined
              }
            />
            <KpiCard
              label="Объём"
              value={
                summary ? `${shortKm(summary.totalKm)} км` : '—'
              }
              hint={
                summary
                  ? `за ${summary.days} дн. · ${fmtPct(
                      Math.round(summary.weeklyKm * 10) / 10
                    )} км/нед`
                  : undefined
              }
            />
            <KpiCard
              label="Пробежек / регулярность"
              value={
                summary
                  ? `${summary.runs} · ${fmtPct(summary.daysPerWeek)} дн/нед`
                  : '—'
              }
              hint={summary ? `активных дней: ${summary.daysWithTraining}` : undefined}
            />
            <KpiCard
              label="Длинная"
              value={
                summary?.longest ? km(summary.longest.distanceKm) : '—'
              }
              hint={
                summary?.longest
                  ? `${fmtDay(summary.longest.date)}`
                  : undefined
              }
            />
            <KpiCard
              label="Средний темп"
              value={summary?.avgPaceLabel ?? '—'}
              hint={
                summary?.avgHr != null
                  ? `средний пульс ${summary.avgHr} уд/мин`
                  : undefined
              }
            />
            <KpiCard
              label="Пульсовые ориентиры"
              value={
                summary?.zones?.hrMax != null
                  ? `HRmax ${summary.zones.hrMax}`
                  : '—'
              }
              hint={
                summary?.zones?.restingHr != null
                  ? `пульс покоя ${summary.zones.restingHr}`
                  : undefined
              }
            />
            <KpiCard
              label="Нагрузка"
              value={
                loadCurrent
                  ? `CTL ${Math.round(loadCurrent.ctl)} / ATL ${Math.round(
                      loadCurrent.atl
                    )}`
                  : '—'
              }
              hint={
                loadCurrent
                  ? `TSB ${Math.round(loadCurrent.tsb)} · ${
                      loadCurrent.status?.label ?? ''
                    }`
                  : undefined
              }
            />
            <KpiCard
              label="Сон за 7 дней"
              value={
                sleepWeek
                  ? fmtDurationMin(sleepWeek.avgDurationMin)
                  : '—'
              }
              hint={
                sleepWeek
                  ? [
                      sleepWeek.avgScore != null
                        ? `оценка ${Math.round(sleepWeek.avgScore)}`
                        : null,
                      sleepWeek.avgRestingHr != null
                        ? `пульс покоя ${Math.round(sleepWeek.avgRestingHr)}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || undefined
                  : 'нет данных сна'
              }
            />
            {formModel?.durability && (
              <KpiCard
                label="Выносливость"
                value={`CS ${formModel.durability.csMps.toFixed(2)} м/с`}
                hint={`D' ${Math.round(
                  formModel.durability.dPrimeM
                )} м · длинных ${formModel.durability.longRuns}`}
              />
            )}
          </div>

          <PlanActualWeeksChart weeks={weeks} />

          {(readiness?.verdict || advice.length > 0) && (
            <div className="report-block">
              <h3>Что показывает форма</h3>
              {readiness?.verdict && (
                <p className="report-verdict">{readiness.verdict}</p>
              )}
              {advice.length > 0 && (
                <ul className="report-list">
                  {advice.slice(0, 6).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {checks.length > 0 && (
            <div className="report-block">
              <h3>Достаточность данных для модели</h3>
              <div className="report-checks">
                {checks.map((check) => (
                  <div
                    className={`report-check${check.ok ? ' is-ok' : ''}`}
                    key={check.key}
                  >
                    <b>{check.ok ? '✓' : '•'}</b>
                    <span>
                      {check.label}: {check.have}/{check.need}
                    </span>
                    {check.hint && <small>{check.hint}</small>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {formModel &&
            (formModel.detrainingPct > 0 ||
              formModel.penaltyPct > 0 ||
              formModel.illnessActive) && (
              <p className="report-note">
                Поправки модели:{' '}
                {[
                  formModel.detrainingPct > 0
                    ? `детренированность ${fmtPct(formModel.detrainingPct)}%`
                    : null,
                  formModel.penaltyPct > 0
                    ? `штраф ${fmtPct(formModel.penaltyPct)}%`
                    : null,
                  formModel.illnessActive ? 'активна отметка о болезни' : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                .
              </p>
            )}
        </section>

        <section className="report-section report-page-break">
          <h2>2. План подготовки</h2>
          <div className="report-kpi-grid report-kpi-grid--compact">
            <KpiCard
              label="Недель до старта"
              value={`${plan?.weeksAvailable ?? weeks.length}`}
            />
            <KpiCard
              label="Пик объёма"
              value={plan ? `${plan.peakKm} км/нед` : '—'}
            />
            <KpiCard
              label="Пик длинной"
              value={plan ? `${plan.peakLongKm} км` : '—'}
            />
            <KpiCard
              label="Текущий объём"
              value={plan ? `${fmtPct(plan.currentWeeklyKm)} км/нед` : '—'}
            />
          </div>

          <RaceBlocks
            races={races}
            weeks={weeks}
            mainRaceId={mainRace?.id ?? null}
          />

          {warnings.length > 0 && (
            <div className="report-warnings">
              <b>На что обратить внимание</b>
              <ul>
                {warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          )}

          <h3>Недели плана</h3>
          <table className="report-table">
            <thead>
              <tr>
                <th>№</th>
                <th>Даты</th>
                <th>Фаза</th>
                <th>Объём</th>
                <th>Длинная</th>
                <th>Качество и старты</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => {
                const raceNames = (week.races ?? []).map(
                  (race) => `${race.name ?? 'Старт'} (${race.priority})`
                );
                const quality = week.quality
                  ? [week.quality, ...raceNames].join(' · ')
                  : raceNames.join(' · ');
                return (
                  <tr
                    key={`${week.week}-${week.startDate}`}
                    className={
                      week.isMainRace || week.phase === 'race'
                        ? 'is-race'
                        : week.week === weeks[currentIndex]?.week
                          ? 'is-current'
                          : undefined
                    }
                  >
                    <td>{week.week}</td>
                    <td>
                      {fmtShort(week.startDate)} — {fmtShort(week.endDate)}
                    </td>
                    <td>{PHASE_LABELS[week.phase] ?? week.phase}</td>
                    <td>{week.km} км</td>
                    <td>{week.longKm} км</td>
                    <td>{quality}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="report-all-days">
            <h3>План по дням: все недели</h3>
            <div className="report-upcoming-grid">
              {weeks.map((week) => {
                const sessions = weekSessions(week).sort(
                  (a, b) =>
                    DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day)
                );
                const isRace = week.isMainRace || week.phase === 'race';
                const isCurrent = week.week === weeks[currentIndex]?.week;
                return (
                  <div
                    className={`report-upcoming-week${
                      isRace ? ' is-race' : isCurrent ? ' is-current' : ''
                    }`}
                    key={`days-${week.week}-${week.startDate}`}
                  >
                    <div className="report-upcoming-head">
                      <b>Неделя {week.week}</b>
                      <span>
                        {fmtShort(week.startDate)} — {fmtShort(week.endDate)}
                      </span>
                    </div>
                    <div className="report-upcoming-meta">
                      {PHASE_LABELS[week.phase] ?? week.phase} · {week.km} км ·
                      длинная {week.longKm} км
                    </div>
                    <ul>
                      {sessions.map((session, index) => (
                        <li key={`${week.week}-${session.day}-${session.type}-${index}`}>
                          <b>{DAY_LABELS[session.day] ?? session.day}</b>
                          <span>
                            {session.km != null
                              ? `${shortKm(session.km)} км`
                              : ''}
                            {session.km != null && session.label ? ' · ' : ''}
                            {session.label ?? session.type}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="report-section report-page-break">
          <h2>3. Прогноз при выполнении плана</h2>
          <div className="report-forecast">
            <KpiCard
              label="Сейчас"
              value={predictedLabel}
              hint={`на ${km(mainRace.distanceKm)}`}
            />
            <div className="report-forecast-arrow">→</div>
            <KpiCard
              label="При выполнении плана"
              value={projectedLabel}
              hint={
                improvementPct != null
                  ? `быстрее на ${fmtDelta(improvementSec)} · ${fmtPct(
                      Math.abs(improvementPct)
                    )}%`
                  : 'с учётом планового объёма'
              }
            />
            <div className="report-forecast-arrow">→</div>
            <KpiCard
              label="Цель на старте"
              value={targetLabel}
              hint={mainRace.name ?? undefined}
            />
          </div>

          {plan?.curve && plan.curve.length > 1 && (
            <ProjectionChart
              curve={plan.curve}
              currentSec={readiness?.predictedSec ?? null}
            />
          )}

          {assumptions.length > 0 && (
            <div className="report-block">
              <h3>Что учтено в прогнозе</h3>
              <ul className="report-list">
                {assumptions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="report-block">
              <h3>Риски и ограничения</h3>
              <ul className="report-list report-list--warn">
                {warnings.map((item) => (
                  <li key={`risk-${item}`}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="report-note">
            Прогноз вероятностный и предполагает регулярное выполнение плана.
            {projectionVersion ? ` Версия проекции: ${projectionVersion}.` : ''}
          </p>
        </section>

        <section className="report-section report-invite-section">
          <div className="report-invite-grid">
            <div className="report-invite-card">
              <h3>Открыть в {brand}</h3>
              <div className="report-qr">
                {qrApp ? (
                  <img src={qrApp} alt="QR-код: открыть приложение" />
                ) : null}
              </div>
              <a href={APP_URL}>{APP_URL.replace('https://', '')}</a>
              <p>Наведи камеру телефона — приложение откроется сразу.</p>
            </div>
            {referral && (
              <div className="report-invite-card">
                <h3>Пригласить друга</h3>
                <div className="report-qr">
                  {qrRef ? (
                    <img src={qrRef} alt="QR-код: пригласить друга" />
                  ) : null}
                </div>
                <div className="report-ref-code">
                  Код приглашения: <b>{referral.code}</b>
                </div>
                <a href={referral.link}>{referral.link}</a>
                <p>
                  Друг отсканирует QR или введёт код при регистрации.
                  {referral.invitedCount > 0
                    ? ` Уже пришло по коду: ${referral.invitedCount}.`
                    : ''}
                </p>
              </div>
            )}
          </div>
          <footer className="report-footer">
            <span>
              {brand} · {APP_URL.replace('https://', '')}
            </span>
            <span>Сформировано {generatedLabel}</span>
          </footer>
        </section>
      </article>

      {pdfRender && buildPdfPages()}
    </div>
  );
}
