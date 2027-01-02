// src/components/PlanScenario.tsx
//
// Owner-only песочница: ручной план под старт и сценарный прогноз.
// Модель формы считается по факту + смоделированным тренировкам.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';

import {
  api,
  type DayKey,
  type GlobalPlan,
  type PlanImpactResponse,
  type ManualPlanSummary,
  type PlanScenarioResult,
  type PlanSession,
  type PlanWeek,
} from '../api';
import AppIcon from './AppIcon';
import PlanWeekStrip from './PlanWeekStrip';
import PlanWeekOverview, {
  type PlanOverviewWeekItem,
} from './PlanWeekOverview';
import PlanImpactTrace from './PlanImpactTrace';
import PlanLiveAnalytics from './PlanLiveAnalytics';
import TsbHistogram from './TsbHistogram';
import { fmtShort, fmtTarget } from '../lib/format';

function fmtDayRu(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

function fmtSignedNumber(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value).toLocaleString('ru-RU', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
  if (Math.abs(value) < 0.005) return '0';
  return `${value > 0 ? '+' : '−'}${abs}`;
}
function fmtSignedTime(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '—';
  const rounded = Math.round(seconds);
  if (rounded === 0) return '0';
  return `${rounded > 0 ? '+' : '−'}${fmtTarget(Math.abs(rounded))}`;
}

const DAYS: Array<{ key: DayKey; label: string }> = [
  { key: 'mon', label: 'Пн' },
  { key: 'tue', label: 'Вт' },
  { key: 'wed', label: 'Ср' },
  { key: 'thu', label: 'Чт' },
  { key: 'fri', label: 'Пт' },
  { key: 'sat', label: 'Сб' },
  { key: 'sun', label: 'Вс' },
];

const PHASE_LABELS: Record<string, string> = {
  base: 'база',
  build: 'развитие',
  peak: 'пик',
  taper: 'тейпер',
  race: 'старт',
};

const PHASE_COLORS: Record<string, string> = {
  base: '#4a6fa5',
  build: '#6b8e6b',
  peak: '#e8a838',
  taper: '#8b93a7',
  race: '#d9534f',
};

const QUALITY_OPTIONS = [
  { value: 'интервалы 6×800 м', label: 'Интервалы 6×800 м' },
  { value: 'темп 20–30 мин', label: 'Темп 20–30 мин' },
  { value: 'фартлек 8×1 мин', label: 'Фартлек 8×1 мин' },
  { value: 'прогрессия 10–12 км', label: 'Прогрессия 10–12 км' },
  { value: 'горки 8×60 м', label: 'Горки 8×60 м' },
];

const TYPE_OPTIONS = [
  { value: 'rest', label: 'Отдых' },
  { value: 'easy', label: 'Лёгкая' },
  { value: 'long', label: 'Длинная' },
  { value: 'quality', label: 'Качественная' },
  { value: 'strength', label: 'Силовая' },
  { value: 'race', label: 'Старт' },
];
const TYPE_LABELS: Record<string, string> = Object.fromEntries(
  TYPE_OPTIONS.map((item) => [item.value, item.label])
);

function cloneWeeks(weeks: PlanWeek[]): PlanWeek[] {
  return JSON.parse(JSON.stringify(weeks)) as PlanWeek[];
}

function sessionKm(session: PlanSession | undefined): number {
  return session?.km ?? 0;
}

function weekVolume(week: PlanWeek): number {
  return (week.sessions ?? [])
    .filter((item) => item.type !== 'strength')
    .reduce((sum, item) => sum + sessionKm(item), 0);
}

function weekLong(week: PlanWeek): number {
  return (week.sessions ?? [])
    .filter((item) => item.type === 'long')
    .reduce((max, item) => Math.max(max, sessionKm(item)), 0);
}

function weekQuality(week: PlanWeek): number {
  return (week.sessions ?? []).filter((item) => item.type === 'quality').length;
}

function qualityLabel(week: PlanWeek): string {
  const labels = (week.sessions ?? [])
    .filter((item) => item.type === 'quality')
    .map((item) => item.label ?? 'качественная');
  return labels.length > 0 ? labels.join(' · ') : 'только лёгкий бег';
}

function formatPace(seconds: number | null | undefined): string {
  if (!seconds || !Number.isFinite(seconds)) return '';
  const value = Math.round(seconds);
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}

function parsePace(text: string): number | null {
  const value = text.trim().replace(',', ':').replace('.', ':');
  const match = value.match(/^(\d{1,2}):(\d{1,2})$/);
  if (match) {
    const seconds = Number(match[1]) * 60 + Number(match[2]);
    return seconds >= 120 && seconds <= 900 ? seconds : null;
  }
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 120 && seconds <= 900
    ? Math.round(seconds)
    : null;
}

function DiscreteSlider({
  value,
  min,
  max,
  step,
  onChange,
  label,
  display,
  hint,
  className,
  ariaLabel,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  label?: string;
  display: string;
  hint?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const clamped = Math.min(max, Math.max(min, value));
  const pct = ((clamped - min) / (max - min)) * 100;
  return (
    <label className={`scenario-slider${className ? ` ${className}` : ''}`}>
      <span className="scenario-slider-head">
        {label && <span>{label}</span>}
        <b>{display}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={clamped}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ '--fill': `${pct}%` } as React.CSSProperties}
        aria-label={ariaLabel ?? label}
        aria-valuetext={display}
      />
      {hint && <em>{hint}</em>}
    </label>
  );
}

function PaceInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (seconds: number) => void;
}) {
  return (
    <DiscreteSlider
      label={label}
      value={value}
      min={180}
      max={540}
      step={10}
      onChange={onChange}
      display={formatPace(value)}
      hint={`${Math.round(value)} с/км`}
      className="scenario-pace"
    />
  );
}

