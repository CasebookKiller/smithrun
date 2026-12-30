// src/pages/GlobalPlanPage.tsx
//
// Общий план подготовки с учётом всех забегов: главный старт и контрольные.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import {
  api,
  type FitnessData,
  type GlobalPlan,
  type MorningReadiness,
  type SavedPlan,
} from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import PlanBoard from '../components/PlanBoard';
import HrZonesBlock from '../components/HrZonesBlock';
import { fmtDay, fmtShort, km, todayIso } from '../lib/format';
import { learnPath } from '../lib/router';

interface Props {
  isOwner: boolean;
  proAccess?: boolean;
  onBack: () => void;
  onOpenPrepare: () => void;
  onOpenRace: (raceId: string) => void;
  onHome: () => void;
}

interface ViewProps {
  isOwner: boolean;
  proAccess?: boolean;
  onOpenPrepare: () => void;
  onOpenRace: (raceId: string) => void;
  focusCurrentWeek?: boolean;
  onFocusCurrentWeekHandled?: () => void;
}

/** Что стоит за короткой формулировкой качественной тренировки. */
const QUALITY_HINTS: Record<string, string> = {
  'ровный + 4×100 м':
    'Качественная тренировка: ровный бег, в конце 4 ускорения по 100 м — быстро и расслабленно, не спринт.',
  'ровный + 6×100 м':
    'Качественная тренировка: ровный бег, в конце 6 ускорений по 100 м — быстрее темпа, но без закрепощения.',
  'фартлек 6×2 мин':
    'Качественная тренировка: 6 раз по 2 минуты быстрее, между ними 1–2 минуты лёгкого бега.',
  'прогрессия 6 км':
    'Короткая прогрессия: ровный бег, последние 2 км постепенно быстрее, без полной выкладки.',
  'прогрессия 8–10 км':
    'Прогрессивная: первую половину спокойно, к концу — быстрее; последние 2–3 км около целевого темпа.',
  'прогрессия 10–12 км':
    'Прогрессивная: длинный ровный бег с ускорением к концу; последние 2–4 км в целевом темпе.',
  'прогрессия в целевом темпе':
    'Прогрессивная в пике: последние 2–4 км в темпе старта, без ускорения выше цели.',
  'горки 4×60 м':
    'Горки на тейпере: 4 подъёма по 60 м быстро, вниз — спокойно.',
  'горки 6×60 м':
    'Горки: 6 подъёмов по 60 м, между ними лёгкий бег вниз.',
  'горки 8×60 м':
    'Горки: 8 подъёмов по 60 м, между ними лёгкий бег вниз.',
  'горки 8×90 м':
    'Горки в пике: 8 подъёмов по 90 м, вниз — восстановление.',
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
function weekQualityLabels(week: {
  quality: string;
  qualitySessions?: { label: string }[];
}): string[] {
  const labels = week.qualitySessions?.map((item) => item.label) ?? [];
  return labels.length > 0 ? [...new Set(labels)] : [week.quality];
}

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

export function GlobalPlanView({
  isOwner,
  proAccess = false,
  onOpenPrepare,
  onOpenRace,
  focusCurrentWeek = false,
  onFocusCurrentWeekHandled,
}: ViewProps) {
  const [plan, setPlan] = useState<GlobalPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedPlan | null>(null);
  const [morning, setMorning] = useState<MorningReadiness | null>(null);
  const [hrThresholds, setHrThresholds] = useState<FitnessData['thresholds'] | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [revising, setRevising] = useState(false);
  const [revisionNotice, setRevisionNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, savedRes, morningRes, fitnessRes] = await Promise.all([
        api.globalPlan(),
        api.trainingPlan().catch(() => null),
        api.trainingMorning().catch(() => null),
        api.trainingFitness(30).catch(() => null),
      ]);
      const savedPlan = savedRes?.plan ?? null;
      setPlan(mergeCurrentWeek(res.plan, savedPlan?.plan ?? null));
      setSaved(savedPlan);
      setMorning(morningRes?.readiness ?? null);
      setHrThresholds(fitnessRes?.thresholds ?? null);
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'no_planned_races'
          ? 'Нет планируемых стартов — добавь их в «Забегах».'
          : code === 'no_history' ||
              code === 'zepp_not_linked' ||
              code === 'zepp_not_configured' ||
              code === 'zepp_meta_incomplete'
            ? 'Нужна история пробежек и подключённое устройство (или импорт Strava).'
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
      const rebuilt = await api.globalPlan().catch(() => null);
      if (rebuilt) setPlan(rebuilt.plan);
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
    // Сначала показываем отметку, потом сохраняем: при медленной связи
    // кнопка не выглядит «мёртвой». Если сервер не ответил — откатываем.
    let previous: SavedPlan | null = null;
    setSaved((prev) => {
      previous = prev;
      return prev
        ? {
            ...prev,
            workouts: prev.workouts.map((item) =>
              item.id === id ? { ...item, status } : item
            ),
          }
        : prev;
    });
    try {
      await api.updatePlanWorkout(id, status);
    } catch {
      if (previous) setSaved(previous);
      setNotice('Не удалось отметить тренировку — нет связи. Попробуй ещё раз.');
    }
  };

  const readinessAction = async (
    workoutId: string,
    action: 'leave' | 'easier' | 'skip'
  ) => {
    if (action === 'leave') return;
    await api.planWorkoutReadiness(workoutId, action).catch(() => null);
    const fresh = await api.trainingPlan().catch(() => null);
    if (fresh) setSaved(fresh.plan);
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
  const isStale = saved?.stale?.stale === true;
  const hasMissed = (saved?.progress?.missed ?? 0) > 0;
  const qualityPast = (saved?.workouts ?? []).filter(
    (workout) => workout.type === 'quality' && workout.workout_date <= today
  );
  const qualityDone = qualityPast.filter(
    (workout) => workout.status === 'done'
  ).length;
  const qualityMissed = qualityPast.filter(
    (workout) => workout.status === 'missed'
  ).length;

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
                сохранённому плану кнопкой «Перестроить по настройкам».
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

              {(isOwner || proAccess) && (
                <div className="plan-report-entry">
                  <Button
                    size="small"
                    outlined
                    onClick={() => {
                      window.location.hash = '#/print/report';
                    }}
                  >
                    <AppIcon name="article" size={17} />
                    PDF-отчёт: форма, план и прогноз
                  </Button>
                  <Button
                    size="small"
                    outlined
                    onClick={() => {
                      window.location.hash = '#/print/planner';
                    }}
                  >
                    <AppIcon name="edit_note" size={17} />
                    Беговой дневник
                  </Button>
                </div>
              )}
            </section>

            <section className="prep-panel">
              <div className="prep-panel-head">
                <AppIcon name="checklist" size={18} />
                <span>План и выполнение</span>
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
                    {(qualityPast.length > 0 ||
                      (saved.qualityRuns?.count ?? 0) > 0) && (
                      <div className="plan-quality-count">
                        {qualityPast.length > 0 && (
                          <>
                            Качественные по плану:{' '}
                            <b>
                              {qualityDone} из {qualityPast.length}
                            </b>
                            {qualityMissed > 0 && (
                              <span> · пропущено {qualityMissed}</span>
                            )}
                          </>
                        )}
                        {saved.qualityRuns && saved.qualityRuns.count > 0 && (
                          <span>
                            {qualityPast.length > 0 ? ' · ' : ''}
                            фактически за {saved.qualityRuns.days} дн.:{' '}
                            <b>{saved.qualityRuns.count}</b>
                          </span>
                        )}
                      </div>
                    )}
                    {isStale ? (
                      <div className="plan-revise">
                        <span>
                          План устарел: {saved.stale?.reasons.join('; ')}.
                          Перестройка по настройкам учтёт их и начнёт с
                          сегодняшнего дня.
                        </span>
                        <Button
                          size="small"
                          outlined
                          disabled={savingPlan}
                          onClick={() => void savePlan()}
                        >
                          {savingPlan
                            ? 'Перестраиваем…'
                            : 'Перестроить по настройкам'}
                        </Button>
                      </div>
                    ) : hasMissed ? (
                      <div className="plan-revise">
                        <span>
                          Пропущено {saved.progress?.missed} — скорректируем
                          только текущую и будущие недели, без догонялок.{' '}
                          <a
                            className="dash-info-chip"
                            href={learnPath('korrektirovka-plana')}
                            title="Что такое корректировка плана"
                            aria-label="Что такое корректировка плана"
                          >
                            ?
                          </a>
                        </span>
                        <Button
                          size="small"
                          outlined
                          disabled={revising}
                          onClick={() => void revisePlan()}
                        >
                          {revising
                            ? 'Пересобираем…'
                            : 'Скорректировать'}
                        </Button>
                      </div>
                    ) : (
                      <div className="plan-rebuild">
                        <Button
                          size="small"
                          text
                          disabled={savingPlan}
                          onClick={() => void savePlan()}
                        >
                          <AppIcon name="refresh" size={16} />
                          {savingPlan
                            ? 'Перестраиваем…'
                            : 'Перестроить по настройкам'}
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
                  </>
                )}

                <PlanBoard
                  plan={plan}
                  saved={saved}
                  today={today}
                  readiness={morning}
                  focusCurrentWeek={focusCurrentWeek}
                  onFocusCurrentWeekHandled={onFocusCurrentWeekHandled}
                  onStatus={(workoutId, status) =>
                    void setWorkoutStatus(workoutId, status)
                  }
                  onReadinessAction={(workoutId, action) =>
                    void readinessAction(workoutId, action)
                  }
                />
              </div>
            </section>

            {hrThresholds && <HrZonesBlock thresholds={hrThresholds} variant="plan" />}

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

                <details className="prep-panel nutrition-panel">
                  <summary className="prep-panel-head">
                    <AppIcon name="restaurant" size={18} />
                    <span>Питание</span>
                    <span className="prep-panel-count">подсказки</span>
                    <AppIcon
                      name="expand_more"
                      size={18}
                      className="prep-chevron"
                    />
                  </summary>
                  <div className="prep-panel-body">
                    <div className="prep-hint">
                      Не пробуй новое на старте. Всё, что планируешь есть и
                      пить в гонке, проверь на длинных тренировках.
                    </div>
                    {[
                      {
                        title: 'Длинные: больше 90 минут или 18+ км',
                        items: [
                          'За 2–3 часа: 60–90 г углеводов, легко усваиваемое.',
                          'За 30–60 минут: 15–30 г углеводов, если рано встал.',
                          'Во время: 30–60 г углеводов в час; при хорошей тренированности — до 90 г.',
                          'Вода: 400–800 мл в час, в жару больше.',
                          'Соль/электролиты — если бежишь дольше 60 минут или жарко.',
                          'После: 1–1.2 г/кг углеводов и 20–30 г белка.',
                        ],
                      },
                      {
                        title: 'Неделя старта',
                        items: [
                          'За 2–3 дня: углеводы 6–8 г/кг в день.',
                          'Вода и соль — по жажде и погоде, без «заливания».',
                          'Никаких новых продуктов и добавок.',
                          'Вечером перед стартом — привычный ужин, не эксперимент.',
                        ],
                      },
                      {
                        title: 'Жара',
                        items: [
                          'Вода и электролиты каждые 15–20 минут, 500–1000 мл в час.',
                          'Снизить темп: пульс в жару выше при том же усилии.',
                          'Тяжёлую тренировку — в прохладное время суток.',
                        ],
                      },
                      {
                        title: 'ОФП и силовые',
                        items: [
                          'Белок 1.6–2.0 г/кг в день, 3–4 приёма.',
                          'Углеводы — вокруг тренировки, не отменять.',
                          'Не ставить силовую за день до длинной или качественной.',
                        ],
                      },
                    ].map((group) => (
                      <div className="nutrition-group" key={group.title}>
                        <b>{group.title}</b>
                        <ul>
                          {group.items.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </details>

            {(isOwner || proAccess) && (
              <details className="prep-panel stability-panel">
                <summary className="prep-panel-head">
                  <AppIcon name="accessibility_new" size={18} />
                  <span>Устойчивость</span>
                  <span className="stability-owner">только владелец</span>
                  <AppIcon
                    name="expand_more"
                    size={18}
                    className="prep-chevron"
                  />
                </summary>
                <div className="prep-panel-body">
                  <div className="prep-hint">
                    2 раза в неделю по 15–20 минут, лучше после лёгкого бега
                    или в отдельный день. Сначала техника, потом объём.
                  </div>
                  {[
                    {
                      title: 'ОФП',
                      items: [
                        'Приседания 3×12',
                        'Выпады 3×10 на ногу',
                        'Отжимания 3×8',
                        'Планка 3×40 сек',
                      ],
                    },
                    {
                      title: 'СБУ',
                      items: [
                        'Семенящий бег 4×30 м',
                        'Высокое бедро 4×30 м',
                        'Захлёст голени 4×30 м',
                        'Подскоки 4×20 м',
                      ],
                    },
                    {
                      title: 'Стопы',
                      items: [
                        'Подъёмы на носки 3×15',
                        'Эспандер на стопу 3×12',
                        'Баланс на одной ноге 3×30 сек',
                      ],
                    },
                    {
                      title: 'Голеностоп',
                      items: [
                        'Мобилити у стены 2×10',
                        '«Алфавит» стопой 2 круга',
                        'Баланс с закрытыми глазами 3×20 сек',
                      ],
                    },
                  ].map((category) => (
                    <div className="stability-group" key={category.title}>
                      <b>{category.title}</b>
                      <ul>
                        {category.items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </details>
            )}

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

/** Сохранённая текущая неделя важнее свежего пересчёта: не меняем план без согласия. */
function mergeCurrentWeek(plan: GlobalPlan, saved: GlobalPlan | null): GlobalPlan {
  if (!saved) return plan;
  const today = todayIso();
  const savedWeek = saved.weeks.find(
    (week) => week.startDate <= today && week.endDate >= today
  );
  if (!savedWeek) return plan;
  // Номер недели берём из свежего плана: в сохранённом он мог остаться
  // от старой нумерации — иначе «Неделя 2» показывалась бы дважды.
  // Факт и статус дней (`actualKm`, `status`) приходят только в свежем
  // плане — в сохранённом их нет, поэтому переносим их в подменяемую неделю.
  return {
    ...plan,
    weeks: plan.weeks.map((week) => {
      if (week.startDate !== savedWeek.startDate) return week;
      const fresh = new Map(
        (week.sessions ?? []).map((session) => [
          `${session.day}|${session.type}`,
          session,
        ])
      );
      const sessions = savedWeek.sessions?.map((session) => {
        const computed = fresh.get(`${session.day}|${session.type}`);
        if (!computed) return session;
        return {
          ...session,
          actualKm: computed.actualKm ?? session.actualKm,
          status: computed.status ?? session.status,
        };
      });
      return {
        ...savedWeek,
        week: week.week,
        ...(sessions ? { sessions } : {}),
      };
    }),
  };
}

export default function GlobalPlanPage({
  isOwner,
  proAccess = false,
  onBack,
  onOpenPrepare,
  onOpenRace,
  onHome,
}: Props) {
  return (
    <div className="timeline">
      <h1 className="sr-only">План</h1>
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
        <GlobalPlanView
          isOwner={isOwner}
          proAccess={proAccess}
          onOpenPrepare={onOpenPrepare}
          onOpenRace={onOpenRace}
        />
      </main>
    </div>
  );
}
