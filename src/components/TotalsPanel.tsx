// src/components/TotalsPanel.tsx
//
// «Итоги»: агрегаты пробежек по дням/неделям/месяцам/годам из локальной
// базы СмитРан + сравнение двух пробежек по км-сплитам.

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';

import {
  api,
  type CompareRunsData,
  type RunTotalsData,
  type TotalsGroupBy,
  type TrainingRun,
} from '../api';
import AppIcon from './AppIcon';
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
    const label = date.toLocaleDateString('ru-RU', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }
  if (groupBy === 'year') return row.key;
  return fmtShort(row.from);
}

function isoWeekNumber(day: string): number {
  const date = new Date(`${day}T00:00:00Z`);
  const target = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const dayNr = (target.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
  const diff = target.getTime() - firstThursday.getTime();
  return (
    1 +
    Math.round(
      (diff / 86400000 -
        3 +
        ((firstThursday.getUTCDay() + 6) % 7)) /
        7
    )
  );
}

function shortPeriodLabel(
  row: { key: string; from: string; to: string },
  groupBy: TotalsGroupBy
): string {
  if (groupBy === 'year') return row.key;
  if (groupBy === 'month') {
    const date = new Date(`${row.from}T00:00:00Z`);
    const label = date
      .toLocaleDateString('ru-RU', { month: 'short', timeZone: 'UTC' })
      .replace('.', '');
    return label.charAt(0).toUpperCase() + label.slice(1);
  }
  if (groupBy === 'week') return String(isoWeekNumber(row.from));
  if (groupBy === 'day') return row.from.slice(8, 10);
  return 'всё';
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

export default function TotalsPanel({
  headerAction,
}: {
  headerAction?: ReactNode;
}) {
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
                <div className="totals-chart">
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
                  <div className="totals-bar-labels" aria-hidden="true">
                    {data.rows.map((row, index) => {
                      const n = data.rows.length;
                      const step = Math.max(1, Math.ceil(n / 12));
                      const show =
                        index === 0 ||
                        index === n - 1 ||
                        index % step === 0;
                      return (
                        <span
                          key={row.key}
                          className={`totals-bar-label${
                            index === n - 1 ? ' is-latest' : ''
                          }`}
                        >
                          {show ? shortPeriodLabel(row, groupBy) : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>
                {headerAction && (
                  <div className="stats-actions stats-actions--after-chart">
                    {headerAction}
                  </div>
                )}
                <div className="totals-table-title">
                  Объёмы и нагрузка{' '}
                  {groupBy === 'day'
                    ? 'по дням'
                    : groupBy === 'week'
                      ? 'по неделям'
                      : groupBy === 'month'
                        ? 'по месяцам'
                        : groupBy === 'year'
                          ? 'по годам'
                          : 'за всё время'}
                </div>
                <div className="totals-table" role="region" aria-label="Объёмы и нагрузка по периодам" tabIndex={0}>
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
                  {data.rows.map((row, index) => (
                    <div
                      className={`totals-row${
                        index === data.rows.length - 1 ? ' is-latest' : ''
                      }`}
                      key={row.key}
                    >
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

function signedNum(value: number | null, digits = 1): string {
  if (value == null) return '—';
  if (Math.abs(value) < 0.05) return '0';
  const abs = Math.abs(value);
  const text = Number.isInteger(abs)
    ? String(abs)
    : abs.toFixed(digits).replace('.', ',');
  return `${value > 0 ? '+' : '−'}${text}`;
}

function CompareSection() {
  const [runs, setRuns] = useState<TrainingRun[]>([]);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompareRunsData | null>(null);
  const [pickerSide, setPickerSide] = useState<'a' | 'b' | null>(null);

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

  const swap = () => {
    setA(b);
    setB(a);
    setResult(null);
  };

  const optionLabel = (run: TrainingRun): string =>
    `${fmtShort(run.date)} · ${km(run.distanceKm)}` +
    (run.paceSecPerKm != null ? ` · ${fmtSec(run.paceSecPerKm)}/км` : '');

  const selectedA = runs.find((run) => run.trackId === a) ?? null;
  const selectedB = runs.find((run) => run.trackId === b) ?? null;

  const chooseRun = (trackId: string) => {
    if (!pickerSide) return;
    if (pickerSide === 'a') {
      if (trackId === b) setB(a);
      setA(trackId);
    } else {
      if (trackId === a) setA(b);
      setB(trackId);
    }
    setResult(null);
    setPickerSide(null);
  };

  const sideCard = (
    side: 'a' | 'b',
    run: CompareRunsData['a']
  ) => (
    <div className={`compare-side compare-side--${side}`}>
      <span className="compare-side-tag">{side.toUpperCase()}</span>
      <b>
        {fmtShort(run.date)} · {km(run.distanceKm)}
      </b>
      <div className="compare-side-metrics">
        <span>
          <small>Темп</small>
          <b>{fmtSec(run.paceSecPerKm)}/км</b>
        </span>
        <span>
          <small>Пульс</small>
          <b>{run.avgHr != null ? `${run.avgHr} ♥` : '—'}</b>
        </span>
        <span>
          <small>Нагрузка</small>
          <b>{run.metrics.trainingLoad ?? '—'}</b>
        </span>
        {run.metrics.gapPaceSec != null && (
          <span>
            <small>GAP</small>
            <b>{fmtSec(run.metrics.gapPaceSec)}/км</b>
          </span>
        )}
      </div>
    </div>
  );

  return (
    <div className="fitness-section compare-block">
      <div className="compare-head">
        <span className="compare-title">
          <AppIcon name="compare_arrows" size={18} />
          Сравнить пробежки
        </span>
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
          <div className="compare-pickers">
            <div className="compare-pick compare-pick--a">
              <span className="compare-pick-tag">A</span>
              <button
                type="button"
                className="compare-pick-value"
                aria-label="Выбрать первую пробежку"
                onClick={() => setPickerSide('a')}
              >
                <span>
                  {selectedA ? optionLabel(selectedA) : 'Выбрать пробежку'}
                </span>
                <AppIcon name="expand_more" size={18} />
              </button>
            </div>
            <button
              type="button"
              className="compare-swap"
              aria-label="Поменять пробежки местами"
              title="Поменять местами"
              onClick={swap}
            >
              <AppIcon name="swap_horiz" size={18} />
            </button>
            <div className="compare-pick compare-pick--b">
              <span className="compare-pick-tag">B</span>
              <button
                type="button"
                className="compare-pick-value"
                aria-label="Выбрать вторую пробежку"
                onClick={() => setPickerSide('b')}
              >
                <span>
                  {selectedB ? optionLabel(selectedB) : 'Выбрать пробежку'}
                </span>
                <AppIcon name="expand_more" size={18} />
              </button>
            </div>
          </div>
          <div className="compare-actions">
            <Button
              size="small"
              disabled={busy || !a || !b}
              onClick={() => void runCompare()}
            >
              <AppIcon name="compare_arrows" size={16} />
              <span>{busy ? 'Сравниваем…' : 'Сравнить'}</span>
            </Button>
            {error && <span className="prep-hint">{error}</span>}
          </div>

          {result && (
            <div className="compare-result">
              <div className="compare-versus">
                {sideCard('a', result.a)}
                <div className="compare-vs">vs</div>
                {sideCard('b', result.b)}
              </div>

              <div className="compare-diffs">
                <span className="compare-diff">
                  <small>Темп A − B</small>
                  <b
                    className={
                      result.diff.paceSecPerKm != null &&
                      result.diff.paceSecPerKm < 0
                        ? 'is-faster'
                        : result.diff.paceSecPerKm != null &&
                            result.diff.paceSecPerKm > 0
                          ? 'is-slower'
                          : ''
                    }
                  >
                    {signedPace(result.diff.paceSecPerKm)}/км
                  </b>
                </span>
                <span className="compare-diff">
                  <small>Пульс A − B</small>
                  <b>{signedNum(result.diff.avgHr, 0)}</b>
                </span>
                <span className="compare-diff">
                  <small>Нагрузка A − B</small>
                  <b>{signedNum(result.diff.trainingLoad, 1)}</b>
                </span>
                <span className="compare-diff">
                  <small>GAP A − B</small>
                  <b
                    className={
                      result.diff.gapPaceSec != null &&
                      result.diff.gapPaceSec < 0
                        ? 'is-faster'
                        : result.diff.gapPaceSec != null &&
                            result.diff.gapPaceSec > 0
                          ? 'is-slower'
                          : ''
                    }
                  >
                    {signedPace(result.diff.gapPaceSec)}/км
                  </b>
                </span>
              </div>

              {result.splits.length > 0 && (
                <div className="compare-splits">
                  <div className="compare-split-row compare-split-row--head">
                    <span>Км</span>
                    <span>A темп</span>
                    <span>B темп</span>
                    <span>Δ</span>
                    <span>A ♥</span>
                    <span>B ♥</span>
                  </div>
                  {result.splits.slice(0, 42).map((split) => (
                    <div className="compare-split-row" key={split.index}>
                      <span>{split.km != null ? split.km : split.index}</span>
                      <b>{split.a ? fmtSec(split.a.paceSecPerKm) : '—'}</b>
                      <span>
                        {split.b ? fmtSec(split.b.paceSecPerKm) : '—'}
                      </span>
                      <span
                        className={
                          split.deltaPaceSec != null && split.deltaPaceSec < 0
                            ? 'is-faster'
                            : split.deltaPaceSec != null &&
                                split.deltaPaceSec > 0
                              ? 'is-slower'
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

          <Dialog
            visible={pickerSide != null}
            onHide={() => setPickerSide(null)}
            header={
              pickerSide === 'a'
                ? 'Пробежка A'
                : pickerSide === 'b'
                  ? 'Пробежка B'
                  : 'Выбрать пробежку'
            }
            className="compare-dialog mobile-compact-dialog"
            style={{ width: '420px', maxWidth: '94vw' }}
            modal
          >
            <div className="compare-dialog-body">
              <div className="compare-dialog-hint">
                Отметьте пробежку для сравнения — список последних
                тренировок.
              </div>
              <div className="compare-pick-list" role="listbox">
                {runs.map((run) => {
                  const selected =
                    pickerSide === 'a'
                      ? run.trackId === a
                      : run.trackId === b;
                  return (
                    <button
                      key={run.trackId}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`compare-pick-option${
                        selected ? ' is-selected' : ''
                      }`}
                      onClick={() => chooseRun(run.trackId)}
                    >
                      <span
                        className={`compare-pick-check${
                          selected ? ' is-on' : ''
                        }`}
                        aria-hidden="true"
                      >
                        {selected && <AppIcon name="check" size={14} />}
                      </span>
                      <span className="compare-pick-option-main">
                        <b>
                          {fmtShort(run.date)} · {km(run.distanceKm)}
                        </b>
                        <small>
                          {run.paceSecPerKm != null
                            ? `${fmtSec(run.paceSecPerKm)}/км`
                            : '—'}
                          {' · '}
                          {run.avgHr != null ? `${run.avgHr} ♥` : '—'}
                          {run.name ? ` · ${run.name}` : ''}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Dialog>
        </>
      )}
    </div>
  );
}
