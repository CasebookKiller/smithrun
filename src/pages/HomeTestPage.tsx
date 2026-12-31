// src/pages/HomeTestPage.tsx
//
// Главная: показывает «Сегодня», тренировку из плана, последнюю пробежку
// с RPE-действием, готовность, ближайший старт, форму, сводку;
// второстепенное — в сворачиваемом блоке. Старая версия — `#/home-v1`.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';

import {
  api,
  type DayKey,
  type EntryStat,
  type GlobalPlan,
  type GlobalPlanWeek,
  type MorningCheckin,
  type MorningReadiness,
  type PendingRpeRun,
  type PlanSession,
  type PlanWeek,
  type PlannedRace,
  type SleepSummary,
  type TrainingLoad,
  type TrainingRun,
  type TrainingSummary,
  type User,
} from '../api';
import AppIcon from '../components/AppIcon';
import AnnouncementBell from '../components/AnnouncementBell';
import BrandLogo from '../components/BrandLogo';
import FitnessLoadChart from '../components/FitnessLoadChart';
import KnowledgeCard from '../components/KnowledgeCard';
import LogoSpinner from '../components/LogoSpinner';
import {
  PLAN_PHASE_COLORS,
  PLAN_PHASE_LABELS,
} from '../lib/phaseColors';
import {
  fmtDay,
  fmtSec,
  fmtShort,
  fmtTarget,
  km,
  shortKm,
  todayIso,
} from '../lib/format';

interface Props {
  user: User;
  brand: string;
  onOpenAccount: () => void;
  onOpenRace: () => void;
  onOpenPrepare: (raceId?: string) => void;
  onOpenTraining: () => void;
  onOpenRuns: () => void;
  onOpenRun: (trackId: string) => void;
  onOpenPlan: () => void;
  onOpenNotes: () => void;
  onOpenFitness?: () => void;
  onOpenTotals?: () => void;
}

const DAY_KEYS: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_LABELS: Record<DayKey, string> = {
  mon: 'Пн',
  tue: 'Вт',
  wed: 'Ср',
  thu: 'Чт',
  fri: 'Пт',
  sat: 'Сб',
  sun: 'Вс',
};
const TYPE_LABELS: Record<string, string> = {
  long: 'Длинная',
  quality: 'Качественная',
  easy: 'Лёгкая',
  strength: 'Силовые',
  race: 'Старт',
};
const EFFORT_LABELS: Record<string, string> = {
  easy: 'лёгкая',
  recovery: 'восстановительная',
  tempo: 'темповая',
  intervals: 'интервалы',
  long: 'длинная',
  race: 'забег',
};

const SESSION_ICONS: Record<string, string> = {
  long: 'route',
  quality: 'bolt',
  easy: 'directions_run',
  strength: 'fitness_center',
  race: 'emoji_events',
};

const DAYS_KEY = 'smithrun_home_test_days';

function fmtNum(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',');
}

function signed(value: number, digits = 1): string {
  const text = Math.abs(value).toFixed(digits).replace('.', ',');
  if (Math.abs(value) < 0.05) return '0';
  return `${value > 0 ? '+' : '−'}${text}`;
}

function fmtMinutes(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const total = Math.round(value);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h} ч ${String(m).padStart(2, '0')} мин` : `${m} мин`;
}

function trendText(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${value > 0 ? '+' : ''}${value.toFixed(1).replace('.', ',')}%`;
}

function trendClass(value: number | null): string {
  if (value == null || Math.abs(value) < 1) return '';
  return value > 0 ? 'is-up' : 'is-down';
}

function tsbColor(tsb: number): string {
  if (tsb >= 10) return '#7bd88f';
  if (tsb >= -10) return '#a9b0c0';
  if (tsb >= -25) return '#f1c675';
  return '#ff8a8a';
}

function dayKeyFor(date: Date): DayKey {
  const weekday = date.getDay();
  return weekday === 0 ? 'sun' : DAY_KEYS[weekday - 1];
}

