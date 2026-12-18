// src/components/InsightsPanel.tsx
//
// Волна A: Marathon Shape, Effective VO2max / VDOT, тренировочный статус
// и готовность, сравнение сезонов. Все расчёты — локально в СмитРан.

import { useEffect, useState } from 'react';

import {
  api,
  type EffectiveVdotData,
  type MarathonShapeData,
  type SeasonComparisonData,
  type TrainingStatusData,
} from '../api';
import LogoSpinner from './LogoSpinner';

function fmtPace(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const total = Math.max(0, Math.round(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function fmtTime(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

function fmtDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function toneClass(tone: string): string {
  if (tone === 'good') return 'is-good';
  if (tone === 'warn') return 'is-warn';
  if (tone === 'bad') return 'is-bad';
  return 'is-neutral';
}

function signed(value: number, digits = 0): string {
  const text = Math.abs(value).toFixed(digits).replace('.', ',');
  if (Math.abs(value) < 0.05) return '0';
  return `${value > 0 ? '+' : '−'}${text}`;
}

export default function InsightsPanel({
  refreshKey = 0,
}: {
  refreshKey?: number;
}) {
  const [shape, setShape] = useState<MarathonShapeData | null>(null);
  const [vdot, setVdot] = useState<EffectiveVdotData | null>(null);
  const [status, setStatus] = useState<TrainingStatusData | null>(null);
  const [seasons, setSeasons] = useState<SeasonComparisonData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      api.trainingMarathonShape().catch(() => null),
      api.trainingVdot().catch(() => null),
      api.trainingStatus().catch(() => null),
      api.trainingSeasons().catch(() => null),
    ]).then(([shapeRes, vdotRes, statusRes, seasonsRes]) => {
      if (!alive) return;
      setShape(shapeRes);
      setVdot(vdotRes);
      setStatus(statusRes);
      setSeasons(seasonsRes);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  if (loading) {
    return (
      <section className="prep-panel prep-panel-static insights-panel">
        <div className="prep-panel-body insights-loading">
          <LogoSpinner variant="dots" label="Расчёт формы" />
          <span>Считаем Marathon Shape, VDOT и готовность…</span>
        </div>
      </section>
    );
  }

  const hasAnything = Boolean(shape || vdot || status || seasons);
  if (!hasAnything) return null;

  return (
    <section className="prep-panel prep-panel-static insights-panel">
      <div className="prep-panel-body">
        <div className="fitness-head">
          <div>
            <h2 className="fitness-title">Глубина формы</h2>
            <p className="fitness-sub">
              Marathon Shape, Effective VO2max / VDOT, тренировочный статус и
              сравнение сезонов — локальный расчёт СмитРан.
            </p>
          </div>
        </div>

        <div className="insights-grid">
          {shape && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Marathon Shape</div>
                  <h3>Готовность к старту</h3>
                </div>
                <div className="insights-score">
                  <b>{shape.score}</b>
                  <span>/100</span>
                </div>
              </div>
              <div className="insights-status-line">
                <span className="insights-badge is-gold">{shape.status}</span>
                {shape.target ? (
                  <span className="fitness-muted">
                    {shape.target.name ?? 'Старт'} · {fmtDate(shape.target.date)}
                    {shape.target.daysLeft != null
                      ? ` · через ${shape.target.daysLeft} дн.`
                      : ''}
                  </span>
                ) : (
                  <span className="fitness-muted">
                    Ближайший старт не выбран
                  </span>
                )}
              </div>

              <div className="insights-bars">
                {shape.components.map((item) => (
                  <div className="insights-bar-row" key={item.key}>
                    <div className="insights-bar-head">
                      <span>{item.label}</span>
                      <b>{item.score}</b>
                    </div>
                    <div className="insights-bar-track">
                      <div
                        className="insights-bar-fill"
                        style={{ width: `${Math.max(2, item.score)}%` }}
                      />
                    </div>
                    <div className="insights-bar-detail">{item.detail}</div>
                  </div>
                ))}
              </div>

              {shape.limitingFactor && (
                <div className="insights-note">
                  <b>Что ограничивает:</b> {shape.limitingFactor.label} (
                  {shape.limitingFactor.score}/100)
                </div>
              )}
              {shape.recommendations.length > 0 && (
                <ul className="insights-list">
                  {shape.recommendations.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              )}
            </article>
          )}

          {status && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Training Status</div>
                  <h3>Статус и готовность</h3>
                </div>
                <div className="insights-score">
                  <b>
                    {status.readiness.score == null
                      ? '—'
                      : status.readiness.score}
                  </b>
                  <span>/100</span>
                </div>
              </div>
              <div className="insights-status-line">
                <span
                  className={`insights-badge ${toneClass(
                    status.trainingStatus.tone
                  )}`}
                >
                  {status.trainingStatus.label}
                </span>
                <span className={`insights-badge ${toneClass(status.readiness.tone)}`}>
                  {status.readiness.label}
                </span>
              </div>
              <div className="insights-load-grid">
                <div>
                  <span>CTL</span>
                  <b>{status.load.ctl ?? '—'}</b>
                </div>
                <div>
                  <span>TSB</span>
                  <b>
                    {status.load.tsb == null
                      ? '—'
                      : signed(status.load.tsb, 1)}
                  </b>
                </div>
                <div>
                  <span>ACWR</span>
                  <b>{status.load.acwr ?? '—'}</b>
                </div>
                <div>
                  <span>rampRate</span>
                  <b>
                    {status.load.rampRate == null
                      ? '—'
                      : signed(status.load.rampRate, 1)}
                  </b>
                </div>
              </div>
              {status.load.acwrZone && (
                <div className="insights-note">
                  Нагрузка: {status.load.acwrZone} · острая за 7 дней{' '}
                  {Math.round(status.load.acute7)} при привычной{' '}
                  {Math.round(status.load.chronicWeekly)} в неделю.
                </div>
              )}
              <div className="insights-components">
                {status.components.map((item) => (
                  <div className="insights-factor" key={item.key}>
                    <div className="insights-bar-head">
                      <span>{item.label}</span>
                      <b>
                        {item.score}
                        <small>
                          {' '}
                          · {item.value ?? '—'} {item.unit}
                        </small>
                      </b>
                    </div>
                    <div className="insights-bar-track">
                      <div
                        className={`insights-bar-fill${
                          item.score < 50 ? ' is-low' : ''
                        }`}
                        style={{ width: `${Math.max(2, item.score)}%` }}
                      />
                    </div>
                    <div className="insights-bar-detail">{item.detail}</div>
                  </div>
                ))}
              </div>
              <ul className="insights-list">
                {status.trainingStatus.reasons.map((reason, index) => (
                  <li key={index}>{reason}</li>
                ))}
              </ul>
            </article>
          )}

          {vdot && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Effective VO2max</div>
                  <h3>VDOT и темпы</h3>
                </div>
                <div className="insights-score">
                  <b>{vdot.vdot ?? '—'}</b>
                  <span>VDOT</span>
                </div>
              </div>
              {vdot.vdot == null ? (
                <div className="insights-note">{vdot.note}</div>
              ) : (
                <>
                  <div className="insights-status-line">
                    <span className="insights-badge is-gold">
                      уверенность:{' '}
                      {vdot.confidence === 'high'
                        ? 'высокая'
                        : vdot.confidence === 'medium'
                          ? 'средняя'
                          : 'низкая'}
                    </span>
                    <span className="fitness-muted">
                      за {vdot.days} дн. · {vdot.basedOn.length} усил.
                    </span>
                  </div>
                  {vdot.paces && (
                    <div className="insights-pace-list">
                      {(
                        [
                          'easy',
                          'marathon',
                          'threshold',
                          'interval',
                          'repetition',
                        ] as const
                      ).map((key) => {
                        const pace = vdot.paces?.[key];
                        if (!pace) return null;
                        return (
                          <div className="insights-pace-row" key={key}>
                            <span>{pace.label}</span>
                            <b>
                              {fmtPace(pace.minSecPerKm)}–
                              {fmtPace(pace.maxSecPerKm)} /км
                            </b>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div className="insights-basis">
                    {vdot.basedOn.map((item) => (
                      <div className="insights-basis-row" key={item.distanceM}>
                        <span>
                          {item.label} · {fmtDate(item.date)}
                        </span>
                        <b>
                          {fmtTime(item.timeSec)} · {fmtPace(item.paceSecPerKm)}{' '}
                          /км
                        </b>
                      </div>
                    ))}
                  </div>
                  <div className="insights-bar-detail">{vdot.note}</div>
                </>
              )}
            </article>
          )}

          {seasons && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Сезоны</div>
                  <h3>Сравнение по годам</h3>
                </div>
              </div>
              {seasons.years.length === 0 ? (
                <div className="insights-note">
                  Пока нет данных для сравнения сезонов.
                </div>
              ) : (
                <>
                  {seasons.ytdCompare && (
                    <div className="insights-ytd">
                      С начала года против {seasons.ytdCompare.previousYear}:{' '}
                      <b>
                        {signed(seasons.ytdCompare.delta.distanceKm, 1)} км
                      </b>
                      , {signed(seasons.ytdCompare.delta.runs)} пробежек,
                      нагрузка{' '}
                      {signed(seasons.ytdCompare.delta.trainingLoad, 0)}.
                    </div>
                  )}
                  <div className="insights-season-table">
                    <div className="insights-season-head">
                      <span>Год</span>
                      <span>Км</span>
                      <span>Проб.</span>
                      <span>Темп</span>
                      <span>Нагрузка</span>
                    </div>
                    {seasons.years.map((item) => (
                      <div className="insights-season-row" key={item.year}>
                        <span>
                          {item.year}
                          {item.partial ? '*' : ''}
                        </span>
                        <b>{item.distanceKm.toFixed(1)}</b>
                        <span>{item.runs}</span>
                        <span>{fmtPace(item.paceSecPerKm)}</span>
                        <span>{Math.round(item.trainingLoad)}</span>
                      </div>
                    ))}
                  </div>
                  {seasons.years.some((item) => item.partial) && (
                    <div className="insights-bar-detail">
                      * текущий год ещё идёт
                    </div>
                  )}
                </>
              )}
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
