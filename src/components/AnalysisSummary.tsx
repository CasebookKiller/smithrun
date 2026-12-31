// src/components/AnalysisSummary.tsx
//
// Короткая сводка для вкладки «Анализ»: главное о форме, готовности
// и балансе нагрузки — простыми словами, без технических заголовков.

import { useEffect, useState } from 'react';

import {
  api,
  type DurabilityData,
  type MarathonShapeData,
  type TrainingDistributionData,
  type TrainingStatusData,
} from '../api';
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      api.trainingMarathonShape().catch(() => null),
      api.trainingStatus().catch(() => null),
      api.trainingDistribution().catch(() => null),
      api.trainingDurability().catch(() => null),
    ]).then(([shapeRes, statusRes, distRes, durRes]) => {
      if (!alive) return;
      setShape(shapeRes);
      setStatus(statusRes);
      setDistribution(distRes);
      setDurability(durRes);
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

          {shape && (
            <article className="insights-card">
              <div className="insights-card-head">
                <div>
                  <div className="insights-kicker">Готовность к марафону</div>
                  <h3>Готовность к старту</h3>
                </div>
                <div
                  className="insights-score"
                  style={{ color: scoreColor(shape.score) }}
                >
                  <b>{shape.score}</b>
                  <span>/100</span>
                </div>
              </div>
              <div className="insights-status-line">
                <span className="insights-badge is-gold">{shape.status}</span>
                {shape.target ? (
                  <span className="fitness-muted">
                    {shape.target.name ?? 'Старт'} ·{' '}
                    {fmtDate(shape.target.date)}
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
              {shape.limitingFactor && (
                <div className="insights-note">
                  <b>Что ограничивает:</b> {shape.limitingFactor.label} (
                  {shape.limitingFactor.score}/100)
                </div>
              )}
              {shape.recommendations[0] && (
                <p className="analysis-summary-text">
                  {shape.recommendations[0]}
                </p>
              )}
              <button
                type="button"
                className="analysis-more-btn"
                onClick={onOpenForm}
              >
                Подробнее о готовности →
              </button>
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
