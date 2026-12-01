// src/components/Dashboard.tsx
//
// Дашборд главной: форма за период, ближайший старт и текущая неделя плана.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';

import {
  api,
  type PeriodRecommendation,
  type PlannedRace,
  type TrainingSummary,
} from '../api';
import AppIcon from './AppIcon';
import { fmtShort, fmtTarget, km, todayIso } from '../lib/format';
import { getSummaryDays, saveSummaryDays } from '../lib/prefs';

interface Props {
  onOpenPrepare: () => void;
  onOpenRace: () => void;
}

const PERIODS = [90, 182, 365];
const PHASE_LABELS: Record<string, string> = {
  base: 'база',
  build: 'объём',
  peak: 'пик',
  taper: 'тейпер',
  race: 'старт',
};

function daysUntil(day: string): number {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400_000);
}

function trendText(value: number | null, unit = '%'): string {
  if (value == null) return '—';
  return `${value > 0 ? '+' : ''}${Math.round(value)}${unit}`;
}

function trendClass(value: number | null): string {
  if (value == null || Math.abs(value) < 1) return '';
  return value > 0 ? 'is-up' : 'is-down';
}

export default function Dashboard({ onOpenPrepare, onOpenRace }: Props) {
  const [days, setDays] = useState(getSummaryDays);
  const [summary, setSummary] = useState<TrainingSummary | null>(null);
  const [recommendation, setRecommendation] =
    useState<PeriodRecommendation | null>(null);
  const [planned, setPlanned] = useState<PlannedRace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (period: number) => {
    setLoading(true);
    setError(null);
    try {
      const [sum, races] = await Promise.all([
        api.trainingSummary(period),
        api.plannedRaces(),
      ]);
      setSummary(sum.summary);
      setRecommendation(sum.recommendation);
      setPlanned(races.items);
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'zepp_not_linked' ||
          code === 'zepp_not_configured' ||
          code === 'zepp_meta_incomplete'
          ? 'Подключи Zepp в аккаунте — появится форма и динамика.'
          : code === 'no_history'
            ? 'В Zepp пока нет пробежек за выбранный период.'
            : 'Не удалось загрузить сводку.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    saveSummaryDays(days);
    void load(days);
  }, [load, days]);

  const upcoming = useMemo(() => {
    const today = todayIso();
    return planned
      .filter((race) => race.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [planned]);

  const nextRace = upcoming[0] ?? null;
  const planRace =
    upcoming.find(
      (race) => race.priority === 'A' && race.training_plan != null
    ) ??
    upcoming.find((race) => race.training_plan != null) ??
    null;

  const currentWeek = useMemo(() => {
    if (!planRace?.training_plan) return null;
    const today = todayIso();
    return (
      planRace.training_plan.weeks.find(
        (week) => today >= week.startDate && today <= week.endDate
      ) ??
      planRace.training_plan.weeks[0] ??
      null
    );
  }, [planRace]);

  const weekly = useMemo(
    () => (summary?.weekly ?? []).slice(-26),
    [summary]
  );

  const trend = summary?.trend ?? {
    volumePct: null,
    pacePct: null,
    weeklyKmRecent: 0,
    weeklyKmPrev: 0,
  };
  const maxKm = Math.max(1, ...weekly.map((week) => week.km));

  if (loading && !summary) {
    return (
      <section className="dash">
        <div className="dash-card">
          <div className="dash-loading">Загружаем форму…</div>
        </div>
      </section>
    );
  }

  if (error && !summary) {
    return (
      <section className="dash">
        <div className="dash-card dash-empty">
          <AppIcon name="watch" size={28} />
          <span>{error}</span>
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
              <AppIcon name="trending_up" size={18} /> Форма
            </span>
            <div className="prep-period">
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
                  {trend.weeklyKmRecent} против{' '}
                  {trend.weeklyKmPrev} км/нед
                </span>
              </div>

              {weekly.length > 0 && (
                <div className="dash-bars" aria-label="Объём по неделям">
                  {weekly.map((week) => (
                    <span
                      key={week.weekStart}
                      className="dash-bar"
                      style={{
                        height: `${Math.max(
                          2,
                          Math.round((week.km / maxKm) * 100)
                        )}%`,
                      }}
                      title={`${fmtShort(week.weekStart)}: ${week.km} км`}
                    />
                  ))}
                </div>
              )}

              {recommendation && (
                <div className="dash-recommend">
                  <span>{recommendation.reason}</span>
                  {recommendation.days !== days && (
                    <Button
                      size="small"
                      text
                      onClick={() => setDays(recommendation.days)}
                    >
                      Период {recommendation.days} дн.
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </article>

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
              <Button size="small" text onClick={onOpenPrepare}>
                Открыть
              </Button>
            </>
          ) : (
            <div className="dash-empty-inline">
              <span>Планируемых стартов нет.</span>
              <Button size="small" text onClick={onOpenPrepare}>
                Добавить старт
              </Button>
            </div>
          )}
        </article>

        <article className="dash-card dash-week">
          <div className="dash-head">
            <span className="dash-title">
              <AppIcon name="calendar_month" size={18} /> Текущая неделя плана
            </span>
          </div>
          {planRace && currentWeek ? (
            <>
              <div className="dash-week-name">
                {planRace.name ?? 'Старт'} · {currentWeek.week}-я неделя
              </div>
              <div className="dash-week-note">
                План ближайшего старта; у других забегов — свои планы.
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
              <Button size="small" text onClick={onOpenPrepare}>
                Открыть
              </Button>
            </>
          ) : (
            <div className="dash-empty-inline">
              <span>Плана на текущую неделю пока нет.</span>
              <Button size="small" text onClick={onOpenPrepare}>
                Построить план
              </Button>
            </div>
          )}
        </article>
      </div>

      {error && <div className="dash-error">{error}</div>}

    </section>
  );
}