export default function PlanScenario({ isOwner = false }: { isOwner?: boolean }) {
  const [plan, setPlan] = useState<GlobalPlan | null>(null);
  const [weeks, setWeeks] = useState<PlanWeek[]>([]);
  const [modelWeeks, setModelWeeks] = useState<PlanWeek[]>([]);
  const [selected, setSelected] = useState(0);
  const [result, setResult] = useState<PlanScenarioResult | null>(null);
  const [impact, setImpact] = useState<PlanImpactResponse | null>(null);
  const [versions, setVersions] = useState<ManualPlanSummary[]>([]);
  const [savedVersion, setSavedVersion] = useState<number | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [versionBusy, setVersionBusy] = useState(false);
  const [quickNotice, setQuickNotice] = useState<string | null>(null);
  const [quickDay, setQuickDay] = useState<DayKey | 'all'>('all');
  const [quickHistory, setQuickHistory] = useState<
    Array<{
      weeks: PlanWeek[];
      paces: Record<string, number> | null;
      selected: number;
      label: string;
    }>
  >([]);
  const [editDay, setEditDay] = useState<DayKey | null>(null);
  const [editTargetDay, setEditTargetDay] = useState<DayKey | null>(null);
  const [editType, setEditType] = useState('rest');
  const [editKm, setEditKm] = useState(8);
  const [editLabel, setEditLabel] = useState('темп 20–30 мин');
  const [paces, setPaces] = useState<Record<string, number> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const initRef = useRef(false);
  const seqRef = useRef(0);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.globalPlan();
        const planWeeks = cloneWeeks(res.plan.weeks);
        const today = new Date().toISOString().slice(0, 10);
        const current = planWeeks.findIndex((week) => week.endDate >= today);
        setPlan(res.plan);
        setModelWeeks(cloneWeeks(planWeeks));
        setSelected(current >= 0 ? current : 0);

        let loadedVersion = false;
        const versionsRes = await api
          .manualPlans(res.plan.mainRace.id)
          .catch(() => null);
        if (versionsRes?.items?.length) {
          setVersions(versionsRes.items);
          const latest = versionsRes.items[0];
          const full = await api.manualPlan(latest.id).catch(() => null);
          if (full?.item?.weeks?.length) {
            const loadedWeeks = cloneWeeks(full.item.weeks);
            setWeeks(loadedWeeks);
            setSavedKey(JSON.stringify(loadedWeeks));
            setSavedVersion(full.item.version);
            if (full.item.paces && Object.keys(full.item.paces).length > 0) {
              setPaces(full.item.paces);
            }
            loadedVersion = true;
          }
        }
        if (!loadedVersion) {
          const draft = await api
            .scenarioDraft(res.plan.mainRace.id)
            .catch(() => null);
          const draftPlan = draft?.draft?.plan;
          if (draftPlan?.weeks && draftPlan.weeks.length > 0) {
            setWeeks(cloneWeeks(draftPlan.weeks));
            setSavedAt(draft?.draft?.createdAt ?? null);
            if (draftPlan.paces) {
              setPaces(draftPlan.paces);
            }
          } else {
            setWeeks(planWeeks);
          }
        }
      } catch (err) {
        const status = (err as { status?: number }).status;
        setError(
          status === 401
            ? 'Сессия истекла. Войдите заново — сценарий станет доступен.'
            : 'Не удалось загрузить план модели.'
        );
      }
    })();
  }, []);

  const preview = useCallback(
    async (nextWeeks: PlanWeek[], nextPaces: Record<string, number> | null) => {
      if (!plan) return;
      const id = ++seqRef.current;
      setBusy(true);
      try {
        const [res, impactRes] = await Promise.all([
          api.planScenario({
            plannedRaceId: plan.mainRace.id,
            raceDate: plan.mainRace.date,
            distanceKm: plan.mainRace.distanceKm,
            targetTimeSec: plan.mainRace.targetTimeSec,
            weeks: nextWeeks,
            paces: nextPaces ?? undefined,
          }),
          api
            .planImpact(
              JSON.stringify(nextWeeks) === JSON.stringify(modelWeeks)
                ? { plannedRaceId: plan.mainRace.id }
                : {
                    plannedRaceId: plan.mainRace.id,
                    weeks: nextWeeks,
                    paces: nextPaces ?? undefined,
                  }
            )
            .catch(() => null),
        ]);
        if (id !== seqRef.current) return;
        setResult(res);
        setImpact(impactRes);
        setError(null);
        if (!initRef.current) {
          initRef.current = true;
          setPaces(res.paces);
        } else if (nextPaces == null) {
          // «Автоматически»: сервер вернул темпы по текущей форме и цели.
          setPaces(res.paces);
        }
      } catch (err) {
        if (id === seqRef.current) {
          const status = (err as { status?: number }).status;
          setError(
            status === 401
              ? 'Сессия истекла. Войдите заново — сценарий станет доступен.'
              : status === 400
                ? 'Проверьте план: дата старта в прошлом или пустые недели.'
                : 'Не удалось посчитать сценарий.'
          );
        }
      } finally {
        if (id === seqRef.current) setBusy(false);
      }
    },
    [plan, modelWeeks]
  );

  useEffect(() => {
    if (!plan || weeks.length === 0) return;
    const timer = window.setTimeout(() => {
      void preview(weeks, paces);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [plan, weeks, paces, preview]);

  const updateWeek = (index: number, updater: (week: PlanWeek) => PlanWeek) => {
    setWeeks((prev) =>
      prev.map((week, weekIndex) =>
        weekIndex === index ? updater(week) : week
      )
    );
  };

  const setDay = (weekIndex: number, day: DayKey, next: PlanSession | null) => {
    updateWeek(weekIndex, (week) => {
      const sessions = (week.sessions ?? []).filter((item) => item.day !== day);
      if (next) sessions.push(next);
      sessions.sort(
        (a, b) => DAYS.findIndex((item) => item.key === a.day) -
          DAYS.findIndex((item) => item.key === b.day)
      );
      const km = sessions
        .filter((item) => item.type !== 'strength')
        .reduce((sum, item) => sum + sessionKm(item), 0);
      return {
        ...week,
        sessions,
        km: Math.round(km),
        longKm: weekLong({ ...week, sessions }),
        quality: qualityLabel({ ...week, sessions }),
      };
    });
  };

  const selectedWeek = weeks[selected];
  const raceDistance = plan?.mainRace.distanceKm ?? 0;
  const today = new Date().toISOString().slice(0, 10);
  const weeksKey = JSON.stringify(weeks);
  const matchesModel = weeksKey === JSON.stringify(modelWeeks);
  const matchesSaved = savedKey != null && weeksKey === savedKey;
  const statusLabel = matchesModel
    ? 'план модели'
    : matchesSaved && savedVersion != null
      ? `сохранено · v${savedVersion}`
      : 'черновик · не сохранено';
  const futureIndexes = weeks
    .map((week, index) => ({ week, index }))
    .filter(({ week }) => week.endDate >= today);
  const currentWeekIndex = futureIndexes[0]?.index ?? 0;
  const selectableIndexes = futureIndexes.map((item) => item.index);
  const prevSelectable = [...selectableIndexes]
    .reverse()
    .find((index) => index < selected);
  const nextSelectable = selectableIndexes.find((index) => index > selected);
  const modelWeeksByStart = new Map(
    modelWeeks.map((week) => [week.startDate, week])
  );
  const toOverview = (
    week: PlanWeek,
    reference?: PlanWeek
  ): PlanOverviewWeekItem => ({
    week: week.week,
    startDate: week.startDate,
    endDate: week.endDate,
    km: weekVolume(week),
    phase: week.phase,
    sessions: (week.sessions ?? []).map((item) => ({
      day: item.day,
      type: item.type,
      km: item.km,
      actualKm: item.actualKm,
    })),
    races: (() => {
      type RawRace = {
        date: string;
        priority: string;
        name?: string | null;
        distanceKm?: number;
      };
      const raw =
        (week as unknown as { races?: RawRace[] }).races ??
        (reference as unknown as { races?: RawRace[] } | undefined)?.races ??
        [];
      return raw.map((race) => ({
        date: race.date,
        priority: race.priority,
        name: race.name ?? null,
        distanceKm: race.distanceKm ?? 0,
      }));
    })(),
    changed:
      reference != null &&
      JSON.stringify(week.sessions ?? []) !==
        JSON.stringify(reference.sessions ?? []),
    past: week.endDate < today,
  });
  const overviewWeeks = weeks.map((week) =>
    toOverview(week, modelWeeksByStart.get(week.startDate))
  );
  const overviewModelWeeks = modelWeeks.map((week) => toOverview(week));

  const changeType = (day: DayKey, type: string) => {
    if (type === 'rest') {
      setDay(selected, day, null);
      return;
    }
    const existing = selectedWeek?.sessions?.find((item) => item.day === day);
    const defaultKm =
      type === 'easy'
        ? existing?.km ?? 8
        : type === 'long'
          ? existing?.km ?? Math.max(15, Math.round(raceDistance * 0.45))
          : type === 'quality'
            ? existing?.km ?? 10
            : type === 'race'
              ? raceDistance
              : null;
    setDay(selected, day, {
      day,
      type: type as PlanSession['type'],
      km: defaultKm,
      label:
        type === 'quality'
          ? existing?.label ?? 'темп 20–30 мин'
          : type === 'race'
            ? 'Старт'
            : undefined,
    });
  };

  const setDayKm = (day: DayKey, km: number | null) => {
    const existing = selectedWeek?.sessions?.find((item) => item.day === day);
    if (!existing) return;
    setDay(selected, day, { ...existing, km });
  };

  const setDayQuality = (day: DayKey, label: string) => {
    const existing = selectedWeek?.sessions?.find((item) => item.day === day);
    if (!existing) return;
    setDay(selected, day, { ...existing, label });
  };

  const defaultKmFor = (type: string, existing?: number | null) => {
    if (existing != null && existing > 0) return existing;
    if (type === 'easy') return 8;
    if (type === 'long') return Math.max(15, Math.round(raceDistance * 0.45));
    if (type === 'quality') return 10;
    if (type === 'race') return Math.max(5, raceDistance);
    return 8;
  };

  const openDayEditor = (dayKey: DayKey, weekIndex = selected) => {
    const weekForEdit = weeks[weekIndex] ?? selectedWeek;
    const session = weekForEdit?.sessions?.find((item) => item.day === dayKey);
    if (weekIndex !== selected) setSelected(weekIndex);
    setEditDay(dayKey);
    setEditTargetDay(dayKey);
    setEditType(session?.type ?? 'rest');
    setEditKm(defaultKmFor(session?.type ?? 'easy', session?.km));
    setEditLabel(session?.label ?? 'темп 20–30 мин');
  };

  const changeEditType = (next: string) => {
    setEditType(next);
    const existing = selectedWeek?.sessions?.find(
      (item) => item.day === editDay
    );
    if (next !== 'rest' && next !== 'strength') {
      setEditKm(defaultKmFor(next, existing?.km));
    }
    if (next === 'quality' && !editLabel) {
      setEditLabel(existing?.label ?? 'темп 20–30 мин');
    }
  };

  const saveDayEditor = () => {
    if (!editDay) return;
    const targetDay = editTargetDay ?? editDay;
    if (editType === 'rest') {
      setDay(selected, editDay, null);
    } else {
      const type = editType as PlanSession['type'];
      const nextSession: PlanSession = {
        day: targetDay,
        type,
        km: type === 'strength' ? null : editKm,
        label:
          type === 'quality'
            ? editLabel
            : type === 'race'
              ? 'Старт'
              : undefined,
      };
      if (targetDay !== editDay) {
        setDay(selected, editDay, null);
        setDay(selected, targetDay, nextSession);
        setQuickNotice(
          `Перенесено: ${
            DAYS.find((item) => item.key === editDay)?.label ?? editDay
          } → ${
            DAYS.find((item) => item.key === targetDay)?.label ?? targetDay
          }`
        );
      } else {
        setDay(selected, editDay, nextSession);
      }
    }
    setEditDay(null);
    setEditTargetDay(null);
  };

  const removeDayEditor = () => {
    if (!editDay) return;
    setDay(selected, editDay, null);
    setEditDay(null);
    setEditTargetDay(null);
  };

  const setPace = (key: string, value: number | null) => {
    setPaces((prev) => ({ ...(prev ?? {}), [key]: value ?? 0 }));
  };

  const refreshVersions = async () => {
    if (!plan) return;
    const res = await api.manualPlans(plan.mainRace.id).catch(() => null);
    if (res) setVersions(res.items);
  };

  const loadVersion = async (id: string, noticeText?: string) => {
    if (!plan) return;
    setVersionBusy(true);
    try {
      const res = await api.manualPlan(id);
      const loadedWeeks = cloneWeeks(res.item.weeks);
      setWeeks(loadedWeeks);
      setPaces(
        res.item.paces && Object.keys(res.item.paces).length > 0
          ? res.item.paces
          : null
      );
      setSavedVersion(res.item.version);
      setSavedKey(JSON.stringify(loadedWeeks));
      const today = new Date().toISOString().slice(0, 10);
      const current = loadedWeeks.findIndex((week) => week.endDate >= today);
      setSelected(current >= 0 ? current : 0);
      setSaveNotice(noticeText ?? `Загружена версия v${res.item.version}`);
    } catch {
      setSaveNotice('Не удалось загрузить версию');
    } finally {
      setVersionBusy(false);
    }
  };

  const saveVersion = async () => {
    if (!plan) return;
    setVersionBusy(true);
    setSaveNotice(null);
    try {
      const res = await api.saveManualPlan({
        plannedRaceId: plan.mainRace.id,
        weeks,
        paces: paces ?? undefined,
        note: 'Редактор плана',
      });
      const full = await api.manualPlan(res.item.id);
      setSavedVersion(full.item.version);
      setSavedKey(JSON.stringify(full.item.weeks));
      setSavedAt(full.item.created_at);
      setSaveNotice(`Версия v${full.item.version} сохранена`);
      await refreshVersions();
    } catch {
      setSaveNotice('Не удалось сохранить версию');
    } finally {
      setVersionBusy(false);
    }
  };

  const restoreVersion = async (id: string) => {
    if (!plan) return;
    setVersionBusy(true);
    try {
      const res = await api.restoreManualPlan(id);
      await refreshVersions();
      await loadVersion(res.item.id, `Восстановлена версия v${res.item.version}`);
    } catch {
      setSaveNotice('Не удалось откатить версию');
      setVersionBusy(false);
    }
  };

  const applyVersion = async (id: string) => {
    if (!plan) return;
    setVersionBusy(true);
    try {
      await api.applyManualPlan(id);
      await refreshVersions();
      const active = versions.find((item) => item.id === id);
      setSaveNotice(
        `Ручной план v${active?.version ?? ''} применён — оценка в «Забегах» будет по нему после «Оценить готовность».`
      );
    } catch {
      setSaveNotice('Не удалось применить версию');
    } finally {
      setVersionBusy(false);
    }
  };

  const deactivateManual = async () => {
    if (!plan) return;
    setVersionBusy(true);
    try {
      await api.deactivateManualPlan(plan.mainRace.id);
      await refreshVersions();
      setSaveNotice('Возвращён авто-план модели');
    } catch {
      setSaveNotice('Не удалось вернуть авто-план');
    } finally {
      setVersionBusy(false);
    }
  };

  const addDays = (iso: string, days: number) => {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const recompute = (week: PlanWeek, sessions: PlanSession[]): PlanWeek => {
    const km = sessions
      .filter((item) => item.type !== 'strength')
      .reduce((sum, item) => sum + sessionKm(item), 0);
    return {
      ...week,
      sessions,
      km: Math.round(km),
      longKm: weekLong({ ...week, sessions }),
      quality: qualityLabel({ ...week, sessions }),
    };
  };

  const pushQuickUndo = (label: string) => {
    setQuickHistory((prev) =>
      [...prev.slice(-4), { weeks, paces, selected, label }]
    );
  };

  const applyVolumeBoost = (
    target: 'all' | DayKey | 'long' | 'quality',
    percent: number
  ) => {
    setQuickNotice(null);
    const todayIso = new Date().toISOString().slice(0, 10);
    const factor = 1 + percent / 100;
    let changed = 0;
    const nextWeeks = weeks.map((week) => {
      if (week.endDate < todayIso) return week;
      let weekChanged = false;
      const sessions = (week.sessions ?? []).map((session) => {
        if (
          session.type === 'strength' ||
          session.type === 'race' ||
          !session.km
        ) {
          return session;
        }
        if (target === 'long' && session.type !== 'long') return session;
        if (target === 'quality' && session.type !== 'quality') return session;
        if (
          target !== 'all' &&
          target !== 'long' &&
          target !== 'quality' &&
          session.day !== target
        ) {
          return session;
        }
        const dayIndex = DAYS.findIndex((item) => item.key === session.day);
        if (dayIndex < 0) return session;
        const date = addDays(week.startDate, dayIndex);
        if (date <= todayIso) return session;
        const nextKm = Math.max(
          0.5,
          Math.round(session.km * factor * 10) / 10
        );
        if (nextKm === session.km) return session;
        changed += 1;
        weekChanged = true;
        return { ...session, km: nextKm };
      });
      return weekChanged ? recompute(week, sessions) : week;
    });
    if (changed === 0) {
      setQuickNotice('Нет будущих тренировок для выбранного варианта');
      return;
    }
    const label =
      target === 'all'
        ? 'все будущие дни'
        : target === 'long'
          ? 'длинные'
          : target === 'quality'
            ? 'качественные'
            : DAYS.find((item) => item.key === target)?.label ?? target;
    pushQuickUndo(`+${percent}% к дистанции: ${label}`);
    setWeeks(nextWeeks);
    setQuickNotice(
      `+${percent}% к дистанции · ${label} · изменено тренировок: ${changed}`
    );
  };

  const undoQuick = () => {
    const last = quickHistory[quickHistory.length - 1];
    if (!last) return;
    setWeeks(last.weeks);
    setPaces(last.paces);
    setSelected(last.selected);
    setQuickHistory((prev) => prev.slice(0, -1));
    setQuickNotice(`Отменена проба: ${last.label}`);
  };

  const applyQuick = (
    kind:
      | 'add5'
      | 'add10'
      | 'skip'
      | 'up4'
      | 'down4'
      | 'loadWeek'
      | 'skipWeek'
      | 'sick5'
      | 'slower'
  ) => {
    setQuickNotice(null);
    const todayIso = new Date().toISOString().slice(0, 10);
    const tomorrow = addDays(todayIso, 1);
    if (kind === 'slower') {
      const base = paces ?? result?.paces ?? null;
      if (!base || Object.keys(base).length === 0) {
        setQuickNotice('Темпы ещё не рассчитаны — подождите пересчёт');
        return;
      }
      const next = { ...base };
      (
        ['tempo', 'intervals', 'fartlek', 'progression', 'hills'] as const
      ).forEach((key) => {
        if (next[key]) {
          next[key] = Math.round(Math.min(900, next[key] * 1.03));
        }
      });
      pushQuickUndo('темпы качественных −3%');
      setPaces(next);
      setQuickNotice('Темпы качественных замедлены на 3% — прогноз осторожнее');
      return;
    }
    if (kind === 'skipWeek' || kind === 'loadWeek') {
      if (!selectedWeek || selectedWeek.endDate < todayIso) {
        setQuickNotice('Выберите будущую неделю плана');
        return;
      }
      if (kind === 'skipWeek') {
        const sessions = (selectedWeek.sessions ?? []).filter(
          (item) => item.type === 'race'
        );
        if (
          sessions.length ===
          (selectedWeek.sessions ?? []).length
        ) {
          setQuickNotice(`В неделе ${selectedWeek.week} нечего пропускать`);
          return;
        }
        pushQuickUndo(`пропуск недели ${selectedWeek.week}`);
        updateWeek(selected, (week) => recompute(week, sessions));
        setQuickNotice(
          `Пропущена неделя ${selectedWeek.week} (${fmtDayRu(
            selectedWeek.startDate
          )}—${fmtDayRu(selectedWeek.endDate)})`
        );
        return;
      }
      const eligible = (selectedWeek.sessions ?? []).filter(
        (item) =>
          item.type !== 'strength' &&
          item.type !== 'race' &&
          (item.km ?? 0) > 0
      );
      if (eligible.length === 0) {
        setQuickNotice(`В неделе ${selectedWeek.week} нет объёма для разгрузки`);
        return;
      }
      pushQuickUndo(`разгрузка недели ${selectedWeek.week} −30%`);
      updateWeek(selected, (week) =>
        recompute(
          week,
          (week.sessions ?? []).map((item) => {
            if (
              item.type === 'strength' ||
              item.type === 'race' ||
              !item.km
            ) {
              return item;
            }
            return {
              ...item,
              km: Math.max(1, Math.round(item.km * 0.7 * 2) / 2),
            };
          })
        )
      );
      setQuickNotice(
        `Разгрузка недели ${selectedWeek.week}: объём −30%`
      );
      return;
    }
    if (kind === 'sick5') {
      const sickDays = new Set(
        Array.from({ length: 5 }, (_, index) => addDays(tomorrow, index))
      );
      let removed = 0;
      const nextWeeks = weeks.map((week) => {
        const sessions = (week.sessions ?? []).filter((session) => {
          if (session.type === 'race') return true;
          const dayIndex = DAYS.findIndex((item) => item.key === session.day);
          if (dayIndex < 0) return true;
          const date = addDays(week.startDate, dayIndex);
          const inSick = sickDays.has(date);
          if (inSick) removed += 1;
          return !inSick;
        });
        return removed > 0 ? recompute(week, sessions) : week;
      });
      if (removed === 0) {
        setQuickNotice('В ближайшие 5 дней нет тренировок для пропуска');
        return;
      }
      pushQuickUndo('болезнь 5 дней');
      setWeeks(
        weeks.map((week, index) => {
          const original = week.sessions ?? [];
          const kept = (nextWeeks[index].sessions ?? []).length;
          return kept === original.length ? week : nextWeeks[index];
        })
      );
      setQuickNotice(
        `Болезнь 5 дней: убрано тренировок ${removed} с ${fmtDayRu(tomorrow)}`
      );
      return;
    }
    if (kind === 'up4' || kind === 'down4') {
      const factor = kind === 'up4' ? 1.1 : 0.9;
      const indexes = weeks
        .map((week, index) => ({ week, index }))
        .filter(({ week }) => week.endDate >= todayIso)
        .slice(0, 4);
      if (indexes.length === 0) {
        setQuickNotice('Нет будущих недель для изменения');
        return;
      }
      pushQuickUndo(
        `${kind === 'up4' ? '+10%' : '−10%'} на ${indexes.length} нед.`
      );
      setWeeks((prev) =>
        prev.map((week, index) => {
          if (!indexes.some((item) => item.index === index)) return week;
          const sessions = (week.sessions ?? []).map((session) => {
            if (session.type === 'strength' || session.type === 'race') {
              return session;
            }
            if (!session.km) return session;
            const nextKm = Math.max(1, Math.round(session.km * factor * 2) / 2);
            return { ...session, km: nextKm };
          });
          return recompute(week, sessions);
        })
      );
      setSelected(indexes[0].index);
      setQuickNotice(
        `${kind === 'up4' ? '+10%' : '−10%'} на ${indexes.length} нед. с ${fmtDayRu(indexes[0].week.startDate)}`
      );
      return;
    }
    const weekIndex = weeks.findIndex(
      (week) => tomorrow >= week.startDate && tomorrow <= week.endDate
    );
    if (weekIndex < 0) {
      setQuickNotice('Завтра нет в будущих неделях плана');
      return;
    }
    const week = weeks[weekIndex];
    const dayKey = DAYS[
      Math.round(
        (Date.parse(`${tomorrow}T12:00:00Z`) -
          Date.parse(`${week.startDate}T12:00:00Z`)) /
          86400_000
      )
    ]?.key;
    if (!dayKey) {
      setQuickNotice('Не удалось определить день недели');
      return;
    }
    const existing = week.sessions?.find((item) => item.day === dayKey);
    if (kind === 'skip') {
      if (!existing) {
        setQuickNotice('Завтра нет тренировки — пропускать нечего');
        return;
      }
      pushQuickUndo(`пропуск ${fmtDayRu(tomorrow)}`);
      setDay(weekIndex, dayKey, null);
      setSelected(weekIndex);
      setQuickNotice(`Пропущена тренировка ${fmtDayRu(tomorrow)}`);
      return;
    }
    const delta = kind === 'add5' ? 5 : 10;
    if (existing?.type === 'strength' || existing?.type === 'race') {
      setQuickNotice('Завтра силовая или старт — ручное изменение недоступно');
      return;
    }
    pushQuickUndo(`+${delta} км на ${fmtDayRu(tomorrow)}`);
    if (existing && existing.km != null) {
      setDay(weekIndex, dayKey, { ...existing, km: existing.km + delta });
    } else {
      setDay(weekIndex, dayKey, {
        day: dayKey,
        type: 'easy',
        km: delta,
      });
    }
    setSelected(weekIndex);
    setQuickNotice(`+${delta} км на ${fmtDayRu(tomorrow)}`);
  };

  const weeksEditor = selectedWeek ? (
    <>
      <PlanWeekStrip
        weeks={weeks.map((week) => ({
          week: week.week,
          startDate: week.startDate,
          km: Math.round(weekVolume(week)),
        }))}
        selectedWeek={selectedWeek.week}
        onSelect={(weekNumber) => {
          const index = weeks.findIndex((week) => week.week === weekNumber);
          if (index >= 0) setSelected(index);
        }}
        currentWeek={weeks[currentWeekIndex]?.week ?? null}
        disabledWeek={(weekNumber) => {
          const index = weeks.findIndex((week) => week.week === weekNumber);
          return index >= 0 && weeks[index].endDate < today;
        }}
        ariaLabel="Недели ручного плана"
      />

      {(() => {
        const isCurrent = selectedWeek.week === weeks[currentWeekIndex]?.week;
        const phaseColor = PHASE_COLORS[selectedWeek.phase] ?? '#4a6fa5';
        const volume = weekVolume(selectedWeek);
        const longKm = weekLong(selectedWeek);
        const qualityCount = weekQuality(selectedWeek);
        const modelWeek = modelWeeksByStart.get(selectedWeek.startDate);
        const modelVol = modelWeek ? weekVolume(modelWeek) : null;
        const modelLong = modelWeek ? weekLong(modelWeek) : null;
        const modelQuality = modelWeek ? weekQuality(modelWeek) : null;
        const changed =
          JSON.stringify(selectedWeek.sessions ?? []) !==
          JSON.stringify(modelWeek?.sessions ?? []);
        const prevWeek = selected > 0 ? weeks[selected - 1] : null;
        const prevVol = prevWeek ? weekVolume(prevWeek) : 0;
        const growthPct =
          prevVol > 0 ? Math.round((volume / prevVol - 1) * 100) : null;
        const weekWarnings: string[] = [];
        if (growthPct != null && growthPct > 10) {
          weekWarnings.push(`объём +${growthPct}% к прошлой неделе (>10%)`);
        }
        if (longKm > 0 && volume > 0 && longKm > volume * 0.6) {
          weekWarnings.push('длинная больше 60% объёма недели');
        }
        if (qualityCount > 2) {
          weekWarnings.push('больше двух качественных за неделю');
        }
        return (
          <section
            className={`plan-week-block scenario-week${isCurrent ? ' is-current' : ''}`}
            aria-label={`Неделя ${selectedWeek.week}`}
          >
            <div className="plan-week-head">
              <div className="plan-week-title">
                <span className="plan-week-name">
                  Неделя {selectedWeek.week}
                  {isCurrent && <em className="plan-week-now">сейчас</em>}
                </span>
                <span className="plan-week-dates">
                  {fmtShort(selectedWeek.startDate)} —{' '}
                  {fmtShort(selectedWeek.endDate)}
                </span>
              </div>
              <span
                className={`plan-week-phase is-${selectedWeek.phase}`}
                style={{
                  color: phaseColor,
                  background: `${phaseColor}1c`,
                  borderColor: `${phaseColor}55`,
                }}
              >
                {PHASE_LABELS[selectedWeek.phase] ?? selectedWeek.phase}
              </span>
              <span className="plan-week-total">
                <span className="plan-week-km">
                  {Math.round(volume)}
                  <small>км</small>
                </span>
              </span>
            </div>
            <div className="plan-week-metrics">
              {longKm > 0 && (
                <span className="is-pending">
                  <AppIcon name="route" size={13} />
                  Длинная {Math.round(longKm)} км
                </span>
              )}
              {qualityCount > 0 && (
                <span className="is-pending">
                  <AppIcon name="bolt" size={13} />
                  Качество {qualityCount}
                </span>
              )}
              {changed && (
                <span className="scenario-week-changed">
                  <AppIcon name="edit" size={13} />
                  изменено вручную
                </span>
              )}
              {changed && modelWeek && (
                <span className="scenario-week-compare">
                  модель: {Math.round(modelVol ?? 0)} км · длинная{' '}
                  {Math.round((modelLong ?? 0) * 10) / 10} км · качество{' '}
                  {modelQuality ?? 0}
                </span>
              )}
              {weekWarnings.map((warning) => (
                <span className="scenario-week-warning" key={warning}>
                  ! {warning}
                </span>
              ))}
            </div>
            <div className="plan-week-days">
              {DAYS.map((day, dayIndex) => {
                const session = selectedWeek.sessions?.find(
                  (item) => item.day === day.key
                );
                const date = new Date(
                  Date.parse(`${selectedWeek.startDate}T12:00:00Z`) +
                    dayIndex * 86400_000
                )
                  .toISOString()
                  .slice(0, 10);
                const isToday = date === new Date().toISOString().slice(0, 10);
                const type = session?.type ?? 'rest';
                return (
                  <button
                    type="button"
                    key={day.key}
                    className={`plan-day scenario-plan-day type-${type}${
                      isToday ? ' is-today' : ''
                    }`}
                    onClick={() => openDayEditor(day.key)}
                    aria-label={`Изменить тренировку: ${day.label}, ${fmtShort(
                      date
                    )}`}
                  >
                    <span className="plan-day-content">
                      <span className="plan-day-date">
                        <b>{day.label}</b>
                        <small>{fmtShort(date)}</small>
                      </span>
                      <span className="plan-day-km">
                        {session?.type === 'strength'
                          ? '—'
                          : session?.km != null
                            ? `${session.km.toLocaleString('ru-RU', {
                                maximumFractionDigits: 1,
                              })} км`
                            : '—'}
                      </span>
                      <span className="plan-day-desc">
                        <span className="plan-day-title">
                          {session
                            ? TYPE_LABELS[session.type] ?? session.type
                            : 'Отдых'}
                          {session?.type === 'quality' && session.label && (
                            <span className="plan-day-tag is-nutrition">
                              {session.label}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="scenario-plan-day-edit">
                        <AppIcon name="edit" size={14} />
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="scenario-week-foot">
              <span>Клик по дню — изменить тренировку</span>
              {!isCurrent && (
                <Button
                  size="small"
                  text
                  onClick={() => setSelected(currentWeekIndex)}
                >
                  Текущая неделя
                </Button>
              )}
            </div>
          </section>
        );
      })()}
    </>
  ) : null;

  if (!plan) {
    return (
      <div className="account-card">
        <div className="account-hint">
          {error ?? 'Загружаем план модели…'}
        </div>
      </div>
    );
  }

  const todayIsoLocal = new Date().toISOString().slice(0, 10);
  const tomorrowIsoLocal = addDays(todayIsoLocal, 1);
  const tomorrowWeekIndex = weeks.findIndex(
    (week) =>
      tomorrowIsoLocal >= week.startDate && tomorrowIsoLocal <= week.endDate
  );
  const tomorrowWeek =
    tomorrowWeekIndex >= 0 ? weeks[tomorrowWeekIndex] : undefined;
  const tomorrowDayKey = tomorrowWeek
    ? DAYS[
        Math.round(
          (Date.parse(`${tomorrowIsoLocal}T12:00:00Z`) -
            Date.parse(`${tomorrowWeek.startDate}T12:00:00Z`)) /
            86400_000
        )
      ]?.key
    : undefined;
  const tomorrowSession = tomorrowWeek?.sessions?.find(
    (item) => item.day === tomorrowDayKey
  );
  const addBlocked =
    tomorrowWeekIndex < 0 ||
    tomorrowSession?.type === 'strength' ||
    tomorrowSession?.type === 'race';
  const addHintFor = (delta: number) =>
    addBlocked
      ? tomorrowWeekIndex < 0
        ? 'Завтра вне плана'
        : `Завтра ${TYPE_LABELS[tomorrowSession?.type ?? ''] ?? 'тренировка'} — изменить нельзя`
      : tomorrowSession && tomorrowSession.km != null
        ? `Было ${tomorrowSession.km} км → станет ${
            tomorrowSession.km + delta
          } км`
        : `Завтра отдых → добавим лёгкую ${delta} км`;
  const skipBlocked = !tomorrowSession;
  const skipHint = tomorrowSession
    ? `Убрать: ${TYPE_LABELS[tomorrowSession.type] ?? tomorrowSession.type}${
        tomorrowSession.km != null ? ` ${tomorrowSession.km} км` : ''
      }`
    : 'Завтра нет тренировки';
  const hasFutureWeeks = futureIndexes.length > 0;
  const selectedIsFuture = Boolean(selectedWeek && selectedWeek.endDate >= todayIsoLocal);
  const selectedTrainings = (selectedWeek?.sessions ?? []).filter(
    (item) => item.type !== 'race'
  );
  const selectedWeekLoadable = selectedTrainings.filter(
    (item) =>
      item.type !== 'strength' && item.type !== 'race' && (item.km ?? 0) > 0
  );
  const sickDaysSet = new Set(
    Array.from({ length: 5 }, (_, index) =>
      addDays(tomorrowIsoLocal, index)
    )
  );
  const sickCount = weeks.reduce((count, week) => {
    return (
      count +
      (week.sessions ?? []).filter((session) => {
        if (session.type === 'strength' || session.type === 'race') return false;
        const dayIndex = DAYS.findIndex((item) => item.key === session.day);
        if (dayIndex < 0) return false;
        return sickDaysSet.has(addDays(week.startDate, dayIndex));
      }).length
    );
  }, 0);
  const canSlowerPaces = Boolean(paces ?? result?.paces);
  const hasProbeEffect = Boolean(
    impact &&
      (Math.abs(impact.delta.totalLoad) > 0.5 ||
        Math.abs(impact.forecast.deltaSec ?? 0) >= 1 ||
        Math.abs(impact.readiness.deltaScore ?? 0) > 0.05 ||
        Math.abs(impact.delta.raceCtl ?? 0) > 0.005 ||
        impact.baseline.totals.sessions !== impact.scenario.totals.sessions)
  );

  const warningGroups = (() => {
    const raw = result?.warnings ?? [];
    const growthWeeks: number[] = [];
    const other: string[] = [];
    for (const warning of raw) {
      const match = warning.match(/^Неделя (\d+): объём растёт больше чем на 10/);
      if (match) growthWeeks.push(Number(match[1]));
      else other.push(warning);
    }
    const groups: string[] = [];
    if (growthWeeks.length > 0) {
      groups.push(
        `Резкий рост объёма (>10% за неделю): недели ${growthWeeks.join(', ')}. Это предупреждение, а не ошибка — расчёт не меняется.`
      );
    }
    return [...groups, ...other];
  })();

  const editDayOptions = DAYS.map((day, index) => {
    const start = selectedWeek?.startDate;
    return {
      value: day.key,
      label: start
        ? `${day.label} · ${fmtShort(addDays(start, index))}`
        : day.label,
    };
  });
  const editTargetValue = editTargetDay ?? editDay;
  const editTargetSession =
    editTargetDay && editTargetDay !== editDay
      ? selectedWeek?.sessions?.find((item) => item.day === editTargetDay)
      : null;

  const selectWeekFromTsb = (index: number) => {
    if (index < 0 || index >= weeks.length) return;
    if (weeks[index].endDate < todayIsoLocal) return;
    setSelected(index);
  };
  const selectDayFromTsb = (date: string) => {
    if (date < todayIsoLocal) return;
    const weekIndex = weeks.findIndex(
      (week) => date >= week.startDate && date <= week.endDate
    );
    if (weekIndex < 0) return;
    const dayIndex = Math.round(
      (Date.parse(`${date}T12:00:00Z`) -
        Date.parse(`${weeks[weekIndex].startDate}T12:00:00Z`)) /
        86400_000
    );
    const dayKey = DAYS[dayIndex]?.key;
    if (!dayKey) return;
    openDayEditor(dayKey, weekIndex);
  };

  return (
    <section className="prep-panel scenario-panel">
      <div className="prep-panel-head scenario-panel-head">
        <span className="account-title">
          <AppIcon name="science" size={20} /> Редактор плана
        </span>
        <span className="scenario-badges">
        <span className={`scenario-badge scenario-draft-state${matchesModel || matchesSaved ? ' is-saved' : ' is-dirty'}`}>
          {statusLabel}
        </span>
        {versions.find((item) => item.is_active) && (
          <span className="scenario-badge scenario-active-badge">
            применён в Забегах · v
            {versions.find((item) => item.is_active)?.version}
          </span>
        )}
        </span>
      </div>
      <div className="prep-panel-body scenario-panel-body">

      <div className="account-hint">
        <b>{plan.mainRace.name ?? 'Главный старт'}</b> · {plan.mainRace.date}{' '}
        · {raceDistance} км
        {plan.mainRace.targetTimeSec
          ? ` · цель ${fmtTarget(plan.mainRace.targetTimeSec)}`
          : ''}
        . План модели остаётся активным; здесь можно собрать свой вариант и
        сравнить его на графиках. Шаги ниже идут в порядке расчёта: факт →
        скорость → план → нагрузка → форма → прогноз → готовность.
        {savedAt && (
          <>
            <br />
            Черновик сохранён{' '}
            {new Date(savedAt).toLocaleString('ru-RU', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
            .
          </>
        )}
        {saveNotice && (
          <>
            <br />
            {saveNotice}
          </>
        )}
      </div>

      <div className="scenario-quick">
        <div className="scenario-quick-head">
          <div className="scenario-quick-title">
            <span className="scenario-quick-mark">
              <AppIcon name="science" size={16} />
            </span>
            <div>
              <b>Что если</b>
              <small>быстрый эксперимент с планом</small>
            </div>
          </div>
          <span
            className={`scenario-quick-hint${quickNotice ? ' is-active' : ''}`}
          >
            {quickNotice ?? 'пробный расчёт · изменения не сохраняются сами'}
          </span>
        </div>
        <div className="scenario-quick-groups">
          <div className="scenario-quick-group">
            <span className="scenario-quick-group-label">Один день</span>
            <div className="scenario-quick-grid">
              <button
                type="button"
                className="scenario-quick-card is-add"
                disabled={addBlocked}
                title={addHintFor(5)}
                onClick={() => applyQuick('add5')}
              >
                <span className="scenario-quick-card-icon">
                  <AppIcon name="add" size={17} />
                </span>
                <span className="scenario-quick-card-text">
                  <b>+5 км</b>
                  <small>завтра</small>
                </span>
              </button>
              <button
                type="button"
                className="scenario-quick-card is-add"
                disabled={addBlocked}
                title={addHintFor(10)}
                onClick={() => applyQuick('add10')}
              >
                <span className="scenario-quick-card-icon">
                  <AppIcon name="add" size={17} />
                </span>
                <span className="scenario-quick-card-text">
                  <b>+10 км</b>
                  <small>завтра</small>
                </span>
              </button>
              <button
                type="button"
                className="scenario-quick-card is-skip"
                disabled={skipBlocked}
                title={skipHint}
                onClick={() => applyQuick('skip')}
              >
                <span className="scenario-quick-card-icon">
                  <AppIcon name="event_busy" size={16} />
                </span>
                <span className="scenario-quick-card-text">
                  <b>Пропустить</b>
                  <small>{skipBlocked ? 'завтра отдых' : skipHint}</small>
                </span>
              </button>
            </div>
          </div>
          <div className="scenario-quick-group">
            <span className="scenario-quick-group-label">Четыре недели</span>
            <div className="scenario-quick-grid">
              <button
                type="button"
                className="scenario-quick-card is-up"
                disabled={!hasFutureWeeks}
                title="Увеличить объём будущих 4 недель на 10%"
                onClick={() => applyQuick('up4')}
              >
                <span className="scenario-quick-card-icon">
                  <AppIcon name="trending_up" size={17} />
                </span>
                <span className="scenario-quick-card-text">
                  <b>+10%</b>
                  <small>объём · 4 недели</small>
                </span>
              </button>
              <button
                type="button"
                className="scenario-quick-card is-down"
                disabled={!hasFutureWeeks}
                title="Уменьшить объём будущих 4 недель на 10%"
                onClick={() => applyQuick('down4')}
              >
                <span className="scenario-quick-card-icon">
                  <AppIcon name="trending_down" size={17} />
                </span>
                <span className="scenario-quick-card-text">
                  <b>−10%</b>
                  <small>объём · 4 недели</small>
                </span>
              </button>
            </div>
          </div>
        </div>
        <div className="scenario-dayboost">
          <div className="scenario-dayboost-head">
            <span className="scenario-quick-group-label">
              Объём по дням недели
            </span>
            <small>
              прибавить к дистанции будущих тренировок выбранного дня
            </small>
          </div>
          <div className="scenario-dayboost-row">
            <div className="scenario-boost-days" role="group" aria-label="День недели">
              <button
                type="button"
                className={`scenario-boost-chip${quickDay === 'all' ? ' is-active' : ''}`}
                onClick={() => setQuickDay('all')}
              >
                Все дни
              </button>
              {DAYS.map((day) => (
                <button
                  key={day.key}
                  type="button"
                  className={`scenario-boost-chip${quickDay === day.key ? ' is-active' : ''}`}
                  onClick={() => setQuickDay(day.key)}
                >
                  {day.label}
                </button>
              ))}
            </div>
            <div className="scenario-boost-pcts" role="group" aria-label="Процент к дистанции">
              {[1, 3, 5, 10].map((percent) => (
                <button
                  key={percent}
                  type="button"
                  className="scenario-boost-chip is-pct"
                  disabled={!hasFutureWeeks}
                  title={`Прибавить ${percent}% к дистанции: ${
                    quickDay === 'all'
                      ? 'все будущие дни'
                      : `каждый ${DAYS.find((d) => d.key === quickDay)?.label ?? ''}`
                  }`}
                  onClick={() => applyVolumeBoost(quickDay, percent)}
                >
                  +{percent}%
                </button>
              ))}
            </div>
          </div>
          <div className="scenario-dayboost-hint">
            {quickDay === 'all'
              ? 'Все будущие беговые дни'
              : `Каждый ${DAYS.find((d) => d.key === quickDay)?.label ?? ''} · будущие недели`}
            {' · '}выберите день и процент — результат пересчитается сразу
          </div>
        </div>
        <details className="scenario-quick-more">
          <summary>
            Ещё сценарии · болезнь, пропуск недели, разгрузка, темпы
          </summary>
          <div className="scenario-quick-grid is-more">
            <button
              type="button"
              className="scenario-quick-card is-sick"
              disabled={sickCount === 0}
              title={
                sickCount === 0
                  ? 'В ближайшие 5 дней нет тренировок'
                  : `Убрать тренировок: ${sickCount} с ${fmtDayRu(
                      tomorrowIsoLocal
                    )}`
              }
              onClick={() => applyQuick('sick5')}
            >
              <span className="scenario-quick-card-icon">
                <AppIcon name="event_busy" size={16} />
              </span>
              <span className="scenario-quick-card-text">
                <b>Болезнь 5 дн</b>
                <small>пропуск тренировок</small>
              </span>
            </button>
            <button
              type="button"
              className="scenario-quick-card is-week"
              disabled={!selectedIsFuture || selectedTrainings.length === 0}
              title={
                !selectedIsFuture
                  ? 'Выберите будущую неделю в обзоре'
                  : `Убрать тренировки недели ${selectedWeek?.week ?? ''}`
              }
              onClick={() => applyQuick('skipWeek')}
            >
              <span className="scenario-quick-card-icon">
                <AppIcon name="calendar_month" size={16} />
              </span>
              <span className="scenario-quick-card-text">
                <b>Пропустить неделю</b>
                <small>
                  {selectedIsFuture
                    ? `неделя ${selectedWeek?.week ?? ''} · ${Math.round(
                        selectedWeek ? weekVolume(selectedWeek) : 0
                      )} км`
                    : 'выберите будущую неделю'}
                </small>
              </span>
            </button>
            <button
              type="button"
              className="scenario-quick-card is-deload"
              disabled={!selectedIsFuture || selectedWeekLoadable.length === 0}
              title={
                !selectedIsFuture
                  ? 'Выберите будущую неделю в обзоре'
                  : `Уменьшить объём недели ${selectedWeek?.week ?? ''} на 30%`
              }
              onClick={() => applyQuick('loadWeek')}
            >
              <span className="scenario-quick-card-icon">
                <AppIcon name="trending_down" size={17} />
              </span>
              <span className="scenario-quick-card-text">
                <b>Разгрузка −30%</b>
                <small>выбранная неделя</small>
              </span>
            </button>
            <button
              type="button"
              className="scenario-quick-card is-pace"
              disabled={!canSlowerPaces}
              title="Замедлить темп и интервалы на 3% — проверить, насколько прогноз зависит от темпов"
              onClick={() => applyQuick('slower')}
            >
              <span className="scenario-quick-card-icon">
                <AppIcon name="speed" size={17} />
              </span>
              <span className="scenario-quick-card-text">
                <b>Темпы −3%</b>
                <small>качественные медленнее</small>
              </span>
            </button>
            <button
              type="button"
              className="scenario-quick-card is-long-boost"
              disabled={!hasFutureWeeks}
              title="Увеличить дистанцию всех будущих длинных тренировок на 5%"
              onClick={() => applyVolumeBoost('long', 5)}
            >
              <span className="scenario-quick-card-icon">
                <AppIcon name="route" size={17} />
              </span>
              <span className="scenario-quick-card-text">
                <b>Длинные +5%</b>
                <small>дистанция · все недели</small>
              </span>
            </button>
            <button
              type="button"
              className="scenario-quick-card is-quality-boost"
              disabled={!hasFutureWeeks}
              title="Увеличить дистанцию всех будущих качественных тренировок на 10%"
              onClick={() => applyVolumeBoost('quality', 10)}
            >
              <span className="scenario-quick-card-icon">
                <AppIcon name="bolt" size={17} />
              </span>
              <span className="scenario-quick-card-text">
                <b>Качественные +10%</b>
                <small>дистанция · все недели</small>
              </span>
            </button>
          </div>
        </details>
        {hasProbeEffect && (
          <div className="scenario-quick-effect">
            <span>Эффект пробы:</span>
            {impact && !busy ? (
              <>
                <b>
                  Δ HRSS{' '}
                  {fmtSignedNumber(impact.delta.totalLoad, 0)}
                </b>
                <b>
                  Δ CTL к старту{' '}
                  {fmtSignedNumber(impact.delta.raceCtl, 2)}
                </b>
                <b>
                  Δ T{' '}
                  {fmtSignedTime(impact.forecast.deltaSec)}
                </b>
                <b>
                  Δ готовность{' '}
                  {impact.readiness.deltaScore != null
                    ? fmtSignedNumber(impact.readiness.deltaScore, 1)
                    : '—'}
                </b>
              </>
            ) : (
              <span>считаем…</span>
            )}
          </div>
        )}
        <div className="scenario-quick-footer">
          <button
            type="button"
            className="scenario-quick-undo"
            disabled={quickHistory.length === 0}
            onClick={undoQuick}
          >
            <AppIcon name="undo" size={14} />
            Отменить пробу
            {quickHistory.length > 1 ? ` (${quickHistory.length})` : ''}
          </button>
          <Button
            size="small"
            outlined
            className={!matchesSaved && !matchesModel ? 'scenario-save-dirty' : undefined}
            disabled={versionBusy || matchesSaved}
            onClick={() => void saveVersion()}
          >
            <AppIcon name="save" size={15} />
            {savedVersion
              ? `Сохранить версию (v${savedVersion + 1})`
              : 'Сохранить версию'}
          </Button>
        </div>
      </div>

      <PlanWeekOverview
        weeks={overviewWeeks}
        modelWeeks={overviewModelWeeks}
        selectedWeek={selectedWeek?.week ?? null}
        onSelect={(weekNumber) => {
          const index = weeks.findIndex((week) => week.week === weekNumber);
          if (index >= 0) setSelected(index);
        }}
      />

      {weeksEditor}

      <PlanLiveAnalytics impact={impact} />

      {impact && (
        <TsbHistogram
          impact={impact}
          weeks={weeks}
          selectedWeekIndex={selected}
          onSelectWeek={selectWeekFromTsb}
          onSelectDay={selectDayFromTsb}
        />
      )}

      <PlanImpactTrace impact={impact} showPath={isOwner} />


      {paces && (
        <details className="scenario-paces-fold">
          <summary>Темпы будущих тренировок · влияют на HRSS, форму и вклад качества</summary>
        <div className="scenario-paces">
          <div className="scenario-paces-head">
            <div className="account-hint">
              <b>Темпы будущих тренировок</b> — допущение расчёта, а не цель.
              По ним считаются длительность и HRSS будущих тренировок, форма
              CTL/ATL/TSB и вклад качественных в G₀. По умолчанию взяты от
              целевого темпа: темп −5%, интервалы −12%, лёгкая +25%, длинная
              +18%. Медленнее цели — прогноз осторожнее; быстрее расчётных —
              сильнее не ускорит. Не уверены — не трогайте.
            </div>
            <Button
              size="small"
              text
              onClick={() => setPaces(null)}
              title="Вернуть темпы, рассчитанные моделью"
            >
              <AppIcon name="restart_alt" size={16} />
              <span>Автоматически</span>
            </Button>
          </div>
          <div className="scenario-pace-grid">
            {[
              ['easy', 'Лёгкая'],
              ['long', 'Длинная'],
              ['tempo', 'Темп'],
              ['intervals', 'Интервалы'],
            ].map(([key, label]) => (
              <PaceInput
                key={key}
                label={label}
                value={paces[key] ?? 0}
                onChange={(seconds) => setPace(key, seconds)}
              />
            ))}
          </div>
        </div>
        </details>
      )}

      <details className="scenario-assumptions">
        <summary>
          Проверка плана, допущения и версия сценария
          {warningGroups.length > 0
            ? ` · замечаний: ${warningGroups.length}`
            : ' · замечаний нет'}
        </summary>
        <div className="account-hint">
          «Сейчас» — сегодняшняя форма, план — сценарий к дате старта.
          Вклад плана ограничен потолком по объёму/CTL.
          {result?.version ? ` Версия сценария: ${result.version}.` : ''}
          {result?.inputs
            ? ` В расчёте: ${result.inputs.actualQuality} фактических качественных и ${result.inputs.actualLong} длинных + ${result.inputs.simulatedQuality} смоделированных и ${result.inputs.simulatedLong} длинных.`
            : ''}
        </div>
        {warningGroups.length > 0 ? (
          <ul className="scenario-warnings">
            {warningGroups.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        ) : (
          <div className="account-hint" style={{ marginTop: '0.35rem' }}>
            План проходит проверки: резких скачков объёма и нехватки длинных
            нет.
          </div>
        )}
      </details>

      {error && <div className="timeline-error">{error}</div>}

      <div className="scenario-actions">
        <Button
          size="small"
          outlined
          onClick={() => {
            setWeeks(cloneWeeks(modelWeeks));
            setSavedKey(null);
            setSavedVersion(null);
            setQuickNotice(null);
          }}
        >
          <AppIcon name="restart_alt" size={16} /> Сбросить к плану модели
        </Button>
        <Button
          size="small"
          text
          disabled={busy}
          onClick={() => void preview(weeks, paces)}
        >
          {busy ? 'Считаем…' : 'Пересчитать'}
        </Button>
        <Button
          size="small"
          outlined
          className={!matchesSaved && !matchesModel ? 'scenario-save-dirty' : undefined}
          disabled={versionBusy || matchesSaved}
          onClick={() => void saveVersion()}
        >
          <AppIcon name="save" size={16} />
          {versionBusy
            ? 'Сохраняем…'
            : savedVersion
              ? `Сохранить новую версию (v${savedVersion + 1})`
              : 'Сохранить версию'}
        </Button>
      </div>
      <div className="account-hint" style={{ marginTop: '0.35rem' }}>
        Сохранение создаёт версию ручного плана — активный план модели и
        оценка в «Забегах» не меняются.
      </div>

      {versions.length > 0 && (
        <details className="scenario-versions-fold">
          <summary>
            <b>Версии ручного плана</b>
            <span>
              {versions.length}
              {versions.some((item) => item.is_active) && (
                <Button
                  size="small"
                  text
                  disabled={versionBusy}
                  onClick={(event) => {
                    event.preventDefault();
                    void deactivateManual();
                  }}
                >
                  Вернуть авто-план
                </Button>
              )}
            </span>
          </summary>
          <div className="scenario-versions">
          {versions.slice(0, 10).map((item) => (
            <div
              className={`scenario-version-row${item.is_active ? ' is-active' : ''}`}
              key={item.id}
            >
              <span>
                <b>v{item.version}</b> ·{' '}
                {new Date(item.created_at).toLocaleString('ru-RU', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}{' '}
                · {item.weeks_count} нед · {Math.round(Number(item.total_km))} км
                {savedVersion === item.version ? ' · в редакторе' : ''}
                {item.is_active ? ' · применён в Забегах' : ''}
              </span>
              <div>
                {!item.is_active && (
                  <Button
                    size="small"
                    text
                    disabled={versionBusy}
                    onClick={() => void applyVersion(item.id)}
                  >
                    Применить
                  </Button>
                )}
                <Button
                  size="small"
                  text
                  disabled={versionBusy}
                  onClick={() => void loadVersion(item.id)}
                >
                  Загрузить
                </Button>
                <Button
                  size="small"
                  text
                  disabled={versionBusy}
                  onClick={() => void restoreVersion(item.id)}
                >
                  Откатить
                </Button>
              </div>
            </div>
          ))}
          </div>
        </details>
      )}

      <Dialog
        visible={editDay != null}
        onHide={() => { setEditDay(null); setEditTargetDay(null); }}
        header={`Тренировка · неделя ${selectedWeek?.week ?? ''}`}
        modal
        className="scenario-day-dialog mobile-compact-dialog"
        style={{ width: '420px', maxWidth: '94vw' }}
        footer={
          <div className="scenario-dialog-actions">
            {editType !== 'rest' && (
              <Button size="small" text severity="danger" onClick={removeDayEditor}>
                Убрать тренировку
              </Button>
            )}
            <Button size="small" text onClick={() => setEditDay(null)}>
              Отмена
            </Button>
            <Button size="small" onClick={saveDayEditor}>
              Сохранить
            </Button>
          </div>
        }
      >
        <div className="scenario-day-dialog-body">
          <label className="scenario-field">
            <span>День тренировки</span>
            <Dropdown
              value={editTargetValue}
              options={editDayOptions}
              onChange={(event) => setEditTargetDay(event.value)}
              className="w-full"
            />
          </label>
          {editTargetDay && editDay && editTargetDay !== editDay && (
            <div className="scenario-day-conflict">
              {editTargetSession
                ? `На ${
                    DAYS.find((item) => item.key === editTargetDay)?.label ??
                    editTargetDay
                  } уже есть тренировка — она будет заменена.`
                : `Тренировка будет перенесена: ${
                    DAYS.find((item) => item.key === editDay)?.label ?? editDay
                  } → ${
                    DAYS.find((item) => item.key === editTargetDay)?.label ??
                    editTargetDay
                  }.`}
            </div>
          )}
          <label className="scenario-field">
            <span>Тип тренировки</span>
            <Dropdown
              value={editType}
              options={TYPE_OPTIONS}
              onChange={(event) => changeEditType(event.value)}
              className="w-full"
            />
          </label>
          {editType !== 'rest' && editType !== 'strength' && (
            <div className="scenario-field">
              <span>Километраж</span>
              <DiscreteSlider
                value={editKm}
                min={1}
                max={60}
                step={0.5}
                onChange={setEditKm}
                display={`${editKm.toLocaleString('ru-RU', {
                  maximumFractionDigits: 1,
                })} км`}
                ariaLabel="Километраж тренировки"
              />
            </div>
          )}
          {editType === 'quality' && (
            <label className="scenario-field">
              <span>Вид качественной</span>
              <Dropdown
                value={editLabel}
                options={
                  QUALITY_OPTIONS.some((option) => option.value === editLabel)
                    ? QUALITY_OPTIONS
                    : [{ value: editLabel, label: editLabel }, ...QUALITY_OPTIONS]
                }
                onChange={(event) => setEditLabel(event.value)}
                className="w-full"
              />
            </label>
          )}
          <div className="account-hint">
            Изменение применится к неделе и сразу пересчитает прогноз и
            цепочку. Сохраните версию, если хотите вернуться к ней позже.
          </div>
        </div>
      </Dialog>

      </div>
    </section>
  );
}
