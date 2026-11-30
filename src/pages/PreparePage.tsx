// src/pages/PreparePage.tsx
//
// «Подготовка» вне забега: сводка Zepp, планируемые старты, оценка
// готовности и история ручных забегов. Панели раскрываются по нажатию.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';

import {
  api,
  type PlannedRace,
  type RaceSession,
  type Readiness,
  type TrainingRun,
  type TrainingSummary,
} from '../api';
import AppIcon from '../components/AppIcon';

interface Props {
  onBack: () => void;
  onOpenAccount: () => void;
}

type Priority = 'A' | 'B' | 'C';

interface FormState {
  date: string;
  distance: number | null;
  customDistance: boolean;
  hours: number | null;
  minutes: number | null;
  name: string;
  priority: Priority;
  notes: string;
}

interface ReadinessState {
  loading: boolean;
  data?: Readiness;
  error?: string;
}

const PRIORITY_OPTIONS: Array<{ label: string; value: Priority }> = [
  { label: 'A — главный', value: 'A' },
  { label: 'B — контрольный', value: 'B' },
  { label: 'C — проходной', value: 'C' },
];

const DISTANCE_PRESETS = [5, 10, 21.1, 42.2];

function isPresetDistance(value: number | null): boolean {
  return value != null && DISTANCE_PRESETS.some((preset) => preset === value);
}

function shortKm(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace('.', ',');
}

const LEVEL_LABELS: Record<Readiness['level'], string> = {
  ready: 'готов',
  almost: 'почти готов',
  low: 'мало формы',
};

function fmt(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
    : `${m}:${String(ss).padStart(2, '0')}`;
}

