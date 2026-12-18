// src/components/Dashboard.tsx
//
// Дашборд главной: форма за период, ближайший старт и текущая неделя плана.

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { Toast } from 'primereact/toast';

import {
  api,
  type EntryStat,
  type GlobalPlan,
  type PlannedRace,
  type MorningCheckin,
  type MorningReadiness,
  type Progression,
  type SleepSummary,
  type TrainingLoad,
  type TrainingSummary,
  type TrainingLoadPoint,
} from '../api';
import AppIcon from './AppIcon';
import DateField from './DateField';
import HrZonesCard from './HrZonesCard';
import { fmtDay, fmtSec, fmtShort, fmtTarget, km, todayIso } from '../lib/format';
import { getSummaryDays, saveSummaryDays } from '../lib/prefs';
import { learnPath } from '../lib/router';
import LogoSpinner from './LogoSpinner';
import {
  enterElementFullscreen,
  exitFullscreen,
} from '../lib/fullscreen';

const PERIODS = [90, 182, 365];

// Кэш главной живёт в модуле, а не внутри компонента: при возврате с другого
// экрана данные показываются сразу, а свежесть обновляется в фоне.
const CACHE_FRESH_MS = 60_000;
const CACHE_MAX_AGE_MS = 30 * 60_000;

interface MorningState {
  checkin: MorningCheckin | null;
  readiness: MorningReadiness;
}

interface SummaryCacheEntry {
  at: number;
  summary: TrainingSummary;
}

interface MetaCacheEntry {
  at: number;
  planned: PlannedRace[];
  globalPlan: GlobalPlan | null;
  progression: Progression | null;
  load: TrainingLoad | null;
  sleep: SleepSummary | null;
  morning: MorningState | null;
  entryStats: EntryStat[];
  entryTotal: number;
  latestEntry: {
    kind: string;
    title: string | null;
    occurred_at: string;
  } | null;
}

const summaryCaches = new Map<string, Map<number, SummaryCacheEntry>>();
const metaCaches = new Map<string, MetaCacheEntry>();

function summaryCacheFor(userId: string): Map<number, SummaryCacheEntry> {
  let cache = summaryCaches.get(userId);
  if (!cache) {
    cache = new Map<number, SummaryCacheEntry>();
    summaryCaches.set(userId, cache);
  }
  return cache;
}

function getCachedSummary(
  userId: string,
  period: number
): SummaryCacheEntry | null {
  const entry = summaryCaches.get(userId)?.get(period);
  if (!entry || Date.now() - entry.at > CACHE_MAX_AGE_MS) return null;
  return entry;
}

function getCachedMeta(userId: string): MetaCacheEntry | null {
  const entry = metaCaches.get(userId);
  if (!entry || Date.now() - entry.at > CACHE_MAX_AGE_MS) return null;
  return entry;
}

function updateCachedMorning(userId: string, morning: MorningState): void {
  const current = metaCaches.get(userId);
  if (!current) return;
  metaCaches.set(userId, { ...current, at: Date.now(), morning });
}

interface Props {
  userId: string;
  onOpenPrepare: (raceId?: string) => void;
  onOpenPlan: () => void;
  onOpenNotes: () => void;
  onOpenRace: () => void;
  onOpenAccount: () => void;
  /** Открыть вкладку «Форма» в тренировках (если тариф позволяет). */
  onOpenFitness?: () => void;
  /** Открыть вкладку «Итоги» в тренировках (если тариф позволяет). */
  onOpenTotals?: () => void;
}

const KIND_FORMS: Record<string, [string, string, string]> = {
  note: ['заметка', 'заметки', 'заметок'],
  training: ['тренировка', 'тренировки', 'тренировок'],
  race: ['забег', 'забега', 'забегов'],
  idea: ['идея', 'идеи', 'идей'],
  health: ['здоровье', 'здоровья', 'здоровья'],
  nutrition: ['питание', 'питания', 'питания'],
  // старые значения — на случай старых записей
  mood: ['настроение', 'настроения', 'настроений'],
  task: ['задача', 'задачи', 'задач'],
  food: ['еда', 'еды', 'еды'],
};

function kindLabel(kind: string, count = 1): string {
  const forms = KIND_FORMS[kind] ?? [kind, kind, kind];
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return forms[1];
  }
  return forms[2];
}

const PHASE_LABELS: Record<string, string> = {
  base: 'база',
  build: 'развитие',
  peak: 'пик',
  taper: 'тейпер',
  race: 'старт',
};

/** ISO-номер недели для подписи под столбиком. */
function isoWeek(dateStr: string): number {
  const date = new Date(`${dateStr.slice(0, 10)}T00:00:00Z`);
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const firstDay = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDay + 3);
  return (
    1 +
    Math.round(
      (date.getTime() - firstThursday.getTime()) / (7 * 86400_000)
    )
  );
}

type WeekBar = TrainingSummary['weekly'][number] & { weekLabel: string };

function daysUntil(day: string): number {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400_000);
}

function fmtNum(value: number): string {
  return value.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
}

function trendText(value: number | null, unit = '%'): string {
  if (value == null) return '—';
  return `${value > 0 ? '+' : ''}${Math.round(value)}${unit}`;
}

function fmtMinutes(value: number | null): string {
  if (value == null) return '—';
  const h = Math.floor(value / 60);
  const m = value % 60;
  return h > 0 ? `${h} ч ${m} мин` : `${m} мин`;
}

function runsWord(value: number): string {
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return 'пробежка';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return 'пробежки';
  }
  return 'пробежек';
}

function trendClass(value: number | null): string {
  if (value == null || Math.abs(value) < 1) return '';
  return value > 0 ? 'is-up' : 'is-down';
}

