// src/pages/RacesTestPage.tsx
//
// Тестовая страница «Забеги» (`#/races-test`). Текущая `#/prepare` не
// изменяется. В центре — ближайший старт с прогнозом и оценкой готовности,
// остальные старты компактным списком, результаты — существующий PastRaces.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { forecastVersionLabel } from '../lib/forecastVersion';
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
  type Readiness,
} from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import DateField from '../components/DateField';
import KnowledgeCard from '../components/KnowledgeCard';
import LogoSpinner from '../components/LogoSpinner';
import MedicalWarning from '../components/MedicalWarning';
import PastRaces from '../components/PastRaces';
import SlideToConfirm from '../components/SlideToConfirm';
import TimeField from '../components/TimeField';
import { ReadinessBlock } from './PreparePage';
import { useBodyScrollLock } from '../lib/useBodyScrollLock';
import { useIsMobile } from '../lib/useIsMobile';
import { fmtDay, fmtShort, fmtTarget, km, todayIso } from '../lib/format';

interface Props {
  brand: string;
  ultraProfilesEnabled?: boolean;
  proPlansEnabled?: boolean;
  focusRaceId?: string | null;
  autoCreate?: boolean;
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
  planRole: 'auto' | 'main' | 'checkpoint' | 'training';
  notes: string;
  medicalAck: boolean;
}

interface ReadinessState {
  loading: boolean;
  data?: Readiness;
  error?: string;
}

const ROLE_LABELS: Record<'main' | 'checkpoint' | 'training', string> = {
  main: 'главный',
  checkpoint: 'контрольный',
  training: 'проходной',
};

const LEVEL_LABELS: Record<Readiness['level'], string> = {
  ready: 'готов',
  almost: 'почти готов',
  low: 'мало формы',
};

const DISTANCE_PRESETS = [5, 10, 21.1, 42.2];
const ULTRA_DISTANCE_PRESETS = [50, 100];

function raceRole(race: PlannedRace): 'main' | 'checkpoint' | 'training' {
  if (
    race.plan_role === 'main' ||
    race.plan_role === 'checkpoint' ||
    race.plan_role === 'training'
  ) {
    return race.plan_role;
  }
  return race.priority === 'A'
    ? 'main'
    : race.priority === 'C'
      ? 'training'
      : 'checkpoint';
}

function roleLetter(race: PlannedRace): 'A' | 'B' | 'C' {
  const role = raceRole(race);
  return role === 'main' ? 'A' : role === 'checkpoint' ? 'B' : 'C';
}

function isPresetDistance(value: number | null, presets: number[]): boolean {
  return value != null && presets.some((preset) => preset === value);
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

function fmtTime(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
    : `${m}:${String(ss).padStart(2, '0')}`;
}

function daysUntil(day: string): number {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86_400_000);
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
    return 'Нет подключённого устройства — подключите его в аккаунте или импортируйте историю.';
  }
  if (code === 'no_history') return 'Нет пробежек за последние 120 дней.';
  if (code === 'zepp_fetch_failed') return 'Устройство не ответило — попробуйте позже.';
  return 'Не получилось — попробуйте ещё раз.';
}

