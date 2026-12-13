// src/components/Dashboard.tsx
//
// Дашборд главной: форма за период, ближайший старт и текущая неделя плана.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
} from '../api';
import AppIcon from './AppIcon';
import HrZonesCard from './HrZonesCard';
import { fmtSec, fmtShort, fmtTarget, km, todayIso } from '../lib/format';
import { getSummaryDays, saveSummaryDays } from '../lib/prefs';
import { learnPath } from '../lib/router';
import LogoSpinner from './LogoSpinner';
import {
  currentFullscreenElement,
  enterElementFullscreen,
  exitFullscreen,
  fullscreenSupported,
  onFullscreenChange,
} from '../lib/fullscreen';

const PERIODS = [90, 182, 365];

interface Props {
  onOpenPrepare: (raceId?: string) => void;
  onOpenPlan: () => void;
  onOpenNotes: () => void;
  onOpenRace: () => void;
  onOpenAccount: () => void;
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
  build: 'объём',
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

export default function Dashboard({
  onOpenPrepare,
  onOpenRace,
  onOpenPlan,
  onOpenNotes,
  onOpenAccount,
}: Props) {
  const [days, setDays] = useState(getSummaryDays);
  const [summary, setSummary] = useState<TrainingSummary | null>(null);
  const [planned, setPlanned] = useState<PlannedRace[]>([]);
  const [globalPlan, setGlobalPlan] = useState<GlobalPlan | null>(null);
  const [progression, setProgression] = useState<Progression | null>(null);
  const [load, setLoad] = useState<TrainingLoad | null>(null);
  const [sleep, setSleep] = useState<SleepSummary | null>(null);
  const [morning, setMorning] = useState<{
    checkin: MorningCheckin | null;
    readiness: MorningReadiness;
  } | null>(null);
  const [morningOpen, setMorningOpen] = useState(false);
  const [morningBusy, setMorningBusy] = useState(false);
  const [morningForm, setMorningForm] = useState({
    sleepQuality: 0,
    fatigue: 0,
    soreness: 0,
    mood: 0,
  });
  const [entryStats, setEntryStats] = useState<EntryStat[]>([]);
  const [entryTotal, setEntryTotal] = useState(0);
  const [latestEntry, setLatestEntry] = useState<{
    kind: string;
    title: string | null;
    occurred_at: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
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
  // Готовая сводка по периодам: при возврате показываем сразу, без ожидания.
  const summaryCache = useRef(new Map<number, TrainingSummary>());
  const toast = useRef<Toast>(null);
  const loadCardRef = useRef<HTMLElement | null>(null);
  const [loadFullscreen, setLoadFullscreen] = useState(false);
  const [loadZoom, setLoadZoom] = useState(1);
  const fsSupported = useMemo(() => fullscreenSupported(), []);

  const loadSummary = useCallback(async (period: number) => {
    const seq = ++requestSeq.current;
    const cached = summaryCache.current.get(period);
    if (cached) setSummary(cached);
    setLoading(true);
    setError(null);
    try {
      const sum = await api.trainingSummary(period);
      if (seq !== requestSeq.current) return;
      summaryCache.current.set(period, sum.summary);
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
  }, []);

  // Старты, общий план и записи от периода не зависят — грузим один раз.
  const loadMeta = useCallback(async () => {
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
    if (loadRes) setLoad(loadRes);
    if (sleepRes) setSleep(sleepRes);
    if (morningRes) setMorning(morningRes);
    if (progressionRes) {
      setProgression({
        current: progressionRes.current,
        next: progressionRes.next,
        levels: progressionRes.levels,
      });
    }
    if (races) setPlanned(races.items);
    if (plan) setGlobalPlan(plan.plan);
    if (stats) {
      setEntryStats(stats.items ?? []);
      setEntryTotal(stats.total ?? 0);
      setLatestEntry(stats.latest ?? null);
    }
  }, []);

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
      setMorning(res);
      setMorningOpen(false);
    } finally {
      setMorningBusy(false);
    }
  };

  const syncBody = async () => {
    setBodyBusy(true);
    setBodyError(null);
    try {
      await api.syncBodyFromZepp();
      await loadSummary(days);
      setBodyOpen(false);
    } catch {
      setBodyError('Zepp не ответил — попробуй позже.');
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
  useEffect(
    () =>
      onFullscreenChange(() => {
        const active = currentFullscreenElement() === loadCardRef.current;
        setLoadFullscreen(active);
        if (!active) setLoadZoom(1);
      }),
    []
  );

  const toggleLoadFullscreen = async () => {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (value: string) => Promise<void>;
      unlock?: () => void;
    };
    if (loadFullscreen) {
      try {
        orientation.unlock?.();
      } catch {
        /* не поддерживается */
      }
      await exitFullscreen();
      setLoadZoom(1);
    } else if (loadCardRef.current) {
      await enterElementFullscreen(loadCardRef.current);
      try {
        await orientation.lock?.('landscape');
      } catch {
        /* iOS и часть браузеров не умеют блокировать ориентацию */
      }
    }
    setLoadFullscreen(currentFullscreenElement() === loadCardRef.current);
  };

  const loadPath = (key: 'ctl' | 'atl', width: number, height: number) => {
    const points = load?.series ?? [];
    if (points.length === 0) return '';
    const pad = Math.max(3, height * 0.06);
    const usable = height - pad * 2;
    return points
      .map((point, index) => {
        const x = points.length > 1 ? (index / (points.length - 1)) * width : 0;
        const y = height - pad - (point[key] / loadMax) * usable;
        return `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`;
      })
      .join(' ');
  };

  const chartWidth = loadFullscreen ? 600 : 300;
  const chartHeight = loadFullscreen ? 240 : 70;
  const chartZoom = loadFullscreen ? loadZoom : 1;
  const chartViewWidth = chartWidth / chartZoom;
  const chartViewX = chartWidth - chartViewWidth;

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
      await loadSummary(days);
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
              else void loadSummary(days);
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
            <span className="dash-title">
              <AppIcon name="trending_up" size={18} /> Сводка за период
            </span>
            <div className="prep-period" title="Меняет только сводку, не оценку формы">
              <span className="dash-period-hint">окно</span>
              {PERIODS.map((period) => (
                <button
                  key={period}
                  type="button"
                  className={`prep-chip${days === period ? ' is-active' : ''}`}
                  onClick={() => setDays(period)}
                >
                  {period} дн.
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
        </article>

        {progression?.next && (
          <article className="dash-card dash-level">
            <div className="dash-head">
              <span className="dash-title">
                <AppIcon name="military_tech" size={18} /> Следующий уровень
              </span>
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
              <span className="dash-title">
                <AppIcon name="military_tech" size={18} /> Лестница уровней
              </span>
            </div>
            <div className="dash-level-note">
              Пройдены все уровни до 100 км.
            </div>
          </article>
        )}

        <article className="dash-card dash-next">
          <div className="dash-head">
            <span className="dash-title">
              <AppIcon name="flag" size={18} /> Ближайший старт
            </span>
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
              {nextRace.readiness?.projection && (
                <div className="dash-next-projection">
                  к старту {nextRace.readiness.projection.projectedLabel} · −
                  {nextRace.readiness.projection.improvementPct}%
                </div>
              )}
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
              <span>Планируемых стартов нет.</span>
              <Button size="small" text onClick={() => onOpenPrepare()}>
                Добавить старт
              </Button>
            </div>
          )}
        </article>

        <article className="dash-card dash-week">
          <div className="dash-head">
            <span className="dash-title">
              <AppIcon name="calendar_month" size={18} /> Текущая неделя
            </span>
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
              <span className="dash-title">
                <AppIcon name="wb_sunny" size={18} /> Оценка готовности
                <a
                  className="dash-info-chip"
                  href={learnPath('gotovnost-kak-schitaem')}
                  title="Как считается оценка готовности"
                  aria-label="Как считается оценка готовности"
                >
                  ?
                </a>
              </span>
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
                    <span>сон {morning.readiness.sleepScore}</span>
                  )}
                  {morning.readiness.tsbScore != null && (
                    <span>нагрузка {morning.readiness.tsbScore}</span>
                  )}
                  {morning.readiness.rhrDelta != null && (
                    <span>
                      пульс покоя{' '}
                      {morning.readiness.rhrDelta > 0 ? '+' : ''}
                      {fmtNum(morning.readiness.rhrDelta)}
                    </span>
                  )}
                </div>
                <Button size="small" text onClick={openMorning}>
                  {morning.readiness.hasCheckin ? 'Изменить' : 'Дополнить'}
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
              <span className="dash-title">
                <AppIcon name="monitoring" size={18} /> Метрики
              </span>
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
          <article className="dash-card dash-load" ref={loadCardRef}>
            <div className="dash-head">
              <span className="dash-title">
                <AppIcon name="battery_charging_full" size={18} /> Нагрузка и
                восстановление
              </span>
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
                <svg
                  className="dash-load-chart"
                  viewBox={`${chartViewX} 0 ${chartViewWidth} ${chartHeight}`}
                  preserveAspectRatio={
                    loadFullscreen ? 'xMidYMid meet' : 'none'
                  }
                  aria-label="Тренированность и усталость за 90 дней"
                >
                  <polyline
                    className="load-line is-ctl"
                    points={loadPath('ctl', chartWidth, chartHeight)}
                  />
                  <polyline
                    className="load-line is-atl"
                    points={loadPath('atl', chartWidth, chartHeight)}
                  />
                </svg>
                {loadFullscreen && (
                  <div className="dash-load-zoom">
                    <Button
                      size="small"
                      text
                      rounded
                      aria-label="Уменьшить масштаб графика"
                      onClick={() =>
                        setLoadZoom((value) => Math.max(1, value - 0.5))
                      }
                    >
                      <AppIcon name="remove" size={16} />
                    </Button>
                    <span>{loadZoom.toFixed(1)}×</span>
                    <Button
                      size="small"
                      text
                      rounded
                      aria-label="Увеличить масштаб графика"
                      onClick={() =>
                        setLoadZoom((value) => Math.min(3, value + 0.5))
                      }
                    >
                      <AppIcon name="add" size={16} />
                    </Button>
                  </div>
                )}
                {fsSupported && (
                  <Button
                    size="small"
                    text
                    rounded
                    className="dash-load-fs"
                    aria-label={
                      loadFullscreen
                        ? 'Выйти из полноэкранного графика'
                        : 'Открыть график на весь экран'
                    }
                    onClick={() => void toggleLoadFullscreen()}
                  >
                    <AppIcon
                      name={loadFullscreen ? 'fullscreen_exit' : 'fullscreen'}
                      size={18}
                    />
                  </Button>
                )}
              </div>
            )}
            <div className="dash-load-rotate">
              Поверните телефон горизонтально — график станет крупнее
            </div>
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
          </article>
        )}

        <article className="dash-card dash-notes">
          <div className="dash-head">
            <span className="dash-title">
              <AppIcon name="edit_note" size={18} /> Записи и заметки
            </span>
          </div>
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
              Последнее: <b>{latestEntry.title || kindLabel(latestEntry.kind)}</b>{' '}
              · {fmtShort(latestEntry.occurred_at)}
            </div>
          )}
          <Button size="small" text onClick={onOpenNotes}>
            Открыть
          </Button>
        </article>
      </div>

      {error && <div className="dash-error">{error}</div>}

      <Dialog
        visible={bodyOpen}
        onHide={() => setBodyOpen(false)}
        header="Замер тела"
        className="body-dialog"
        style={{ width: '360px', maxWidth: '92vw' }}
        modal
      >
        <div className="body-dialog-body">
          <div className="prep-hint">
            Можно добавить прошлую дату — например, 1 января, чтобы увидеть
            изменение за год.
          </div>
          <label className="body-field">
            <span>Дата</span>
            <InputText
              type="date"
              value={bodyDate}
              max={todayIso()}
              onChange={(event) => setBodyDate(event.target.value)}
            />
          </label>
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
              onClick={() => void syncBody()}
            >
              Из Zepp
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
        className="morning-dialog"
        style={{ width: '360px', maxWidth: '92vw' }}
        modal
      >
        <div className="morning-dialog-body">
          <div className="prep-hint">
            Оцени по шкале 1–5. Если не заполнишь — останется оценка по сну и
            пульсу.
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
