// src/components/AnalysisSummary.tsx
//
// Короткая сводка для вкладки «Анализ»: главное о форме, готовности
// и балансе нагрузки — простыми словами, без технических заголовков.

import { useEffect, useState } from 'react';

import {
  api,
  type DurabilityData,
  type MarathonShapeData,
  type PlannedRace,
  type Readiness,
  type TrainingDistributionData,
  type TrainingStatusData,
} from '../api';
import { withBase } from '../lib/router';
import LogoSpinner from './LogoSpinner';

function signed(value: number | null, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const text = Math.abs(value).toFixed(digits).replace('.', ',');
  if (Math.abs(value) < 0.05) return '0';
  return `${value > 0 ? '+' : '−'}${text}`;
}

function pct(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${Math.round(value * 100)}%`;
}

function fmtDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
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

function scoreColor(score: number, alpha = 1): string {
  const s = Math.max(0, Math.min(100, Number.isFinite(score) ? score : 0));
  const red = [255, 92, 92];
  const yellow = [241, 198, 117];
  const green = [74, 222, 128];
  const [from, to, t] =
    s <= 50 ? [red, yellow, s / 50] : [yellow, green, (s - 50) / 50];
  const ch = (index: number) =>
    Math.round(from[index] + (to[index] - from[index]) * t);
  return `rgba(${ch(0)}, ${ch(1)}, ${ch(2)}, ${alpha})`;
}

export default function AnalysisSummary({
  onOpenForm,
  onOpenLoad,
  onOpenTotals,
}: {
  onOpenForm: () => void;
  onOpenLoad?: () => void;
  onOpenTotals?: () => void;
}) {
  const [shape, setShape] = useState<MarathonShapeData | null>(null);
  const [status, setStatus] = useState<TrainingStatusData | null>(null);
  const [distribution, setDistribution] =
    useState<TrainingDistributionData | null>(null);
  const [durability, setDurability] = useState<DurabilityData | null>(null);
  const [raceReadiness, setRaceReadiness] = useState<{
    race: PlannedRace;
    data: Readiness;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      api.trainingMarathonShape().catch(() => null),
      api.trainingStatus().catch(() => null),
      api.trainingDistribution().catch(() => null),
      api.trainingDurability().catch(() => null),
      api.plannedRaces().catch(() => null),
    ]).then(([shapeRes, statusRes, distRes, durRes, racesRes]) => {
      if (!alive) return;
      setShape(shapeRes);
      setStatus(statusRes);
      setDistribution(distRes);
      setDurability(durRes);
      const races = racesRes?.items ?? [];
      const today = new Date().toISOString().slice(0, 10);
      const future = races
        .filter(
          (race) =>
            race.date >= today &&
            (race.plan_role ?? 'auto') !== 'training' &&
            race.readiness != null &&
            race.readiness.score != null
        )
        .sort((a, b) => a.date.localeCompare(b.date));
      const explicitMain = future.find((race) => race.plan_role === 'main');
      const aRaces = future.filter((race) => race.priority === 'A');
      const main =
        explicitMain ??
        aRaces[aRaces.length - 1] ??
        future[future.length - 1] ??
        null;
      setRaceReadiness(
        main && main.readiness ? { race: main, data: main.readiness } : null
      );
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (loading) {
    return (
      <section className="prep-panel prep-panel-static analysis-summary">
        <div className="prep-panel-body fitness-loading">
          <LogoSpinner variant="dots" label="Загрузка сводки" />
          <span>Собираем главное о форме…</span>
        </div>
      </section>
    );
  }

  if (!shape && !status && !distribution && !durability) {
    return (
      <section className="prep-panel prep-panel-static analysis-summary">
        <div className="prep-panel-body">
          <div className="fitness-head">
            <div>
              <h2 className="fitness-title">Коротко о главном</h2>
            </div>
          </div>
          <div className="fitness-empty">
            Пока нет данных для сводки. Загрузите пробежки или откройте
            подробные разделы ниже.
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="prep-panel prep-panel-static analysis-summary">
      <div className="prep-panel-body">
        <div className="fitness-head">
          <div>
            <h2 className="fitness-title">Коротко о главном</h2>
            <p className="fitness-sub">
              Главное о форме, готовности и балансе нагрузки — простыми словами.
              Подробные графики и расчёты — в разделе «Форма».
            </p>
          </div>
        </div>

        <div className="analysis-summary-grid">
          {status && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Форма и восстановление</div>
                  <h3>{status.trainingStatus.label}</h3>
                </div>
                <div
                  className="insights-score"
                  style={{
                    color:
                      status.readiness.score == null
                        ? undefined
                        : scoreColor(status.readiness.score),
                  }}
                >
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
              <p className="analysis-summary-text">
                {status.trainingStatus.summary}
              </p>
              <div className="analysis-summary-metrics">
                <div>
                  <span>Форма (CTL)</span>
                  <b>{status.load.ctl ?? '—'}</b>
                </div>
                <div>
                  <span>Усталость (ATL)</span>
                  <b>{status.load.atl ?? '—'}</b>
                </div>
                <div>
                  <span>Баланс (TSB)</span>
                  <b>{signed(status.load.tsb)}</b>
                </div>
              </div>
              <div className="insights-bar-detail">
                Форма (CTL) — накопленная нагрузка, усталость (ATL) — свежая
                нагрузка за 7 дней, баланс (TSB) — насколько вы отдохнули:
                плюс — свежесть, минус — усталость.
              </div>
              <button
                type="button"
                className="analysis-more-btn"
                onClick={onOpenForm}
              >
                Подробнее о форме →
              </button>
            </article>
          )}

          {raceReadiness ? (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Готовность к старту</div>
                  <h3>{raceReadiness.race.name ?? 'Главный старт'}</h3>
                </div>
                <div
                  className="insights-score"
                  style={{ color: scoreColor(raceReadiness.data.score) }}
                >
                  <b>{raceReadiness.data.score}</b>
                  <span>/100</span>
                </div>
              </div>
              <div className="insights-status-line">
                <span
                  className={`insights-badge ${toneClass(
                    raceReadiness.data.level === 'ready'
                      ? 'good'
                      : raceReadiness.data.level === 'almost'
                        ? 'neutral'
                        : 'warn'
                  )}`}
                >
                  {raceReadiness.data.level === 'ready'
                    ? 'готов к старту'
                    : raceReadiness.data.level === 'almost'
                      ? 'почти готов'
                      : 'низкая готовность'}
                </span>
                <span className="fitness-muted">
                  {fmtDate(raceReadiness.race.date)}
                  {raceReadiness.data.plannedRace?.daysLeft != null
                    ? ` · через ${raceReadiness.data.plannedRace.daysLeft} дн.`
                    : ''}
                  {raceReadiness.data.distanceKm != null
                    ? ` · ${raceReadiness.data.distanceKm} км`
                    : ''}
                </span>
              </div>
              <p className="analysis-summary-text">
                {raceReadiness.data.verdict}
              </p>
              <div className="analysis-summary-metrics">
                <div>
                  <span>Сейчас</span>
                  <b>{raceReadiness.data.predictedLabel}</b>
                </div>
                {raceReadiness.data.targetLabel && (
                  <div>
                    <span>Цель</span>
                    <b>{raceReadiness.data.targetLabel}</b>
                  </div>
                )}
                {(raceReadiness.data.projection?.projectedLabel ||
                  raceReadiness.data.plan?.projectedLabel) && (
                  <div>
                    <span>Ожидаемо к старту</span>
                    <b>
                      {raceReadiness.data.projection?.projectedLabel ??
                        raceReadiness.data.plan?.projectedLabel}
                    </b>
                  </div>
                )}
              </div>
              <a
                className="analysis-more-btn"
                href={withBase('/races')}
              >
                Подробнее о готовности →
              </a>
            </article>
          ) : (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Готовность к старту</div>
                  <h3>Пока нет оценки</h3>
                </div>
              </div>
              <p className="analysis-summary-text">
                Откройте старт в разделе «Забеги» и нажмите «Оценить
                готовность» — она появится и здесь.
              </p>
            </article>
          )}

          {distribution && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Баланс интенсивности</div>
                  <h3>Распределение нагрузки</h3>
                </div>
                {distribution.score != null && (
                  <div
                    className="insights-score"
                    style={{ color: scoreColor(distribution.score) }}
                  >
                    <b>{distribution.score}</b>
                    <span>/100</span>
                  </div>
                )}
              </div>
              <div className="insights-status-line">
                {distribution.status && (
                  <span
                    className={`insights-badge ${toneClass(
                      distribution.status.tone
                    )}`}
                  >
                    {distribution.status.label}
                  </span>
                )}
                <span className="insights-badge is-gold">
                  {distribution.summary.source === 'hr'
                    ? 'по пульсу'
                    : distribution.summary.source === 'pace'
                      ? 'по темпу/GAP'
                      : 'по типу тренировки'}
                </span>
                <span className="fitness-muted">
                  {distribution.days} дн. · {distribution.summary.runsCount}{' '}
                  пробежек
                </span>
              </div>
              <p className="analysis-summary-text">{distribution.verdict}</p>
              <div className="analysis-summary-metrics">
                <div>
                  <span>Лёгкие</span>
                  <b>{pct(distribution.summary.easyShare)}</b>
                </div>
                <div>
                  <span>Умеренные</span>
                  <b>{pct(distribution.summary.moderateShare)}</b>
                </div>
                <div>
                  <span>Интенсивные</span>
                  <b>{pct(distribution.summary.hardShare)}</b>
                </div>
              </div>
              <div className="insights-bar-detail">
                Цель 80/20: лёгкие{' '}
                {Math.round(distribution.targets.easyShareMin * 100)}–
                {Math.round(distribution.targets.easyShareMax * 100)}%,
                интенсивные ≤
                {Math.round(distribution.targets.hardShareMax * 100)}%.
                {distribution.score != null &&
                  distribution.scoreReasons?.length > 0 && (
                    <>
                      {' '}
                      Почему {distribution.score}/100:{' '}
                      {distribution.scoreReasons.join('; ')}.
                    </>
                  )}
              </div>
              <button
                type="button"
                className="analysis-more-btn"
                onClick={onOpenLoad ?? onOpenForm}
              >
                Подробнее о нагрузке →
              </button>
            </article>
          )}

          {durability && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Устойчивость</div>
                  <h3>Устойчивость на длинных</h3>
                </div>
                <div
                  className="insights-score"
                  style={{
                    color:
                      durability.score == null
                        ? undefined
                        : scoreColor(durability.score),
                  }}
                >
                  <b>{durability.score ?? '—'}</b>
                  <span>/100</span>
                </div>
              </div>
              <div className="insights-status-line">
                <span className="fitness-muted">
                  от {durability.minMinutes} мин ·{' '}
                  {durability.summary.longRunsCount} длинных
                </span>
              </div>
              <p className="analysis-summary-text">{durability.verdict}</p>
              <div className="insights-bar-detail">
                Тренд:{' '}
                {durability.trend.direction === 'unknown'
                  ? 'пока не определён'
                  : durability.trend.direction === 'improving'
                    ? 'улучшается'
                    : durability.trend.direction === 'worsening'
                      ? 'ухудшается'
                      : 'стабильно'}
                {durability.summary.avgDecouplingPct != null
                  ? ` · средний дрейф пульса ${durability.summary.avgDecouplingPct.toFixed(1)}%`
                  : ''}
              </div>
              <button
                type="button"
                className="analysis-more-btn"
                onClick={onOpenForm}
              >
                Подробнее об устойчивости →
              </button>
            </article>
          )}
        </div>
        {onOpenTotals && (
          <div className="analysis-summary-all">
            <button
              type="button"
              className="analysis-more-btn"
              onClick={onOpenTotals}
            >
              Все объёмы и итоги →
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
