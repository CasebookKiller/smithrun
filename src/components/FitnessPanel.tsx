// src/components/FitnessPanel.tsx
//
// «Форма»: собственная аналитика нагрузки (HRSS/TRIMP) — CTL, ATL, TSB,
// rampRate по дням, график формы, пороги и последние пробежки.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import {
  api,
  type FitnessData,
  type FitnessPoint,
  type FormProjectionData,
} from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';
import { fmtShort, km } from '../lib/format';

function num(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',');
}

function signed(value: number, digits = 1): string {
  const text = num(Math.abs(value), digits);
  if (Math.abs(value) < 0.05) return '0';
  return `${value > 0 ? '+' : '−'}${text}`;
}

function formStatus(tsb: number): { label: string; tone: string } {
  if (tsb >= 10) return { label: 'свежий, можно грузить', tone: 'good' };
  if (tsb >= -10) return { label: 'рабочая форма', tone: 'neutral' };
  if (tsb >= -25) return { label: 'под нагрузкой', tone: 'warn' };
  return { label: 'глубоко уставший', tone: 'bad' };
}

function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
    : `${m}:${String(ss).padStart(2, '0')}`;
}

function FitnessChart({ series }: { series: FitnessPoint[] }) {
  if (series.length < 2) {
    return (
      <div className="fitness-empty">
        Пока мало данных для графика — нужны пробежки минимум за два дня.
      </div>
    );
  }
  const W = 600;
  const H = 190;
  const padX = 6;
  const padTop = 12;
  const padBottom = 16;
  const n = series.length;
  const maxValue =
    Math.max(1, ...series.map((p) => Math.max(p.ctl, p.atl))) * 1.12;
  const maxLoad = Math.max(1, ...series.map((p) => p.load));
  const x = (i: number) => padX + (i / (n - 1)) * (W - 2 * padX);
  const y = (v: number) =>
    H - padBottom - (v / maxValue) * (H - padTop - padBottom);
  const line = (key: 'ctl' | 'atl') =>
    series
      .map((p, i) => `${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`)
      .join(' ');
  const barW = Math.max(1, (W - 2 * padX) / n - 1);

  return (
    <div className="fitness-chart">
      <div className="fitness-chart-legend">
        <span className="fitness-legend fitness-legend--ctl">
          Форма (CTL)
        </span>
        <span className="fitness-legend fitness-legend--atl">
          Усталость (ATL)
        </span>
        <span className="fitness-legend fitness-legend--load">
          Нагрузка за день
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="fitness-chart-svg"
        role="img"
        aria-label="График формы и усталости"
      >
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line
            key={ratio}
            x1={padX}
            x2={W - padX}
            y1={padTop + (H - padTop - padBottom) * ratio}
            y2={padTop + (H - padTop - padBottom) * ratio}
            stroke="rgba(255,255,255,0.07)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {series.map((p, i) =>
          p.load > 0 ? (
            <rect
              key={p.date}
              x={x(i) - barW / 2}
              y={H - padBottom - (p.load / maxLoad) * 34}
              width={barW}
              height={Math.max(1, (p.load / maxLoad) * 34)}
              fill="rgba(232, 168, 56, 0.18)"
            />
          ) : null
        )}
        <polyline
          points={line('atl')}
          fill="none"
          stroke="#7fb3ff"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
        <polyline
          points={line('ctl')}
          fill="none"
          stroke="#f1c675"
          strokeWidth="2.1"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
      </svg>
      <div className="fitness-chart-dates">
        <span>{fmtShort(series[0].date)}</span>
        <span>{fmtShort(series[Math.floor(n / 2)].date)}</span>
        <span>{fmtShort(series[n - 1].date)}</span>
      </div>
    </div>
  );
}

