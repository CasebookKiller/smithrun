// src/pages/GlobalPlanPage.tsx
//
// Общий план подготовки с учётом всех забегов: главный старт и контрольные.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import {
  api,
  type GlobalPlan,
  type PlanSession,
  type PlanWeek,
  type SavedPlan,
} from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import { fmtDay, fmtShort, km, todayIso } from '../lib/format';

interface Props {
  onBack: () => void;
  onOpenPrepare: () => void;
  onOpenRace: (raceId: string) => void;
  onHome: () => void;
}

interface ViewProps {
  onOpenPrepare: () => void;
  onOpenRace: (raceId: string) => void;
}

/** Что стоит за короткой формулировкой качественной тренировки. */
const QUALITY_HINTS: Record<string, string> = {
  'ровный + 4×100 м':
    'Качественная тренировка: ровный бег, в конце 4 ускорения по 100 м — быстро и расслабленно, не спринт.',
  'ровный + 6×100 м':
    'Качественная тренировка: ровный бег, в конце 6 ускорений по 100 м — быстрее темпа, но без закрепощения.',
  'фартлек 6×2 мин':
    'Качественная тренировка: 6 раз по 2 минуты быстрее, между ними 1–2 минуты лёгкого бега.',
  'темп 15–20 мин':
    'Качественная тренировка: 15–20 минут в пороговом темпе — коротко и по делу.',
  'темп 20–30 мин':
    'Качественная тренировка: 20–30 минут в пороговом темпе — «комфортно тяжело», говорить короткими фразами.',
  'темп 20–30 мин в целевом':
    'Качественная тренировка: 20–30 минут в темпе, в котором планируешь бежать старт.',
  'интервалы 6×800 м':
    'Качественная тренировка: 6 отрезков по 800 м в целевом темпе, между ними 2–3 минуты лёгкого бега.',
  'отрезки в целевом темпе':
    'Качественная тренировка: отрезки по 1–2 км в целевом темпе старта, между ними лёгкий бег.',
  '2×1 км в целевом темпе':
    'Качественная тренировка: 2 отрезка по 1 км в целевом темпе, между ними 2 минуты лёгкого бега.',
  '15 мин в целевом темпе':
    'Качественная тренировка: 15 минут в целевом темпе — держим ощущение стартового ритма.',
  'Только лёгкий бег':
    'Качественных тренировок нет — весь объём в лёгком темпе.',
  'Контрольный старт':
    'На этой неделе не качественная тренировка, а контрольный старт B или C: небольшая разгрузка до него и восстановление после.',
  'Восстановление':
    'Неделя после контрольного старта — объём снижен, качественной тренировки нет.',
  'Старт': 'Неделя главного старта — качественных тренировок нет.',
};

function qualityHint(quality: string): string | null {
  return QUALITY_HINTS[quality] ?? null;
}

/** Ярлыки качества недели: две тренировки — две подсказки. */
const SESSION_LABELS: Record<PlanSession['type'], string> = {
  long: 'длинная',
  quality: 'качество',
  easy: 'легко',
  strength: 'силовые',
  race: 'старт',
};

