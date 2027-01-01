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
import PlanImpactTrace from './PlanImpactTrace';
import { fmtTarget } from '../lib/format';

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

function fmtDelta(seconds: number | null): string {
  if (seconds == null) return '—';
  const rounded = Math.round(seconds);
  if (rounded === 0) return '0';
  return `${rounded > 0 ? '+' : '−'}${fmtTarget(Math.abs(rounded))}`;
}

function ScenarioForecastChart({ result }: { result: PlanScenarioResult | null }) {
  const rows = useMemo(() => {
    const items = [
      { key: 'current', label: 'Сейчас', color: '#8b93a7', seconds: result?.current?.seconds },
      { key: 'noPlan', label: 'Без плана', color: '#6aa9e0', seconds: result?.noPlan?.seconds },
      { key: 'modelPlan', label: 'План модели', color: '#7ec98f', seconds: result?.modelPlan?.seconds },
      { key: 'manual', label: 'Сценарий', color: '#e8a838', seconds: result?.manual?.seconds },
    ].filter((item): item is typeof item & { seconds: number } => item.seconds != null);
    if (items.length < 2) return null;
    const values = items.map((item) => item.seconds);
    const min = Math.min(...values);
    const max = Math.max(...values);
    return { items, min, max };
  }, [result]);

  if (!rows) return null;
  const width = 640;
  const rowH = 34;
  const top = 16;
  const left = 96;
  const right = width - 74;
  const height = top + rows.items.length * rowH + 22;
  const pad = Math.max(45, (rows.max - rows.min) * 0.12);
  const lo = rows.min - pad;
  const hi = rows.max + pad;
  const x = (seconds: number) => left + ((seconds - lo) / (hi - lo)) * (right - left);

  return (
    <div className="scenario-chart scenario-forecast-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Сравнение прогнозов на дату старта">
        <line x1={left} y1={top + rows.items.length * rowH - 12} x2={right} y2={top + rows.items.length * rowH - 12} stroke="rgba(255,255,255,0.1)" />
        {rows.items.map((item, index) => {
          const y = top + index * rowH + 10;
          const cx = x(item.seconds);
          return (
            <g key={item.key}>
              <text x={left - 10} y={y + 4} textAnchor="end" className="scenario-axis" fill="#c9cedb">
                {item.label}
              </text>
              <line x1={left} y1={y} x2={right} y2={y} stroke="rgba(255,255,255,0.06)" />
              <circle cx={cx} cy={y} r={5} fill={item.color} />
              <text x={cx + 10} y={y + 4} className="scenario-axis" fill="#e7e9ee">
                {fmtTarget(item.seconds)}
              </text>
            </g>
          );
        })}
        <text x={left} y={height - 4} className="scenario-axis">← быстрее</text>
        <text x={right} y={height - 4} textAnchor="end" className="scenario-axis">медленнее →</text>
      </svg>
    </div>
  );
}