function km(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1).replace('.', ',')} км`;
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function fmtDay(value: string): string {
  const day = value.slice(0, 10);
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function fmtShort(value: string): string {
  const day = value.slice(0, 10);
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

function daysUntil(day: string): number {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400_000);
}

function leftLabel(day: string): string {
  const left = daysUntil(day);
  if (left === 0) return 'сегодня';
  if (left === 1) return 'завтра';
  if (left > 1) return `через ${left} дн.`;
  if (left === -1) return 'вчера';
  return `${Math.abs(left)} дн. назад`;
}

function errorText(err: unknown): string {
  const code = (err as Error)?.message ?? '';
  if (
    code === 'zepp_not_linked' ||
    code === 'zepp_not_configured' ||
    code === 'zepp_meta_incomplete' ||
    code === 'cannot_decrypt'
  ) {
    return 'Zepp не подключён — подключи его в аккаунте.';
  }
  if (code === 'no_history') return 'В Zepp нет пробежек за последние 120 дней.';
  if (code === 'zepp_fetch_failed') return 'Zepp не ответил — попробуй позже.';
  return 'Не получилось — попробуй ещё раз.';
}

function newForm(): FormState {
  return {
    date: '',
    distance: 21.1,
    customDistance: false,
    hours: 0,
    minutes: 0,
    name: '',
    priority: 'C',
    notes: '',
  };
}

function ReadinessBlock({ data }: { data: Readiness }) {
  return (
    <div className="prep-readiness">
      <div className="prep-readiness-head">
        <div className={`prep-score prep-score--${data.level}`}>{data.score}</div>
        <div className="prep-readiness-text">
          <strong>{data.verdict}</strong>
          <span>
            {LEVEL_LABELS[data.level]} · прогноз {data.predictedLabel}
            {data.targetTimeSec != null ? ` при цели ${data.targetLabel}` : ''}
          </span>
        </div>
      </div>

      <div className="prep-score-bar">
        <span style={{ width: `${data.score}%` }} />
      </div>

      <div className="prep-readiness-grid">
        <span>Недельный объём</span>
        <strong>{km(data.summary.weeklyKm)}</strong>
        <span>Длинная</span>
        <strong>
          {data.summary.longest ? km(data.summary.longest.distanceKm) : '—'}
        </strong>
        <span>Регулярность</span>
        <strong>{data.summary.daysPerWeek} дн/нед</strong>
        <span>Пробежек за 120 дней</span>
        <strong>{data.summary.runs}</strong>
      </div>

      {data.advice.length > 0 && (
        <ul className="prep-advice">
          {data.advice.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}

      <div className="prep-footnote">
        {data.ai ? 'Советы тренера с ИИ' : 'Расчёт без ИИ'} · пробежек в
        истории: {data.runsUsed}
      </div>
    </div>
  );
}

export default function PreparePage({ onBack, onOpenAccount }: Props) {
  const [summary, setSummary] = useState<TrainingSummary | null>(null);
  const [recent, setRecent] = useState<TrainingRun[]>([]);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [planned, setPlanned] = useState<PlannedRace[]>([]);
  const [plannedLoading, setPlannedLoading] = useState(true);
  const [races, setRaces] = useState<RaceSession[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(newForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);

  const [readiness, setReadiness] = useState<Record<string, ReadinessState>>(
    {}
  );

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const res = await api.trainingSummary(90);
      setSummary(res.summary);
      setRecent(res.recent);
    } catch (err) {
      setSummaryError(errorText(err));
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadPlanned = useCallback(async () => {
    setPlannedLoading(true);
    try {
      const res = await api.plannedRaces();
      setPlanned(res.items);
    } catch {
      setFormError('Не удалось загрузить планируемые старты.');
    } finally {
      setPlannedLoading(false);
    }
  }, []);

  const loadRaces = useCallback(async () => {
    try {
      const res = await api.raceList();
      setRaces(res.items);
    } catch {
      /* история не критична */
    }
  }, []);

  useEffect(() => {
    void loadSummary();
    void loadPlanned();
    void loadRaces();
  }, [loadSummary, loadPlanned, loadRaces]);

  const { upcoming, past } = useMemo(() => {
    const today = todayIso();
    return {
      upcoming: planned.filter((race) => race.date >= today),
      past: planned.filter((race) => race.date < today).reverse(),
    };
  }, [planned]);

  const finishedRaces = useMemo(
    () => races.filter((race) => race.status === 'finished'),
    [races]
  );

  const openCreate = () => {
    setEditingId(null);
    setForm(newForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (race: PlannedRace) => {
    const target = race.target_time_sec ?? 0;
    setEditingId(race.id);
    setForm({
      date: race.date.slice(0, 10),
      distance: Number(race.distance_km),
      customDistance: !isPresetDistance(Number(race.distance_km)),
      hours: Math.floor(target / 3600),
      minutes: Math.floor((target % 3600) / 60),
      name: race.name ?? '',
      priority: race.priority,
      notes: race.notes ?? '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const save = async () => {
    if (!form.date || !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
      setFormError('Укажи дату старта.');
      return;
    }
    if (!form.distance || form.distance <= 0) {
      setFormError('Укажи дистанцию.');
      return;
    }
    const targetSec =
      (form.hours ?? 0) * 3600 + (form.minutes ?? 0) * 60;

    setSaveBusy(true);
    setFormError(null);
    try {
      const payload = {
        date: form.date,
        distanceKm: form.distance,
        targetTimeSec: targetSec > 0 ? targetSec : null,
        name: form.name.trim() || null,
        priority: form.priority,
        notes: form.notes.trim() || null,
      };
      if (editingId) {
        await api.plannedRaceUpdate(editingId, payload);
        setReadiness((prev) => {
          const next = { ...prev };
          delete next[editingId];
          return next;
        });
      } else {
        await api.plannedRaceCreate(payload);
      }
      setFormOpen(false);
      setEditingId(null);
      await loadPlanned();
    } catch {
      setFormError('Не удалось сохранить старт.');
    } finally {
      setSaveBusy(false);
    }
  };

  const remove = async (race: PlannedRace) => {
    if (!window.confirm('Удалить планируемый старт?')) return;
    try {
      await api.plannedRaceDelete(race.id);
      setPlanned((prev) => prev.filter((item) => item.id !== race.id));
      setReadiness((prev) => {
        const next = { ...prev };
        delete next[race.id];
        return next;
      });
    } catch {
      setFormError('Не удалось удалить старт.');
    }
  };

  const assess = async (race: PlannedRace) => {
    setReadiness((prev) => ({
      ...prev,
      [race.id]: { loading: true },
    }));
    try {
      const res = await api.trainingReadiness({ plannedRaceId: race.id });
      setReadiness((prev) => ({
        ...prev,
        [race.id]: { loading: false, data: res.readiness },
      }));
    } catch (err) {
      setReadiness((prev) => ({
        ...prev,
        [race.id]: { loading: false, error: errorText(err) },
      }));
    }
  };

  const renderRace = (race: PlannedRace, isPast: boolean) => {
    const state = readiness[race.id];
    return (
      <article
        key={race.id}
        className={`prep-race prep-race--${race.priority}${
          isPast ? ' is-past' : ''
        }`}
      >
        <div className="prep-race-head">
          <span className="prep-priority">{race.priority}</span>
          <div className="prep-race-title">
            <strong>{race.name ?? 'Старт'}</strong>
            <span className="prep-race-date">
              {fmtDay(race.date)} · {leftLabel(race.date)}
            </span>
          </div>
          <div className="prep-race-icons">
            <Button
              rounded
              text
              aria-label="Править"
              onClick={() => openEdit(race)}
            >
              <AppIcon name="edit" size={18} />
            </Button>
            <Button
              rounded
              text
              severity="danger"
              aria-label="Удалить"
              onClick={() => void remove(race)}
            >
              <AppIcon name="delete" size={18} />
            </Button>
          </div>
        </div>

        <div className="prep-race-meta">
          <span>{km(Number(race.distance_km))}</span>
          {race.target_time_sec != null && (
            <span>цель {fmt(race.target_time_sec)}</span>
          )}
        </div>

        {race.notes && <p className="prep-notes">{race.notes}</p>}

        <div className="prep-race-actions-row">
          <Button
            size="small"
            outlined
            disabled={state?.loading}
            onClick={() => void assess(race)}
          >
            <AppIcon name="insights" size={17} />
            {state?.loading ? 'Считаем…' : 'Оценить готовность'}
          </Button>
        </div>

        {state?.error && <div className="prep-error">{state.error}</div>}
        {state?.data && <ReadinessBlock data={state.data} />}
      </article>
    );
  };

  return (
    <div className="timeline">
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <div className="brand">
          <AppIcon name="event_note" size={22} />
          <span>Подготовка</span>
        </div>
        <div className="header-spacer" />
        <Button rounded text aria-label="Аккаунт" onClick={onOpenAccount}>
          <AppIcon name="manage_accounts" size={20} />
        </Button>
      </header>

      <main className="timeline-main prep-main">
        <section className="prep-summary">
          {summaryLoading && (
            <div className="prep-loading">Загружаем сводку из Zepp…</div>
          )}
          {!summaryLoading && summaryError && (
            <div className="prep-empty">
              <AppIcon name="watch" size={28} />
              <span>{summaryError}</span>
              <Button size="small" text onClick={onOpenAccount}>
                Открыть аккаунт
              </Button>
            </div>
          )}
          {!summaryLoading && !summaryError && summary && (
            <>
              <div className="prep-stats">
                <div className="prep-stat">
                  <span className="prep-stat-value">{summary.runs}</span>
                  <span className="prep-stat-label">пробежек</span>
                </div>
                <div className="prep-stat">
                  <span className="prep-stat-value">
                    {summary.totalKm}
                  </span>
                  <span className="prep-stat-label">км всего</span>
                </div>
                <div className="prep-stat">
                  <span className="prep-stat-value">
                    {summary.longest ? km(summary.longest.distanceKm) : '—'}
                  </span>
                  <span className="prep-stat-label">длинная</span>
                </div>
                <div className="prep-stat">
                  <span className="prep-stat-value">
                    {summary.avgPaceLabel}
                  </span>
                  <span className="prep-stat-label">средний темп</span>
                </div>
              </div>
              <div className="prep-summary-line">
                {summary.days} дней · тренировок в {summary.daysWithTraining}{' '}
                дн · {km(summary.weeklyKm)}/нед · {summary.daysPerWeek} дн/нед
              </div>
            </>
          )}
        </section>

        <details className="prep-panel" open>
          <summary className="prep-panel-head">
            <AppIcon name="flag" size={18} />
            <span>Планируемые старты</span>
            <span className="prep-panel-count">
              {plannedLoading ? '…' : upcoming.length}
            </span>
            <AppIcon name="expand_more" size={18} className="prep-chevron" />
          </summary>

          <div className="prep-panel-body">
            <div className="prep-toolbar">
              <span className="prep-hint">
                {upcoming.length === 0
                  ? 'Нет предстоящих стартов'
                  : `${upcoming.length} впереди`}
              </span>
              <Button size="small" onClick={openCreate}>
                <AppIcon name="add" size={17} />
                Добавить старт
              </Button>
            </div>

            {formOpen && (
              <div className="prep-form">
                <div className="prep-form-row">
                  <InputText
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Название старта"
                    maxLength={120}
                  />
                  <input
                    type="date"
                    className="editor-datetime"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </div>

                <div className="prep-form-row prep-form-distance-row">
                  <div className="prep-distance">
                    <span className="prep-form-label">Дистанция</span>
                    <div className="prep-chips">
                      {DISTANCE_PRESETS.map((preset) => {
                        const active =
                          !form.customDistance && form.distance === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            className={`prep-chip${active ? ' is-active' : ''}`}
                            onClick={() =>
                              setForm({
                                ...form,
                                distance: preset,
                                customDistance: false,
                              })
                            }
                          >
                            {shortKm(preset)} км
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className={`prep-chip${form.customDistance ? ' is-active' : ''}`}
                        onClick={() =>
                          setForm({ ...form, customDistance: true })
                        }
                      >
                        Другое
                      </button>
                    </div>
                    {form.customDistance && (
                      <InputNumber
                        value={form.distance}
                        onChange={(e) =>
                          setForm({ ...form, distance: e.value ?? null })
                        }
                        min={1}
                        max={500}
                        step={0.1}
                        minFractionDigits={0}
                        maxFractionDigits={2}
                        suffix=" км"
                        locale="ru-RU"
                        useGrouping={false}
                        placeholder="Например, 15,5"
                        inputClassName="prep-number"
                        autoFocus
                      />
                    )}
                  </div>
                  <Dropdown
                    value={form.priority}
                    options={PRIORITY_OPTIONS}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.value as Priority })
                    }
                    className="prep-priority-select"
                  />
                </div>

                <div className="prep-form-row prep-form-target">
                  <span className="prep-form-label">Цель:</span>
                  <InputNumber
                    value={form.hours}
                    onChange={(e) =>
                      setForm({ ...form, hours: e.value ?? 0 })
                    }
                    min={0}
                    max={23}
                    suffix=" ч"
                    locale="ru-RU"
                    useGrouping={false}
                    inputClassName="prep-number prep-number-sm"
                  />
                  <InputNumber
                    value={form.minutes}
                    onChange={(e) =>
                      setForm({ ...form, minutes: e.value ?? 0 })
                    }
                    min={0}
                    max={59}
                    suffix=" мин"
                    locale="ru-RU"
                    useGrouping={false}
                    inputClassName="prep-number prep-number-sm"
                  />
                </div>

                <textarea
                  className="prep-textarea"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Заметки: трасса, питание, что важно"
                  rows={2}
                  maxLength={2000}
                />

                {formError && <div className="prep-error">{formError}</div>}

                <div className="prep-form-actions">
                  <Button
                    size="small"
                    text
                    onClick={() => {
                      setFormOpen(false);
                      setFormError(null);
                    }}
                  >
                    Отмена
                  </Button>
                  <Button
                    size="small"
                    disabled={saveBusy}
                    onClick={() => void save()}
                  >
                    {saveBusy ? 'Сохраняем…' : 'Сохранить'}
                  </Button>
                </div>
              </div>
            )}

            {upcoming.map((race) => renderRace(race, false))}
            {past.length > 0 && (
              <>
                <div className="prep-subtitle">Прошедшие</div>
                {past.map((race) => renderRace(race, true))}
              </>
            )}
          </div>
        </details>

        <details className="prep-panel">
          <summary className="prep-panel-head">
            <AppIcon name="directions_run" size={18} />
            <span>Последние тренировки</span>
            <span className="prep-panel-count">{recent.length}</span>
            <AppIcon name="expand_more" size={18} className="prep-chevron" />
          </summary>
          <div className="prep-panel-body">
            {recent.length === 0 ? (
              <div className="prep-hint">Нет данных из Zepp.</div>
            ) : (
              recent.map((run) => (
                <div className="prep-run" key={run.startTime}>
                  <span className="prep-run-date">{fmtShort(run.date)}</span>
                  <span className="prep-run-km">{km(run.distanceKm)}</span>
                  <span>{run.paceSecPerKm != null ? `${fmt(run.paceSecPerKm)}/км` : '—'}</span>
                  <span className="prep-run-hr">
                    {run.avgHr != null ? `${run.avgHr} ♥` : '—'}
                  </span>
                </div>
              ))
            )}
          </div>
        </details>

        <details className="prep-panel">
          <summary className="prep-panel-head">
            <AppIcon name="military_tech" size={18} />
            <span>История забегов</span>
            <span className="prep-panel-count">{finishedRaces.length}</span>
            <AppIcon name="expand_more" size={18} className="prep-chevron" />
          </summary>
          <div className="prep-panel-body">
            {finishedRaces.length === 0 ? (
              <div className="prep-hint">
                Ручных забегов пока нет — стартуй с экрана с таймером.
              </div>
            ) : (
              finishedRaces.map((race) => {
                const elapsed = race.finished_at
                  ? Math.round(
                      (new Date(race.finished_at).getTime() -
                        new Date(race.started_at).getTime()) /
                        1000
                    )
                  : null;
                const delta =
                  elapsed != null && race.target_time_sec != null
                    ? elapsed - race.target_time_sec
                    : null;
                return (
                  <div className="prep-run prep-run--race" key={race.id}>
                    <span className="prep-run-date">
                      {fmtShort(race.started_at)}
                    </span>
                    <span className="prep-run-name">
                      {race.name ?? 'Забег'}
                    </span>
                    <span className="prep-run-km">
                      {km(Number(race.distance_km))}
                    </span>
                    <span>{fmt(elapsed)}</span>
                    <span className={delta != null && delta > 0 ? 'is-over' : ''}>
                      {delta == null
                        ? ''
                        : `${delta > 0 ? '+' : '−'}${fmt(Math.abs(delta))}`}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </details>
      </main>
    </div>
  );
}