/** Тренировки недели по дням; для старых планов собираем из сводки. */
function weekSessions(week: PlanWeek): PlanSession[] {
  if (week.sessions) return week.sessions;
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
      list.push({ day: item.day, type: 'quality', km: null, label: item.label });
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

/** Дни недели: километры и типы тренировок, по одной строке на день. */
function weekDayRows(week: PlanWeek): Array<{
  day: string;
  km: number;
  labels: string[];
  actualKm: number | null;
  status?: 'done' | 'partial' | 'missed';
}> {
  const order: string[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const days = new Map<
    string,
    {
      km: number;
      labels: string[];
      actualKm: number | null;
      status?: 'done' | 'partial' | 'missed';
    }
  >();

  for (const session of weekSessions(week)) {
    const entry = days.get(session.day) ?? {
      km: 0,
      labels: [],
      actualKm: null,
      status: undefined,
    };
    if (session.km != null) entry.km += session.km;
    if (session.actualKm != null) {
      entry.actualKm = (entry.actualKm ?? 0) + session.actualKm;
    }
    if (session.status) entry.status = session.status;
    const label =
      session.type === 'quality'
        ? 'качество'
        : session.type === 'strength'
          ? 'силовые'
          : SESSION_LABELS[session.type];
    if (!entry.labels.includes(label)) entry.labels.push(label);
    days.set(session.day, entry);
  }

  return [...days.entries()]
    .sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
    .map(([day, info]) => ({
      day,
      km: Math.round(info.km * 10) / 10,
      labels: info.labels,
      actualKm:
        info.actualKm == null
          ? null
          : Math.round(info.actualKm * 10) / 10,
      status: info.status,
    }));
}

function statusMark(status?: 'done' | 'partial' | 'missed'): string {
  if (status === 'done') return '✓';
  if (status === 'partial') return '~';
  if (status === 'missed') return '✕';
  return '';
}

/** Строка по дням: «Пн 7.7 км качество · Вт 4.7 км легко + силовые». */
function weekDayLine(week: PlanWeek): string {
  return weekDayRows(week)
    .map((row) => {
      const km = row.km > 0 ? `${row.km} км` : '';
      const mark = statusMark(row.status);
      return `${DAY_LABELS[row.day] ?? row.day} ${km} ${row.labels.join(
        ' + '
      )}${mark ? ` ${mark}` : ''}`
        .replace(/\s+/g, ' ')
        .trim();
    })
    .join(' · ');
}

function weekQualityLabels(week: {
  quality: string;
  qualitySessions?: { label: string }[];
}): string[] {
  const labels = week.qualitySessions?.map((item) => item.label) ?? [];
  return labels.length > 0 ? [...new Set(labels)] : [week.quality];
}

const WORKOUT_LABELS: Record<string, string> = {
  long: 'длинная',
  quality: 'качество',
  easy: 'легко',
  strength: 'силовые',
};

const PHASE_LABELS: Record<string, string> = {
  base: 'база',
  build: 'объём',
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

function diffRaceList(
  planned: Array<{ id: string; name: string | null; date: string; priority: string }>,
  actual: Array<{ id: string; name: string | null; date: string; priority: string }>
): string[] {
  const changes: string[] = [];
  const before = new Map(planned.map((race) => [race.id, race]));
  const after = new Map(actual.map((race) => [race.id, race]));
  for (const [id, race] of after) {
    if (!before.has(id)) changes.push(`добавлен «${race.name ?? 'старт'}»`);
  }
  for (const [id, race] of before) {
    if (!after.has(id)) changes.push(`убран «${race.name ?? 'старт'}»`);
  }
  for (const [id, race] of after) {
    const old = before.get(id);
    if (!old) continue;
    if (old.date !== race.date) changes.push(`изменена дата «${race.name ?? 'старт'}»`);
    if (old.priority !== race.priority) {
      changes.push(`приоритет «${race.name ?? 'старт'}»: ${old.priority} → ${race.priority}`);
    }
  }
  if (changes.length === 0 && planned.length !== actual.length) {
    changes.push('изменилось количество стартов');
  }
  return changes;
}

function diffPlans(prev: GlobalPlan | null, next: GlobalPlan): string[] {
  if (!prev) return ['План построен заново.'];
  const changes: string[] = [];
  const before = new Map(prev.races.map((race) => [race.id, race]));
  const after = new Map(next.races.map((race) => [race.id, race]));

  for (const [id, race] of after) {
    if (!before.has(id)) {
      changes.push(`добавлен «${race.name ?? 'старт'}» на ${race.date}`);
    }
  }
  for (const [id, race] of before) {
    if (!after.has(id)) {
      changes.push(`убран «${race.name ?? 'старт'}» из будущих`);
    }
  }
  for (const [id, race] of after) {
    const old = before.get(id);
    if (!old) continue;
    if (old.date !== race.date) changes.push(`дата «${race.name ?? 'старт'}» изменена`);
    if (old.priority !== race.priority) {
      changes.push(`приоритет «${race.name ?? 'старт'}»: ${old.priority} → ${race.priority}`);
    }
  }
  if (prev.mainRace.id !== next.mainRace.id) {
    changes.push(
      `главный старт: ${prev.mainRace.name ?? 'старт'} → ${next.mainRace.name ?? 'старт'}`
    );
  }
  return changes;
}

export function GlobalPlanView({ onOpenPrepare, onOpenRace }: ViewProps) {
  const [plan, setPlan] = useState<GlobalPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedPlan | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [revising, setRevising] = useState(false);
  const [revisionNotice, setRevisionNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.globalPlan();
      setPlan(res.plan);
      const savedRes = await api.trainingPlan().catch(() => null);
      setSaved(savedRes?.plan ?? null);
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'no_planned_races'
          ? 'Нет планируемых стартов — добавь их в «Забегах».'
          : code === 'no_history' || code === 'zepp_not_linked'
            ? 'Нужна история пробежек и подключённое устройство.'
            : 'Не удалось построить общий план.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const savePlan = async () => {
    setSavingPlan(true);
    setNotice(null);
    try {
      await api.saveTrainingPlan();
      const res = await api.trainingPlan();
      setSaved(res.plan);
      setNotice('План сохранён — отмечай выполнение.');
    } catch {
      setNotice('Не удалось сохранить план.');
    } finally {
      setSavingPlan(false);
    }
  };

  const revisePlan = async () => {
    setRevising(true);
    setRevisionNotice(null);
    try {
      const res = await api.reviseTrainingPlan();
      const fresh = await api.trainingPlan();
      setSaved(fresh.plan);
      setRevisionNotice(
        `План пересобран: пик ${res.changes.oldPeakKm ?? '—'} → ${
          res.changes.newPeakKm
        } км/нед, ${res.changes.weeks} недель.`
      );
    } catch {
      setRevisionNotice('Не удалось пересобрать план.');
    } finally {
      setRevising(false);
    }
  };

  const setWorkoutStatus = async (
    id: string,
    status: 'planned' | 'done' | 'skipped' | 'missed'
  ) => {
    try {
      await api.updatePlanWorkout(id, status);
      setSaved((prev) =>
        prev
          ? {
              ...prev,
              workouts: prev.workouts.map((item) =>
                item.id === id ? { ...item, status } : item
              ),
            }
          : prev
      );
    } catch {
      setNotice('Не удалось отметить тренировку.');
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    setNotice(null);
    try {
      const res = await api.globalPlan();
      const changes = diffPlans(plan, res.plan);
      setPlan(res.plan);
      setPending([]);
      setNotice(
        changes.length > 0
          ? `План пересчитан: ${changes.join('; ')}.`
          : 'Изменений нет — план актуален.'
      );
    } catch {
      setNotice('Не удалось проверить старты.');
    } finally {
      setRefreshing(false);
    }
  };

  const checkChanges = useCallback(async () => {
    if (!plan) return;
    try {
      const res = await api.plannedRaces();
      const today = todayIso();
      const actual = res.items
        .filter((race) => race.date >= today)
        .map((race) => ({
          id: race.id,
          name: race.name,
          date: race.date,
          priority: race.priority,
        }));
      setPending(diffRaceList(plan.races, actual));
    } catch {
      /* не критично */
    }
  }, [plan]);

  useEffect(() => {
    if (!plan) return;
    void checkChanges();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkChanges();
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(() => void checkChanges(), 60000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(timer);
    };
  }, [plan, checkChanges]);

  const today = todayIso();
  const planFrom = new Date(Date.now() - 7 * 86400_000)
    .toISOString()
    .slice(0, 10);
  const currentWeek =
    plan?.weeks.find(
      (week) => today >= week.startDate && today <= week.endDate
    ) ??
    plan?.weeks[0] ??
    null;

  return (
    <>
        {loading && <div className="prep-loading">Строим общий план…</div>}
        {!loading && error && (
          <div className="prep-empty">
            <AppIcon name="event_busy" size={28} />
            <span>{error}</span>
            <Button size="small" text onClick={onOpenPrepare}>
              Открыть забеги
            </Button>
          </div>
        )}

        {!loading && !error && plan && (
          <>
            <section className="prep-summary">
              <button
                type="button"
                className="global-main-link"
                onClick={() => onOpenRace(plan.mainRace.id)}
                title="Открыть этот старт в «Забегах»"
              >
                <span className="account-subtitle">Главный старт</span>
                <span className="global-main-name">
                  {plan.mainRace.name ?? 'Старт'}
                  <AppIcon name="arrow_forward" size={18} />
                </span>
                <span className="global-main-meta">
                  {fmtDay(plan.mainRace.date)} ·{' '}
                  {km(plan.mainRace.distanceKm)} · приоритет{' '}
                  {plan.mainRace.priority}
                </span>
              </button>

              <div className="global-plan-note">
                Это расчётный план по всем указанным стартам: главный — роль
                A (или последний A), B — контрольные, C — проходные, они в план
                как забеги не входят. Если изменил старт или роль — нажми
                «Обновить план». Настройки тренировок применяются к
                сохранённому плану кнопкой «Пересобрать».
              </div>
              {pending.length > 0 && (
                <div className="global-stale">
                  <div>
                    <b>Старты изменились:</b> {pending.join('; ')}
                  </div>
                  <Button
                    size="small"
                    outlined
                    disabled={refreshing}
                    onClick={() => void refresh()}
                  >
                    <AppIcon name="refresh" size={17} />
                    {refreshing ? 'Пересчитываем…' : 'Обновить план'}
                  </Button>
                </div>
              )}
              {notice && <div className="prep-params-ok">{notice}</div>}

              <div className="prep-stats">
                <div className="prep-stat">
                  <span className="prep-stat-value">
                    {plan.weeks.length}
                  </span>
                  <span className="prep-stat-label">недель</span>
                </div>
                <div className="prep-stat">
                  <span className="prep-stat-value">{plan.peakKm}</span>
                  <span className="prep-stat-label">пик км/нед</span>
                </div>
                <div className="prep-stat">
                  <span className="prep-stat-value">
                    {plan.peakLongKm}
                  </span>
                  <span className="prep-stat-label">длинная, км</span>
                </div>
                <div className="prep-stat">
                  <span className="prep-stat-value">
                    {plan.races.length}
                  </span>
                  <span className="prep-stat-label">стартов</span>
                </div>
              </div>
            </section>

            {currentWeek && (
              <section className="prep-panel global-current">
                <div className="prep-panel-head">
                  <AppIcon name="calendar_month" size={18} />
                  <span>Текущая неделя</span>
                  <span className="prep-panel-count">
                    {currentWeek.week}-я
                  </span>
                </div>
                <div className="prep-panel-body">
                  <div className="global-week-grid">
                    <span>Фаза</span>
                    <b>
                      {PHASE_LABELS[currentWeek.phase] ?? currentWeek.phase}
                    </b>
                    <span>Объём</span>
                    <b>{currentWeek.km} км</b>
                    <span>Длинная</span>
                    <b>
                      {currentWeek.longKm} км
                      {currentWeek.longDay
                        ? ` · ${DAY_LABELS[currentWeek.longDay] ?? currentWeek.longDay}`
                        : ''}
                    </b>
                    <span>Качество</span>
                    <b>{currentWeek.quality}</b>
                    <span>Даты</span>
                    <b>
                      {fmtShort(currentWeek.startDate)} —{' '}
                      {fmtShort(currentWeek.endDate)}
                    </b>
                  </div>
                  {weekQualityLabels(currentWeek)
                    .filter((label) => qualityHint(label))
                    .map((label) => (
                      <div className="global-week-hint" key={label}>
                        {qualityHint(label)}
                      </div>
                    ))}
                  {weekDayRows(currentWeek).length > 0 && (
                    <div className="global-week-days">
                      <div className="global-week-days-head">По дням</div>
                      {weekDayRows(currentWeek).map((row) => (
                        <div className="global-week-day" key={row.day}>
                          <span>{DAY_LABELS[row.day] ?? row.day}</span>
                          <b>{row.km > 0 ? `${row.km} км` : '—'}</b>
                          <em>
                            {row.labels.join(' + ')}
                            {row.status && (
                              <span
                                className={`day-mark is-${row.status}`}
                                title={
                                  row.actualKm != null
                                    ? `Факт: ${row.actualKm} км`
                                    : undefined
                                }
                              >
                                {statusMark(row.status)}
                              </span>
                            )}
                            {row.status &&
                              row.actualKm != null &&
                              ` · факт ${row.actualKm} км`}
                          </em>
                        </div>
                      ))}
                    </div>
                  )}
                  {currentWeek.races.length > 0 && (
                    <div className="global-races">
                      {currentWeek.races.map((race) => (
                        <span
                          key={race.id}
                          className={`global-race-badge priority-${race.priority}`}
                        >
                          {race.name ?? 'Старт'} · {km(race.distanceKm)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            <details className="prep-panel" open>
              <summary className="prep-panel-head">
                <AppIcon name="view_timeline" size={18} />
                <span>Календарь</span>
                <span className="prep-panel-count">
                  {plan.weeks.length} нед.
                </span>
                <AppIcon
                  name="expand_more"
                  size={18}
                  className="prep-chevron"
                />
              </summary>
              <div className="prep-panel-body">
                {[...new Set(plan.weeks.flatMap(weekQualityLabels))]
                  .filter((quality) => qualityHint(quality))
                  .length > 0 && (
                  <details className="quality-legend">
                    <summary className="quality-legend-head">
                      <AppIcon name="help" size={16} />
                      <span>Расшифровка качества</span>
                      <AppIcon
                        name="expand_more"
                        size={16}
                        className="quality-legend-chevron"
                      />
                    </summary>
                    <div className="quality-legend-body">
                      <span className="quality-legend-note">
                        В неделю — 1 или 2 такие тренировки, по настройкам.
                        Ниже — что значит каждая.
                      </span>
                      {[...new Set(plan.weeks.flatMap(weekQualityLabels))]
                        .filter((quality) => qualityHint(quality))
                        .map((quality) => (
                          <div className="quality-legend-row" key={quality}>
                            <span className="quality-legend-key">
                              {quality}
                            </span>
                            <span>{qualityHint(quality)}</span>
                          </div>
                        ))}
                    </div>
                  </details>
                )}
                <div className="prep-plan-weeks global-weeks">
                  {plan.weeks.map((week) => (
                    <div
                      key={week.week}
                      className={`prep-plan-week phase-${week.phase}${
                        week.week === currentWeek?.week ? ' is-current' : ''
                      }`}
                    >
                      <span className="prep-plan-date">
                        с {fmtShort(week.startDate)}
                      </span>
                      <span className="prep-plan-phase">
                        {PHASE_LABELS[week.phase] ?? week.phase}
                      </span>
                      <b>{week.km} км</b>
                      <span>длинная {week.longKm} км</span>
                      <span className="prep-plan-quality">
                        {week.quality}
                        {week.sessionsPerDay === 2 ? ' · 2 трен./день' : ''}
                      </span>
                      <span className="global-week-sessions">
                        Дни: {weekDayLine(week)}
                      </span>
                      {week.races.length > 0 && (
                        <span className="global-races">
                          {week.races.map((race) => (
                            <span
                              key={race.id}
                              className={`global-race-badge priority-${race.priority}${
                                week.isMainRace ? ' is-main' : ''
                              }`}
                            >
                              {race.name ?? 'Старт'} · {race.date.slice(5)}
                            </span>
                          ))}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </details>

            <section className="prep-panel">
              <div className="prep-panel-head">
                <AppIcon name="checklist" size={18} />
                <span>Мой план</span>
                {saved && (
                  <span className="prep-panel-count">
                    {saved.workouts.filter((w) => w.status === 'done').length}/
                    {saved.workouts.length}
                  </span>
                )}
              </div>
              <div className="prep-panel-body">
                {!saved ? (
                  <>
                    <div className="prep-hint">
                      Сохрани план, чтобы отмечать тренировки и следить за
                      выполнением. Потом его можно будет корректировать после
                      пропусков.
                    </div>
                    <Button
                      size="small"
                      disabled={savingPlan}
                      onClick={() => void savePlan()}
                    >
                      <AppIcon name="checklist" size={17} />
                      {savingPlan ? 'Сохраняем…' : 'Использовать этот план'}
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="prep-hint">
                      Версия от {fmtDay(saved.createdAt)} · отмечай сделанное
                      или пропущенное.
                    </div>
                    {!saved.stale?.stale && (
                      <div className="plan-rebuild">
                        <Button
                          size="small"
                          text
                          disabled={savingPlan}
                          onClick={() => void savePlan()}
                        >
                          <AppIcon name="refresh" size={16} />
                          {savingPlan
                            ? 'Пересобираем…'
                            : 'Пересобрать по настройкам'}
                        </Button>
                      </div>
                    )}
                    {saved.stale?.stale && (
                      <div className="plan-revise">
                        <span>
                          План устарел: {saved.stale.reasons.join('; ')}.
                        </span>
                        <Button
                          size="small"
                          outlined
                          disabled={savingPlan}
                          onClick={() => void savePlan()}
                        >
                          {savingPlan ? 'Пересобираем…' : 'Пересобрать'}
                        </Button>
                      </div>
                    )}

                    {saved.progress && saved.progress.missed > 0 && (
                      <div className="plan-revise">
                        <span>
                          Пропущено {saved.progress.missed} — можно пересобрать
                          оставшиеся недели без догонялок.
                        </span>
                        <Button
                          size="small"
                          outlined
                          disabled={revising}
                          onClick={() => void revisePlan()}
                        >
                          {revising ? 'Пересобираем…' : 'Скорректировать план'}
                        </Button>
                      </div>
                    )}

                    {revisionNotice && (
                      <div className="prep-hint">{revisionNotice}</div>
                    )}

                    {saved.progress && (
                      <div className="plan-progress">
                        <div className="plan-progress-bar">
                          <span
                            style={{
                              width: `${saved.progress.percent}%`,
                            }}
                          />
                        </div>
                        <div className="prep-hint">
                          Выполнено {saved.progress.done} · пропущено{' '}
                          {saved.progress.missed} · осталось{' '}
                          {saved.progress.planned}
                        </div>
                      </div>
                    )}
                    {saved.workouts
                      .filter((w) => w.workout_date >= planFrom)
                      .slice(0, 24)
                      .map((w) => (
                        <div
                          className={`plan-workout status-${w.status}`}
                          key={w.id}
                        >
                          <span className="plan-workout-date">
                            {fmtShort(w.workout_date)}
                          </span>
                          <span
                            className={`plan-workout-type type-${w.type}`}
                          >
                            {WORKOUT_LABELS[w.type] ?? w.type}
                          </span>
                          <span className="plan-workout-note">
                            {w.distance_km
                              ? `${w.distance_km} км`
                              : w.note ?? ''}
                          </span>
                          <div className="plan-workout-actions">
                            <button
                              type="button"
                              className={
                                w.status === 'done' ? 'is-on' : undefined
                              }
                              aria-label="Сделано"
                              onClick={() =>
                                void setWorkoutStatus(
                                  w.id,
                                  w.status === 'done' ? 'planned' : 'done'
                                )
                              }
                            >
                              <AppIcon name="check" size={14} />
                            </button>
                            <button
                              type="button"
                              className={
                                w.status === 'missed' ? 'is-on' : undefined
                              }
                              aria-label="Пропущено"
                              onClick={() =>
                                void setWorkoutStatus(
                                  w.id,
                                  w.status === 'missed'
                                    ? 'planned'
                                    : 'missed'
                                )
                              }
                            >
                              <AppIcon name="close" size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                  </>
                )}
              </div>
            </section>

            {plan.warnings.length > 0 && (
              <section className="prep-panel">
                <div className="prep-panel-head">
                  <AppIcon name="warning" size={18} />
                  <span>Ограничения</span>
                </div>
                <div className="prep-panel-body">
                  <ul className="prep-plan-warnings">
                    {plan.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </div>
              </section>
            )}

            <section className="prep-panel">
              <div className="prep-panel-head">
                <AppIcon name="info" size={18} />
                <span>Как построен план</span>
              </div>
              <div className="prep-panel-body">
                <ul className="prep-plan-assumptions">
                  {plan.assumptions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </section>
      </>
    )}
    </>
  );
}

export default function GlobalPlanPage({
  onBack,
  onOpenPrepare,
  onOpenRace,
  onHome,
}: Props) {
  return (
    <div className="timeline">
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="event_note" label="План подготовки" onClick={onHome} />
        <div className="header-spacer" />
        <Button rounded text aria-label="Забеги" onClick={onOpenPrepare}>
          <AppIcon name="emoji_events" size={20} />
        </Button>
      </header>
      <main className="timeline-main">
        <GlobalPlanView onOpenPrepare={onOpenPrepare} onOpenRace={onOpenRace} />
      </main>
    </div>
  );
}
