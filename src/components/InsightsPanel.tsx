// src/components/InsightsPanel.tsx
//
// Волна A: Marathon Shape, Effective VO2max / VDOT, тренировочный статус
// и готовность, сравнение сезонов. Все расчёты — локально в СмитРан.

import { useEffect, useState } from 'react';

import {
  api,
  type DurabilityData,
  type EffectiveVdotData,
  type InsightConfidence,
  type MarathonShapeData,
  type SeasonComparisonData,
  type TrainingDistributionData,
  type TrainingStatusData,
} from '../api';
import LogoSpinner from './LogoSpinner';
import { learnPath } from '../lib/router';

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

function pct(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${Math.round(value * 100)}%`;
}

function confidenceLabel(level: InsightConfidence['confidence']): string {
  if (level === 'high') return 'высокая уверенность';
  if (level === 'medium') return 'средняя уверенность';
  return 'низкая уверенность';
}

function ConfidenceBadge({
  level,
  limitations,
}: {
  level: InsightConfidence['confidence'];
  limitations?: string[];
}) {
  return (
    <span
      className={`insights-confidence is-${level}`}
      title={
        limitations && limitations.length > 0
          ? limitations.join('; ')
          : 'Надёжность исходных данных'
      }
    >
      {confidenceLabel(level)}
    </span>
  );
}

function RadialGauge({
  label,
  score,
  detail,
  sub,
}: {
  label: string;
  score: number;
  detail: string;
  sub?: string;
}) {
  const value = Math.max(0, Math.min(100, Number.isFinite(score) ? score : 0));
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dash = (value / 100) * circumference;
  const color =
    value >= 70 ? '#f1c675' : value >= 50 ? '#e8a838' : '#ff8f8f';
  return (
    <div
      className="insights-radial-item"
      title={`${label}: ${score}/100${sub ? ` · ${sub}` : ''}. ${detail}`}
    >
      <div className="insights-radial-ring">
        <svg
          viewBox="0 0 64 64"
          role="img"
          aria-label={`${label}: ${score} из 100`}
        >
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="5"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference}`}
            transform="rotate(-90 32 32)"
          />
        </svg>
        <div className="insights-radial-center" aria-hidden="true">
          <b>{score}</b>
          <span>/100</span>
        </div>
      </div>
      <div className="insights-radial-label">{label}</div>
      {sub && <div className="insights-radial-sub">{sub}</div>}
      <div className="insights-radial-detail">{detail}</div>
    </div>
  );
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
  const [distribution, setDistribution] =
    useState<TrainingDistributionData | null>(null);
  const [durability, setDurability] = useState<DurabilityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'bars' | 'rings'>(() => {
    try {
      return localStorage.getItem('smithrun_insights_view') === 'rings'
        ? 'rings'
        : 'bars';
    } catch {
      return 'bars';
    }
  });
  const changeView = (next: 'bars' | 'rings') => {
    setViewMode(next);
    try {
      localStorage.setItem('smithrun_insights_view', next);
    } catch {
      // localStorage может быть недоступен — не критично
    }
  };

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      api.trainingMarathonShape().catch(() => null),
      api.trainingVdot().catch(() => null),
      api.trainingStatus().catch(() => null),
      api.trainingSeasons().catch(() => null),
      api.trainingDistribution().catch(() => null),
      api.trainingDurability().catch(() => null),
    ]).then(([shapeRes, vdotRes, statusRes, seasonsRes, distRes, durRes]) => {
      if (!alive) return;
      setShape(shapeRes);
      setVdot(vdotRes);
      setStatus(statusRes);
      setSeasons(seasonsRes);
      setDistribution(distRes);
      setDurability(durRes);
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

  const hasAnything = Boolean(
    shape || vdot || status || seasons || distribution || durability
  );
  if (!hasAnything) return null;

  return (
    <section className="prep-panel prep-panel-static insights-panel">
      <div className="prep-panel-body">
        <div className="fitness-head">
          <div>
            <h2 className="fitness-title">Показатели формы</h2>
            <p className="fitness-sub">
              Готовность к марафону, эффективный{' '}
              <a className="term-link" href={learnPath('vo2max')}>
                VO2max
              </a>{' '}
              (VDOT), состояние формы и сравнение сезонов — локальный расчёт
              СмитРан.
            </p>
          </div>
          <div
            className="insights-view-toggle"
            role="group"
            aria-label="Вид показателей формы"
          >
            <button
              type="button"
              className={`prep-chip${viewMode === 'bars' ? ' is-active' : ''}`}
              aria-pressed={viewMode === 'bars'}
              onClick={() => changeView('bars')}
            >
              Линейно
            </button>
            <button
              type="button"
              className={`prep-chip${viewMode === 'rings' ? ' is-active' : ''}`}
              aria-pressed={viewMode === 'rings'}
              onClick={() => changeView('rings')}
            >
              Кольца
            </button>
          </div>
        </div>

        <div className="insights-grid">
          {shape && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Готовность к марафону</div>
                  <h3>Готовность к старту</h3>
                </div>
                <div className="insights-score">
                  <b>{shape.score}</b>
                  <span>/100</span>
                </div>
              </div>
              <div className="insights-status-line">
                <span className="insights-badge is-gold">{shape.status}</span>
                {shape.confidence && (
                  <ConfidenceBadge
                    level={shape.confidence}
                    limitations={shape.dataQuality?.limitations}
                  />
                )}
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

              {viewMode === 'rings' ? (
                <div className="insights-radial-grid">
                  {shape.components.map((item) => (
                    <RadialGauge
                      key={item.key}
                      label={item.label}
                      score={item.score}
                      detail={item.detail}
                    />
                  ))}
                </div>
              ) : (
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
              )}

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
                  <div className="insights-kicker">Форма и восстановление</div>
                  <h3>Форма и готовность</h3>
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
                {status.confidence && (
                  <ConfidenceBadge
                    level={status.confidence}
                    limitations={status.dataQuality?.limitations}
                  />
                )}
              </div>
              {status.load.acwrZone && (
                <div className="insights-note">
                  Нагрузка (ACWR) {status.load.acwr ?? '—'}:{' '}
                  {status.load.acwrZone} · острая за 7 дней{' '}
                  {Math.round(status.load.acute7)} при привычной{' '}
                  {Math.round(status.load.chronicWeekly)} в неделю.
                </div>
              )}
              {viewMode === 'rings' ? (
                <div className="insights-radial-grid">
                  {status.components.map((item) => (
                    <RadialGauge
                      key={item.key}
                      label={item.label}
                      score={item.score}
                      detail={item.detail}
                      sub={`${item.value ?? '—'} ${item.unit}`.trim()}
                    />
                  ))}
                </div>
              ) : (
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
              )}
              <ul className="insights-list">
                {status.trainingStatus.reasons.map((reason, index) => (
                  <li key={index}>{reason}</li>
                ))}
              </ul>
            </article>
          )}

          {distribution && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Интенсивность</div>
                  <h3>Распределение нагрузки</h3>
                </div>
                <ConfidenceBadge
                  level={distribution.confidence}
                  limitations={distribution.dataQuality.limitations}
                />
              </div>
              <div className="insights-status-line">
                <span className="insights-badge is-gold">
                  {distribution.summary.source === 'hr'
                    ? 'приоритет пульса'
                    : distribution.summary.source === 'pace'
                      ? 'по темпу/GAP'
                      : 'по типу тренировки'}
                </span>
                <span className="fitness-muted">
                  {distribution.days} дн. · {distribution.summary.runsCount}{' '}
                  пробежек
                </span>
              </div>
              <div className="insights-zone-bar" aria-hidden="true">
                <span
                  className="insights-zone-easy"
                  style={{
                    width: `${Math.max(2, (distribution.summary.easyShare ?? 0) * 100)}%`,
                  }}
                />
                <span
                  className="insights-zone-moderate"
                  style={{
                    width: `${Math.max(0, (distribution.summary.moderateShare ?? 0) * 100)}%`,
                  }}
                />
                <span
                  className="insights-zone-hard"
                  style={{
                    width: `${Math.max(0, (distribution.summary.hardShare ?? 0) * 100)}%`,
                  }}
                />
              </div>
              <div className="insights-zone-legend">
                <span>
                  <i className="is-easy" /> Лёгкая{' '}
                  <b>{pct(distribution.summary.easyShare)}</b>
                </span>
                <span>
                  <i className="is-moderate" /> Средняя{' '}
                  <b>{pct(distribution.summary.moderateShare)}</b>
                </span>
                <span>
                  <i className="is-hard" /> Тяжёлая{' '}
                  <b>{pct(distribution.summary.hardShare)}</b>
                </span>
              </div>
              <div className="insights-note">{distribution.verdict}</div>
              {distribution.zones.hr.available && (
                <div className="insights-pace-row">
                  <span>По пульсу</span>
                  <b>
                    {pct(distribution.zones.hr.easyShare)} /{' '}
                    {pct(distribution.zones.hr.moderateShare)} /{' '}
                    {pct(distribution.zones.hr.hardShare)}
                  </b>
                </div>
              )}
              {distribution.zones.pace.available && (
                <div className="insights-pace-row">
                  <span>По темпу/GAP</span>
                  <b>
                    {pct(distribution.zones.pace.easyShare)} /{' '}
                    {pct(distribution.zones.pace.moderateShare)} /{' '}
                    {pct(distribution.zones.pace.hardShare)}
                  </b>
                </div>
              )}
              <div className="insights-pace-row">
                <span>Качественных тренировок</span>
                <b>{distribution.summary.qualitySessions}</b>
              </div>
              {distribution.dataQuality.limitations.length > 0 && (
                <div className="insights-bar-detail">
                  {distribution.dataQuality.limitations.join('; ')}
                </div>
              )}
            </article>
          )}

          {durability && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Устойчивость</div>
                  <h3>Устойчивость на длинных</h3>
                </div>
                <div className="insights-score">
                  <b>{durability.score ?? '—'}</b>
                  <span>/100</span>
                </div>
              </div>
              <div className="insights-status-line">
                <ConfidenceBadge
                  level={durability.confidence}
                  limitations={durability.dataQuality.limitations}
                />
                <span className="fitness-muted">
                  от {durability.minMinutes} мин ·{' '}
                  {durability.summary.longRunsCount} длинных
                </span>
              </div>
              <div className="insights-note">{durability.verdict}</div>
              <div className="insights-load-grid">
                <div>
                  <span>Дрейф пульса</span>
                  <b>
                    {durability.summary.avgDecouplingPct == null
                      ? '—'
                      : `${durability.summary.avgDecouplingPct.toFixed(1)}%`}
                  </b>
                </div>
                <div>
                  <span>Просадка темпа</span>
                  <b>
                    {durability.summary.avgFadePct == null
                      ? '—'
                      : `${durability.summary.avgFadePct.toFixed(1)}%`}
                  </b>
                </div>
                <div>
                  <span>Экономичность (EF)</span>
                  <b>{durability.summary.avgEf ?? '—'}</b>
                </div>
                <div>
                  <span>Тренд</span>
                  <b>
                    {durability.trend.direction === 'unknown'
                      ? '—'
                      : durability.trend.direction === 'improving'
                        ? 'растёт'
                        : durability.trend.direction === 'worsening'
                          ? 'падает'
                          : 'стабильно'}
                  </b>
                </div>
              </div>
              <div className="insights-components">
                {durability.runs.slice(0, 5).map((run) => (
                  <div className="insights-pace-row" key={run.trackId}>
                    <span>
                      {fmtDate(run.date)} · {run.distanceKm.toFixed(1)} км ·{' '}
                      {fmtTime(run.durationSec)}
                    </span>
                    <b>
                      {run.decouplingPct != null
                        ? `дрейф ${run.decouplingPct.toFixed(1)}%`
                        : '—'}
                      {run.fadePct != null
                        ? ` · просадка ${run.fadePct.toFixed(1)}%`
                        : ''}
                      {run.score != null ? ` · ${run.score}` : ''}
                    </b>
                  </div>
                ))}
              </div>
              {durability.dataQuality.limitations.length > 0 && (
                <div className="insights-bar-detail">
                  {durability.dataQuality.limitations.join('; ')}
                </div>
              )}
            </article>
          )}

          {vdot && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Эффективный VO2max</div>
                  <h3>Темпы по VDOT</h3>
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
                {seasons.confidence && (
                  <ConfidenceBadge
                    level={seasons.confidence}
                    limitations={seasons.dataQuality?.limitations}
                  />
                )}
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