function ScenarioChart({
  weeks,
  modelWeeks,
}: {
  weeks: PlanWeek[];
  modelWeeks: PlanWeek[];
}) {
  const series = useMemo(() => {
    const volumes = weeks.map(weekVolume);
    const longs = weeks.map(weekLong);
    const model = modelWeeks.map(weekVolume);
    const max = Math.max(10, ...volumes, ...model) * 1.08;
    return { volumes, longs, model, max };
  }, [weeks, modelWeeks]);

  const width = 640;
  const height = 200;
  const left = 28;
  const bottom = 158;
  const chartW = width - left - 12;
  const chartH = 118;
  const step = series.volumes.length > 0 ? chartW / series.volumes.length : chartW;
  const barW = Math.max(4, Math.min(18, step * 0.55));

  const point = (value: number, index: number) => {
    const x = left + step * index + step / 2;
    const y = bottom - (value / series.max) * chartH;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  return (
    <div className="scenario-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Объём и длинная по неделям">
        <line x1={left} y1={bottom} x2={width - 12} y2={bottom} stroke="rgba(255,255,255,0.14)" />
        <line x1={left} y1={bottom - chartH} x2={left} y2={bottom} stroke="rgba(255,255,255,0.14)" />
        <text x={left - 6} y={bottom - chartH + 4} textAnchor="end" className="scenario-axis">
          {Math.round(series.max)}
        </text>
        <text x={left - 6} y={bottom + 4} textAnchor="end" className="scenario-axis">
          0
        </text>
        {weeks.map((week, index) => {
          const value = series.volumes[index] ?? 0;
          const h = (value / series.max) * chartH;
          const x = left + step * index + (step - barW) / 2;
          return (
            <g key={`${week.week}-${index}`}>
              <rect
                x={x}
                y={bottom - h}
                width={barW}
                height={Math.max(0, h)}
                rx={2}
                fill={PHASE_COLORS[week.phase] ?? '#4a6fa5'}
                opacity={0.75}
              />
              {index % 4 === 0 && (
                <text
                  x={x + barW / 2}
                  y={bottom + 15}
                  textAnchor="middle"
                  className="scenario-axis"
                >
                  {week.week}
                </text>
              )}
            </g>
          );
        })}
        {series.model.length > 1 && (
          <polyline
            points={series.model.map((value, index) => point(value, index)).join(' ')}
            fill="none"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
        )}
        <polyline
          points={series.longs.map((value, index) => point(value, index)).join(' ')}
          fill="none"
          stroke="#e8a838"
          strokeWidth={2}
        />
        {series.longs.map((value, index) => (
          <circle
            key={`long-${index}`}
            cx={left + step * index + step / 2}
            cy={bottom - (value / series.max) * chartH}
            r={2.4}
            fill="#e8a838"
          />
        ))}
      </svg>
      <div className="scenario-legend">
        <span><i className="scenario-dot scenario-dot--km" /> объём</span>
        <span><i className="scenario-dot scenario-dot--long" /> длинная</span>
        <span><i className="scenario-dot scenario-dot--model" /> план модели</span>
      </div>
    </div>
  );
}

export default function PlanScenario() {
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
  const [editDay, setEditDay] = useState<DayKey | null>(null);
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

  const openDayEditor = (dayKey: DayKey) => {
    const session = selectedWeek?.sessions?.find((item) => item.day === dayKey);
    setEditDay(dayKey);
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
    if (editType === 'rest') {
      setDay(selected, editDay, null);
    } else {
      const type = editType as PlanSession['type'];
      setDay(selected, editDay, {
        day: editDay,
        type,
        km: type === 'strength' ? null : editKm,
        label:
          type === 'quality'
            ? editLabel
            : type === 'race'
              ? 'Старт'
              : undefined,
      });
    }
    setEditDay(null);
  };

  const removeDayEditor = () => {
    if (!editDay) return;
    setDay(selected, editDay, null);
    setEditDay(null);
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
        note: 'Ручной редактор',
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

  const applyQuick = (kind: 'add5' | 'add10' | 'skip' | 'up4' | 'down4') => {
    setQuickNotice(null);
    const todayIso = new Date().toISOString().slice(0, 10);
    const tomorrow = addDays(todayIso, 1);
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
        `${kind === 'up4' ? '+10%' : '−10%'} на ${indexes.length} нед. с ${indexes[0].week.startDate}`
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
      setDay(weekIndex, dayKey, null);
      setSelected(weekIndex);
      setQuickNotice(`Пропущена тренировка ${tomorrow}`);
      return;
    }
    const delta = kind === 'add5' ? 5 : 10;
    if (existing?.type === 'strength' || existing?.type === 'race') {
      setQuickNotice('Завтра силовая или старт — ручное изменение недоступно');
      return;
    }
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
    setQuickNotice(`+${delta} км на ${tomorrow}`);
  };

  const weeksEditor = (
    <>
      <PlanWeekStrip
        weeks={weeks.map((week) => ({
          week: week.week,
          startDate: week.startDate,
          km: Math.round(weekVolume(week)),
        }))}
        selectedWeek={selectedWeek?.week ?? null}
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

      {selectedWeek && (
        <div className="scenario-editor">
          <div className="scenario-editor-head">
            <b>
              Неделя {selectedWeek.week} · {PHASE_LABELS[selectedWeek.phase]}
            </b>
            <span>
              {selectedWeek.startDate} — {selectedWeek.endDate}
            </span>
            <div className="scenario-week-nav">
              <Button
                size="small"
                text
                disabled={prevSelectable == null}
                onClick={() => {
                  if (prevSelectable != null) setSelected(prevSelectable);
                }}
                aria-label="Предыдущая неделя"
              >
                ←
              </Button>
              <Button
                size="small"
                text
                disabled={selected === currentWeekIndex}
                onClick={() => setSelected(currentWeekIndex)}
              >
                Текущая
              </Button>
              <Button
                size="small"
                text
                disabled={nextSelectable == null}
                onClick={() => {
                  if (nextSelectable != null) setSelected(nextSelectable);
                }}
                aria-label="Следующая неделя"
              >
                →
              </Button>
            </div>
          </div>
          <div className="scenario-days-grid">
            {DAYS.map((day, dayIndex) => {
              const session = selectedWeek.sessions?.find(
                (item) => item.day === day.key
              );
              const date = new Date(
                Date.parse(`${selectedWeek.startDate}T12:00:00Z`) +
                  dayIndex * 86400_000
              ).toISOString().slice(0, 10);
              const short = new Date(`${date}T12:00:00Z`).toLocaleDateString(
                'ru-RU',
                { day: 'numeric', month: 'short' }
              );
              return (
                <button
                  type="button"
                  key={day.key}
                  className={`scenario-day-card${session ? ' has-session' : ' is-rest'}${session?.type === 'quality' ? ' is-quality' : ''}${session?.type === 'long' ? ' is-long' : ''}${session?.type === 'race' ? ' is-race' : ''}`}
                  onClick={() => openDayEditor(day.key)}
                  aria-label={`Изменить тренировку: ${day.label}, ${short}`}
                >
                  <span className="scenario-day-card-head">
                    <b>{day.label}</b>
                    <small>{short}</small>
                  </span>
                  {session ? (
                    <>
                      <span className={`scenario-day-type type-${session.type}`}>
                        {TYPE_LABELS[session.type] ?? session.type}
                      </span>
                      <span className="scenario-day-value">
                        {session.type === 'strength'
                          ? 'силовая'
                          : session.km != null
                            ? `${session.km.toLocaleString('ru-RU', {
                                maximumFractionDigits: 1,
                              })} км`
                            : '—'}
                      </span>
                      {session.type === 'quality' && session.label && (
                        <em className="scenario-day-note">{session.label}</em>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="scenario-day-type">Отдых</span>
                      <span className="scenario-day-value">—</span>
                    </>
                  )}
                  <span className="scenario-day-edit">
                    <AppIcon name="edit" size={14} />
                  </span>
                </button>
              );
            })}
          </div>
          <div className="scenario-week-summary">
            объём {Math.round(weekVolume(selectedWeek))} км · длинная{' '}
            {Math.round(weekLong(selectedWeek))} км · качественных{' '}
            {weekQuality(selectedWeek)}
          </div>
        </div>
      )}

    </>
  );

  if (!plan) {
    return (
      <div className="account-card">
        <div className="account-hint">
          {error ?? 'Загружаем план модели…'}
        </div>
      </div>
    );
  }

  return (
    <section className="prep-panel scenario-panel">
      <div className="prep-panel-head scenario-panel-head">
        <span className="account-title">
          <AppIcon name="science" size={20} /> Ручной редактор плана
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
        {plan.mainRace.name ?? 'Главный старт'}: {plan.mainRace.date} ·{' '}
        {raceDistance} км
        {plan.mainRace.targetTimeSec
          ? ` · цель ${fmtTarget(plan.mainRace.targetTimeSec)}`
          : ''}
        . План модели остаётся отдельно; здесь ручная песочница.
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
        <span>Что если:</span>
        <button type="button" className="prep-chip" onClick={() => applyQuick('add5')}>
          +5 км завтра
        </button>
        <button type="button" className="prep-chip" onClick={() => applyQuick('add10')}>
          +10 км завтра
        </button>
        <button type="button" className="prep-chip" onClick={() => applyQuick('skip')}>
          Пропустить завтра
        </button>
        <button type="button" className="prep-chip" onClick={() => applyQuick('up4')}>
          +10% на 4 недели
        </button>
        <button type="button" className="prep-chip" onClick={() => applyQuick('down4')}>
          −10% на 4 недели
        </button>
        <span className="scenario-quick-hint">
          {quickNotice ?? 'пробный расчёт, план не сохраняется'}
        </span>
      </div>

      <div className="scenario-forecasts">
        <div>
          <span>Сейчас</span>
          <b>{result?.current ? fmtTarget(result.current.seconds) : '—'}</b>
          <em>{busy ? 'считаем…' : 'по факту'}</em>
        </div>
        <div>
          <span>Без плана</span>
          <b>{result?.noPlan ? fmtTarget(result.noPlan.seconds) : '—'}</b>
          <em>
            {result?.noPlan && result?.current
              ? `${fmtDelta(result.noPlan.seconds - result.current.seconds)} к сегодня`
              : 'на дату старта'}
          </em>
        </div>
        <div>
          <span>План модели</span>
          <b>{result?.modelPlan ? fmtTarget(result.modelPlan.seconds) : '—'}</b>
          <em>
            {result?.modelPlan && result?.noPlan
              ? `${fmtDelta(result.modelPlan.seconds - result.noPlan.seconds)} к «без плана»`
              : result?.modelPlan?.intervalPct != null
                ? `±${Math.round(result.modelPlan.intervalPct)}%`
                : 'нет данных'}
          </em>
          {result?.modelPlan && result?.current && (
            <small>
              {fmtDelta(result.modelPlan.seconds - result.current.seconds)} к сегодня
            </small>
          )}
          {result?.modelPlan?.gainPct != null && (
            <small>проекция +{result.modelPlan.gainPct}%</small>
          )}
        </div>
        <div className="is-main">
          <span>Сценарий</span>
          <b>{result?.manual ? fmtTarget(result.manual.seconds) : '—'}</b>
          <em>
            {result?.deltaSec != null
              ? `${fmtDelta(result.deltaSec)} к плану модели`
              : '—'}
          </em>
          {result?.manual && result?.current && (
            <small>
              {fmtDelta(result.manual.seconds - result.current.seconds)} к сегодня
            </small>
          )}
          {result?.manual?.gainPct != null && (
            <small>проекция +{result.manual.gainPct}%</small>
          )}
        </div>
      </div>

      {result?.readiness && (
        <div className="scenario-readiness-line">
          <span>Готовность к старту:</span>
          <b>
            {result.readiness.modelPlan
              ? `${result.readiness.modelPlan.score}/100`
              : '—'}
          </b>
          <span>план модели →</span>
          <b>
            {result.readiness.manual
              ? `${result.readiness.manual.score}/100`
              : '—'}
          </b>
          <span>сценарий</span>
          {result.readiness.deltaScore != null &&
            result.readiness.deltaScore !== 0 && (
              <em>
                {result.readiness.deltaScore > 0 ? '+' : ''}
                {result.readiness.deltaScore}
              </em>
            )}
          {result.readiness.noPlan && (
            <span className="scenario-readiness-line-note">
              без плана {result.readiness.noPlan.score}/100
            </span>
          )}
        </div>
      )}

      {weeksEditor}

      <PlanImpactTrace impact={impact} />

      <ScenarioForecastChart result={result} />

      <div className="scenario-explain">
        <b>Почему план не быстрее «сейчас»</b>
        <span>
          «Сейчас» — форма на сегодня. К дате старта фактические быстрые
          пробежки стареют, а модель не добавляет прирост от объёма —
          она пересчитывает форму по пробежкам. План удерживает форму:
          {result?.noPlan && result?.modelPlan
            ? ` без плана ${fmtTarget(result.noPlan.seconds)} → план ${fmtTarget(result.modelPlan.seconds)}.`
            : ' сравнивайте план с «Без плана».'}
        </span>
      </div>

      <ScenarioChart weeks={weeks} modelWeeks={modelWeeks} />

      {paces && (
        <details className="scenario-paces-fold">
          <summary>Темпы будущих тренировок (допущение сценария)</summary>
        <div className="scenario-paces">
          <div className="scenario-paces-head">
            <div className="account-hint">
              <b>Темпы будущих тренировок</b> — допущение сценария, а не
              желаемый результат. По этим темпам модель строит
              смоделированные тренировки и уже по ним считает прогноз.
              Не знаете темп — не трогайте: по умолчанию они подставлены
              из формы и цели. Если качественные медленнее цели, прогноз
              станет осторожнее; быстрее автоматических — не ускорится.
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
        <summary>Допущения и версия сценария</summary>
        <div className="account-hint">
          «Сейчас» — сегодняшняя форма, план — сценарий к дате старта.
          Вклад плана ограничен потолком по объёму/CTL.
          {result?.version ? ` Версия сценария: ${result.version}.` : ''}
          {result?.inputs
            ? ` В расчёте: ${result.inputs.actualQuality} фактических качественных и ${result.inputs.actualLong} длинных + ${result.inputs.simulatedQuality} смоделированных и ${result.inputs.simulatedLong} длинных.`
            : ''}
        </div>
      </details>

      {result?.warnings?.length ? (
        <ul className="scenario-warnings">
          {result.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : null}

      {error && <div className="timeline-error">{error}</div>}

      <div className="scenario-actions">
        <Button
          size="small"
          outlined
          onClick={() => {
            setWeeks(cloneWeeks(modelWeeks));
            setSavedKey(null);
            setSavedVersion(null);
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
        <div className="scenario-versions">
          <div className="scenario-editor-head">
            <b>Версии ручного плана</b>
            <span>
              {versions.length}
              {versions.some((item) => item.is_active) && (
                <Button
                  size="small"
                  text
                  disabled={versionBusy}
                  onClick={() => void deactivateManual()}
                >
                  Вернуть авто-план
                </Button>
              )}
            </span>
          </div>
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
      )}

      <Dialog
        visible={editDay != null}
        onHide={() => setEditDay(null)}
        header={`${DAYS.find((item) => item.key === editDay)?.label ?? ''} · неделя ${selectedWeek?.week ?? ''}`}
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