export default function FitnessPanel() {
  const [data, setData] = useState<FitnessData | null>(null);
  const [projection, setProjection] = useState<FormProjectionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [days, setDays] = useState(90);

  const load = useCallback(async (range = days) => {
    setLoading(true);
    setError(null);
    try {
      const [res, proj] = await Promise.all([
        api.trainingFitness(range),
        api.trainingFitnessProjection().catch(() => null),
      ]);
      setData(res);
      setProjection(proj?.projection ?? null);
    } catch (err) {
      setError((err as Error).message || 'Не удалось загрузить аналитику');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load(days);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  const runSync = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await api.trainingFitnessSync(20);
      setSyncMessage(
        `Обработано ${res.processed}: потоков ${res.withStreams}` +
          (res.failed > 0 ? `, ошибок ${res.failed}` : '') +
          (res.remaining > 0 ? `, осталось ${res.remaining}` : '')
      );
      await load(days);
    } catch (err) {
      setSyncMessage(
        (err as Error).message || 'Не удалось догрузить потоки'
      );
    } finally {
      setSyncing(false);
    }
  };

  if (loading && !data) {
    return (
      <section className="prep-panel prep-panel-static">
        <div className="prep-panel-body fitness-loading">
          <LogoSpinner variant="dots" label="Загрузка нагрузки" />
          <span>Считаем нагрузку…</span>
        </div>
      </section>
    );
  }

  if (error && !data) {
    return (
      <section className="prep-panel prep-panel-static">
        <div className="prep-panel-body fitness-empty">
          <span>{error}</span>
          <Button size="small" onClick={() => void load(days)}>
            Повторить
          </Button>
        </div>
      </section>
    );
  }

  if (!data) return null;
  const current = data.current;
  const status = current ? formStatus(current.tsb) : null;
  const hasStreams = data.recent.filter((run) => run.hasStreams).length;
  const zones = data.thresholds.hrZones;
  const zoneLabel = (index: number): string => {
    if (index === 0) return `< ${zones[0]}`;
    if (index === zones.length - 1) return `≥ ${zones[zones.length - 2]}`;
    return `${zones[index - 1]}–${zones[index]}`;
  };

  return (
    <section className="prep-panel prep-panel-static fitness-panel">
      <div className="prep-panel-body">
        <div className="fitness-head">
          <div>
            <h2 className="fitness-title">Нагрузка</h2>
            <p className="fitness-sub">
              Собственный расчёт СмитРан: HRSS/TRIMP по пульсу, CTL за 42 дня,
              ATL за 7 дней, TSB = CTL − ATL.
            </p>
          </div>
          <div className="fitness-range" role="group" aria-label="Период">
            {[30, 90, 180].map((value) => (
              <button
                key={value}
                type="button"
                className={`prep-chip${
                  days === value ? ' is-active' : ''
                }`}
                onClick={() => {
                  setDays(value);
                }}
              >
                {value === 30 ? '30 дн' : value === 90 ? '90 дн' : '180 дн'}
              </button>
            ))}
          </div>
        </div>

        {current ? (
          <>
            <div className="fitness-tiles">
              <div className="fitness-tile">
                <span className="fitness-tile-label">Форма · CTL</span>
                <strong className="fitness-tile-value">
                  {num(current.ctl)}
                </strong>
                <span className="fitness-tile-hint">
                  аэробная база, 42 дня
                </span>
              </div>
              <div className="fitness-tile">
                <span className="fitness-tile-label">Усталость · ATL</span>
                <strong className="fitness-tile-value">
                  {num(current.atl)}
                </strong>
                <span className="fitness-tile-hint">свежая нагрузка, 7 дней</span>
              </div>
              <div className="fitness-tile">
                <span className="fitness-tile-label">Баланс · TSB</span>
                <strong className="fitness-tile-value">
                  {signed(current.tsb)}
                </strong>
                <span className={`fitness-tile-hint fitness-tone--${status?.tone}`}>
                  {status?.label}
                </span>
              </div>
              <div className="fitness-tile">
                <span className="fitness-tile-label">Ramp rate</span>
                <strong className="fitness-tile-value">
                  {signed(current.rampRate)}
                </strong>
                <span className="fitness-tile-hint">прирост CTL за 7 дней</span>
              </div>
            </div>

            <FitnessChart series={data.series} />

            <div className="fitness-summary-row">
              <span>
                Пробежек: <b>{data.summary.runs}</b>
              </span>
              <span>
                Нагрузка за 7 дн:{' '}
                <b>{num(data.summary.weekLoad)}</b>
                {data.summary.prevWeekLoad > 0 && (
                  <span className="fitness-muted">
                    {' '}
                    (ранее {num(data.summary.prevWeekLoad)})
                  </span>
                )}
              </span>
              <span>
                Пик CTL: <b>{num(data.summary.maxCtl)}</b>
              </span>
              <span>
                Нагрузка за день:{' '}
                <b>{num(current.load)}</b>
              </span>
            </div>

            {projection && (projection.race || projection.series.length > 1) && (
              <div className="fitness-section">
                <div className="fitness-section-head">
                  <span>Прогноз нагрузки по плану</span>
                  <span className="fitness-muted">
                    CTL/ATL/TSB по запланированным тренировкам
                  </span>
                </div>
                <div className="fitness-projection-grid">
                  {(projection.race
                    ? projection.race
                    : projection.series[projection.series.length - 1]) && (
                    <div className="fitness-projection-card">
                      <span>
                        {projection.race
                          ? `На старт ${fmtShort(projection.race.date)}`
                          : 'Через 4 недели'}
                      </span>
                      <b>
                        CTL{' '}
                        {(projection.race
                          ? projection.race.ctl
                          : projection.series[projection.series.length - 1]
                              .ctl
                        ).toFixed(1)}
                      </b>
                      <small>
                        ATL{' '}
                        {(projection.race
                          ? projection.race.atl
                          : projection.series[projection.series.length - 1]
                              .atl
                        ).toFixed(1)}{' '}
                        · TSB{' '}
                        {signed(
                          projection.race
                            ? projection.race.tsb
                            : projection.series[projection.series.length - 1]
                                .tsb
                        )}
                      </small>
                    </div>
                  )}
                  {projection.peak && (
                    <div className="fitness-projection-card">
                      <span>Пик формы</span>
                      <b>CTL {projection.peak.ctl.toFixed(1)}</b>
                      <small>{fmtShort(projection.peak.date)}</small>
                    </div>
                  )}
                  <div className="fitness-projection-card">
                    <span>Модель нагрузки</span>
                    <b>
                      {Math.round(projection.loadModel.easy)}–{' '}
                      {Math.round(projection.loadModel.quality)} / км
                    </b>
                    <small>по вашим пробежкам за 90 дней</small>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="fitness-empty">
            Пока нет пробежек с пульсом — нагрузка появится после первых
            тренировок.
          </div>
        )}

        <div className="fitness-section">
          <div className="fitness-section-head">
            <span>Пороги и зоны пульса</span>
            <span className="fitness-muted">
              {data.thresholds.sources.lthr === 'estimate'
                ? 'LTHR оценён как 90% от ЧСС макс — уточните в профиле'
                : 'взяты из профиля / Intervals'}
            </span>
          </div>
          <div className="fitness-thresholds">
            <span className="fitness-threshold">
              LTHR <b>{data.thresholds.lthr}</b>
            </span>
            <span className="fitness-threshold">
              ЧСС макс <b>{data.thresholds.maxHr}</b>
            </span>
            <span className="fitness-threshold">
              Пульс покоя <b>{data.thresholds.restingHr}</b>
            </span>
            {data.thresholds.thresholdPaceSec != null && (
              <span className="fitness-threshold">
                Порог темпа <b>{fmtDuration(data.thresholds.thresholdPaceSec)}/км</b>
              </span>
            )}
          </div>
          <div className="fitness-zones">
            {zones.map((bound, index) => (
              <span key={`${index}-${bound}`} className="fitness-zone">
                Зона {index + 1}: {zoneLabel(index)}
              </span>
            ))}
          </div>
        </div>

        <div className="fitness-section">
          <div className="fitness-section-head">
            <span>Последние пробежки</span>
            <span className="fitness-muted">
              потоков: {hasStreams} из {data.recent.length}
            </span>
          </div>
          {data.recent.length === 0 ? (
            <div className="fitness-empty">Пробежек пока нет.</div>
          ) : (
            <div className="fitness-runs">
              {data.recent.map((run) => (
                <div className="fitness-run" key={run.trackId}>
                  <span className="fitness-run-date">{fmtShort(run.date)}</span>
                  <span className="fitness-run-km">{km(run.distanceKm)}</span>
                  <span className="fitness-run-time">
                    {fmtDuration(run.durationSec)}
                  </span>
                  <span className="fitness-run-hr">
                    {run.avgHr != null ? `${run.avgHr} ♥` : '—'}
                  </span>
                  <span className="fitness-run-load">
                    нагрузка <b>{num(run.trainingLoad)}</b>
                  </span>
                  <span className="fitness-run-int">
                    {run.intensity != null ? `${num(run.intensity)}%` : '—'}
                  </span>
                  <span
                    className={`fitness-run-badge${
                      run.hasStreams ? ' is-stream' : ''
                    }`}
                  >
                    {run.hasStreams ? 'поток' : 'сводка'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="fitness-sync">
          <Button
            size="small"
            text
            disabled={syncing}
            onClick={() => void runSync()}
          >
            <AppIcon name="refresh" size={16} />
            <span>
              {syncing ? 'Догружаем потоки…' : 'Догрузить потоки из провайдера'}
            </span>
          </Button>
          {syncMessage && (
            <span className="fitness-muted">{syncMessage}</span>
          )}
          {loading && data && (
            <span className="fitness-muted">обновляем…</span>
          )}
        </div>
      </div>
    </section>
  );
}
