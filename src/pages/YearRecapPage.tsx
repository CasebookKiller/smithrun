// src/pages/YearRecapPage.tsx
//
// Итоги года: объём и время, рекорды, динамика по месяцам, старты и «тип года».
// Карточка года открывается в PeriodCardDialog в формате «Год».

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type YearRecap } from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import LogoSpinner from '../components/LogoSpinner';
import PeriodCardDialog from '../components/PeriodCardDialog';
import {
  fmtDay,
  fmtSec,
  fmtShort,
  shortKm,
} from '../lib/format';

interface Props {
  year?: number;
  onBack: () => void;
  onHome: () => void;
}

const PERSONA_ICONS: Record<string, string> = {
  ultra: 'military_tech',
  marathoner: 'emoji_events',
  half: 'emoji_events',
  iron: 'bolt',
  speedster: 'sprint',
  km_eater: 'directions_run',
  comeback: 'trending_up',
  morning: 'wb_sunny',
  steady: 'directions_run',
  rest: 'directions_run',
};

const WEEKDAY_FULL: Record<string, string> = {
  Пн: 'Понедельник',
  Вт: 'Вторник',
  Ср: 'Среда',
  Чт: 'Четверг',
  Пт: 'Пятница',
  Сб: 'Суббота',
  Вс: 'Воскресенье',
};

const TIME_TITLES: Record<string, string> = {
  morning: 'Утро',
  day: 'День',
  evening: 'Вечер',
  night: 'Ночь',
};

function fmtLongDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 мин';
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return `${h} ч ${String(m).padStart(2, '0')} мин`;
  return `${m} мин`;
}