function LoadChart({
  series,
  max,
  width,
  height,
  start = 0,
  span = 1,
  className,
  selected = null,
  onSelect,
}: {
  series: TrainingLoadPoint[];
  max: number;
  width: number;
  height: number;
  start?: number;
  span?: number;
  className?: string;
  selected?: number | null;
  onSelect?: (index: number) => void;
}) {
  const path = (key: 'ctl' | 'atl') => {
    if (series.length === 0) return '';
    const pad = Math.max(3, height * 0.06);
    const usable = height - pad * 2;
    return series
      .map((point, index) => {
        const x = series.length > 1 ? (index / (series.length - 1)) * width : 0;
        const y = height - pad - (point[key] / max) * usable;
        return `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`;
      })
      .join(' ');
  };
  const viewWidth = width * span;
  const viewX = width * start;
  return (
    <svg
      className={className}
      viewBox={`${viewX} 0 ${viewWidth} ${height}`}
      preserveAspectRatio="none"
      aria-label="Тренированность и усталость"
    >
      <polyline className="load-line is-ctl" points={path('ctl')} />
      <polyline className="load-line is-atl" points={path('atl')} />
      {onSelect &&
        series.map((point, index) => {
          const step = series.length > 1 ? width / (series.length - 1) : width;
          const x =
            series.length > 1 ? (index / (series.length - 1)) * width : 0;
          return (
            <rect
              key={`hit-${point.date}`}
              x={Math.max(0, x - step / 2)}
              y={0}
              width={step}
              height={height}
              fill="transparent"
              style={{ cursor: 'pointer' }}
              onClick={() => onSelect(index)}
            />
          );
        })}
      {selected != null && series[selected] && (
        <g pointerEvents="none">
          <line
            x1={
              series.length > 1
                ? (selected / (series.length - 1)) * width
                : 0
            }
            y1={0}
            x2={
              series.length > 1
                ? (selected / (series.length - 1)) * width
                : 0
            }
            y2={height}
            stroke="rgba(255,255,255,0.3)"
            strokeDasharray="3 3"
          />
          <circle
            cx={
              series.length > 1
                ? (selected / (series.length - 1)) * width
                : 0
            }
            cy={
              height -
              Math.max(3, height * 0.06) -
              (series[selected].ctl / max) * (height - Math.max(3, height * 0.06) * 2)
            }
            r={3}
            fill="#e8a838"
          />
          <circle
            cx={
              series.length > 1
                ? (selected / (series.length - 1)) * width
                : 0
            }
            cy={
              height -
              Math.max(3, height * 0.06) -
              (series[selected].atl / max) * (height - Math.max(3, height * 0.06) * 2)
            }
            r={3}
            fill="#6fb3ff"
          />
        </g>
      )}
    </svg>
  );
}

function LoadPanel({
  load,
  max,
  viewStart,
  viewSpan,
  selectedPoint,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onWheel,
  onZoom,
  onReset,
  onChartClick,
}: {
  load: TrainingLoad;
  max: number;
  viewStart: number;
  viewSpan: number;
  selectedPoint: number | null;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onWheel: (event: React.WheelEvent<HTMLDivElement>) => void;
  onZoom: (factor: number) => void;
  onReset: () => void;
  onChartClick: (event: ReactMouseEvent<HTMLDivElement>) => void;
}) {
  const point = selectedPoint != null ? load.series[selectedPoint] : null;
  return (
    <div className="load-dialog-body">
      <div className="dash-load-stats">
        <div>
          <b>{fmtNum(load.current?.ctl ?? 0)}</b>
          <span>Тренированность · 45 дн</span>
        </div>
        <div>
          <b>{fmtNum(load.current?.atl ?? 0)}</b>
          <span>Усталость · 12 дн</span>
        </div>
        <div>
          <b>{fmtNum(load.current?.tsb ?? 0)}</b>
          <span>Форма</span>
        </div>
      </div>
      <div
        className="load-dialog-chart"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        onClick={onChartClick}
      >
        <LoadChart
          series={load.series}
          max={max}
          width={600}
          height={260}
          start={viewStart}
          span={viewSpan}
          selected={selectedPoint}
          className="dash-load-chart"
        />
      <div
        className="load-dialog-tools"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
      >
        <Button
          size="small"
          text
          rounded
          aria-label="Уменьшить масштаб"
          onClick={() => onZoom(1.25)}
        >
          <AppIcon name="remove" size={16} />
        </Button>
        <span>{Math.round((1 / viewSpan) * 10) / 10}×</span>
        <Button
          size="small"
          text
          rounded
          aria-label="Увеличить масштаб"
          onClick={() => onZoom(0.8)}
        >
          <AppIcon name="add" size={16} />
        </Button>
        <Button
          size="small"
          text
          rounded
          aria-label="Сбросить масштаб"
          title="Сбросить масштаб"
          onClick={onReset}
        >
          <AppIcon name="restart_alt" size={16} />
        </Button>
      </div>
      </div>
      {point && (
        <div className="load-point">
          <b>{fmtDay(point.date)}</b>
          <span>
            Тренированность <b>{fmtNum(point.ctl)}</b>
          </span>
          <span>
            Усталость <b>{fmtNum(point.atl)}</b>
          </span>
          <span>
            Форма <b>{fmtNum(point.tsb)}</b>
          </span>
        </div>
      )}
      <div className="dash-load-legend">
        <span className="is-ctl">Тренированность</span>
        <span className="is-atl">Усталость</span>
        <span className="dash-load-days">90 дней</span>
      </div>
      <div className="account-hint">
        Щипок или колесо — масштаб, перетаскивание — сдвиг. Нажмите на
        день — показатели.
      </div>
    </div>
  );
}