function dayBadge(date: string): { day: string; month: string } {
  const parsed = new Date(`${date.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { day: date.slice(8, 10), month: '' };
  }
  return {
    day: String(parsed.getDate()),
    month: parsed
      .toLocaleDateString('ru-RU', { month: 'short' })
      .replace('.', ''),
  };
}

function paywallText(reason: string): string {
  switch (reason) {
    case 'intermediate_starts':
      return 'Промежуточные B/C-старты и несколько активных планов доступны в «СмитРан Про». В бесплатном «Старте» — только главный старт.';
    case 'long_limit':
      return 'В бесплатном «Старте» можно вести только один активный план на полумарафон или марафон. Для второго длинного плана нужен «СмитРан Про».';
    case 'mixed_limit':
      return 'В бесплатном «Старте» — один длинный план ИЛИ до трёх планов на 10 км. Сейчас уже есть другой активный план.';
    case 'ultra_profiles':
      return 'Ультра-дистанции больше 42,2 км доступны в «СмитРан Про».';
    case 'mid_limit':
      return 'В бесплатном «Старте» доступно до трёх активных планов на 10 км.';
    default:
      return 'Этот сценарий доступен в «СмитРан Про». Оформите подписку в Аккаунте.';
  }
}

function ForecastsStrip({ items }: { items: RaceForecast[] }) {
  if (items.length === 0) return null;
  const current = items.filter((item) => item.is_current !== false);
  const archived = items.filter((item) => item.is_current === false);
  const shown = current.length > 0 ? current : items;
  return (
    <div className="rt-forecasts">
      <span className="rt-forecasts-label">Зафиксированный прогноз</span>
      {shown[0]?.forecast_at && (
        <span className="rt-forecasts-at">
          {fmtShort(shown[0].forecast_at)}
        </span>
      )}
      {shown.map((item) => (
        <span className="rt-forecast-item" key={item.id}>
          <em>
            {item.model_version.startsWith('lab') ? 'кандидат' : 'текущая'}
            {' · '}
            {forecastVersionLabel(item.model_version)}
          </em>
          <b>
            {item.predicted_sec ? fmtTime(item.predicted_sec) : 'нет данных'}
          </b>
          {item.interval_pct != null && (
            <span>±{Number(item.interval_pct).toFixed(1)}%</span>
          )}
          {item.error_pct != null && (
            <span className="rt-forecast-error">
              факт: {Number(item.error_pct) > 0 ? '+' : ''}
              {Number(item.error_pct).toFixed(1)}%
            </span>
          )}
        </span>
      ))}
      {current.length > 0 && archived.length > 0 && (
        <span className="rt-forecast-archived">
          архив:{' '}
          {archived
            .map(
              (item) =>
                `${forecastVersionLabel(item.model_version)} ${
                  item.predicted_sec ? fmtTime(item.predicted_sec) : '—'
                }`
            )
            .join(' · ')}
        </span>
      )}
      {shown[0]?.expected_sec != null && (
        <span className="rt-forecast-archived">
          сценарий к старту: ожидаемо {fmtTime(shown[0].expected_sec)}
          {shown[0].expected_gain_pct != null
            ? ` (−${Number(shown[0].expected_gain_pct)
                .toFixed(1)
                .replace('.', ',')}%)`
            : ''}
          {shown[0].optimistic_sec != null
            ? ` · оптимистично ${fmtTime(shown[0].optimistic_sec)}`
            : ''}
          {shown[0].optimistic_gain_pct != null
            ? ` (−${Number(shown[0].optimistic_gain_pct)
                .toFixed(1)
                .replace('.', ',')}%)`
            : ''}
        </span>
      )}
    </div>
  );
}

function ReadinessSummary({ data }: { data: Readiness }) {
  const expected = data.projection?.projectedLabel ?? data.plan?.projectedLabel;
  const improvement =
    data.projection?.improvementPct ?? data.plan?.improvementPct ?? null;
  const optimistic =
    data.projection?.optimisticLabel ?? data.plan?.projectedOptimisticLabel;
  const optimisticImprovement =
    data.projection?.optimisticImprovementPct ??
    data.plan?.optimisticImprovementPct ??
    null;
  return (
    <div className="rt-forecast-summary">
      <div>
        <span>Сейчас</span>
        <b>{data.predictedLabel}</b>
      </div>
      {data.targetTimeSec != null && (
        <div>
          <span>Цель</span>
          <b>{data.targetLabel}</b>
        </div>
      )}
      {expected && (
        <div className="is-projection">
          <span>Ожидаемо к старту</span>
          <b>{expected}</b>
          {improvement != null && (
            <em>−{String(improvement).replace('.', ',')}%</em>
          )}
          {optimistic && optimistic !== expected && (
            <small className="rt-projection-optimistic">
              оптимистично {optimistic}
              {optimisticImprovement != null
                ? ` (−${String(optimisticImprovement).replace('.', ',')}%)`
                : ''}
            </small>
          )}
        </div>
      )}
      <div>
        <span>Готовность сейчас</span>
        <b>
          {data.score}/100 · {LEVEL_LABELS[data.level]}
        </b>
      </div>
    </div>
  );
}

export default function RacesTestPage({
  brand,
  ultraProfilesEnabled = false,
  proPlansEnabled = false,
  focusRaceId,
  autoCreate = false,
  onBack,
  onOpenAccount,
  onOpenTraining,
  onHome,
}: Props) {
  const [planned, setPlanned] = useState<PlannedRace[]>([]);
  const [forecasts, setForecasts] = useState<RaceForecast[]>([]);
  const [plannedLoading, setPlannedLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(newForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [medicalAck, setMedicalAck] = useState<MedicalAckInfo | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [readiness, setReadiness] = useState<Record<string, ReadinessState>>({});
  const [tab, setTab] = useState<'starts' | 'results'>('starts');
  const [billingAccess, setBillingAccess] = useState<BillingState | null>(null);
  const [paywall, setPaywall] = useState<{ error: string; reason: string } | null>(
    null
  );

  const isMobile = useIsMobile(900);
  useBodyScrollLock(formOpen || paywall != null);

  useEffect(() => {
    if (!proPlansEnabled) {
      setBillingAccess(null);
      return;
    }
    let alive = true;
    api
      .billingMe()
      .then((res) => {
        if (alive) setBillingAccess(res);
      })
      .catch(() => undefined);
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

  const loadPlanned = useCallback(async () => {
    setPlannedLoading(true);
    setLoadError(null);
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
      setLoadError('Не удалось загрузить планируемые старты.');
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
      upcoming: planned
        .filter((race) => race.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date)),
      past: planned
        .filter((race) => race.date < today)
        .sort((a, b) => b.date.localeCompare(a.date)),
    };
  }, [planned]);

  const forecastsByRace = useMemo(() => {
    const map: Record<string, RaceForecast[]> = {};
    for (const forecast of forecasts) {
      (map[forecast.planned_race_id] ??= []).push(forecast);
    }
    return map;
  }, [forecasts]);

  const openCreate = () => {
    setEditingId(null);
    const base = newForm();
    if (proPlansEnabled && billingAccess && !isProAccess) {
      base.priority = 'A';
      base.planRole = 'main';
    }
    setForm(base);
    setFormError(null);
    setFormOpen(true);
  };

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

  useEffect(() => {
    if (!focusRaceId || plannedLoading) return;
    const target = document.getElementById(`race-${focusRaceId}`);
    if (!target) return;
    const timer = window.setTimeout(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [focusRaceId, plannedLoading, planned]);

  const autoCreateDone = useRef(false);
  useEffect(() => {
    if (!autoCreate || plannedLoading || autoCreateDone.current) return;
    autoCreateDone.current = true;
    if (planned.length === 0) openCreate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoCreate, plannedLoading, planned.length]);

  const save = async () => {
    if (!form.date || !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
      setFormError('Укажите дату старта.');
      return;
    }
    if (!form.distance || form.distance <= 0) {
      setFormError('Укажите дистанцию.');
      return;
    }
    if (form.distance > 42.5 && !ultraAllowed) {
      setFormError(
        'Ультра-дистанции больше 42,2 км — экспериментальный профиль, он пока выключен.'
      );
      return;
    }
    const needsMedicalAck = form.distance >= 10;
    const alreadyAcked = medicalAck?.acknowledged === true;
    if (needsMedicalAck && !alreadyAcked && !form.medicalAck) {
      setFormError('Подтвердите ознакомление с медицинским предупреждением.');
      return;
    }
    const targetSec = (form.hours ?? 0) * 3600 + (form.minutes ?? 0) * 60;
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
      } else {
        setFormError(
          code === 'medical_ack_required'
            ? 'Подтвердите ознакомление с медицинским предупреждением.'
            : code === 'ultra_disabled'
              ? 'Ультра-дистанции больше 42,2 км пока выключены.'
              : 'Не удалось сохранить старт.'
        );
      }
    } finally {
      setSaveBusy(false);
    }
  };

  const deleteEditing = async () => {
    const race = planned.find((item) => item.id === editingId);
    if (!race) return;
    setDeleteBusy(true);
    try {
      await api.plannedRaceDelete(race.id);
      setPlanned((prev) => prev.filter((item) => item.id !== race.id));
      setReadiness((prev) => {
        const next = { ...prev };
        delete next[race.id];
        return next;
      });
      setFormOpen(false);
      setEditingId(null);
    } catch {
      setFormError('Не удалось удалить старт.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const assess = async (race: PlannedRace) => {
    setReadiness((prev) => ({
      ...prev,
      [race.id]: { loading: true, data: prev[race.id]?.data },
    }));
    try {
      const res = await api.trainingReadiness({
        plannedRaceId: race.id,
        days: 90,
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

  const renderRaceCard = (race: PlannedRace, isPast = false) => {
    const state = readiness[race.id];
    const letter = roleLetter(race);
    const badge = dayBadge(race.date);
    return (
      <article
        className={`rt-race-card is-${raceRole(race)}${isPast ? ' is-past' : ''}`}
        key={race.id}
        id={`race-${race.id}`}
      >
        <div className="rt-race-head">
          <div className="rt-race-date" aria-hidden="true">
            <b>{badge.day}</b>
            <span>{badge.month}</span>
          </div>
          <div className="rt-race-info">
            <div className="rt-race-title-row">
              <b>{race.name ?? 'Старт'}</b>
              <span className={`rt-priority rt-priority--${letter}`}>
                {letter} · {ROLE_LABELS[raceRole(race)]}
                {(race.plan_role === 'auto' || !race.plan_role) && (
                  <AppIcon name="autorenew" size={11} />
                )}
              </span>
            </div>
            <span className="rt-race-meta">
              <span>{fmtDay(race.date)}</span>
              <span
                className={`rt-days-badge${
                  !isPast && daysUntil(race.date) <= 7 ? ' is-soon' : ''
                }${daysUntil(race.date) === 0 ? ' is-today' : ''}`}
              >
                {leftLabel(race.date)}
              </span>
              <span>
                {km(Number(race.distance_km))}
                {race.target_time_sec != null
                  ? ` · цель ${fmtTarget(race.target_time_sec)}`
                  : ''}
              </span>
            </span>
          </div>
          <button
            type="button"
            className="rt-icon-btn"
            aria-label="Править старт"
            title="Править"
            onClick={() => openEdit(race)}
          >
            <AppIcon name="edit" size={17} />
          </button>
        </div>

        <ForecastsStrip items={forecastsByRace[race.id] ?? []} />
        {race.notes && <p className="rt-notes">{race.notes}</p>}

        {!isPast && (
          <div className="rt-assessment">
            <div className="rt-assessment-head">
              <span className="rt-assessment-title">
                <AppIcon name="insights" size={16} /> Готовность сейчас и прогноз к старту
              </span>
              {state?.data ? (
                <span className={`rt-score is-${state.data.level}`}>
                  {state.data.score}/100 · {LEVEL_LABELS[state.data.level]}
                </span>
              ) : state?.loading ? (
                <span className="rt-soft">считаем…</span>
              ) : (
                <span className="rt-soft">не рассчитана</span>
              )}
            </div>
            {state?.loading && !state.data && (
              <div className="rt-assessment-loading">
                <LogoSpinner variant="dots" label="Расчёт оценки" />
                <span>Считаем готовность и прогноз…</span>
              </div>
            )}
            {state?.data && <ReadinessSummary data={state.data} />}
            {!state?.data && !state?.loading && (
              <div className="rt-assessment-empty">
                <span>
                  Прогноз времени, готовность и план подготовки появятся после
                  оценки.
                </span>
              </div>
            )}
            <div className="rt-race-actions">
              <Button
                size="small"
                outlined={Boolean(state?.data)}
                disabled={state?.loading}
                onClick={() => void assess(race)}
              >
                <AppIcon name="insights" size={16} />
                {state?.loading
                  ? 'Считаем…'
                  : state?.data
                    ? 'Обновить оценку и прогноз'
                    : 'Оценить готовность и прогноз'}
              </Button>
            </div>
            {state?.error && <div className="prep-error">{state.error}</div>}
            {state?.data && (
              <ReadinessBlock data={state.data} brand={brand} hideKey />
            )}
          </div>
        )}
        {isPast && state?.error && <div className="prep-error">{state.error}</div>}
      </article>
    );
  };

  return (
    <div className="timeline rt-page">
      <h1 className="sr-only">Забеги — тестовая версия</h1>
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="emoji_events" label="Забеги" onClick={onHome} />
        <div className="header-spacer" />
        <Button
          rounded
          text
          className="header-add-btn"
          aria-label="Добавить"
          onClick={() => {
            if (tab === 'starts') openCreate();
            else window.dispatchEvent(new Event('smithrun:new-race-result'));
          }}
        >
          <AppIcon name="add" size={22} />
        </Button>
        <Button rounded text aria-label="Тренировки" onClick={onOpenTraining}>
          <AppIcon name="sprint" size={20} />
        </Button>
        <Button rounded text aria-label="Аккаунт" onClick={onOpenAccount}>
          <AppIcon name="manage_accounts" size={20} />
        </Button>
      </header>

      <main className="timeline-main rt-main">
        <div className="rt-tabs" role="tablist" aria-label="Разделы забегов">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'starts'}
            className={`rt-tab${tab === 'starts' ? ' is-active' : ''}`}
            onClick={() => setTab('starts')}
          >
            <AppIcon name="flag" size={17} />
            <span>Старты</span>
            {upcoming.length > 0 && <em>{upcoming.length}</em>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'results'}
            className={`rt-tab${tab === 'results' ? ' is-active' : ''}`}
            onClick={() => setTab('results')}
          >
            <AppIcon name="emoji_events" size={17} />
            <span>Результаты</span>
          </button>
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

            {plannedLoading ? (
              <div className="rt-loading">
                <LogoSpinner variant="dots" label="Загрузка стартов" />
                <span>Загружаем старты…</span>
              </div>
            ) : loadError ? (
              <div className="rt-error">
                <span>{loadError}</span>
                <button
                  type="button"
                  className="rt-link"
                  onClick={() => void loadPlanned()}
                >
                  Повторить
                </button>
              </div>
            ) : upcoming.length === 0 ? (
              <div className="rt-empty">
                <span className="rt-empty-icon">
                  <AppIcon name="flag" size={32} />
                </span>
                <b>Планируемых стартов пока нет</b>
                <span>
                  Добавьте старт — под него появятся прогноз времени, оценка
                  готовности и план подготовки.
                </span>
                <Button size="small" onClick={openCreate}>
                  <AppIcon name="add" size={16} />
                  <span>Добавить старт</span>
                </Button>
              </div>
            ) : (
              <section className="rt-other">
                <div className="rt-section-head">
                  <h3>Планируемые старты</h3>
                  <span>{upcoming.length}</span>
                </div>
                <div className="rt-list">
                  {upcoming.map((race) => renderRaceCard(race))}
                </div>
              </section>
            )}

            {past.length > 0 && (
              <details className="rt-past">
                <summary>
                  <span>Прошедшие старты</span>
                  <span className="rt-past-count">{past.length}</span>
                  <AppIcon
                    name="expand_more"
                    size={18}
                    className="rt-past-chevron"
                  />
                </summary>
                <div className="rt-list rt-past-list">
                  {past.map((race) => renderRaceCard(race, true))}
                </div>
              </details>
            )}

            {!plannedLoading && upcoming.length > 0 && (
              <div className="rt-add-row">
                <Button size="small" text onClick={openCreate}>
                  <AppIcon name="add" size={16} />
                  <span>Добавить ещё старт</span>
                </Button>
              </div>
            )}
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
        className={`${
          isMobile ? 'race-dialog race-dialog--mobile' : 'race-dialog'
        } mobile-compact-dialog`}
        style={
          isMobile
            ? { width: '100vw', height: '100dvh', maxWidth: '100vw' }
            : { width: '720px', maxWidth: '96vw' }
        }
        modal
      >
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
                      {String(preset).replace('.', ',')} км
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={`prep-chip${form.customDistance ? ' is-active' : ''}`}
                  onClick={() => setForm({ ...form, customDistance: true })}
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
              acknowledgedAt={medicalAck?.acknowledged ? medicalAck.ackAt : null}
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
                Сдвиньте ползунок до конца — старт удалится вместе с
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
      </Dialog>
    </div>
  );
}