function fmtPace(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return '—';
  const total = Math.round(sec);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function fmtNumber(value: number): string {
  return Math.round(value).toLocaleString('ru-RU');
}

function fmtKmBig(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const [whole, frac] = (
    Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
  ).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return frac ? `${grouped},${frac}` : grouped;
}

function fmtDelta(pct: number): string {
  const abs = Math.abs(pct);
  return `${pct > 0 ? '+' : '−'}${String(abs).replace('.', ',')}%`;
}

export default function YearRecapPage({ year, onBack, onHome }: Props) {
  const [recap, setRecap] = useState<YearRecap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    api
      .trainingYearRecap(year)
      .then((res) => {
        if (!alive) return;
        setRecap(res.recap);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setError('Не удалось загрузить итоги года.');
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [year, retry]);

  const maxMonthKm = recap
    ? Math.max(...recap.months.map((month) => month.km), 0)
    : 0;

  return (
    <div className="timeline">
      <h1 className="sr-only">Итоги года</h1>
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="emoji_events" label="Итоги года" onClick={onHome} />
        <div className="header-spacer" />
      </header>

      <main className="timeline-main year-recap">
        {loading && (
          <div className="prep-hint">
            <LogoSpinner /> Собираем итоги года…
          </div>
        )}
        {error && (
          <div className="timeline-error">
            {error}{' '}
            <Button text size="small" onClick={() => setRetry((v) => v + 1)}>
              Повторить
            </Button>
          </div>
        )}

        {!loading && !error && recap && (
          <>
            <section className="year-hero">
              <div className="year-hero-top">
                <span className="year-hero-eyebrow">Беговой год</span>
                <span className="year-hero-year">{recap.year}</span>
              </div>
              <div className="year-hero-km">
                {fmtKmBig(recap.km)} <small>км</small>
              </div>
              <div className="year-hero-sub">
                {recap.runs} пробежек · {fmtLongDuration(recap.seconds)} ·{' '}
                {recap.activeDays} дней с бегом
              </div>
              <div className="year-persona">
                <span className="year-persona-icon">
                  <AppIcon
                    name={PERSONA_ICONS[recap.persona.key] ?? 'directions_run'}
                    size={24}
                  />
                </span>
                <div className="year-persona-text">
                  <span className="year-persona-label">Тип года</span>
                  <b>{recap.persona.title}</b>
                  <p>{recap.persona.subtitle}</p>
                </div>
              </div>
              <div className="year-hero-actions">
                <Button onClick={() => setCardOpen(true)}>
                  <AppIcon name="calendar_month" size={17} />
                  <span>Карточка года</span>
                </Button>
              </div>
            </section>

            {recap.runs === 0 ? (
              <section className="account-card">
                <div className="account-title">
                  <AppIcon name="directions_run" size={20} /> Пока пусто
                </div>
                <div className="account-hint">
                  За {recap.year} год пробежек нет. Подключите часы или
                  импортируйте тренировки — итоги следующего года будут здесь.
                </div>
              </section>
            ) : (
              <>
                <div className="year-stats">
                  <div className="year-stat">
                    <span>Пробежек</span>
                    <b>{recap.runs}</b>
                  </div>
                  <div className="year-stat">
                    <span>Время в беге</span>
                    <b>{fmtLongDuration(recap.seconds)}</b>
                  </div>
                  <div className="year-stat">
                    <span>Средний темп</span>
                    <b>
                      {fmtPace(recap.avgPaceSec)}
                      <small> /км</small>
                    </b>
                  </div>
                  <div className="year-stat">
                    <span>Средний пульс</span>
                    <b>
                      {recap.avgHr != null ? recap.avgHr : '—'}
                      {recap.avgHr != null && <small> уд/мин</small>}
                    </b>
                  </div>
                  <div className="year-stat">
                    <span>Активных дней</span>
                    <b>
                      {recap.activeDays}
                      <small> из {recap.daysTotal}</small>
                    </b>
                  </div>
                  <div className="year-stat">
                    <span>Набор высоты</span>
                    <b>
                      {fmtNumber(recap.elevationGain)}
                      <small> м</small>
                    </b>
                  </div>
                  <div className="year-stat">
                    <span>Качественных</span>
                    <b>{recap.qualityRuns}</b>
                  </div>
                  <div className="year-stat">
                    <span>Стартов</span>
                    <b>{recap.races.length}</b>
                  </div>
                </div>

                <section className="account-card">
                  <div className="account-card-head">
                    <span className="account-title">
                      <AppIcon name="insights" size={20} /> По месяцам
                    </span>
                    {recap.bestMonth && (
                      <span className="year-best-month">
                        Лучший месяц — {recap.bestMonth.label},{' '}
                        {shortKm(recap.bestMonth.km)} км
                      </span>
                    )}
                  </div>
                  <div
                    className="year-months"
                    role="img"
                    aria-label="Объём по месяцам"
                  >
                    {recap.months.map((month) => {
                      const pct =
                        maxMonthKm > 0 ? (month.km / maxMonthKm) * 100 : 0;
                      const isBest =
                        maxMonthKm > 0 && month.km === maxMonthKm;
                      return (
                        <div
                          className={`year-month${isBest ? ' is-best' : ''}`}
                          key={month.month}
                          title={`${month.label}: ${shortKm(month.km)} км · ${month.runs} пробежек`}
                        >
                          <span className="year-month-val">
                            {month.km > 0 ? shortKm(month.km) : ''}
                          </span>
                          <span className="year-month-track">
                            <span
                              className="year-month-bar"
                              style={{
                                height:
                                  month.km > 0
                                    ? `${Math.max(pct, 4)}%`
                                    : '0%',
                              }}
                            />
                          </span>
                          <span className="year-month-label">
                            {month.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="account-card">
                  <div className="account-card-head">
                    <span className="account-title">
                      <AppIcon name="military_tech" size={20} /> Рекорды года
                    </span>
                  </div>
                  <div className="year-facts">
                    {recap.longest && (
                      <div className="year-fact">
                        <span>Самая длинная пробежка</span>
                        <b>{shortKm(recap.longest.km)} км</b>
                        <small>
                          {[
                            recap.longest.date
                              ? fmtDay(recap.longest.date)
                              : null,
                            recap.longest.name,
                            recap.longest.durationSec
                              ? fmtSec(recap.longest.durationSec)
                              : null,
                            recap.longest.elevationGain
                              ? `набор ${fmtNumber(recap.longest.elevationGain)} м`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </small>
                      </div>
                    )}
                    {recap.bestWeek && (
                      <div className="year-fact">
                        <span>Лучшая неделя</span>
                        <b>{shortKm(recap.bestWeek.km)} км</b>
                        <small>
                          {fmtShort(recap.bestWeek.start)} —{' '}
                          {fmtShort(recap.bestWeek.end)}
                        </small>
                      </div>
                    )}
                    {recap.streak && recap.streak.days > 1 && (
                      <div className="year-fact">
                        <span>Серия дней подряд</span>
                        <b>{recap.streak.days} дн.</b>
                        <small>
                          {fmtShort(recap.streak.start)} —{' '}
                          {fmtShort(recap.streak.end)}
                        </small>
                      </div>
                    )}
                    {recap.favoriteWeekday && (
                      <div className="year-fact">
                        <span>Любимый день</span>
                        <b>
                          {WEEKDAY_FULL[recap.favoriteWeekday.label] ??
                            recap.favoriteWeekday.label}
                        </b>
                        <small>
                          {recap.favoriteWeekday.days} активных дней
                        </small>
                      </div>
                    )}
                    {recap.timeOfDay && (
                      <div className="year-fact">
                        <span>Любимое время</span>
                        <b>
                          {TIME_TITLES[recap.timeOfDay.key] ??
                            recap.timeOfDay.label}
                        </b>
                        <small>
                          {recap.timeOfDay.share}% пробежек в это время суток
                        </small>
                      </div>
                    )}
                    {recap.bestMonth && (
                      <div className="year-fact">
                        <span>Лучший месяц</span>
                        <b>{recap.bestMonth.label}</b>
                        <small>
                          {shortKm(recap.bestMonth.km)} км за месяц
                        </small>
                      </div>
                    )}
                  </div>
                </section>

                <section className="account-card">
                  <div className="account-card-head">
                    <span className="account-title">
                      <AppIcon name="trending_up" size={20} /> К прошлому году
                    </span>
                  </div>
                  {recap.prevYearKm != null && recap.deltaPct != null ? (
                    <>
                      <div className="account-row">
                        <span className="account-label">
                          {recap.year - 1} год
                        </span>
                        <b>{shortKm(recap.prevYearKm)} км</b>
                      </div>
                      <div className="account-row">
                        <span className="account-label">Изменение</span>
                        <b
                          className={
                            recap.deltaPct > 0
                              ? 'year-delta-up'
                              : recap.deltaPct < 0
                                ? 'year-delta-down'
                                : undefined
                          }
                        >
                          {fmtDelta(recap.deltaPct)}
                        </b>
                      </div>
                      <div className="account-hint">
                        {recap.deltaPct > 0
                          ? 'Объём вырос — база стала прочнее.'
                          : recap.deltaPct < 0
                            ? 'Объём снизился: возможно, год был на восстановление.'
                            : 'Объём остался на уровне прошлого года.'}
                      </div>
                    </>
                  ) : (
                    <div className="account-hint">
                      Это первый год в приложении — сравнивать пока не с чем.
                      В следующем году здесь появится динамика.
                    </div>
                  )}
                </section>

                {recap.races.length > 0 && (
                  <section className="account-card">
                    <div className="account-card-head">
                      <span className="account-title">
                        <AppIcon name="emoji_events" size={20} /> Старты года
                      </span>
                    </div>
                    <div className="year-races">
                      {recap.races.map((race) => (
                        <div
                          className="year-race"
                          key={`${race.date}-${race.name ?? ''}-${race.distanceKm}`}
                        >
                          <div className="year-race-main">
                            <b>{race.name ?? 'Старт'}</b>
                            <span>
                              {fmtDay(race.date)} · {shortKm(race.distanceKm)} км
                            </span>
                          </div>
                          <div className="year-race-result">
                            <b>{fmtSec(race.timeSec)}</b>
                            {race.paceSec != null && (
                              <span>{fmtPace(race.paceSec)} /км</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {recap.planKm != null && recap.completionPct != null && (
                  <section className="account-card">
                    <div className="account-card-head">
                      <span className="account-title">
                        <AppIcon name="monitor_heart" size={20} /> План года
                      </span>
                    </div>
                    <div className="account-row">
                      <span className="account-label">План</span>
                      <b>{shortKm(recap.planKm)} км</b>
                    </div>
                    <div className="account-row">
                      <span className="account-label">Выполнено</span>
                      <b>{recap.completionPct}%</b>
                    </div>
                  </section>
                )}
              </>
            )}
          </>
        )}
      </main>

      {cardOpen && recap && (
        <PeriodCardDialog
          key={`year-card-${recap.year}`}
          visible={cardOpen}
          onHide={() => setCardOpen(false)}
          initialPeriod="year"
          initialAnchor={`${recap.year}-12-31`}
        />
      )}
    </div>
  );
}