export default function Dashboard({
  userId,
  onOpenPrepare,
  onOpenRace,
  onOpenPlan,
  onOpenNotes,
  onOpenAccount,
  onOpenFitness,
  onOpenTotals,
}: Props) {
  const [days, setDays] = useState(getSummaryDays);
  const initialSummary = getCachedSummary(userId, getSummaryDays());
  const initialMeta = getCachedMeta(userId);
  const [summary, setSummary] = useState<TrainingSummary | null>(
    initialSummary?.summary ?? null
  );
  const [planned, setPlanned] = useState<PlannedRace[]>(
    () => initialMeta?.planned ?? []
  );
  const [globalPlan, setGlobalPlan] = useState<GlobalPlan | null>(
    () => initialMeta?.globalPlan ?? null
  );
  const [progression, setProgression] = useState<Progression | null>(
    () => initialMeta?.progression ?? null
  );
  const [load, setLoad] = useState<TrainingLoad | null>(
    () => initialMeta?.load ?? null
  );
  const [sleep, setSleep] = useState<SleepSummary | null>(
    () => initialMeta?.sleep ?? null
  );
  const [morning, setMorning] = useState<MorningState | null>(
    () => initialMeta?.morning ?? null
  );
  const [morningOpen, setMorningOpen] = useState(false);
  const [morningBusy, setMorningBusy] = useState(false);
  const [morningForm, setMorningForm] = useState({
    sleepQuality: 0,
    fatigue: 0,
    soreness: 0,
    mood: 0,
  });
  const [entryStats, setEntryStats] = useState<EntryStat[]>(
    () => initialMeta?.entryStats ?? []
  );
  const [entryTotal, setEntryTotal] = useState(
    () => initialMeta?.entryTotal ?? 0
  );
  const [latestEntry, setLatestEntry] = useState<{
    kind: string;
    title: string | null;
    occurred_at: string;
  } | null>(() => initialMeta?.latestEntry ?? null);
  const [loading, setLoading] = useState(!initialSummary);
  const [error, setError] = useState<string | null>(null);
  // Ошибка про устройство: предлагаем не «Повторить», а открыть аккаунт.
  const [errorNeedsDevice, setErrorNeedsDevice] = useState(false);
  const [bodyOpen, setBodyOpen] = useState(false);
  const [bodyDate, setBodyDate] = useState(todayIso());
  const [bodyWeight, setBodyWeight] = useState('');
  const [bodyResting, setBodyResting] = useState('');
  const [bodyBusy, setBodyBusy] = useState(false);
  const [bodyError, setBodyError] = useState<string | null>(null);
  // Номер последнего запроса: ответы на старые периоды игнорируются.
  const requestSeq = useRef(0);
  const toast = useRef<Toast>(null);
  const [loadDialog, setLoadDialog] = useState(false);
  const [loadOverlay, setLoadOverlay] = useState(false);
  const [selectedPoint, setSelectedPoint] = useState<number | null>(null);
  const [viewStart, setViewStart] = useState(0);
  const [viewSpan, setViewSpan] = useState(1);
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

  const loadSummary = useCallback(
    async (period: number, force = false) => {
      const cache = summaryCacheFor(userId);
      const now = Date.now();
      const cached = getCachedSummary(userId, period);
      if (cached && !force && now - cached.at < CACHE_FRESH_MS) {
        setSummary(cached.summary);
        setError(null);
        setLoading(false);
        return;
      }
      const seq = ++requestSeq.current;
      if (cached) setSummary(cached.summary);
      setLoading(true);
      setError(null);
      try {
        const sum = await api.trainingSummary(period);
        if (seq !== requestSeq.current) return;
        cache.set(period, { at: Date.now(), summary: sum.summary });
        setSummary(sum.summary);
      } catch (err) {
        if (seq !== requestSeq.current) return;
        const code = (err as Error).message;
        const needsDevice =
          code === 'zepp_not_linked' ||
          code === 'zepp_not_configured' ||
          code === 'zepp_meta_incomplete';
        setErrorNeedsDevice(needsDevice);
        setError(
          needsDevice
            ? 'Подключи устройство в аккаунте — Zepp или Intervals.icu: появится форма и динамика.'
            : code === 'no_history'
              ? 'В устройстве пока нет пробежек за выбранный период.'
              : 'Не удалось загрузить сводку.'
        );
      } finally {
        if (seq === requestSeq.current) setLoading(false);
      }
    },
    [userId]
  );

  // Старты, общий план и записи от периода не зависят — грузим один раз
  // и кэшируем, чтобы при возврате на главную не ждать заново.
  const loadMeta = useCallback(async () => {
    const cached = getCachedMeta(userId);
    if (cached && Date.now() - cached.at < CACHE_FRESH_MS) {
      setLoad(cached.load);
      setSleep(cached.sleep);
      setMorning(cached.morning);
      setProgression(cached.progression);
      setPlanned(cached.planned);
      setGlobalPlan(cached.globalPlan);
      setEntryStats(cached.entryStats);
      setEntryTotal(cached.entryTotal);
      setLatestEntry(cached.latestEntry);
      return;
    }
    const [races, plan, stats, progressionRes, loadRes, sleepRes, morningRes] =
      await Promise.all([
        api.plannedRaces().catch(() => null),
        api.globalPlan().catch(() => null),
        api.entryStats().catch(() => null),
        api.trainingProgression().catch(() => null),
        api.trainingLoad(90).catch(() => null),
        api.trainingSleep(14).catch(() => null),
        api.trainingMorning().catch(() => null),
      ]);
    const previous = getCachedMeta(userId);
    const next: MetaCacheEntry = {
      at: Date.now(),
      planned: races ? races.items : (previous?.planned ?? []),
      globalPlan: plan ? plan.plan : (previous?.globalPlan ?? null),
      progression: progressionRes
        ? {
            current: progressionRes.current,
            next: progressionRes.next,
            levels: progressionRes.levels,
          }
        : (previous?.progression ?? null),
      load: loadRes ?? previous?.load ?? null,
      sleep: sleepRes ?? previous?.sleep ?? null,
      morning: morningRes
        ? { checkin: morningRes.checkin, readiness: morningRes.readiness }
        : (previous?.morning ?? null),
      entryStats: stats ? (stats.items ?? []) : (previous?.entryStats ?? []),
      entryTotal: stats ? (stats.total ?? 0) : (previous?.entryTotal ?? 0),
      latestEntry: stats ? (stats.latest ?? null) : (previous?.latestEntry ?? null),
    };
    metaCaches.set(userId, next);
    setLoad(next.load);
    setSleep(next.sleep);
    setMorning(next.morning);
    setProgression(next.progression);
    setPlanned(next.planned);
    setGlobalPlan(next.globalPlan);
    setEntryStats(next.entryStats);
    setEntryTotal(next.entryTotal);
    setLatestEntry(next.latestEntry);
  }, [userId]);

  useEffect(() => {
    saveSummaryDays(days);
    void loadSummary(days);
  }, [loadSummary, days]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  const upcoming = useMemo(() => {
    const today = todayIso();
    return planned
      .filter((race) => race.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [planned]);

  const nextRace = upcoming[0] ?? null;
  const currentWeek = useMemo(() => {
    if (!globalPlan) return null;
    const today = todayIso();
    return (
      globalPlan.weeks.find(
        (week) => today >= week.startDate && today <= week.endDate
      ) ??
      globalPlan.weeks[0] ??
      null
    );
  }, [globalPlan]);

  // Столбики объёма: для 90/182 дней — недели, для года — пары недель,
  // чтобы гистограмма менялась вместе с периодом и оставалась читаемой.
  const weekly = useMemo<WeekBar[]>(() => {
    const points = summary?.weekly ?? [];
    return points.map((point) => ({
      ...point,
      weekLabel: String(isoWeek(point.weekStart)),
    }));
  }, [summary]);

  const trend = summary?.trend ?? {
    volumePct: null,
    pacePct: null,
    weeklyKmRecent: 0,
    weeklyKmPrev: 0,
    runsRecent: 0,
    runsPrev: 0,
  };
  // База меньше половины текущего объёма: процент будет большим, но
  // говорить о «росте формы» по такой базе нечестно — подписываем.
  const smallBase =
    trend.weeklyKmPrev > 0 &&
    trend.weeklyKmPrev < trend.weeklyKmRecent * 0.5;
  const weeklyDelta = Math.round(
    (trend.weeklyKmRecent - trend.weeklyKmPrev) * 10
  ) / 10;
  const maxKm = Math.max(1, ...weekly.map((week) => week.km));

  const openMorning = () => {
    const existing = morning?.checkin;
    setMorningForm({
      sleepQuality: existing?.sleepQuality ?? 0,
      fatigue: existing?.fatigue ?? 0,
      soreness: existing?.soreness ?? 0,
      mood: existing?.mood ?? 0,
    });
    setMorningOpen(true);
  };

  const saveMorning = async () => {
    const { sleepQuality, fatigue, soreness, mood } = morningForm;
    if (!sleepQuality || !fatigue || !soreness || !mood) return;
    setMorningBusy(true);
    try {
      const res = await api.saveMorning({
        sleepQuality,
        fatigue,
        soreness,
        mood,
        note: null,
      });
      const nextMorning: MorningState = {
        checkin: res.checkin,
        readiness: res.readiness,
      };
      setMorning(nextMorning);
      updateCachedMorning(userId, nextMorning);
      setMorningOpen(false);
    } finally {
      setMorningBusy(false);
    }
  };

  const syncBody = async () => {
    setBodyBusy(true);
    setBodyError(null);
    try {
      const res = await api.syncBodyFromDevices();
      await loadSummary(days, true);
      if ((res.synced ?? 0) === 0) {
        setBodyError(
          'Подключённые устройства не передали вес или пульс покоя. Введи вручную или проверь устройство в аккаунте.'
        );
        return;
      }
      setBodyOpen(false);
    } catch {
      setBodyError(
        'Не удалось обновить данные из устройств. Проверь подключение в аккаунте и попробуй ещё раз.'
      );
    } finally {
      setBodyBusy(false);
    }
  };

  const showWeek = (week: WeekBar, isCurrent: boolean) => {
    toast.current?.show({
      severity: 'info',
      className: `week-toast${isCurrent ? ' is-current' : ''}`,
      summary: `Неделя ${week.weekLabel}${isCurrent ? ' · текущая' : ''}`,
      detail: [
        `${fmtNum(week.km)} км`,
        `${week.runs} ${runsWord(week.runs)}`,
        week.avgPaceSec != null
          ? `средний темп ${fmtSec(week.avgPaceSec)}`
          : null,
      ]
        .filter(Boolean)
        .join(' · '),
      life: 4000,
    });
  };

  const loadMax = Math.max(
    1,
    ...(load?.series ?? []).flatMap((point) => [point.ctl, point.atl])
  );
  useEffect(() => {
    if (!loadOverlay) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [loadOverlay]);

  const clamp = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(max, value));

  const lockLandscape = async () => {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (value: string) => Promise<void>;
      unlock?: () => void;
    };
    try {
      await orientation.lock?.('landscape');
    } catch {
      /* iOS и часть браузеров не умеют блокировать ориентацию */
    }
  };

  const openLoadView = (index?: number) => {
    setViewStart(0);
    setViewSpan(1);
    setSelectedPoint(
      index ?? ((load?.series.length ?? 0) - 1 || null)
    );
    chartPointers.current.clear();
    chartGesture.current = null;
    if (window.matchMedia('(max-width: 760px)').matches) {
      setLoadOverlay(true);
      window.setTimeout(async () => {
        if (!overlayRef.current) return;
        const entered = await enterElementFullscreen(overlayRef.current);
        if (entered) await lockLandscape();
      }, 60);
    } else {
      setLoadDialog(true);
    }
  };

  const closeLoadOverlay = async () => {
    const orientation = screen.orientation as ScreenOrientation & {
      unlock?: () => void;
    };
    try {
      orientation.unlock?.();
    } catch {
      /* не поддерживается */
    }
    await exitFullscreen();
    setLoadOverlay(false);
  };

  const chartClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (chartMoved.current) return;
    const series = load?.series ?? [];
    if (series.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const fraction = clamp(
      (event.clientX - rect.left) / rect.width,
      0,
      1
    );
    const world = viewStart + fraction * viewSpan;
    const index = Math.round(world * (series.length - 1));
    setSelectedPoint(clamp(index, 0, series.length - 1));
  };

  const zoomChart = (factor: number) => {
    setViewSpan((span) => {
      const next = clamp(span * factor, 0.25, 1);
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
      const center = ((a.x + b.x) / 2 - rect.left) / rect.width;
      chartGesture.current = {
        mode: 'pinch',
        startX: 0,
        startY: 0,
        startStart: viewStart,
        startSpan: viewSpan,
        startDistance: Math.max(1, distance),
        center: clamp(center, 0, 1),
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
        0.25,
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
      const next = clamp(span * factor, 0.25, 1);
      const world = viewStart + cursor * span;
      setViewStart(clamp(world - cursor * next, 0, 1 - next));
      return next;
    });
  };

  const saveBody = async () => {
    const weight = bodyWeight.trim()
      ? Number(bodyWeight.replace(',', '.'))
      : null;
    const resting = bodyResting.trim() ? Number(bodyResting) : null;
    if (weight == null && resting == null) {
      setBodyError('Укажи вес или ЧСС покоя.');
      return;
    }
    if (weight != null && (!Number.isFinite(weight) || weight < 20 || weight > 300)) {
      setBodyError('Вес должен быть от 20 до 300 кг.');
      return;
    }
    if (resting != null && (!Number.isInteger(resting) || resting < 25 || resting > 120)) {
      setBodyError('ЧСС покоя — целое число от 25 до 120.');
      return;
    }
    setBodyBusy(true);
    setBodyError(null);
    try {
      await api.addBodyMeasurement({
        date: bodyDate,
        weightKg: weight,
        restingHr: resting,
      });
      setBodyOpen(false);
      setBodyWeight('');
      setBodyResting('');
      await loadSummary(days, true);
    } catch {
      setBodyError('Не удалось сохранить замер.');
    } finally {
      setBodyBusy(false);
    }
  };

  if (loading && !summary) {
    return (
      <section className="dash">
        <div className="dash-card">
          <div className="dash-loading"><LogoSpinner />Загружаем форму…</div>
        </div>
      </section>
    );
  }

  if (error && !summary) {
    return (
      <section className="dash">
        <div className="dash-card dash-empty">
          <AppIcon name={errorNeedsDevice ? 'watch' : 'cloud_off'} size={28} />
          <span>{error}</span>
          <Button
            size="small"
            onClick={() => {
              if (errorNeedsDevice) onOpenAccount();
              else void loadSummary(days, true);
            }}
          >
            <AppIcon name={errorNeedsDevice ? 'link' : 'refresh'} size={16} />
            <span>{errorNeedsDevice ? 'Открыть аккаунт' : 'Повторить'}</span>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="dash">
      <div className="dash-grid">
        <article className="dash-card dash-form">
          <div className="dash-head">
            <h2 className="dash-title"><AppIcon name="trending_up" size={18} /> Сводка за период</h2>
            <div className="prep-period" title="Меняет только сводку, не оценку формы">
              {PERIODS.map((period) => (
                <button
                  key={period}
                  type="button"
                  className={`prep-chip${days === period ? ' is-active' : ''}`}
                  aria-label={`Период: ${period} дн.`}
                  title={`Период: ${period} дн.`}
                  onClick={() => setDays(period)}
                >
                  {period}
                </button>
              ))}
            </div>
          </div>

          {summary && (
            <>
              <div className="dash-stats">
                <div>
                  <b>{summary.runs}</b>
                  <span>пробежек</span>
                </div>
                <div>
                  <b>{summary.totalKm}</b>
                  <span>км</span>
                </div>
                <div>
                  <b>
                    {summary.longest
                      ? km(summary.longest.distanceKm)
                      : '—'}
                  </b>
                  <span>длинная</span>
                </div>
                <div>
                  <b>{summary.avgPaceLabel}</b>
                  <span>темп</span>
                </div>
              </div>

              <div className="dash-trend">
                <span>
                  Объём{' '}
                  <b className={trendClass(trend.volumePct)}>
                    {trendText(trend.volumePct)}
                  </b>
                </span>
                <span>
                  Темп{' '}
                  <b className={trendClass(trend.pacePct)}>
                    {trendText(trend.pacePct)}
                  </b>
                </span>
                <span className="dash-trend-note">
                  {fmtNum(trend.weeklyKmRecent)} против{' '}
                  {fmtNum(trend.weeklyKmPrev)} км/нед (
                  {weeklyDelta > 0 ? '+' : ''}
                  {fmtNum(weeklyDelta)}) · к прошлым {days} дням
                </span>
                {smallBase && (
                  <span className="dash-trend-base">
                    Было мало бега: {fmtNum(trend.weeklyKmPrev)} км/нед и{' '}
                    {trend.runsPrev} пробежек — процент считается от низкой
                    базы.
                  </span>
                )}
              </div>

              {weekly.length > 0 && (
                <div className="dash-bars" aria-label="Объём по неделям">
                  {weekly.map((week, index) => {
                    const isCurrent = index === weekly.length - 1;
                    const labelStep = weekly.length > 30 ? 4 : 1;
                    const showLabel =
                      index === 0 ||
                      index === weekly.length - 1 ||
                      isCurrent ||
                      index % labelStep === 0;
                    return (
                      <button
                        key={`${week.weekStart}-${index}`}
                        type="button"
                        className={`dash-bar-col${
                          isCurrent ? ' is-current' : ''
                        }`}
                        onClick={() => showWeek(week, isCurrent)}
                        aria-label={`Неделя ${week.weekLabel}: ${week.km} км`}
                      >
                        <span className="dash-bar-track">
                          <span
                            className="dash-bar"
                            style={{
                              height: `${Math.max(
                                2,
                                Math.round((week.km / maxKm) * 100)
                              )}%`,
                            }}
                            title={`нед. ${week.weekLabel}${
                              isCurrent ? ' (текущая)' : ''
                            }: ${week.km} км`}
                          />
                        </span>
                        <span className="dash-bar-week">
                          {showLabel ? week.weekLabel : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

            </>
          )}
          {onOpenTotals && (
            <div className="dash-open-row">
              <Button
                size="small"
                text
                className="dash-open-btn"
                aria-label="Открыть итоги"
                onClick={onOpenTotals}
              >
                <span>Открыть</span>
                <AppIcon name="chevron_right" size={16} />
              </Button>
            </div>
          )}
        </article>

        {progression?.next && (
          <article className="dash-card dash-level">
            <div className="dash-head">
              <h2 className="dash-title"><AppIcon name="military_tech" size={18} /> Следующий уровень</h2>
              <span className="dash-level-target">
                {progression.next.label}
              </span>
            </div>
            <div className="dash-level-bar">
              <span
                style={{
                  width: `${
                    (progression.next.readyCount / progression.next.total) * 100
                  }%`,
                }}
              />
            </div>
            <div className="dash-level-note">
              {progression.current
                ? `Сейчас: ${progression.current.label}`
                : 'Пока без уровня'}
              {' · '}осталось{' '}
              {progression.next.total - progression.next.readyCount} из{' '}
              {progression.next.total}
            </div>
            <ul className="dash-level-missing">
              {progression.next.criteria
                .filter((criterion) => !criterion.ok)
                .map((criterion) => (
                  <li key={criterion.key}>
                    <span>{criterion.label}</span>
                    <b>
                      {fmtNum(criterion.have)} / {fmtNum(criterion.need)}{' '}
                      {criterion.unit}
                    </b>
                  </li>
                ))}
            </ul>
          </article>
        )}

        {progression && !progression.next && (
          <article className="dash-card dash-level">
            <div className="dash-head">
              <h2 className="dash-title"><AppIcon name="military_tech" size={18} /> Лестница уровней</h2>
            </div>
            <div className="dash-level-note">
              Пройдены все уровни до 100 км.
            </div>
          </article>
        )}

        <article className="dash-card dash-next">
          <div className="dash-head">
            <h2 className="dash-title"><AppIcon name="flag" size={18} /> Ближайший старт</h2>
          </div>
          {nextRace ? (
            <>
              <div className="dash-next-name">
                {nextRace.name ?? 'Старт'}
              </div>
              <div className="dash-next-meta">
                {fmtShort(nextRace.date)} · {km(Number(nextRace.distance_km))}
                {nextRace.target_time_sec != null
                  ? ` · цель ${fmtTarget(nextRace.target_time_sec)}`
                  : ''}
              </div>
              <div className="dash-next-row">
                <span>
                  {daysUntil(nextRace.date) >= 0
                    ? `через ${daysUntil(nextRace.date)} дн.`
                    : 'прошёл'}
                </span>
                {nextRace.readiness ? (
                  <b>{nextRace.readiness.score}/100</b>
                ) : (
                  <span>оценка не рассчитана</span>
                )}
              </div>
              {nextRace.readiness?.projection && !nextRace.projection_stale && (
                <div className="dash-next-projection">
                  к старту {nextRace.readiness.projection.projectedLabel} · −
                  {nextRace.readiness.projection.improvementPct}%
                </div>
              )}
              {nextRace.projection_stale && (
                <div className="dash-next-projection is-stale">
                  проекция устарела — обновите в «Забегах»
                </div>
              )}
              <Button
                size="small"
                text
                onClick={() => onOpenPrepare(nextRace.id)}
              >
                Открыть
              </Button>
            </>
          ) : (
            <div className="dash-empty-inline">
              <span>Планируемых стартов нет.</span>
              <Button size="small" text onClick={() => onOpenPrepare()}>
                Добавить старт
              </Button>
            </div>
          )}
        </article>

        <article className="dash-card dash-week">
          <div className="dash-head">
            <h2 className="dash-title"><AppIcon name="calendar_month" size={18} /> Текущая неделя</h2>
          </div>
          {globalPlan && currentWeek ? (
            <>
              <div className="dash-week-name">
                {globalPlan.mainRace.name ?? 'Старт'} · {currentWeek.week}-я неделя
              </div>
              <div className="dash-week-note">
                Общий план по всем стартам; главный —{' '}
                {globalPlan.mainRace.name ?? 'старт'}.
              </div>
              <div className="dash-week-grid">
                <span>Фаза</span>
                <b>{PHASE_LABELS[currentWeek.phase] ?? currentWeek.phase}</b>
                <span>Объём</span>
                <b>{currentWeek.km} км</b>
                <span>Длинная</span>
                <b>{currentWeek.longKm} км</b>
                <span>Качество</span>
                <b>{currentWeek.quality}</b>
              </div>
              <Button
                size="small"
                text
                onClick={onOpenPlan}
              >
                Открыть
              </Button>
            </>
          ) : (
            <div className="dash-empty-inline">
              <span>Плана на текущую неделю пока нет.</span>
              <Button size="small" text onClick={() => onOpenPrepare()}>
                Построить план
              </Button>
            </div>
          )}
        </article>
        {morning && (
          <article className="dash-card dash-morning">
            <div className="dash-head">
              <h2 className="dash-title"><AppIcon name="wb_sunny" size={18} /> Оценка готовности
                <a
                  className="dash-info-chip"
                  href={learnPath('gotovnost-kak-schitaem')}
                  title="Как считается оценка готовности"
                  aria-label="Как считается оценка готовности"
                >
                  ?
                </a></h2>
              {morning.readiness.status && (
                <span
                  className={`load-status is-${morning.readiness.status.key}`}
                >
                  {morning.readiness.status.label}
                </span>
              )}
            </div>
            {morning.readiness.score != null ? (
              <div className="morning-body">
                <b className="morning-score">
                  {morning.readiness.score}
                </b>
                <div className="morning-notes">
                  <span>
                    {morning.readiness.hasCheckin
                      ? 'сон + пульс + нагрузка + субъективная оценка'
                      : 'только данные: сон, пульс и нагрузка'}
                  </span>
                  {morning.readiness.sleepScore != null && (
                    <span>
                      сон {morning.readiness.sleepScore} из 100
                    </span>
                  )}
                  {morning.readiness.tsbScore != null && (
                    <span>
                      нагрузка {morning.readiness.tsbScore} из 100
                    </span>
                  )}
                  {morning.readiness.rhrDelta != null && (
                    <span>
                      пульс покоя{' '}
                      {morning.readiness.rhrDelta > 0 ? '+' : ''}
                      {fmtNum(morning.readiness.rhrDelta)} к обычному
                    </span>
                  )}
                </div>
                <Button size="small" text onClick={openMorning}>
                  {morning.readiness.hasCheckin
                    ? 'Изменить самочувствие'
                    : 'Добавить самочувствие'}
                </Button>
              </div>
            ) : (
              <div className="morning-empty">
                <span>
                  Нет данных для оценки. Заполни 4 вопроса — это 10 секунд.
                </span>
                <Button size="small" onClick={openMorning}>
                  Заполнить
                </Button>
              </div>
            )}
          </article>
        )}

        {summary && (
          <article className="dash-card dash-metrics">
            <div className="dash-head">
              <h2 className="dash-title"><AppIcon name="monitoring" size={18} /> Метрики</h2>
              <div className="dash-head-actions">
                <span className="dash-period-hint">{days} дн.</span>
                <Button
                  size="small"
                  text
                  onClick={() => {
                    setBodyDate(todayIso());
                    setBodyError(null);
                    setBodyOpen(true);
                  }}
                >
                  <AppIcon name="add" size={16} />
                  Замер
                </Button>
              </div>
            </div>
            {summary.runs === 0 && (
              <div className="account-hint">
                Пробежек за {summary.days} дн. нет — выбери окно больше или
                подключи устройство в аккаунте.
              </div>
            )}
            <div className="dash-metrics-grid">
              {summary.avgPaceSec != null && (
                <div className="dash-metric">
                  <span className="dash-metric-label">Темп</span>
                  <b>
                    {fmtSec(summary.paceFastSec)} —{' '}
                    {fmtSec(summary.paceSlowSec)}
                  </b>
                  <span className="dash-metric-note">
                    средний {summary.avgPaceLabel}
                  </span>
                </div>
              )}
              {summary.avgHr != null && (
                <div className="dash-metric">
                  <span className="dash-metric-label">Пульс на бегу</span>
                  <b>{summary.avgHr}</b>
                  <span className="dash-metric-note">
                    средний
                    {summary.maxHr != null
                      ? ` · макс ${summary.maxHr} за ${summary.days} дн.`
                      : ''}
                  </span>
                  {summary.hrMax?.tanaka != null && (
                    <span
                      className="dash-metric-note"
                      title="HRmax за год — 99-й перцентиль максимального пульса за 12 месяцев (так модель считает зоны). Танака — 208 − 0,7 × возраст."
                    >
                      {summary.hrMax.observed != null
                        ? `HRmax за год ${summary.hrMax.observed} · Танака ${
                            summary.hrMax.tanaka
                          } (${
                            summary.hrMax.observed - summary.hrMax.tanaka >= 0
                              ? '+'
                              : ''
                          }${summary.hrMax.observed - summary.hrMax.tanaka})`
                        : `Танака ${summary.hrMax.tanaka}`}
                    </span>
                  )}
                </div>
              )}
              {summary.body?.weight && (
                <div className="dash-metric">
                  <span className="dash-metric-label">Вес</span>
                  <b>{fmtNum(summary.body.weight.latest)} кг</b>
                  <span className="dash-metric-note">
                    {summary.body.weight.year &&
                    summary.body.weight.year.points >= 2
                      ? `${
                          summary.body.weight.year.delta > 0 ? '+' : ''
                        }${fmtNum(
                          summary.body.weight.year.delta
                        )} кг с начала года · ${fmtNum(
                          summary.body.weight.year.start
                        )} → ${fmtNum(summary.body.weight.year.end)}`
                      : summary.body.weight.latestDate
                        ? `замер ${fmtShort(
                            summary.body.weight.latestDate
                          )}`
                        : 'из профиля'}
                  </span>
                </div>
              )}
              <div className="dash-metric">
                <span className="dash-metric-label">ЧСС покоя</span>
                {summary.body?.restingHr ? (
                  <b>{summary.body.restingHr.latest} уд/мин</b>
                ) : (
                  <b className="is-empty">—</b>
                )}
                <span className="dash-metric-note">
                  {summary.body?.restingHr
                    ? summary.body.restingHr.year &&
                      summary.body.restingHr.year.points >= 2
                      ? `${
                          summary.body.restingHr.year.delta > 0 ? '+' : ''
                        }${fmtNum(
                          summary.body.restingHr.year.delta
                        )} с начала года · ${fmtNum(
                          summary.body.restingHr.year.start
                        )} → ${fmtNum(summary.body.restingHr.year.end)}`
                      : summary.body.restingHr.latestDate
                        ? `замер ${fmtShort(
                            summary.body.restingHr.latestDate
                          )}`
                        : 'из профиля'
                    : 'добавь два замера: начало года и сегодня'}
                </span>
              </div>
            </div>
          </article>
        )}

        {summary && (summary.hrMax?.observed != null || summary.hrMax?.tanaka != null) && (
          <HrZonesCard
            manualHrMax={summary.zones?.manualHrMax ?? null}
            hrMax={summary.zones?.hrMax ?? null}
            hrMaxSource={summary.zones?.hrMaxSource ?? null}
            onOpenAccount={onOpenAccount}
            observedHrMax={
              summary.zones?.observedHrMax ??
              summary.hrMax?.observed ??
              null
            }
            tanakaHrMax={
              summary.zones?.tanakaHrMax ??
              summary.hrMax?.tanaka ??
              null
            }
            restingHr={
              summary.zones?.restingHr ??
              summary.body?.restingHr?.latest ??
              null
            }
            periodDays={summary.zones?.days ?? summary.days}
            periods={PERIODS}
            onPeriodChange={(period) => setDays(period)}
          />
        )}

        {load?.current && (
          <article className="dash-card dash-load">
            <div className="dash-head">
              <h2 className="dash-title"><AppIcon name="battery_charging_full" size={18} /> Нагрузка и
                восстановление</h2>
              <span
                className={`load-status is-${load.current.status.key}`}
              >
                {load.current.status.label}
              </span>
            </div>
            <div className="dash-load-stats">
              <div>
                <b>{fmtNum(load.current.ctl)}</b>
                <span>Тренированность · 45 дн</span>
              </div>
              <div>
                <b>{fmtNum(load.current.atl)}</b>
                <span>Усталость · 12 дн</span>
              </div>
              <div>
                <b>{fmtNum(load.current.tsb)}</b>
                <span>Форма</span>
              </div>
            </div>
            {load.series.length > 1 && (
              <div className="dash-load-chart-wrap">
                <LoadChart
                  series={load.series}
                  max={loadMax}
                  width={300}
                  height={70}
                  className="dash-load-chart"
                  onSelect={(index) => openLoadView(index)}
                />
                <Button
                  size="small"
                  text
                  rounded
                  className="dash-load-fs"
                  aria-label="Открыть график в большом окне"
                  onClick={() => openLoadView()}
                >
                  <AppIcon name="open_in_full" size={18} />
                </Button>
              </div>
            )}
            <div className="dash-load-legend">
              <span className="is-ctl">Тренированность</span>
              <span className="is-atl">Усталость</span>
              <span className="dash-load-days">90 дней</span>
            </div>
            {sleep?.available && (
              <div className="dash-sleep-row">
                <span>Сон · 7 дней</span>
                <b>{fmtMinutes(sleep.week.avgDurationMin)}</b>
                <span>оценка {sleep.week.avgScore ?? '—'}</span>
                <span>{sleep.nights} ночей</span>
              </div>
            )}
            {load.extras.available && (
              <div className="dash-load-extras">
                <span>
                  Рост недели{' '}
                  <b
                    className={
                      (load.extras.rampPct ?? 0) > 20
                        ? 'is-hot'
                        : (load.extras.rampPct ?? 0) < -20
                          ? 'is-cool'
                          : ''
                    }
                  >
                    {(load.extras.rampPct ?? 0) > 0 ? '+' : ''}
                    {fmtNum(load.extras.rampPct ?? 0)}%
                  </b>
                </span>
                <span>
                  Монотонность <b>{fmtNum(load.extras.monotony ?? 0)}</b>
                </span>
                <span>
                  Напряжение <b>{fmtNum(load.extras.strain ?? 0)}</b>
                </span>
              </div>
            )}
            {onOpenFitness && (
              <div className="dash-open-row">
                <Button
                  size="small"
                  text
                  className="dash-open-btn"
                  aria-label="Открыть нагрузку и восстановление"
                  onClick={onOpenFitness}
                >
                  <span>Открыть</span>
                  <AppIcon name="chevron_right" size={16} />
                </Button>
              </div>
            )}
          </article>
        )}

        {load?.current && (
          <Dialog
            visible={loadDialog}
            onHide={() => setLoadDialog(false)}
            header="Нагрузка и восстановление"
            className="load-dialog"
            style={{ width: 'min(1100px, 94vw)' }}
            modal
            maximizable
            dismissableMask
          >
            <LoadPanel
              load={load}
              max={loadMax}
              viewStart={viewStart}
              viewSpan={viewSpan}
              selectedPoint={selectedPoint}
              onPointerDown={chartPointerDown}
              onPointerMove={chartPointerMove}
              onPointerUp={chartPointerUp}
              onWheel={chartWheel}
              onZoom={zoomChart}
              onReset={() => {
                setViewStart(0);
                setViewSpan(1);
              }}
              onChartClick={chartClick}
            />
          </Dialog>
        )}

        {loadOverlay && load?.current && (
          <div className="load-overlay" ref={overlayRef}>
            <div className="load-overlay-head">
              <b>Нагрузка и восстановление</b>
              <Button
                size="small"
                text
                rounded
                aria-label="Закрыть полноэкранный график"
                onClick={() => void closeLoadOverlay()}
              >
                <AppIcon name="close" size={20} />
              </Button>
            </div>
            <div className="load-overlay-rotate">
              Поверните телефон горизонтально — график станет шире
            </div>
            <LoadPanel
              load={load}
              max={loadMax}
              viewStart={viewStart}
              viewSpan={viewSpan}
              selectedPoint={selectedPoint}
              onPointerDown={chartPointerDown}
              onPointerMove={chartPointerMove}
              onPointerUp={chartPointerUp}
              onWheel={chartWheel}
              onZoom={zoomChart}
              onReset={() => {
                setViewStart(0);
                setViewSpan(1);
              }}
              onChartClick={chartClick}
            />
          </div>
        )}

        <article className="dash-card dash-notes">
          <div className="dash-head">
            <h2 className="dash-title"><AppIcon name="edit_note" size={18} /> Записи и заметки</h2>
          </div>
          {entryTotal === 0 ? (
            <div className="dash-empty-inline dash-notes-empty">
              <span>
                Пока нет записей. Здесь появятся заметки, тренировки и разборы.
              </span>
              <Button size="small" text onClick={onOpenNotes}>
                Добавить запись
              </Button>
            </div>
          ) : (
            <>
              <div className="dash-note-stats">
                <span className="dash-note-total">
                  <b>{entryTotal}</b>
                  <span>всего</span>
                </span>
                {entryStats.map((stat) => (
                  <span className="dash-note-stat" key={stat.kind}>
                    <b>{stat.count}</b>
                    <span>{kindLabel(stat.kind, stat.count)}</span>
                  </span>
                ))}
              </div>
              {latestEntry && (
                <div className="dash-latest">
                  Последнее:{' '}
                  <b>{latestEntry.title || kindLabel(latestEntry.kind)}</b> ·{' '}
                  {fmtShort(latestEntry.occurred_at)}
                </div>
              )}
              <Button size="small" text onClick={onOpenNotes}>
                Открыть
              </Button>
            </>
          )}
        </article>
      </div>

      {error && <div className="dash-error">{error}</div>}

      <Dialog
        visible={bodyOpen}
        onHide={() => setBodyOpen(false)}
        header="Замер тела"
        className="body-dialog mobile-compact-dialog"
        style={{ width: '360px', maxWidth: '92vw' }}
        modal
      >
        <div className="body-dialog-body">
          <div className="prep-hint">
            Можно добавить прошлую дату — например, 1 января, чтобы увидеть
            изменение за год.
          </div>
          <div className="body-field">
            <span>Дата</span>
            <DateField
              value={bodyDate}
              max={todayIso()}
              ariaLabel="Дата замера"
              onChange={setBodyDate}
            />
          </div>
          <label className="body-field">
            <span>Вес, кг</span>
            <InputText
              value={bodyWeight}
              inputMode="decimal"
              placeholder="79.7"
              onChange={(event) => setBodyWeight(event.target.value)}
            />
          </label>
          <label className="body-field">
            <span>ЧСС покоя</span>
            <InputText
              value={bodyResting}
              inputMode="numeric"
              placeholder="52"
              onChange={(event) => setBodyResting(event.target.value)}
            />
          </label>
          {bodyError && <div className="prep-error">{bodyError}</div>}
          <div className="body-dialog-actions">
            <Button
              size="small"
              text
              disabled={bodyBusy}
              title="Вес и пульс покоя из подключённых устройств — если провайдер их передаёт"
              onClick={() => void syncBody()}
            >
              Из устройств
            </Button>
            <Button
              size="small"
              disabled={bodyBusy}
              onClick={() => void saveBody()}
            >
              {bodyBusy ? 'Сохраняем…' : 'Сохранить'}
            </Button>
            <Button
              size="small"
              text
              onClick={() => setBodyOpen(false)}
            >
              Отмена
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        visible={morningOpen}
        onHide={() => setMorningOpen(false)}
        header="Оценка готовности"
        className="morning-dialog mobile-compact-dialog"
        style={{ width: '360px', maxWidth: '92vw' }}
        modal
      >
        <div className="morning-dialog-body">
          <div className="prep-hint">
            Оцени по шкале 1–5. Если не заполнишь — останется оценка по сну,
            пульсу и нагрузке.
          </div>
          {[
            {
              key: 'sleepQuality' as const,
              label: 'Сон',
              hint: '1 плохо — 5 отлично',
            },
            {
              key: 'fatigue' as const,
              label: 'Усталость',
              hint: '1 свежий — 5 разбит',
            },
            {
              key: 'soreness' as const,
              label: 'Мышцы',
              hint: '1 без боли — 5 болят',
            },
            {
              key: 'mood' as const,
              label: 'Настроение',
              hint: '1 плохо — 5 отлично',
            },
          ].map((item) => (
            <div className="morning-field" key={item.key}>
              <div>
                <b>{item.label}</b>
                <span>{item.hint}</span>
              </div>
              <div className="morning-chips">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={
                      morningForm[item.key] === value ? 'is-on' : undefined
                    }
                    onClick={() =>
                      setMorningForm((prev) => ({
                        ...prev,
                        [item.key]: value,
                      }))
                    }
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="morning-dialog-actions">
            <Button
              size="small"
              disabled={
                morningBusy ||
                !morningForm.sleepQuality ||
                !morningForm.fatigue ||
                !morningForm.soreness ||
                !morningForm.mood
              }
              onClick={() => void saveMorning()}
            >
              {morningBusy ? 'Сохраняем…' : 'Сохранить'}
            </Button>
            <Button
              size="small"
              text
              onClick={() => setMorningOpen(false)}
            >
              Отмена
            </Button>
          </div>
        </div>
      </Dialog>

      <Toast ref={toast} position="bottom-center" />
    </section>
  );
}
