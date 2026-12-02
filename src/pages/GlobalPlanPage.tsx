// src/pages/GlobalPlanPage.tsx
//
// Общий план подготовки с учётом всех забегов: главный старт и контрольные.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type GlobalPlan } from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import { fmtDay, fmtShort, km, todayIso } from '../lib/format';

interface Props {
  onBack: () => void;
  onOpenPrepare: () => void;
  onHome: () => void;
}

interface ViewProps {
  onOpenPrepare: () => void;
}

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

export function GlobalPlanView({ onOpenPrepare }: ViewProps) {
  const [plan, setPlan] = useState<GlobalPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.globalPlan();
      setPlan(res.plan);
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
              <div className="account-subtitle">Главный старт</div>
              <div className="global-main-name">
                {plan.mainRace.name ?? 'Старт'}
              </div>
              <div className="global-main-meta">
                {fmtDay(plan.mainRace.date)} ·{' '}
                {km(plan.mainRace.distanceKm)} · приоритет{' '}
                {plan.mainRace.priority}
              </div>

              <div className="global-plan-note">
                Это расчётный план по всем указанным стартам: главный — последний
                приоритет A, остальные идут как контрольные. Если добавил старт
                или изменил приоритет — нажми «Обновить план».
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
                        {week.longDay
                          ? ` · длинная ${DAY_LABELS[week.longDay] ?? week.longDay}`
                          : ''}
                        {week.sessionsPerDay === 2 ? ' · 2 трен./день' : ''}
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
        <GlobalPlanView onOpenPrepare={onOpenPrepare} />
      </main>
    </div>
  );
}
