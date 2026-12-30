// src/components/PastRaces.tsx
//
// Прошедшие забеги: результаты прошлых стартов (не тренировки).
// Используются в оценке готовности как спортивный опыт.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import {
  api,
  ApiError,
  type RaceResult,
  type RaceResultInput,
  type RaceResultMatch,
  type RaceResultSuggestion,
  type RaceResultRunMatch,
} from '../api';
import AppIcon from './AppIcon';
import SlideToConfirm from './SlideToConfirm';
import TimeField from './TimeField';
import DateField from './DateField';
import TimeOfDayField from './TimeOfDayField';
import { fmtDay, fmtTarget, km, shortKm } from '../lib/format';
import { useIsMobile } from '../lib/useIsMobile';
import { useBodyScrollLock } from '../lib/useBodyScrollLock';
import LogoSpinner from './LogoSpinner';

const DISTANCE_PRESETS = [5, 10, 21.1, 42.2];

interface FormState {
  date: string;
  startTime: string;
  distance: number | null;
  customDistance: boolean;
  hours: number | null;
  minutes: number | null;
  seconds: number | null;
  name: string;
  notes: string;
}

function isPresetDistance(value: number | null): boolean {
  return value != null && DISTANCE_PRESETS.some((preset) => preset === value);
}

function newForm(): FormState {
  return {
    date: '',
    startTime: '',
    distance: 21.1,
    customDistance: false,
    hours: 1,
    minutes: 45,
    seconds: 0,
    name: '',
    notes: '',
  };
}

function plural(
  value: number,
  forms: [string, string, string]
): string {
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (
    mod10 >= 2 &&
    mod10 <= 4 &&
    (mod100 < 12 || mod100 > 14)
  ) {
    return forms[1];
  }
  return forms[2];
}

