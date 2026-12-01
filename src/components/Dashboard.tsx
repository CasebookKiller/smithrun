// src/components/Dashboard.tsx
//
// Дашборд главной: форма за период, ближайший старт и текущая неделя плана.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';

import {
  api,
  type AthleteSettings,
  type DayKey,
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
const ALL_DAYS: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_LABELS: Record<DayKey, string> = {
  mon: 'Пн',
  tue: 'Вт',
  wed: 'Ср',
  thu: 'Чт',
  fri: 'Пт',
  sat: 'Сб',
  sun: 'Вс',
};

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
  const [settings, setSettings] = useState<AthleteSettings | null>(null);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (period: number) => {
    setLoading(true);
    setError(null);
    try {
      const [sum, races, cfg] = await Promise.all([
        api.trainingSummary(period),
        api.plannedRaces(),
        api.trainingSettings().catch(() => null),
      ]);
      setSummary(sum.summary);
      setRecommendation(sum.recommendation);
      setPlanned(races.items);
      if (cfg) setSettings(cfg.settings);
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
    upcoming.find((race) => race.training_plan != null) ?? null;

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

  const updateSettings = (patch: Partial<AthleteSettings>) => {
    setSettings((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const toggleTrainingDay = (day: DayKey) => {
    setSettings((prev) => {
      if (!prev) return prev;
      const has = prev.trainingDays.includes(day);
      if (has && prev.trainingDays.length === 1) return prev;
      const trainingDays = has
        ? prev.trainingDays.filter((item) => item !== day)
        : [...prev.trainingDays, day];
      return {
        ...prev,
        trainingDays,
        longDay: trainingDays.includes(prev.longDay)
          ? prev.longDay
          : trainingDays[0],
      };
    });
  };

  const setLongDay = (day: DayKey) => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            longDay: day,
            trainingDays: prev.trainingDays.includes(day)
              ? prev.trainingDays
              : [...prev.trainingDays, day],
          }
        : prev
    );
  };

  const toggleStrengthDay = (day: DayKey) => {
    setSettings((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        strengthDays: prev.strengthDays.includes(day)
          ? prev.strengthDays.filter((item) => item !== day)
          : [...prev.strengthDays, day],
      };
    });
  };

  const toggleSessionTime = (time: 'morning' | 'evening') => {
    setSettings((prev) => {
      if (!prev) return prev;
      const has = prev.sessionTimes.includes(time);
      if (has && prev.sessionTimes.length === 1) return prev;
      return {
        ...prev,
        sessionTimes: has
          ? prev.sessionTimes.filter((item) => item !== time)
          : [...prev.sessionTimes, time],
      };
    });
  };

  const saveSettings = async () => {
    if (!settings) return;
    setSettingsSaving(true);
    setSettingsNotice(null);
    try {
      const res = await api.saveTrainingSettings(settings);
      setSettings(res.settings);
      setSettingsNotice('Сохранено');
    } catch {
      setSettingsNotice('Не удалось сохранить');
    } finally {
      setSettingsSaving(false);
    }
  };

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
      {settings && (
        <article className="dash-card dash-params">
          <div className="dash-head">
            <span className="dash-title">
              <AppIcon name="tune" size={18} /> Параметры тренировок
            </span>
            <span className="dash-params-note">расписание атлета — для всех планов</span>
            <Button
              size="small"
              text
              disabled={settingsSaving}
              onClick={() => void saveSettings()}
            >
              {settingsSaving ? 'Сохраняем…' : 'Сохранить'}
            </Button>
          </div>

          <div className="param-row">
            <span className="param-label">Дни</span>
            <div className="param-chips">
              {ALL_DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  className={`prep-chip${settings.trainingDays.includes(day) ? ' is-active' : ''}`}
                  onClick={() => toggleTrainingDay(day)}
                >
                  {DAY_LABELS[day]}
                </button>
              ))}
            </div>
          </div>

          <div className="param-row">
            <span className="param-label">Длинная</span>
            <Dropdown
              value={settings.longDay}
              options={settings.trainingDays.map((day) => ({
                label: DAY_LABELS[day],
                value: day,
              }))}
              onChange={(e) => setLongDay(e.value as DayKey)}
              className="param-select"
            />
            <span className="param-label">Мин. длинная</span>
            <InputNumber
              value={settings.minLongKm}
              onChange={(e) =>
                updateSettings({ minLongKm: e.value ?? 0 })
              }
              min={0}
              max={100}
              maxFractionDigits={1}
              suffix=" км"
              locale="ru-RU"
              useGrouping={false}
              inputClassName="prep-number-sm"
            />
          </div>

          <div className="param-row">
            <span className="param-label">В день</span>
            <div className="param-chips">
              {[1, 2].map((count) => (
                <button
                  key={count}
                  type="button"
                  className={`prep-chip${settings.sessionsPerDay === count ? ' is-active' : ''}`}
                  onClick={() => updateSettings({ sessionsPerDay: count as 1 | 2 })}
                >
                  {count}
                </button>
              ))}
            </div>
            <span className="param-label">Время</span>
            <div className="param-chips">
              {[
                ['morning', 'Утро'],
                ['evening', 'Вечер'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`prep-chip${settings.sessionTimes.includes(value as 'morning' | 'evening') ? ' is-active' : ''}`}
                  onClick={() =>
                    toggleSessionTime(value as 'morning' | 'evening')
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="param-row">
            <span className="param-label">Силовые</span>
            <div className="param-chips">
              {ALL_DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  className={`prep-chip${settings.strengthDays.includes(day) ? ' is-active' : ''}`}
                  onClick={() => toggleStrengthDay(day)}
                >
                  {DAY_LABELS[day]}
                </button>
              ))}
            </div>
          </div>

          {settingsNotice && (
            <div
              className={
                settingsNotice === 'Сохранено'
                  ? 'dash-params-ok'
                  : 'dash-error'
              }
            >
              {settingsNotice}
            </div>
          )}
        </article>
      )}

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
                Открыть подготовку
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
                Открыть план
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
