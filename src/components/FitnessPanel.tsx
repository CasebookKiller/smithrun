// src/components/FitnessPanel.tsx
//
// «Форма»: собственная аналитика нагрузки (HRSS/TRIMP) — CTL, ATL, TSB,
// rampRate по дням, график формы, пороги и последние пробежки.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import {
  api,
  type FitnessData,
  type FormProjectionData,
} from '../api';
import LogoSpinner from './LogoSpinner';
import FitnessLoadChart from './FitnessLoadChart';
import FitnessLoadBars from './FitnessLoadBars';
import { fmtShort } from '../lib/format';
import { learnPath } from '../lib/router';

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

export default function FitnessPanel({
  refreshKey = 0,
}: {
  refreshKey?: number;
}) {
  const [data, setData] = useState<FitnessData | null>(null);
  const [projection, setProjection] = useState<FormProjectionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
  }, [days, refreshKey]);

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
              ATL за 7 дней,{' '}
              <a className="term-link" href={learnPath('tsb')}>
                TSB
              </a>{' '}
              = CTL − ATL.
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

            <FitnessLoadChart series={data.series} days={days} />
            <FitnessLoadBars series={data.series} />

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

        {loading && data && (
          <div className="fitness-sync">
            <span className="fitness-muted">обновляем…</span>
          </div>
        )}
      </div>
    </section>
  );
}