export default function PastRaces() {
  const [items, setItems] = useState<RaceResult[]>([]);
  const [hiddenUnreal, setHiddenUnreal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(newForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [matches, setMatches] = useState<RaceResultMatch[] | null>(null);
  const [pending, setPending] = useState<RaceResultInput | null>(null);

  // Привязка к пробежке любого провайдера/импорта и оценки забегов.
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const [linkItems, setLinkItems] = useState<RaceResultRunMatch[] | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<
    Record<string, RaceResultSuggestion>
  >({});
  const [suggestBusy, setSuggestBusy] = useState(false);
  const isMobile = useIsMobile(900);
  useBodyScrollLock(formOpen);
  const [query, setQuery] = useState('');
  const [listFilter, setListFilter] = useState<'all' | 'without' | 'noted'>(
    'all'
  );
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.raceResults();
      setItems(res.items);
      setHiddenUnreal(res.hiddenAsUnreal ?? 0);
      setError(null);
    } catch {
      setError('Не удалось загрузить прошедшие забеги.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const handler = () => {
      setEditingId(null);
      setForm(newForm());
      setFormError(null);
      setMatches(null);
      setPending(null);
      setFormOpen(true);
    };
    window.addEventListener('smithrun:new-race-result', handler);
    return () =>
      window.removeEventListener('smithrun:new-race-result', handler);
  }, []);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (
        listFilter === 'without' &&
        item.source !== 'manual' &&
        item.source !== 'race_session'
      ) {
        return false;
      }
      if (listFilter === 'noted' && !item.notes?.trim()) return false;
      if (!q) return true;
      return `${item.name ?? ''} ${item.notes ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, listFilter, query]);

  const bests = useMemo(() => {
    const map = new Map<number, RaceResult>();
    for (const item of items) {
      const key = Math.round(Number(item.distance_km) * 10) / 10;
      const prev = map.get(key);
      if (!prev || item.time_sec < prev.time_sec) map.set(key, item);
    }
    return [...map.entries()]
      .sort((a, b) => b[0] - a[0])
      .slice(0, 4);
  }, [items]);

  const bestIds = useMemo(
    () => new Set(bests.map(([, item]) => item.id)),
    [bests]
  );

  const cancelForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setFormError(null);
    setMatches(null);
    setPending(null);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(newForm());
    setFormError(null);
    setMatches(null);
    setPending(null);
    setFormOpen(true);
  };

  const openEdit = (item: RaceResult) => {
    const distance = Number(item.distance_km);
    setEditingId(item.id);
    setForm({
      date: item.date.slice(0, 10),
      startTime: item.start_time ?? '',
      distance,
      customDistance: !isPresetDistance(distance),
      hours: Math.floor(item.time_sec / 3600),
      minutes: Math.floor((item.time_sec % 3600) / 60),
      seconds: item.time_sec % 60,
      name: item.name ?? '',
      notes: item.notes ?? '',
    });
    setFormError(null);
    setMatches(null);
    setPending(null);
    setFormOpen(true);
  };

  const save = async () => {
    if (!form.date || !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
      setFormError('Укажи дату забега.');
      return;
    }
    if (!form.distance || form.distance <= 0) {
      setFormError('Укажи дистанцию.');
      return;
    }
    const timeSec =
      (form.hours ?? 0) * 3600 +
      (form.minutes ?? 0) * 60 +
      (form.seconds ?? 0);
    if (timeSec <= 0) {
      setFormError('Укажи время финиша.');
      return;
    }

    const payload: RaceResultInput = {
      date: form.date,
      distanceKm: form.distance,
      timeSec,
      name: form.name.trim() || null,
      notes: form.notes.trim() || null,
      startTime: form.startTime || null,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };

    setSaveBusy(true);
    setFormError(null);
    setMatches(null);
    setPending(null);
    try {
      if (editingId) {
        await api.raceResultUpdate(editingId, payload);
      } else {
        try {
          await api.raceResultCreate(payload);
        } catch (err) {
          if (err instanceof ApiError && err.status === 409) {
            const data = err.payload as { matches?: RaceResultMatch[] };
            if (data.matches && data.matches.length > 0) {
              setMatches(data.matches);
              setPending(payload);
              return;
            }
          }
          throw err;
        }
      }
      setFormOpen(false);
      setEditingId(null);
      setMatches(null);
      setPending(null);
      await load();
    } catch {
      setFormError('Не удалось сохранить забег.');
    } finally {
      setSaveBusy(false);
    }
  };

  const createWith = async (options: {
    confirmDuplicate?: boolean;
    linkTo?: { type: RaceResultMatch['type']; id: string };
  }) => {
    if (!pending) return;
    setSaveBusy(true);
    setFormError(null);
    try {
      await api.raceResultCreate({ ...pending, ...options });
      setFormOpen(false);
      setEditingId(null);
      setMatches(null);
      setPending(null);
      await load();
    } catch {
      setFormError('Не удалось сохранить забег.');
    } finally {
      setSaveBusy(false);
    }
  };

  const answerSuspect = async (item: RaceResult, include: boolean) => {
    try {
      await api.raceResultUpdate(
        item.id,
        include ? { suspectAck: true } : { includeInCalc: false }
      );
      await load();
    } catch {
      setError('Не удалось сохранить решение');
    }
  };

  const noteItem = noteFor
    ? items.find((row) => row.id === noteFor) ?? null
    : null;

  const saveNote = async () => {
    if (!noteItem) return;
    setNoteBusy(true);
    try {
      const res = await api.raceResultUpdate(noteItem.id, {
        notes: noteDraft.trim() || null,
      });
      setItems((prev) =>
        prev.map((row) => (row.id === noteItem.id ? res.item : row))
      );
      setNoteFor(null);
    } catch {
      setError('Не удалось сохранить заметку.');
    } finally {
      setNoteBusy(false);
    }
  };

  const clearNote = async () => {
    if (!noteItem) return;
    setNoteBusy(true);
    try {
      const res = await api.raceResultUpdate(noteItem.id, { notes: null });
      setItems((prev) =>
        prev.map((row) => (row.id === noteItem.id ? res.item : row))
      );
      setNoteFor(null);
    } catch {
      setError('Не удалось удалить заметку.');
    } finally {
      setNoteBusy(false);
    }
  };

  const deleteEditing = async () => {
    const item = items.find((row) => row.id === editingId);
    if (!item) return;
    await remove(item);
    setFormOpen(false);
    setEditingId(null);
  };

  const findSuggestions = async () => {
    setSuggestBusy(true);
    setError(null);
    try {
      const res = await api.raceResultSuggestions(
        Intl.DateTimeFormat().resolvedOptions().timeZone
      );
      const next: Record<string, RaceResultSuggestion> = {};
      for (const item of res.items) next[item.raceId] = item;
      setSuggestions(next);
    } catch {
      setError('Не удалось проверить совпадения.');
    } finally {
      setSuggestBusy(false);
    }
  };

  const openLink = async (item: RaceResult) => {
    setLinkFor(item.id);
    setLinkItems(null);
    setLinkError(null);
    setLinkBusy(true);
    try {
      const res = await api.raceResultRunMatches(item.id);
      setLinkItems(res.items);
    } catch {
      setLinkError('Не удалось получить похожие пробежки — попробуй позже.');
    } finally {
      setLinkBusy(false);
    }
  };

  const linkRun = async (item: RaceResult, runId: string) => {
    setLinkBusy(true);
    setLinkError(null);
    try {
      await api.raceResultLinkRun(item.id, runId);
      setLinkFor(null);
      setSuggestions((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
      await load();
    } catch {
      setLinkError('Не удалось привязать пробежку.');
    } finally {
      setLinkBusy(false);
    }
  };

  const remove = async (item: RaceResult) => {
    try {
      await api.raceResultDelete(item.id);
      setItems((prev) => prev.filter((row) => row.id !== item.id));
    } catch {
      setError('Не удалось удалить забег.');
    }
  };

  const renderForm = () => (
    <div className="prep-form">
                <label className="prep-form-field">
                  <span className="prep-form-label">Название забега</span>
                  <InputText
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Например, Московский марафон"
                    maxLength={120}
                    className="w-full"
                  />
                </label>
                <div className="prep-form-date">
                  <span className="prep-form-label">Дата забега</span>
                  <DateField
                    value={form.date}
                    onChange={(date) => setForm({ ...form, date })}
                    placeholder="Выберите дату"
                  />
                </div>
    
                <div className="prep-time-field">
                  <span className="prep-form-label">Время старта</span>
                  <TimeOfDayField
                    value={form.startTime || null}
                    onChange={(v) =>
                      setForm({ ...form, startTime: v ?? '' })
                    }
                  />
                  <span className="prep-hint">
                    Необязательно — помогает точнее найти пробежку среди записей устройств.
                    Можно оставить пустым.
                  </span>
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
                        onClick={() => setForm({ ...form, customDistance: true })}
                      >
                        Другое
                      </button>
                    </div>
                    {form.customDistance && (
                      <InputNumber
                        value={form.distance}
                        onValueChange={(e) =>
                          setForm({ ...form, distance: e.value ?? null })
                        }
                        allowEmpty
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
                </div>
    
                <div className="prep-form-row prep-form-target">
                  <span className="prep-form-label">Время результата:</span>
                  <TimeField
                    value={form.hours}
                    max={23}
                    label="ч"
                    ariaLabel="Часы"
                    onValue={(v) => setForm({ ...form, hours: v })}
                  />
                  <TimeField
                    value={form.minutes}
                    max={59}
                    label="мин"
                    ariaLabel="Минуты"
                    onValue={(v) => setForm({ ...form, minutes: v })}
                  />
                  <TimeField
                    value={form.seconds}
                    max={59}
                    label="сек"
                    ariaLabel="Секунды"
                    onValue={(v) => setForm({ ...form, seconds: v })}
                  />
                </div>
    
                <textarea
                  className="prep-textarea"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Заметки: трасса, погода, что запомнилось"
                  rows={2}
                  maxLength={2000}
                />
    
                {formError && <div className="prep-error">{formError}</div>}
    
                {matches && matches.length > 0 && (
                  <div className="prep-duplicates">
                    <div className="prep-duplicates-title">
                      Похожие старты уже есть — привязать или создать отдельно?
                    </div>
                    {matches.map((match) => (
                      <div
                        className="prep-duplicate"
                        key={`${match.type}-${match.id}`}
                      >
                        <div>
                          <b>{match.label}</b>
                          <span>
                            {km(match.distanceKm)} · {fmtTarget(match.timeSec)}
                          </span>
                        </div>
                        <Button
                          size="small"
                          text
                          disabled={saveBusy}
                          onClick={() =>
                            void createWith({
                              linkTo: { type: match.type, id: match.id },
                            })
                          }
                        >
                          Привязать
                        </Button>
                      </div>
                    ))}
                    <div className="prep-duplicates-actions">
                      <Button
                        size="small"
                        text
                        disabled={saveBusy}
                        onClick={() => {
                          setMatches(null);
                          setPending(null);
                        }}
                      >
                        Отмена
                      </Button>
                      <Button
                        size="small"
                        outlined
                        disabled={saveBusy}
                        onClick={() => void createWith({ confirmDuplicate: true })}
                      >
                        Создать отдельно
                      </Button>
                    </div>
                  </div>
                )}
    
                <div className="prep-form-actions">
                  <Button
                    size="small"
                    text
                    onClick={cancelForm}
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
    
                {editingId && (
                  <div className="prep-delete">
                    <div className="prep-form-label">Удаление забега</div>
                    <div className="account-hint">
                      Сдвинь ползунок до конца — запись удалится вместе с оценкой.
                    </div>
                    <SlideToConfirm
                      label="Сдвинь, чтобы удалить"
                      busyLabel="Удаляем…"
                      busy={saveBusy}
                      color="#e05a5a"
                      onConfirm={deleteEditing}
                    />
                  </div>
                )}
              </div>
  );

  const summary = useMemo(() => {
    let device = 0;
    let timer = 0;
    let manual = 0;
    for (const item of items) {
      if (item.source !== 'manual' && item.source !== 'race_session') device += 1;
      else if (item.source === 'race_session') timer += 1;
      else manual += 1;
    }
    return { device, timer, manual, withoutDevice: timer + manual };
  }, [items]);

  return (
    <>
    <section className="prep-panel">
      <div className="prep-panel-head">
        <AppIcon name="emoji_events" size={18} />
        <h2 className="prep-panel-title">Прошедшие забеги</h2>
        <span className="prep-panel-count">{items.length}</span>
      </div>

      <div className="prep-panel-body">
        {items.length > 0 && (
          <>
            <div className="prep-toolbar">
              <span className="prep-hint">
                {items.length} {plural(items.length, ['забег', 'забега', 'забегов'])} ·
                с устройства {summary.device} · без устройства{' '}
                {summary.withoutDevice}
                {filteredItems.length !== items.length
                  ? ` · показано ${filteredItems.length}`
                  : ''}
              </span>
              <div className="prep-toolbar-actions">
                {summary.manual > 0 && (
                  <Button
                    size="small"
                    text
                    disabled={suggestBusy}
                    onClick={() => void findSuggestions()}
                  >
                    <AppIcon name="search" size={16} />
                    <span>
                      {suggestBusy ? 'Ищем…' : 'Найти похожие'}
                    </span>
                  </Button>
                )}
              </div>
            </div>

            <div className="prep-filters">
              <InputText
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск по названию или заметке"
                className="prep-filter-search"
              />
              <div className="prep-chips">
                {[
                  { key: 'all', label: 'Все' },
                  { key: 'without', label: 'Без устройства' },
                  { key: 'noted', label: 'С заметкой' },
                ].map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    className={`prep-chip${
                      listFilter === chip.key ? ' is-active' : ''
                    }`}
                    onClick={() =>
                      setListFilter(chip.key as 'all' | 'without' | 'noted')
                    }
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {bests.length > 0 && (
          <div className="prep-bests">
            {bests.map(([distance, item]) => (
              <span className="prep-best" key={distance}>
                <b>{shortKm(distance)} км</b> {fmtTarget(item.time_sec)}
              </span>
            ))}
          </div>
        )}

        {hiddenUnreal > 0 && (
          <div className="prep-hint">
            {hiddenUnreal}{' '}
            {
              plural(hiddenUnreal, [
                'запись скрыта',
                'записи скрыты',
                'записей скрыто',
              ])
            }{' '}
            как нереальные: темп вне 2:00–15:00 на км.
          </div>
        )}

        {error && <div className="prep-error">{error}</div>}

        {!loading && items.length > 0 && filteredItems.length === 0 && (
          <div className="prep-hint">Ничего не найдено по фильтру.</div>
        )}

        {loading ? (
          <div className="prep-hint"><LogoSpinner />Загружаем…</div>
        ) : items.length === 0 ? (
          <div className="empty-state empty-state--inline prep-empty-race">
            <AppIcon name="emoji_events" size={32} />
            <div>
              Пока нет прошедших забегов. Добавь результат — он поможет
              оценке готовности и прогнозу.
            </div>
            <Button size="small" onClick={openCreate}>
              <AppIcon name="add" size={16} />
              <span>Добавить забег</span>
            </Button>
          </div>
        ) : (
          filteredItems.map((item) => {
            return (
              <article className="prep-result" key={item.id}>
                <div className="prep-result-body">
                  <div className="prep-result-main">
                    <strong>{item.name ?? 'Забег'}</strong>
                    <div className="prep-result-sub">
                      <span className="prep-result-date">
                        {fmtDay(item.date)}
                        {item.start_time ? ` · ${item.start_time}` : ''}
                      </span>
                      {bestIds.has(item.id) && (
                        <span
                          className="prep-pb"
                          title="Личный рекорд на этой дистанции"
                        >
                          ЛР
                        </span>
                      )}
                      {item.source !== 'manual' &&
                        item.source !== 'race_session' && (
                          <span
                            className="prep-source prep-source--device"
                            title={`Запись с устройства ${
                              item.device_label ?? ''
                            }`.trim()}
                          >
                            <AppIcon name="watch" size={12} />
                            {item.device_label ?? 'Устройство'}
                          </span>
                        )}
                      {item.source === 'race_session' && (
                        <span className="prep-source">Таймер</span>
                      )}
                      {item.include_in_calc === false && (
                        <span
                          className="prep-source prep-source--excluded"
                          title="Результат не участвует в прогнозах"
                        >
                          не в расчёте
                        </span>
                      )}
                      {item.ai_used && (
                        <span
                          className="prep-source prep-ai"
                          title="ИИ использовался в этом забеге: анализ по ходу или прогноз перед стартом"
                        >
                          ИИ
                        </span>
                      )}
                      {suggestions[item.id] && (
                        <button
                          type="button"
                          className="prep-suggest"
                          title={suggestions[item.id].reasons.join(' · ')}
                          onClick={() => void openLink(item)}
                        >
                          <AppIcon name="search" size={13} />
                          Похоже {suggestions[item.id].score}%
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="prep-result-meta">
                    <span>{km(Number(item.distance_km))}</span>
                    <strong>{fmtTarget(item.time_sec)}</strong>
                  </div>

                  {item.suspect && (
                    <div className="race-suspect">
                      <div className="race-suspect-text">
                        <AppIcon name="warning" size={16} />
                        <span>
                          Похоже на ошибку. По остальным забегам ожидается
                          около{' '}
                          {item.expected_sec
                            ? fmtTarget(item.expected_sec)
                            : 'другое время'}{' '}
                          — учитывать в расчётах?
                        </span>
                      </div>
                      <div className="race-suspect-actions">
                        <Button
                          size="small"
                          outlined
                          onClick={() => void answerSuspect(item, true)}
                        >
                          Это верно
                        </Button>
                        <Button
                          size="small"
                          text
                          severity="danger"
                          onClick={() => void answerSuspect(item, false)}
                        >
                          Не учитывать
                        </Button>
                      </div>
                    </div>
                  )}

                  {item.include_in_calc === false && (
                    <div className="race-excluded">
                      <span>Результат не участвует в прогнозах.</span>
                      <Button
                        size="small"
                        text
                        onClick={() => void answerSuspect(item, true)}
                      >
                        Вернуть в расчёт
                      </Button>
                    </div>
                  )}

                  <div className="prep-result-note">
                    <button
                      type="button"
                      className={`prep-note-action${item.notes ? ' is-set' : ''}`}
                      onClick={() => {
                        setNoteFor(item.id);
                        setNoteDraft(item.notes ?? '');
                      }}
                    >
                      <AppIcon
                        name={item.notes ? 'edit_note' : 'add_comment'}
                        size={15}
                      />
                      <span>
                        {item.notes ? 'Изменить заметку' : 'Добавить заметку'}
                      </span>
                    </button>
                  </div>

                  {item.notes && <p className="prep-notes">{item.notes}</p>}

                  {linkFor === item.id && (
                    <div className="prep-link-panel">
                      <div className="prep-link-title">
                        Похожие пробежки из провайдеров
                      </div>
                      {linkBusy && <div className="prep-hint">Ищем…</div>}
                      {linkError && (
                        <div className="prep-error">{linkError}</div>
                      )}
                      {!item.start_time && (
                        <div className="prep-hint">
                          Укажи время старта в форме правки — поиск станет
                          точнее, даже если GPS в городе глушили.
                        </div>
                      )}
                      {!linkBusy && linkItems && linkItems.length === 0 && (
                        <div className="prep-hint">
                          Похожих пробежек не нашлось. Можно ввести результат
                          вручную — оценка всё равно сохранится.
                        </div>
                      )}
                      {!linkBusy &&
                        linkItems?.map((match) => (
                          <div className="prep-link-row" key={match.runId}>
                            <div className="prep-link-info">
                              <span>
                                {match.providerLabel} · {fmtDay(match.date)} ·{' '}
                                {km(match.distanceKm)} ·{' '}
                                {fmtTarget(match.timeSec)}
                                {match.avgHr != null
                                  ? ` · ${match.avgHr} ♥`
                                  : ''}
                              </span>
                              <span className="prep-link-score">
                                Похожесть {match.score}%
                              </span>
                              <span className="prep-link-reasons">
                                {match.reasons.join(' · ')}
                              </span>
                            </div>
                            <Button
                              size="small"
                              text
                              disabled={linkBusy}
                              onClick={() =>
                                void linkRun(item, match.runId)
                              }
                            >
                              Привязать
                            </Button>
                          </div>
                        ))}
                      <Button
                        size="small"
                        text
                        onClick={() => setLinkFor(null)}
                      >
                        Закрыть
                      </Button>
                    </div>
                  )}
                </div>

                <div className="prep-result-actions">
                  {item.source === 'manual' && (
                    <Button
                      rounded
                      text
                      aria-label="Связать с пробежкой"
                      title="Найти эту пробежку среди записей устройств"
                      disabled={linkBusy && linkFor === item.id}
                      onClick={() => void openLink(item)}
                    >
                      <AppIcon name="link" size={18} />
                    </Button>
                  )}
                  <Button
                    rounded
                    text
                    aria-label="Править"
                    onClick={() => openEdit(item)}
                  >
                    <AppIcon name="edit" size={18} />
                  </Button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>

    <Dialog
      visible={noteFor != null}
      onHide={() => setNoteFor(null)}
      header="Заметка к забегу"
      className="note-dialog mobile-compact-dialog"
      style={{ width: '420px', maxWidth: '92vw' }}
      modal
    >
      <div className="note-dialog-body">
        <InputTextarea
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          placeholder="Как прошёл забег: трасса, погода, самочувствие"
          rows={5}
          autoResize
          maxLength={2000}
          className="w-full"
        />
        <div className="note-dialog-actions">
          <Button disabled={noteBusy} onClick={() => void saveNote()}>
            Сохранить
          </Button>
          <Button text onClick={() => setNoteFor(null)}>
            Отмена
          </Button>
          {noteItem?.notes && (
            <Button
              text
              severity="danger"
              disabled={noteBusy}
              onClick={() => void clearNote()}
            >
              Удалить
            </Button>
          )}
        </div>
      </div>
    </Dialog>

    <Dialog
      visible={formOpen}
      onHide={cancelForm}
      header={editingId ? 'Правка забега' : 'Новый забег'}
      className={isMobile ? 'race-dialog race-dialog--mobile' : 'race-dialog'}
      style={
        isMobile
          ? { width: '100vw', height: '100dvh', maxWidth: '100vw' }
          : { width: '720px', maxWidth: '96vw' }
      }
      modal
    >
      {renderForm()}
    </Dialog>
    </>
  );
}
