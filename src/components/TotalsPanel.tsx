// src/components/TotalsPanel.tsx
//
// «Итоги»: агрегаты пробежек по дням/неделям/месяцам/годам из локальной
// базы СмитРан + сравнение двух пробежек по км-сплитам.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import {
  api,
  type CompareRunsData,
  type RunTotalsData,
  type TotalsGroupBy,
  type TrainingRun,
} from '../api';
import LogoSpinner from './LogoSpinner';
import { fmtSec, fmtShort, km } from '../lib/format';

type RangeKey = 90 | 365 | 3650;

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function rangeBounds(days: RangeKey): { from: string; to: string } {
  if (days === 3650) return { from: '2000-01-01', to: todayIso() };
  const to = todayIso();
  const end = Date.parse(`${to}T00:00:00Z`);
  const from = new Date(end - (days - 1) * 86400_000)
    .toISOString()
    .slice(0, 10);
  return { from, to };
}

function fmtHours(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '—';
  const total = Math.round(sec / 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} мин`;
  return `${h} ч ${m > 0 ? `${m} мин` : ''}`.trim();
}

function periodLabel(
  row: { from: string; to: string; key: string },
  groupBy: TotalsGroupBy
): string {
  if (groupBy === 'week' || groupBy === 'all') {
    return `${fmtShort(row.from)} — ${fmtShort(row.to)}`;
  }
  if (groupBy === 'month') {
    const date = new Date(`${row.from}T00:00:00Z`);
    return date.toLocaleDateString('ru-RU', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }
  if (groupBy === 'year') return row.key;
  return fmtShort(row.from);
}

function signedPace(delta: number | null): string {
  if (delta == null) return '—';
  const abs = Math.abs(Math.round(delta));
  const minutes = Math.floor(abs / 60);
  const seconds = abs % 60;
  const text = `${minutes}:${String(seconds).padStart(2, '0')}`;
  if (delta === 0) return '=';
  return `${delta > 0 ? '+' : '−'}${text}`;
}

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string; group: TotalsGroupBy }> = [
  { key: 90, label: '90 дн', group: 'week' },
  { key: 365, label: 'год', group: 'month' },
  { key: 3650, label: 'всё', group: 'year' },
];

const GROUP_OPTIONS: Array<{ key: TotalsGroupBy; label: string }> = [
  { key: 'week', label: 'по неделям' },
  { key: 'month', label: 'по месяцам' },
  { key: 'year', label: 'по годам' },
];

export default function TotalsPanel() {
  const [range, setRange] = useState<RangeKey>(365);
  const [groupBy, setGroupBy] = useState<TotalsGroupBy>('month');
  const [data, setData] = useState<RunTotalsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { from, to } = rangeBounds(range);
      const res = await api.trainingTotals({ from, to, groupBy });
      setData(res);
    } catch (err) {
      setError((err as Error).message || 'Не удалось загрузить итоги');
    } finally {
      setLoading(false);
    }
  }, [range, groupBy]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="prep-panel prep-panel-static fitness-panel totals-panel">
      <div className="prep-panel-body">
        <div className="fitness-head">
          <div>
            <h2 className="fitness-title">Итоги</h2>
            <p className="fitness-sub">
              Объёмы, время, темп и нагрузка по неделям, месяцам и годам —
              из локальной базы СмитРан.
            </p>
          </div>
        </div>

        <div className="totals-controls">
          <div className="fitness-range" role="group" aria-label="Период">
            {RANGE_OPTIONS.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`prep-chip${range === item.key ? ' is-active' : ''}`}
                onClick={() => {
                  setRange(item.key);
                  setGroupBy(item.group);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="fitness-range" role="group" aria-label="Группировка">
            {GROUP_OPTIONS.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`prep-chip${
                  groupBy === item.key ? ' is-active' : ''
                }`}
                onClick={() => setGroupBy(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {loading && !data && (
          <div className="fitness-loading">
            <LogoSpinner variant="dots" label="Загрузка итогов" />
            <span>Считаем итоги…</span>
          </div>
        )}
        {error && !data && (
          <div className="fitness-empty">
            <span>{error}</span>
            <Button size="small" onClick={() => void load()}>
              Повторить
            </Button>
          </div>
        )}

        {data && (
          <>
            <div className="fitness-tiles totals-tiles">
              <div className="fitness-tile">
                <span className="fitness-tile-label">Дистанция</span>
                <strong className="fitness-tile-value">
                  {km(data.totals.distanceKm)}
                </strong>
                <span className="fitness-tile-hint">
                  {data.totals.runs} пробежек
                </span>
              </div>
              <div className="fitness-tile">
                <span className="fitness-tile-label">Время</span>
                <strong className="fitness-tile-value">
                  {fmtHours(data.totals.durationSec)}
                </strong>
                <span className="fitness-tile-hint">
                  средний темп{' '}
                  {fmtSec(data.totals.paceSecPerKm)}/км
                </span>
              </div>
              <div className="fitness-tile">
                <span className="fitness-tile-label">Нагрузка</span>
                <strong className="fitness-tile-value">
                  {Math.round(data.totals.trainingLoad)}
                </strong>
                <span className="fitness-tile-hint">
                  качественных: {data.totals.qualityRuns}
                </span>
              </div>
              <div className="fitness-tile">
                <span className="fitness-tile-label">Набор высоты</span>
                <strong className="fitness-tile-value">
                  {data.totals.elevationGain} м
                </strong>
                <span className="fitness-tile-hint">
                  средний пульс{' '}
                  {data.totals.avgHr != null ? `${data.totals.avgHr}` : '—'}
                </span>
              </div>
            </div>

            {data.rows.length === 0 ? (
              <div className="fitness-empty">
                Пробежек за период нет.
              </div>
            ) : (
              <>
                <div className="totals-bars" aria-hidden="true">
                  {data.rows.map((row) => {
                    const maxKm = Math.max(
                      1,
                      ...data.rows.map((item) => item.distanceKm)
                    );
                    return (
                      <div className="totals-bar-col" key={row.key}>
                        <div
                          className="totals-bar"
                          style={{
                            height: `${Math.max(
                              2,
                              Math.round((row.distanceKm / maxKm) * 100)
                            )}%`,
                          }}
                          title={`${periodLabel(row, groupBy)}: ${km(
                            row.distanceKm
                          )}`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="totals-table">
                  <div className="totals-row totals-row--head">
                    <span>Период</span>
                    <span>Км</span>
                    <span>Время</span>
                    <span>Пробежек</span>
                    <span>Темп</span>
                    <span>Нагрузка</span>
                    <span>CTL</span>
                    <span>Набор</span>
                  </div>
                  {data.rows.map((row) => (
                    <div className="totals-row" key={row.key}>
                      <span className="totals-period">
                        {periodLabel(row, groupBy)}
                      </span>
                      <b>{row.distanceKm.toFixed(1).replace('.', ',')}</b>
                      <span>{fmtHours(row.durationSec)}</span>
                      <span>{row.runs}</span>
                      <span>
                        {row.paceSecPerKm != null
                          ? `${fmtSec(row.paceSecPerKm)}`
                          : '—'}
                      </span>
                      <span>{Math.round(row.trainingLoad)}</span>
                      <span>
                        {row.ctlAvg != null ? row.ctlAvg.toFixed(1) : '—'}
                      </span>
                      <span>{row.elevationGain} м</span>
                    </div>
                  ))}
                </div>
              </>
            )}
            {loading && <div className="fitness-muted">обновляем…</div>}
          </>
        )}

        <CompareSection />
      </div>
    </section>
  );
}

function CompareSection() {
  const [runs, setRuns] = useState<TrainingRun[]>([]);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompareRunsData | null>(null);

  useEffect(() => {
    api
      .trainingRuns({ limit: 30 })
      .then((res) => {
        setRuns(res.items);
        if (res.items[0]) setA(res.items[0].trackId);
        if (res.items[1]) setB(res.items[1].trackId);
      })
      .catch(() => null);
  }, []);

  const runCompare = async () => {
    if (!a || !b) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.trainingCompare(a, b);
      setResult(res);
    } catch (err) {
      setError((err as Error).message || 'Не удалось сравнить пробежки');
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  const optionLabel = (run: TrainingRun): string =>
    `${fmtShort(run.date)} · ${km(run.distanceKm)}` +
    (run.paceSecPerKm != null ? ` · ${fmtSec(run.paceSecPerKm)}/км` : '');

  return (
    <div className="fitness-section totals-compare">
      <div className="fitness-section-head">
        <span>Сравнить пробежки</span>
        <span className="fitness-muted">
          по км-сплитам, темпу, GAP и пульсу
        </span>
      </div>
      {runs.length < 2 ? (
        <div className="fitness-empty">
          Нужно минимум две пробежки в истории.
        </div>
      ) : (
        <>
          <div className="totals-compare-pickers">
            <label>
              <span>Пробежка A</span>
              <select
                className="totals-select"
                value={a}
                onChange={(e) => setA(e.target.value)}
              >
                {runs.map((run) => (
                  <option key={run.trackId} value={run.trackId}>
                    {optionLabel(run)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Пробежка B</span>
              <select
                className="totals-select"
                value={b}
                onChange={(e) => setB(e.target.value)}
              >
                {runs.map((run) => (
                  <option key={run.trackId} value={run.trackId}>
                    {optionLabel(run)}
                  </option>
                ))}
              </select>
            </label>
            <Button
              size="small"
              disabled={busy || !a || !b}
              onClick={() => void runCompare()}
            >
              {busy ? 'Сравниваем…' : 'Сравнить'}
            </Button>
          </div>
          {error && <div className="fitness-muted">{error}</div>}
          {result && (
            <div className="totals-compare-result">
              <div className="totals-compare-summary">
                <div>
                  <span className="fitness-muted">A</span>
                  <b>
                    {km(result.a.distanceKm)} ·{' '}
                    {fmtSec(result.a.paceSecPerKm)}/км
                  </b>
                  <small>
                    ЧСС {result.a.avgHr ?? '—'} · нагрузка{' '}
                    {result.a.metrics.trainingLoad ?? '—'}
                    {result.a.metrics.gapPaceSec != null
                      ? ` · GAP ${fmtSec(result.a.metrics.gapPaceSec)}/км`
                      : ''}
                  </small>
                </div>
                <div>
                  <span className="fitness-muted">Разница (A − B)</span>
                  <b>
                    {signedPace(result.diff.paceSecPerKm)}/км
                    {result.diff.trainingLoad != null
                      ? ` · нагрузка ${
                          result.diff.trainingLoad > 0 ? '+' : ''
                        }${result.diff.trainingLoad}`
                      : ''}
                  </b>
                  <small>
                    дистанция {result.diff.distanceKm.toFixed(2)} км · ЧСС{' '}
                    {result.diff.avgHr != null
                      ? `${result.diff.avgHr > 0 ? '+' : ''}${result.diff.avgHr}`
                      : '—'}
                  </small>
                </div>
                <div>
                  <span className="fitness-muted">B</span>
                  <b>
                    {km(result.b.distanceKm)} ·{' '}
                    {fmtSec(result.b.paceSecPerKm)}/км
                  </b>
                  <small>
                    ЧСС {result.b.avgHr ?? '—'} · нагрузка{' '}
                    {result.b.metrics.trainingLoad ?? '—'}
                    {result.b.metrics.gapPaceSec != null
                      ? ` · GAP ${fmtSec(result.b.metrics.gapPaceSec)}/км`
                      : ''}
                  </small>
                </div>
              </div>
              {result.splits.length > 0 && (
                <div className="totals-compare-splits">
                  <div className="totals-compare-row totals-compare-row--head">
                    <span>Км</span>
                    <span>A темп</span>
                    <span>B темп</span>
                    <span>Δ</span>
                    <span>A ЧСС</span>
                    <span>B ЧСС</span>
                  </div>
                  {result.splits.slice(0, 42).map((split) => (
                    <div className="totals-compare-row" key={split.index}>
                      <span>{split.km != null ? split.km : split.index}</span>
                      <b>
                        {split.a ? fmtSec(split.a.paceSecPerKm) : '—'}
                      </b>
                      <span>
                        {split.b ? fmtSec(split.b.paceSecPerKm) : '—'}
                      </span>
                      <span
                        className={
                          split.deltaPaceSec != null && split.deltaPaceSec < 0
                            ? 'is-faster'
                            : ''
                        }
                      >
                        {signedPace(split.deltaPaceSec)}
                      </span>
                      <span>{split.a?.avgHr ?? '—'}</span>
                      <span>{split.b?.avgHr ?? '—'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