function addDaysIso(iso: string, offset: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function daysUntil(day: string): number {
  const today = new Date(`${todayIso()}T00:00:00Z`).getTime();
  const target = new Date(`${day.slice(0, 10)}T00:00:00Z`).getTime();
  return Math.round((target - today) / 86_400_000);
}

function sessionsForDay(
  week: PlanWeek,
  dayKey: DayKey,
  dateIso: string
): PlanSession[] {
  if (week.sessions && week.sessions.length > 0) {
    return week.sessions.filter((session) => session.day === dayKey);
  }
  const out: PlanSession[] = [];
  const races = (week as GlobalPlanWeek).races ?? [];
  const race = races.find((item) => item.date === dateIso);
  if (race) {
    out.push({
      day: dayKey,
      type: 'race',
      km: race.distanceKm,
      label: race.name ?? 'Старт',
    });
    return out;
  }
  if (week.longDay === dayKey && week.longKm > 0) {
    out.push({
      day: dayKey,
      type: 'long',
      km: week.longKm,
      label: 'Длинная',
    });
  }
  const qualities = week.qualitySessions?.filter(
    (item) => item.day === dayKey
  );
  if (qualities && qualities.length > 0) {
    for (const item of qualities) {
      out.push({
        day: dayKey,
        type: 'quality',
        km: null,
        label: item.label,
      });
    }
  } else if (week.qualityDay === dayKey && week.quality) {
    out.push({
      day: dayKey,
      type: 'quality',
      km: null,
      label: week.quality,
    });
  }
  if (out.length === 0 && (week.strengthDays ?? []).includes(dayKey)) {
    out.push({ day: dayKey, type: 'strength', km: null, label: 'Силовые' });
  }
  return out;
}

function summaryErrorText(raw: string): { text: string; needsDevice: boolean } {
  const needsDevice =
    raw === 'zepp_not_linked' ||
    raw === 'zepp_not_configured' ||
    raw === 'zepp_meta_incomplete';
  if (needsDevice) {
    return {
      text: 'Подключите устройство или импортируйте историю — появится сводка и форма.',
      needsDevice: true,
    };
  }
  if (raw === 'no_history') {
    return { text: 'Пока нет пробежек за выбранный период.', needsDevice: false };
  }
  return {
    text: 'Не удалось загрузить сводку. Попробуйте ещё раз.',
    needsDevice: false,
  };
}

export default function HomeTestPage({
  user,
  brand,
  onOpenAccount,
  onOpenRace,
  onOpenPrepare,
  onOpenTraining,
  onOpenRuns,
  onOpenRun,
  onOpenPlan,
  onOpenNotes,
  onOpenFitness,
  onOpenTotals,
}: Props) {
  const [days, setDays] = useState<number>(() => {
    try {
      const stored = Number(localStorage.getItem(DAYS_KEY));
      return [90, 180, 365].includes(stored) ? stored : 90;
    } catch {
      return 90;
    }
  });
  const [summary, setSummary] = useState<TrainingSummary | null>(null);
  const [recentFromSummary, setRecentFromSummary] = useState<TrainingRun[]>(
    []
  );
  const [recentFallback, setRecentFallback] = useState<TrainingRun[]>([]);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [summaryRetry, setSummaryRetry] = useState(0);
  const summarySeq = useRef(0);

  const [planned, setPlanned] = useState<PlannedRace[]>([]);
  const [globalPlan, setGlobalPlan] = useState<GlobalPlan | null>(null);
  const [morning, setMorning] = useState<{
    checkin: MorningCheckin | null;
    readiness: MorningReadiness;
  } | null>(null);
  const [load, setLoad] = useState<TrainingLoad | null>(null);
  const [sleep, setSleep] = useState<SleepSummary | null>(null);
  const [entryStats, setEntryStats] = useState<{
    items: EntryStat[];
    total: number;
    latest: {
      id: string;
      kind: string;
      title: string | null;
      occurred_at: string;
    } | null;
  }>({ items: [], total: 0, latest: null });
  const [pendingRpe, setPendingRpe] = useState<PendingRpeRun[]>([]);
  const [rpeBusy, setRpeBusy] = useState(false);
  const [rpeError, setRpeError] = useState<string | null>(null);
  const [rpeDismissed, setRpeDismissed] = useState(false);
  const [feedbackMap, setFeedbackMap] = useState<
    Record<string, { rating: number | null; note: string | null }>
  >({});
  const [runAction, setRunAction] = useState<'rpe' | 'note' | null>(null);
  const [runFeedbackBusy, setRunFeedbackBusy] = useState(false);
  const [runFeedbackError, setRunFeedbackError] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => {
    const jsDay = new Date().getDay();
    return jsDay === 0 ? 'sun' : DAY_KEYS[jsDay - 1];
  });

  const [morningOpen, setMorningOpen] = useState(false);
  const [morningBusy, setMorningBusy] = useState(false);
  const [morningForm, setMorningForm] = useState({
    sleepQuality: 0,
    fatigue: 0,
    soreness: 0,
    mood: 0,
  });

  useEffect(() => {
    try {
      localStorage.setItem(DAYS_KEY, String(days));
    } catch {
      /* приватный режим */
    }
  }, [days]);

  useEffect(() => {
    let alive = true;
    const seq = ++summarySeq.current;
    setSummaryLoading(true);
    setSummaryError(null);
    api
      .trainingSummary(days)
      .then((res) => {
        if (!alive || seq !== summarySeq.current) return;
        setSummary(res.summary);
        setRecentFromSummary(res.recent ?? []);
      })
      .catch((err) => {
        if (!alive || seq !== summarySeq.current) return;
        setSummaryError(
          (err as { message?: string })?.message ?? 'summary_failed'
        );
        setSummary(null);
      })
      .finally(() => {
        if (alive && seq === summarySeq.current) setSummaryLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [days, summaryRetry]);

  useEffect(() => {
    let alive = true;
    void Promise.allSettled([
      api.plannedRaces(),
      api.globalPlan(),
      api.trainingMorning(),
      api.trainingLoad(90),
      api.trainingSleep(14),
      api.entryStats(),
      api.trainingRpePending(),
      api.trainingRuns({ limit: 5 }),
      api.trainingFeedback(),
    ]).then((results) => {
      if (!alive) return;
      const [races, plan, morningRes, loadRes, sleepRes, stats, rpe, runs, feedback] =
        results;
      if (races.status === 'fulfilled') setPlanned(races.value.items);
      if (plan.status === 'fulfilled') setGlobalPlan(plan.value.plan);
      if (morningRes.status === 'fulfilled') {
        setMorning({
          checkin: morningRes.value.checkin,
          readiness: morningRes.value.readiness,
        });
      }
      if (loadRes.status === 'fulfilled') setLoad(loadRes.value);
      if (sleepRes.status === 'fulfilled') setSleep(sleepRes.value);
      if (stats.status === 'fulfilled') {
        setEntryStats({
          items: stats.value.items ?? [],
          total: stats.value.total ?? 0,
          latest: stats.value.latest ?? null,
        });
      }
      if (rpe.status === 'fulfilled') setPendingRpe(rpe.value.items);
      if (runs.status === 'fulfilled') setRecentFallback(runs.value.items);
      if (feedback.status === 'fulfilled') {
        const map: Record<string, { rating: number | null; note: string | null }> =
          {};
        for (const item of feedback.value.items) {
          map[item.externalId] = {
            rating: item.rating,
            note: item.note,
          };
        }
        setFeedbackMap(map);
      }
    });
    return () => {
      alive = false;
    };
  }, [user.id]);

  const today = todayIso();
  const lastRun = useMemo(() => {
    const all = [...recentFromSummary, ...recentFallback];
    if (all.length === 0) return null;
    return [...all].sort((a, b) =>
      (b.startTime || b.date).localeCompare(a.startTime || a.date)
    )[0];
  }, [recentFromSummary, recentFallback]);

  const nextRace = useMemo(() => {
    return (
      [...planned]
        .filter((race) => race.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
    );
  }, [planned, today]);

  const currentWeek = useMemo(() => {
    if (!globalPlan) return null;
    return (
      globalPlan.weeks.find(
        (week) => today >= week.startDate && today <= week.endDate
      ) ?? null
    );
  }, [globalPlan, today]);

  const weekDays = useMemo(() => {
    if (!currentWeek) return [];
    return DAY_KEYS.map((key, index) => {
      const date = addDaysIso(currentWeek.startDate, index);
      const sessions = sessionsForDay(currentWeek, key, date);
      const done =
        sessions.length > 0 && sessions.every((item) => item.status === 'done');
      const missed =
        sessions.length > 0 &&
        sessions.every((item) => item.status === 'missed');
      return {
        key,
        date,
        sessions,
        done,
        missed,
        isToday: date === today,
        isPast: date < today,
      };
    });
  }, [currentWeek, today]);

  const todayDay = weekDays.find((day) => day.isToday) ?? null;
  const selectedDay =
    weekDays.find((day) => day.key === selectedDayKey) ?? todayDay;
  const selectedSessions = selectedDay?.sessions ?? [];
  const selectedIsToday = selectedDay?.isToday === true;
  const nextWorkoutDay =
    weekDays.find((day) => day.date > today && day.sessions.length > 0) ??
    null;

  const plannedWeekKm = currentWeek?.km ?? 0;
  const actualWeekKm = useMemo(() => {
    if (!currentWeek?.sessions) return 0;
    return currentWeek.sessions.reduce(
      (sum, session) =>
        sum + (session.status === 'done' ? session.actualKm ?? session.km ?? 0 : 0),
      0
    );
  }, [currentWeek]);
  const weekPct = plannedWeekKm > 0
    ? Math.min(100, Math.round((actualWeekKm / plannedWeekKm) * 100))
    : 0;

  const readiness = morning?.readiness ?? null;
  const score = readiness?.score ?? null;
  const readinessStatus = readiness?.status ?? null;
  const readinessTone =
    score == null ? '#8b93a7' : score >= 75 ? '#7fe0a8' : score >= 50 ? '#f1c675' : '#ff8b8b';

  const readinessComponents = readiness
    ? [
        {
          label: 'Сон',
          score: readiness.sleepScore,
          note:
            readiness.sleepDurationMin != null
              ? fmtMinutes(readiness.sleepDurationMin)
              : 'нет данных',
        },
        {
          label: 'Пульс покоя',
          score: readiness.rhrScore,
          note:
            readiness.rhrDelta != null
              ? `${readiness.rhrDelta > 0 ? '+' : ''}${fmtNum(
                  readiness.rhrDelta
                )} к обычному`
              : 'нет данных',
        },
        {
          label: 'Нагрузка',
          score: readiness.tsbScore,
          note: readiness.tsb != null ? `TSB ${fmtNum(readiness.tsb)}` : 'нет данных',
        },
        {
          label: 'Самочувствие',
          score: readiness.subjectiveScore,
          note: readiness.hasCheckin ? 'чек-ин заполнен' : 'не заполнено',
        },
      ]
    : [];

  const summaryTrend = summary?.trend ?? {
    volumePct: null,
    pacePct: null,
    weeklyKmRecent: 0,
    weeklyKmPrev: 0,
    runsRecent: 0,
    runsPrev: 0,
  };
  const weekly = summary?.weekly ?? [];
  const maxWeekKm = Math.max(1, ...weekly.map((week) => week.km));
  const summaryFailure = summaryError ? summaryErrorText(summaryError) : null;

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

  const saveMorning = useCallback(async () => {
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
      setMorning({ checkin: res.checkin, readiness: res.readiness });
      setMorningOpen(false);
    } finally {
      setMorningBusy(false);
    }
  }, [morningForm]);

  const ratePending = async (value: number) => {
    const run = pendingRpe[0];
    if (!run || rpeBusy) return;
    setRpeBusy(true);
    setRpeError(null);
    try {
      await api.saveRunFeedback(run.trackId, {
        rating: value,
        runDate: run.date,
      });
      setFeedbackMap((prev) => ({
        ...prev,
        [run.trackId]: {
          rating: value,
          note: prev[run.trackId]?.note ?? null,
        },
      }));
      setPendingRpe((prev) => prev.filter((item) => item.trackId !== run.trackId));
    } catch {
      setRpeError('Не удалось сохранить оценку. Попробуйте ещё раз.');
    } finally {
      setRpeBusy(false);
    }
  };

  const lastFeedback = lastRun ? feedbackMap[lastRun.trackId] : undefined;
  const lastRating = lastFeedback?.rating ?? null;
  const lastNote = lastFeedback?.note ?? null;

  const rateLastRun = async (value: number) => {
    if (!lastRun || runFeedbackBusy) return;
    setRunFeedbackBusy(true);
    setRunFeedbackError(null);
    const existingNote = feedbackMap[lastRun.trackId]?.note ?? null;
    try {
      await api.saveRunFeedback(lastRun.trackId, {
        rating: value,
        runDate: lastRun.date,
        note: existingNote,
      });
      setFeedbackMap((prev) => ({
        ...prev,
        [lastRun.trackId]: { rating: value, note: existingNote },
      }));
      setPendingRpe((prev) =>
        prev.filter((item) => item.trackId !== lastRun.trackId)
      );
    } catch {
      setRunFeedbackError('Не удалось сохранить RPE. Попробуйте ещё раз.');
    } finally {
      setRunFeedbackBusy(false);
    }
  };

  const saveLastRunNote = async (clear = false) => {
    if (!lastRun || runFeedbackBusy) return;
    const text = clear ? '' : noteDraft.trim();
    const existingRating = feedbackMap[lastRun.trackId]?.rating ?? null;
    setRunFeedbackBusy(true);
    setRunFeedbackError(null);
    try {
      await api.saveRunFeedback(lastRun.trackId, {
        rating: existingRating,
        runDate: lastRun.date,
        note: text || null,
      });
      setFeedbackMap((prev) => ({
        ...prev,
        [lastRun.trackId]: {
          rating: existingRating,
          note: text || null,
        },
      }));
      setRunAction(null);
    } catch {
      setRunFeedbackError('Не удалось сохранить заметку. Попробуйте ещё раз.');
    } finally {
      setRunFeedbackBusy(false);
    }
  };

  const todayLabel = new Date().toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const pendingRun = pendingRpe[0] ?? null;
  const showRpeAction = pendingRun != null && !rpeDismissed;
  const bodyWeight = summary?.body?.weight ?? null;
  const bodyResting = summary?.body?.restingHr ?? null;

  return (
    <div className="timeline ht-page">
      <h1 className="sr-only">Главная — тестовая версия</h1>
      <header className="timeline-header">
        <div className="brand">
          <BrandLogo label={brand} compact />
        </div>
        <div className="header-spacer" />
        <span className="header-user">
          {user.displayName ?? user.username ?? user.email}
        </span>
        <AnnouncementBell showBell={false} />
        <Button
          rounded
          text
          aria-label="Записи и заметки"
          title="Записи и заметки"
          className="header-nav-btn"
          onClick={onOpenNotes}
        >
          <AppIcon name="edit_note" size={20} />
          <span className="header-nav-label">Записи</span>
        </Button>
        <Button
          rounded
          text
          aria-label="Тренировки и план"
          title="Тренировки и план"
          className="header-nav-btn"
          onClick={onOpenTraining}
        >
          <AppIcon name="sprint" size={20} />
          <span className="header-nav-label">Тренировки</span>
        </Button>
        <Button
          rounded
          text
          aria-label="Забеги: старты и результаты"
          title="Забеги: старты и результаты"
          className="header-nav-btn"
          onClick={() => onOpenPrepare()}
        >
          <AppIcon name="emoji_events" size={20} />
          <span className="header-nav-label">Забеги</span>
        </Button>
        <Button
          rounded
          text
          aria-label="Штурман"
          title="Штурман"
          className="header-nav-btn"
          onClick={onOpenRace}
        >
          <AppIcon name="explore" size={20} />
          <span className="header-nav-label">Штурман</span>
        </Button>
        <Button
          rounded
          text
          aria-label="Аккаунт и устройства"
          title="Аккаунт и устройства"
          className="header-nav-btn"
          onClick={onOpenAccount}
        >
          <AppIcon name="manage_accounts" size={20} />
          <span className="header-nav-label">Аккаунт</span>
        </Button>
      </header>

      <main className="timeline-main ht-main">
        <div className="ht-heading">
          <div>
            <div className="landing-kicker">Сегодня</div>
            <h2 className="ht-title">{todayLabel}</h2>
          </div>
          <button type="button" className="ht-heading-action" onClick={onOpenTraining}>
            <AppIcon name="sprint" size={17} />
            <span>К тренировкам</span>
          </button>
        </div>

        {showRpeAction && pendingRun && (
          <section className="ht-action" aria-label="Оценить пробежку">
            <div className="ht-action-icon">
              <AppIcon name="speed" size={22} />
            </div>
            <div className="ht-action-body">
              <b>Как прошла эта пробежка?</b>
              <span>
                {fmtShort(pendingRun.date)}
                {pendingRun.name ? ` · ${pendingRun.name}` : ''}
                {pendingRun.distanceKm != null
                  ? ` · ${km(pendingRun.distanceKm)}`
                  : ''}
                {pendingRun.paceSecPerKm != null
                  ? ` · ${fmtSec(pendingRun.paceSecPerKm)}/км`
                  : ''}
              </span>
              <div className="ht-action-scale" role="group" aria-label="Оценка RPE 1–10">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => (
                  <button
                    key={value}
                    type="button"
                    disabled={rpeBusy}
                    onClick={() => void ratePending(value)}
                    title={`RPE ${value}`}
                  >
                    {value}
                  </button>
                ))}
              </div>
              {rpeError && <span className="ht-error">{rpeError}</span>}
              {pendingRpe.length > 1 && (
                <span className="ht-soft">
                  Ещё без оценки: {pendingRpe.length - 1}
                </span>
              )}
            </div>
            <div className="ht-action-side">
              <span className="ht-soft">
                RPE помогает точнее оценивать форму и прогноз
              </span>
              <div className="ht-action-links">
                <button type="button" className="ht-link" onClick={onOpenRuns}>
                  Открыть пробежки
                </button>
                <button
                  type="button"
                  className="ht-link is-muted"
                  onClick={() => setRpeDismissed(true)}
                >
                  Позже
                </button>
              </div>
            </div>
          </section>
        )}

        <section className="ht-grid">
          {/* Сегодня + тренировка из плана */}
          <article className="ht-card ht-today">
            <div className="ht-card-head">
              <h2>
                <AppIcon name="today" size={18} /> Сегодня
              </h2>
              {currentWeek && (
                <span className="ht-soft">
                  {currentWeek.week}-я неделя ·{' '}
                  {PLAN_PHASE_LABELS[currentWeek.phase] ?? currentWeek.phase}
                </span>
              )}
            </div>

                <div className="ht-week-strip" aria-label="Тренировки недели">
                  {weekDays.map((day) => (
                    <button
                      type="button"
                      key={day.key}
                      aria-pressed={selectedDay?.key === day.key}
                      onClick={() => setSelectedDayKey(day.key)}
                      className={`ht-day${
                        day.isToday ? ' is-today' : ''
                      }${selectedDay?.key === day.key ? ' is-selected' : ''}${
                        day.done ? ' is-done' : ''
                      }${day.missed ? ' is-missed' : ''}${
                        day.sessions.length > 0 ? ' has-work' : ''
                      }`}
                      title={
                        day.sessions.length > 0
                          ? day.sessions
                              .map(
                                (item) =>
                                  `${TYPE_LABELS[item.type] ?? item.type}${
                                    item.km != null ? ` ${item.km} км` : ''
                                  }`
                              )
                              .join(', ')
                          : 'Отдых'
                      }
                    >
                      <span className="ht-day-name">
                        {DAY_LABELS[day.key]}
                      </span>
                      <span className="ht-day-mark">
                        {day.done ? (
                          <AppIcon name="check" size={13} />
                        ) : day.sessions.length > 0 ? (
                          <span
                            className={`ht-day-dot is-${day.sessions[0].type}`}
                            style={{
                              background:
                                day.sessions[0].type === 'race'
                                  ? '#d9534f'
                                  : day.sessions[0].type === 'quality'
                                    ? '#e8a838'
                                    : day.sessions[0].type === 'long'
                                      ? '#6b8e6b'
                                      : day.sessions[0].type === 'strength'
                                        ? '#8b6fa5'
                                        : '#4a6fa5',
                            }}
                          />
                        ) : (
                          <span className="ht-day-none" />
                        )}
                      </span>
                      <span className="ht-day-km">
                        {day.sessions[0]?.km != null
                          ? shortKm(Number(day.sessions[0].km))
                          : ''}
                      </span>
                    </button>
                  ))}
                </div>

            {selectedDay && (
              <div className="ht-selected-day">
                <span>
                  {selectedIsToday
                    ? `Сегодня, ${DAY_LABELS[selectedDay.key]} ${fmtShort(
                        selectedDay.date
                      )}`
                    : `План на ${DAY_LABELS[selectedDay.key]}, ${fmtShort(
                        selectedDay.date
                      )}`}
                </span>
                {!selectedIsToday && todayDay && (
                  <button
                    type="button"
                    className="ht-link"
                    onClick={() => setSelectedDayKey(todayDay.key)}
                  >
                    К текущему дню
                  </button>
                )}
              </div>
            )}

            {selectedSessions.length > 0 ? (
              <div className="ht-focus-list">
                {selectedSessions.map((session, index) => {
                  const typeLabel =
                    TYPE_LABELS[session.type] ?? session.type;
                  const rawLabel = session.label?.trim();
                  const label =
                    rawLabel &&
                    rawLabel.toLowerCase() !== typeLabel.toLowerCase()
                      ? rawLabel
                      : null;
                  return (
                    <div
                      key={`${session.day}-${session.type}-${index}`}
                      className={`ht-focus ht-focus--${session.type}`}
                    >
                      <div className="ht-focus-head">
                        <span className="ht-focus-type">
                          <span className="ht-focus-icon">
                            <AppIcon
                              name={SESSION_ICONS[session.type] ?? 'sprint'}
                              size={16}
                            />
                          </span>
                          {typeLabel}
                        </span>
                        {session.status === 'done' && (
                          <span className="ht-done">
                            <AppIcon name="check_circle" size={15} /> сделано
                          </span>
                        )}
                        {session.status === 'missed' && (
                          <span className="ht-missed">пропущено</span>
                        )}
                      </div>
                      <div className="ht-focus-main">
                        {session.km != null && (
                          <b className="ht-focus-km">
                            {shortKm(Number(session.km))}
                            <small>км</small>
                          </b>
                        )}
                        {label && (
                          <span className="ht-focus-label">{label}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="ht-focus ht-focus--rest">
                <span className="ht-focus-rest-icon">
                  <AppIcon name="self_improvement" size={26} />
                </span>
                <div className="ht-focus-rest-text">
                  <b>
                    {selectedIsToday
                      ? 'Сегодня отдых'
                      : `Отдых · ${DAY_LABELS[selectedDay?.key ?? 'mon']}, ${fmtShort(
                          selectedDay?.date ?? today
                        )}`}
                  </b>
                  {selectedIsToday &&
                  nextWorkoutDay &&
                  nextWorkoutDay.sessions[0] ? (
                    <span>
                      Следующая: {DAY_LABELS[nextWorkoutDay.key]},{' '}
                      {fmtShort(nextWorkoutDay.date)} —{' '}
                      {nextWorkoutDay.sessions[0].km != null
                        ? km(Number(nextWorkoutDay.sessions[0].km))
                        : TYPE_LABELS[nextWorkoutDay.sessions[0].type]}
                      {nextWorkoutDay.sessions[0].label
                        ? ` · ${nextWorkoutDay.sessions[0].label}`
                        : ''}
                    </span>
                  ) : selectedIsToday ? (
                    <span>По плану на этой неделе тренировок нет</span>
                  ) : (
                    <span>В этот день тренировок по плану нет</span>
                  )}
                </div>
              </div>
            )}

            {currentWeek ? (
              <div className="ht-week-foot">
                  <div className="ht-week-progress">
                    <span>
                      План недели: <b>{plannedWeekKm} км</b>
                      {actualWeekKm > 0
                        ? ` · факт ${fmtNum(actualWeekKm)} км (${weekPct}%)`
                        : ''}
                    </span>
                    <div className="ht-progress" aria-hidden="true">
                      <span
                        style={{
                          width: `${Math.max(2, weekPct)}%`,
                          background:
                            PLAN_PHASE_COLORS[currentWeek.phase] ?? '#e8a838',
                        }}
                      />
                    </div>
                  </div>
                  <div className="ht-week-meta">
                    <span>
                      длинная {currentWeek.longKm} км ·{' '}
                      {currentWeek.quality ?? 'без качества'}
                    </span>
                    <button type="button" className="ht-link" onClick={onOpenPlan}>
                      Открыть план <AppIcon name="chevron_right" size={16} />
                    </button>
                  </div>
              </div>
            ) : (
              <div className="ht-empty-row">
                <span>План на текущую неделю ещё не построен.</span>
                <button type="button" className="ht-link" onClick={onOpenPlan}>
                  Построить план <AppIcon name="chevron_right" size={16} />
                </button>
              </div>
            )}
          </article>

          {/* Готовность */}
          <article className="ht-card ht-readiness">
            <div className="ht-card-head">
              <h2>
                <AppIcon name="wb_sunny" size={18} /> Готовность
              </h2>
              {readinessStatus && (
                <span
                  className={`ht-status ht-status--${readinessStatus.key}`}
                >
                  {readinessStatus.label}
                </span>
              )}
            </div>
            {score != null ? (
              <>
                <div className="ht-readiness-top">
                  <div
                    className="ht-ring"
                    style={{
                      background: `conic-gradient(${readinessTone} ${Math.max(
                        3,
                        Math.min(100, score)
                      )}%, rgba(255,255,255,0.08) 0)`,
                    }}
                  >
                    <div className="ht-ring-in">
                      <b>{score}</b>
                      <span>/100</span>
                    </div>
                  </div>
                  <div className="ht-readiness-meta">
                    <span>
                      {readiness?.hasCheckin
                        ? '60% объективные данные + 40% самочувствие'
                        : 'Пока по сну, пульсу и нагрузке'}
                    </span>
                    <span className="ht-soft">
                      объективно {readiness?.objectiveScore ?? '—'} ·
                      самочувствие {readiness?.subjectiveScore ?? '—'}
                    </span>
                    <button
                      type="button"
                      className="ht-link"
                      onClick={openMorning}
                    >
                      {readiness?.hasCheckin
                        ? 'Изменить самочувствие'
                        : 'Добавить самочувствие'}
                      <AppIcon name="chevron_right" size={16} />
                    </button>
                  </div>
                </div>
                <div className="ht-comps">
                  {readinessComponents.map((item) => {
                    const value =
                      item.score != null
                        ? Math.max(0, Math.min(100, item.score))
                        : 0;
                    return (
                      <div className="ht-comp" key={item.label}>
                        <div className="ht-comp-head">
                          <span>{item.label}</span>
                          <b>{item.score ?? '—'}</b>
                        </div>
                        <div className="ht-comp-bar">
                          <span
                            style={{
                              width: `${value}%`,
                              background:
                                item.score == null
                                  ? 'rgba(255,255,255,0.18)'
                                  : value >= 75
                                    ? '#7fe0a8'
                                    : value >= 50
                                      ? '#f1c675'
                                      : '#ff8b8b',
                            }}
                          />
                        </div>
                        <span className="ht-comp-note">{item.note}</span>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="ht-empty">
                <span>
                  Нет данных для оценки. Ответьте на 4 вопроса — это займёт
                  10 секунд.
                </span>
                <Button size="small" onClick={openMorning}>
                  Заполнить
                </Button>
              </div>
            )}
          </article>

          {/* Последняя пробежка */}
          <article className="ht-card ht-last-run">
            <div className="ht-card-head">
              <h2>
                <AppIcon name="sprint" size={18} /> Последняя пробежка
              </h2>
              {lastRun && <span className="ht-soft">{fmtShort(lastRun.date)}</span>}
            </div>
            {lastRun ? (
              <>
                <button
                  type="button"
                  className="ht-run-open"
                  aria-label="Открыть детали последней пробежки"
                  onClick={() => onOpenRun(lastRun.trackId)}
                >
                  <div className="ht-run-main">
                    <div className="ht-run-big">
                      <b>{shortKm(lastRun.distanceKm)}</b>
                      <span>км</span>
                    </div>
                    <div className="ht-run-metrics">
                      <div>
                        <span>Темп</span>
                        <b>
                          {lastRun.paceSecPerKm != null
                            ? `${fmtSec(lastRun.paceSecPerKm)}/км`
                            : '—'}
                        </b>
                      </div>
                      <div>
                        <span>Время</span>
                        <b>{fmtSec(lastRun.durationSec)}</b>
                      </div>
                      <div>
                        <span>Пульс</span>
                        <b>{lastRun.avgHr ?? '—'}</b>
                      </div>
                    </div>
                  </div>
                  {(lastRun.name || lastRun.effort) && (
                    <div className="ht-run-sub">
                      {lastRun.name ?? 'Пробежка'}
                      {lastRun.effort
                        ? ` · ${EFFORT_LABELS[lastRun.effort] ?? lastRun.effort}`
                        : ''}
                    </div>
                  )}
                  <span className="ht-run-open-hint">
                    Детали пробежки
                    <AppIcon name="chevron_right" size={15} />
                  </span>
                </button>
                <div className="ht-run-actions">
                  <button
                    type="button"
                    className={`ht-run-action${
                      lastRating ? ' is-set' : ''
                    }${
                      !lastRating &&
                      pendingRpe.some((item) => item.trackId === lastRun.trackId)
                        ? ' is-pending'
                        : ''
                    }`}
                    onClick={() => {
                      setRunFeedbackError(null);
                      setRunAction((prev) => (prev === 'rpe' ? null : 'rpe'));
                    }}
                  >
                    <AppIcon name="speed" size={15} />
                    <span>{lastRating ? `RPE ${lastRating}` : 'Оценить RPE'}</span>
                  </button>
                  <button
                    type="button"
                    className={`ht-run-action${lastNote ? ' is-set' : ''}`}
                    onClick={() => {
                      setRunFeedbackError(null);
                      if (runAction === 'note') {
                        setRunAction(null);
                      } else {
                        setNoteDraft(lastNote ?? '');
                        setRunAction('note');
                      }
                    }}
                  >
                    <AppIcon name={lastNote ? 'edit_note' : 'add_comment'} size={15} />
                    <span>{lastNote ? 'Заметка' : 'Добавить заметку'}</span>
                  </button>
                </div>
                {lastNote && runAction !== 'note' && (
                  <div className="ht-run-note">
                    <AppIcon name="format_quote" size={14} />
                    <span>{lastNote}</span>
                  </div>
                )}
                {runAction === 'rpe' && (
                  <div className="ht-run-panel">
                    <div className="ht-run-panel-head">
                      <b>RPE</b>
                      <span>Насколько тяжело было? 1–10</span>
                    </div>
                    <div className="ht-run-scale" role="group" aria-label="RPE пробежки">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => (
                        <button
                          key={value}
                          type="button"
                          disabled={runFeedbackBusy}
                          className={lastRating === value ? 'is-on' : undefined}
                          onClick={() => void rateLastRun(value)}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                    {runFeedbackError && (
                      <span className="ht-error">{runFeedbackError}</span>
                    )}
                  </div>
                )}
                {runAction === 'note' && (
                  <div className="ht-run-panel">
                    <textarea
                      value={noteDraft}
                      onChange={(event) => setNoteDraft(event.target.value)}
                      placeholder="Как прошла тренировка"
                      rows={3}
                      maxLength={500}
                      aria-label="Заметка к пробежке"
                    />
                    <div className="ht-run-panel-actions">
                      <Button
                        size="small"
                        disabled={runFeedbackBusy}
                        onClick={() => void saveLastRunNote(false)}
                      >
                        {runFeedbackBusy ? 'Сохраняем…' : 'Сохранить'}
                      </Button>
                      <Button
                        size="small"
                        text
                        onClick={() => setRunAction(null)}
                      >
                        Отмена
                      </Button>
                      {lastNote && (
                        <Button
                          size="small"
                          text
                          severity="danger"
                          disabled={runFeedbackBusy}
                          onClick={() => void saveLastRunNote(true)}
                        >
                          Удалить
                        </Button>
                      )}
                    </div>
                    {runFeedbackError && (
                      <span className="ht-error">{runFeedbackError}</span>
                    )}
                  </div>
                )}
                <div className="ht-card-foot">
                  <span className="ht-soft">
                    {lastRun.trainingLoad != null
                      ? `нагрузка ${Math.round(lastRun.trainingLoad)}`
                      : ''}
                  </span>
                  <button type="button" className="ht-link" onClick={onOpenRuns}>
                    Все пробежки <AppIcon name="chevron_right" size={16} />
                  </button>
                </div>
              </>
            ) : (
              <div className="ht-empty">
                <span>
                  Пробежек пока нет. Подключите устройство или импортируйте
                  историю — здесь появится последняя тренировка.
                </span>
                <button
                  type="button"
                  className="ht-link"
                  onClick={onOpenAccount}
                >
                  Подключить устройство <AppIcon name="chevron_right" size={16} />
                </button>
              </div>
            )}
          </article>

          {/* Ближайший старт */}
          <article className="ht-card ht-race">
            <div className="ht-card-head">
              <h2>
                <AppIcon name="flag" size={18} /> Ближайший старт
              </h2>
            </div>
            {nextRace ? (
              (() => {
                const left = daysUntil(nextRace.date);
                const raceReadiness = nextRace.readiness;
                return (
                  <>
                    <div className="ht-race-main">
                      <div className="ht-countdown">
                        <b>{left >= 0 ? left : '—'}</b>
                        <span>
                          {left === 0
                            ? 'сегодня'
                            : left > 0
                              ? 'дней до старта'
                              : 'старт прошёл'}
                        </span>
                      </div>
                      <div className="ht-race-info">
                        <b className="ht-race-name">
                          {nextRace.name ?? 'Старт'}
                        </b>
                        <span className="ht-soft">
                          {fmtDay(nextRace.date)} ·{' '}
                          {km(Number(nextRace.distance_km))}
                          {nextRace.target_time_sec != null
                            ? ` · цель ${fmtTarget(nextRace.target_time_sec)}`
                            : ''}
                        </span>
                        <div className="ht-race-chips">
                          {raceReadiness?.score != null && (
                            <span
                              className="ht-chip"
                              title="Готовность к старту с учётом плана подготовки"
                            >
                              Готовность к старту {raceReadiness.score}/100
                            </span>
                          )}
                          {raceReadiness?.projection &&
                            !nextRace.projection_stale && (
                              <span className="ht-chip is-gold">
                                ожидаемо к старту{' '}
                                {raceReadiness.projection.projectedLabel}
                              </span>
                            )}
                          {nextRace.projection_stale && (
                            <span className="ht-chip is-warn">
                              проекция устарела
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="ht-card-foot">
                      <span className="ht-soft">
                        {raceReadiness?.level === 'ready'
                          ? 'Высокая готовность'
                          : raceReadiness?.level === 'almost'
                            ? 'Почти готовы'
                            : raceReadiness?.level === 'low'
                              ? 'Низкая готовность'
                              : ''}
                      </span>
                      <button
                        type="button"
                        className="ht-link"
                        onClick={() => onOpenPrepare(nextRace.id)}
                      >
                        Открыть старт <AppIcon name="chevron_right" size={16} />
                      </button>
                    </div>
                  </>
                );
              })()
            ) : (
              <div className="ht-empty">
                <span>
                  Старт не выбран. Добавьте цель — и Главная покажет отсчёт,
                  готовность и прогноз.
                </span>
                <button
                  type="button"
                  className="ht-link"
                  onClick={() => onOpenPrepare()}
                >
                  Добавить старт <AppIcon name="chevron_right" size={16} />
                </button>
              </div>
            )}
          </article>

          {/* Сводка */}
          <article className="ht-card ht-summary">
            <div className="ht-card-head">
              <h2>
                <AppIcon name="monitoring" size={18} /> Сводка
              </h2>
              <div className="ht-period" role="group" aria-label="Период сводки">
                {[90, 180, 365].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={days === value ? 'is-active' : undefined}
                    onClick={() => setDays(value)}
                  >
                    {value === 365 ? 'год' : `${value} дн`}
                  </button>
                ))}
              </div>
            </div>
            {summaryLoading && !summary ? (
              <div className="ht-loading">
                <LogoSpinner variant="dots" label="Загрузка сводки" />
                <span>Загружаем сводку…</span>
              </div>
            ) : summaryFailure && !summary ? (
              <div className="ht-empty">
                <span>{summaryFailure.text}</span>
                {summaryFailure.needsDevice ? (
                  <button
                    type="button"
                    className="ht-link"
                    onClick={onOpenAccount}
                  >
                    Открыть аккаунт <AppIcon name="chevron_right" size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ht-link"
                    onClick={() => setSummaryRetry((value) => value + 1)}
                  >
                    Повторить
                  </button>
                )}
              </div>
            ) : summary ? (
              <>
                <div className="ht-stats">
                  <div>
                    <b>{summary.runs}</b>
                    <span>пробежек</span>
                  </div>
                  <div>
                    <b>{fmtNum(summary.totalKm)}</b>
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
                <div className="ht-trend">
                  <span>
                    Объём{' '}
                    <b className={trendClass(summaryTrend.volumePct)}>
                      {trendText(summaryTrend.volumePct)}
                    </b>
                  </span>
                  <span>
                    Темп{' '}
                    <b className={trendClass(summaryTrend.pacePct)}>
                      {trendText(summaryTrend.pacePct)}
                    </b>
                  </span>
                  <span className="ht-soft">
                    {days === 365 ? 'к прошлому году' : 'к прошлому периоду'}
                  </span>
                </div>
                {weekly.length > 0 && (
                  <div className="ht-bars-wrap">
                    <div className="ht-bars" aria-label="Объём по неделям">
                      {weekly.map((week, index) => (
                        <span
                          key={`${week.weekStart}-${index}`}
                          className={`ht-bar${
                            index === weekly.length - 1 ? ' is-current' : ''
                          }`}
                          title={`${fmtShort(week.weekStart)}: ${fmtNum(
                            week.km
                          )} км`}
                        >
                          <span
                            style={{
                              height: `${Math.max(
                                4,
                                Math.round((week.km / maxWeekKm) * 100)
                              )}%`,
                            }}
                          />
                        </span>
                      ))}
                    </div>
                    <div className="ht-bars-labels" aria-hidden="true">
                      {weekly.map((week, index) => {
                        const step = Math.max(1, Math.ceil(weekly.length / 6));
                        const show =
                          index === 0 ||
                          index === weekly.length - 1 ||
                          index % step === 0;
                        return (
                          <span key={`label-${week.weekStart}-${index}`}>
                            {show ? fmtShort(week.weekStart) : ''}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="ht-card-foot">
                  <span className="ht-soft">
                    {summary.runs === 0
                      ? 'За период пробежек нет'
                      : `${summary.runs} пробежек за ${days} дн.`}
                  </span>
                  {onOpenTotals && (
                    <button
                      type="button"
                      className="ht-link"
                      onClick={onOpenTotals}
                    >
                      Итоги <AppIcon name="chevron_right" size={16} />
                    </button>
                  )}
                </div>
              </>
            ) : null}
          </article>

          {/* Форма и нагрузка */}
          <article className="ht-card ht-form">
            <div className="ht-card-head">
              <h2>
                <AppIcon name="battery_charging_full" size={18} /> Форма и
                нагрузка
              </h2>
              {load?.current?.status && (
                <span className="ht-status">{load.current.status.label}</span>
              )}
            </div>
            {load?.current ? (
              <>
                <div className="ht-form-tiles">
                  <div>
                    <span>Форма · CTL</span>
                    <b style={{ color: '#f1c675' }}>{fmtNum(load.current.ctl)}</b>
                    <small>42 дня</small>
                  </div>
                  <div>
                    <span>Усталость · ATL</span>
                    <b style={{ color: '#7fb3ff' }}>{fmtNum(load.current.atl)}</b>
                    <small>7 дней</small>
                  </div>
                  <div>
                    <span>Баланс · TSB</span>
                    <b style={{ color: tsbColor(load.current.tsb) }}>
                      {signed(load.current.tsb)}
                    </b>
                    <small>
                      {load.current.status?.label ?? 'свежесть — усталость'}
                    </small>
                  </div>
                </div>
                {load.series.length > 1 && (
                  <div className="ht-form-chart">
                    <FitnessLoadChart series={load.series} days={90} />
                  </div>
                )}
                <div className="ht-card-foot">
                  <span className="ht-soft">
                    {sleep?.available && sleep.week.avgDurationMin != null
                      ? `Сон · 7 дн: ${fmtMinutes(sleep.week.avgDurationMin)}`
                      : ''}
                  </span>
                  {onOpenFitness && (
                    <button
                      type="button"
                      className="ht-link"
                      onClick={onOpenFitness}
                    >
                      Нагрузка <AppIcon name="chevron_right" size={16} />
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="ht-empty">
                <span>
                  Нагрузка появится после первых пробежек с пульсом.
                </span>
                {onOpenFitness && (
                  <button
                    type="button"
                    className="ht-link"
                    onClick={onOpenFitness}
                  >
                    Открыть анализ <AppIcon name="chevron_right" size={16} />
                  </button>
                )}
              </div>
            )}
          </article>
        </section>

        <article className="ht-card ht-metrics-card">
          <div className="ht-card-head">
            <h2>
              <AppIcon name="monitor_heart" size={18} /> Показатели
            </h2>
            <span className="ht-soft">вес, пульс покоя, HRmax, сон</span>
          </div>
          <div className="ht-metrics">
            <div>
              <span>Вес</span>
              <b>{bodyWeight ? `${fmtNum(bodyWeight.latest)} кг` : '—'}</b>
              <small>
                {bodyWeight?.year && bodyWeight.year.points >= 2
                  ? `${bodyWeight.year.delta > 0 ? '+' : ''}${fmtNum(
                      bodyWeight.year.delta
                    )} кг с начала года`
                  : ''}
              </small>
            </div>
            <div>
              <span>ЧСС покоя</span>
              <b>{bodyResting ? `${bodyResting.latest} уд/мин` : '—'}</b>
              <small>
                {bodyResting?.year && bodyResting.year.points >= 2
                  ? `${bodyResting.year.delta > 0 ? '+' : ''}${fmtNum(
                      bodyResting.year.delta
                    )} с начала года`
                  : ''}
              </small>
            </div>
            <div>
              <span>HRmax за год</span>
              <b>{summary?.hrMax?.observed ?? '—'}</b>
              <small>
                {summary?.hrMax?.tanaka != null
                  ? `Танака ${summary.hrMax.tanaka}`
                  : ''}
              </small>
            </div>
            <div>
              <span>Сон · 7 дней</span>
              <b>
                {sleep?.available ? fmtMinutes(sleep.week.avgDurationMin) : '—'}
              </b>
              <small>
                {sleep?.available && sleep.week.avgScore != null
                  ? `оценка ${sleep.week.avgScore}`
                  : ''}
              </small>
            </div>
          </div>
        </article>

        <section className="ht-notes-strip" aria-label="Записи и заметки">
          <span className="ht-notes-icon">
            <AppIcon name="edit_note" size={20} />
          </span>
          <div className="ht-notes-info">
            <b>Записи и заметки</b>
            <span className="ht-soft">
              {entryStats.total > 0
                ? `${entryStats.total} ${
                    entryStats.total === 1
                      ? 'запись'
                      : entryStats.total < 5
                        ? 'записи'
                        : 'записей'
                  }${
                    entryStats.latest
                      ? ` · последняя: ${
                          entryStats.latest.title ?? entryStats.latest.kind
                        } · ${fmtShort(entryStats.latest.occurred_at)}`
                      : ''
                  }`
                : 'Заметки, идеи, планы и здоровье — в отдельном журнале'}
            </span>
          </div>
          <button type="button" className="ht-link" onClick={onOpenNotes}>
            {entryStats.total > 0 ? 'Открыть записи' : 'Добавить запись'}
            <AppIcon name="chevron_right" size={16} />
          </button>
        </section>

        <KnowledgeCard />
      </main>

      <Dialog
        visible={morningOpen}
        onHide={() => setMorningOpen(false)}
        header="Утренняя оценка готовности"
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
            <Button size="small" text onClick={() => setMorningOpen(false)}>
              Отмена
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
