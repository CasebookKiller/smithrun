// src/components/StrengthPanel.tsx
//
// Факты силовых: калистеника, СБУ, ОФП, профилактика стоп/голеностопа.
// Формат упражнений совместим с Prana-Bindu.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';

import SlideToConfirm from './SlideToConfirm';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import {
  api,
  type CatalogItem,
  type SessionExercise,
  type WorkoutSession,
} from '../api';
import { CATALOG_CATEGORY_LABELS } from '../lib/catalogVisibility';
import AppIcon from './AppIcon';

const CATEGORY_OPTIONS = [
  { value: 'cali', label: 'Калистеника' },
  { value: 'drill', label: 'СБУ' },
  { value: 'ofp', label: 'ОФП' },
  { value: 'prehab', label: 'Профилактика (стопы/голеностоп)' },
  { value: 'big6', label: 'Big-6' },
  { value: 'other', label: 'Другое' },
];

const CATEGORY_LABELS: Record<string, string> = {
  ...Object.fromEntries(
    CATEGORY_OPTIONS.map((option) => [option.value, option.label])
  ),
  // категории, которые приходят из Праны/плана
  strength: 'Силовая',
  wade: 'Big-6 (Уэйд)',
  test: 'Тест',
  run: 'Бег',
  mobility: 'Мобильность',
  smithrun: 'Smithrun',
};

/** Русские названия программ; ключ остаётся техническим идентификатором. */
const PROGRAM_LABELS: Record<string, string> = {
  'smithrun-strength': 'Smithrun',
  'new-blood': 'Новая кровь (Уэйд)',
  'wade-big6': 'Big-6 (Уэйд)',
  'smithrun-big6': 'Big-6 Smithrun',
};

const CYRILLIC = /[а-яё]/i;

function labelCategory(value: string | null | undefined): string {
  if (!value) return 'Тренировка';
  return CATEGORY_LABELS[value] ?? (CYRILLIC.test(value) ? value : 'Тренировка');
}

function labelProgram(value: string | null | undefined): string | null {
  if (!value) return null;
  return PROGRAM_LABELS[value] ?? (CYRILLIC.test(value) ? value : value);
}


function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function fmtDate(value: string): string {
  return new Date(`${value}T12:00`).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    weekday: 'short',
  });
}

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-zа-я0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'exercise'
  );
}

/**
 * Строка → упражнение: «Push-ups W3 3x10», «Plank 30s», «Squats 12 10 8».
 */
export function parseExerciseLine(line: string): SessionExercise | null {
  const raw = line.trim();
  if (!raw) return null;

  let target: string | undefined;
  let actualSets: number[] | undefined;
  let isTimeBased: boolean | undefined;
  let rest = raw;

  const timeMatch = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:s|сек(?:унд[ы]?)?)\b/i);
  const repeatMatch = raw.match(/(\d+)\s*[x×]\s*(\d+)/i);
  const listMatch = raw.match(/(\d+(?:\s+\d+){1,8})\s*$/);

  if (timeMatch) {
    const seconds = Math.round(Number(timeMatch[1].replace(',', '.')));
    target = timeMatch[0].trim();
    actualSets = [seconds];
    isTimeBased = true;
    rest = raw.replace(timeMatch[0], ' ');
  } else if (repeatMatch) {
    const times = Number(repeatMatch[1]);
    const reps = Number(repeatMatch[2]);
    target = repeatMatch[0].trim();
    actualSets = Array.from(
      { length: Math.min(20, times) },
      () => reps
    );
    rest = raw.replace(repeatMatch[0], ' ');
  } else if (listMatch) {
    target = listMatch[1].trim();
    actualSets = listMatch[1]
      .split(/\s+/)
      .map((n) => Number(n))
      .filter((n) => Number.isFinite(n));
    rest = raw.replace(listMatch[0], ' ');
  }

  const levelMatch = raw.match(/\b([WL])(\d+(?:\.\d+)?)\b/i);
  const level = levelMatch ? Number(levelMatch[2]) : undefined;
  if (levelMatch) rest = rest.replace(levelMatch[0], ' ');

  const label = rest.replace(/[•·:;,\-–—]+$/g, '').replace(/\s+/g, ' ').trim();
  const movementKey = slug(label || raw);

  return {
    movementKey,
    level,
    target,
    actualSets,
    isTimeBased,
    rawText: raw,
  };
}

function exerciseLabel(exercise: SessionExercise): string {
  const base = exercise.rawText ?? exercise.movementKey;
  return base;
}

interface ExerciseNames {
  /** Русское название упражнения + уточнение уровня. */
  ru: string;
  /** Английское название — по нему ищет матчер и оно же ищется на англ. сайтах. */
  en: string | null;
  /** Технический ключ каталога — в подсказке. */
  key: string;
}

function exerciseNames(
  exercise: SessionExercise,
  index: Map<string, CatalogItem>
): ExerciseNames {
  const exact = index.get(
    `${exercise.movementKey}:${exercise.level ?? 0}`
  );
  const anyLevel = exact ?? index.get(exercise.movementKey);
  if (anyLevel) {
    const base = anyLevel.label;
    const labelRu = CYRILLIC.test(base);
    // Если канон назван по-английски (Single Leg Balance), русское имя
    // берём из nameRu и ставим его первым.
    const level =
      labelRu && anyLevel.nameRu && anyLevel.nameRu !== base
        ? anyLevel.nameRu
        : null;
    const ru = labelRu
      ? level
        ? `${base} (${level})`
        : base
      : anyLevel.nameRu ?? base;
    const en = anyLevel.icuName?.trim() || (labelRu ? null : base);
    return {
      ru,
      en: en && en !== ru ? en : null,
      key: anyLevel.key,
    };
  }
  const raw = exerciseLabel(exercise);
  const looksEnglish = !CYRILLIC.test(raw) && /[a-z]/i.test(raw);
  return {
    ru: raw,
    en: looksEnglish ? raw : null,
    key: exercise.movementKey,
  };
}

function exerciseVolume(exercise: SessionExercise): string {
  if (exercise.isTimeBased && exercise.actualSets?.length) {
    return exercise.actualSets.map((s) => `${s} с`).join(' · ');
  }
  if (exercise.actualSets?.length) {
    return exercise.actualSets.join(' · ');
  }
  return exercise.target ?? '';
}

export default function StrengthPanel() {
  const [items, setItems] = useState<WorkoutSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(todayIso());
  const [category, setCategory] = useState('cali');
  const [program, setProgram] = useState('');
  const [lines, setLines] = useState('');
  const [rpe, setRpe] = useState('');
  const [notes, setNotes] = useState('');
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<string | null>(null);
  const [hiddenCategories, setHiddenCategories] = useState<Set<string>>(
    new Set()
  );
  const [helpExercise, setHelpExercise] = useState<SessionExercise | null>(
    null
  );
  const [helpCopied, setHelpCopied] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const to = todayIso();
      const from = new Date(Date.now() - 365 * 86400_000)
        .toISOString()
        .slice(0, 10);
      const res = await api.workouts(from, to);
      setItems(res.items);
    } catch {
      setError('Не удалось загрузить силовые тренировки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    api
      .workoutCatalog()
      .then((res) => setCatalog(res.items))
      .catch(() => setCatalog([]));
  }, []);

  // Скрытые каталоги задаются в «Настройках» и хранятся в аккаунте;
  // перечитываем при открытии пикера.
  useEffect(() => {
    if (!pickerOpen) return;
    let cancelled = false;
    api
      .trainingSettings()
      .then((res) => {
        if (!cancelled) {
          setHiddenCategories(new Set(res.settings.hiddenCatalogs ?? []));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [pickerOpen]);

  const catalogIndex = useMemo(() => {
    const map = new Map<string, CatalogItem>();
    for (const item of catalog) {
      map.set(`${item.key}:${item.level}`, item);
      if (!map.has(item.key)) map.set(item.key, item);
    }
    return map;
  }, [catalog]);

  const visibleCatalog = useMemo(
    () => catalog.filter((item) => !hiddenCategories.has(item.category)),
    [catalog, hiddenCategories]
  );

  const catalogCategories = useMemo(
    () => [...new Set(visibleCatalog.map((item) => item.category))].sort(),
    [visibleCatalog]
  );

  const filteredCatalog = useMemo(() => {
    const query = catalogQuery.trim().toLowerCase();
    return visibleCatalog.filter((item) => {
      if (catalogCategory && item.category !== catalogCategory) return false;
      if (!query) return true;
      return [item.label, item.nameRu ?? '', item.key, item.icuName ?? '']
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [visibleCatalog, catalogCategory, catalogQuery]);

  const catalogItemFor = useCallback(
    (exercise: SessionExercise): CatalogItem | null =>
      catalogIndex.get(`${exercise.movementKey}:${exercise.level ?? 0}`) ??
      catalogIndex.get(exercise.movementKey) ??
      null,
    [catalogIndex]
  );

  const parserLine = useCallback(
    (exercise: SessionExercise): string => {
      const item = catalogItemFor(exercise);
      const name = item?.icuName ?? item?.label ?? exercise.movementKey;
      const level =
        exercise.level != null ? ` L${exercise.level}` : '';
      const target = exercise.target ? ` ${exercise.target}` : '';
      return `${name}${level}${target}`.trim();
    },
    [catalogItemFor]
  );

  const copyParserLine = async (exercise: SessionExercise) => {
    try {
      await navigator.clipboard.writeText(parserLine(exercise));
      setHelpCopied(true);
      window.setTimeout(() => setHelpCopied(false), 1500);
    } catch {
      /* игнорируем: копирование может быть запрещено */
    }
  };

  const addFromCatalog = (item: CatalogItem) => {
    const level = item.kind === 'progression' ? `L${item.level}` : '';
    const target =
      (item.benchmark.length > 0
        ? item.benchmark[item.benchmark.length - 1]
        : item.defaultDuration) ??
      (item.timeBased ? '30s' : '3x10');
    const name = item.icuName ?? item.label;
    const line = `${name} ${level} ${target}`.replace(/\s+/g, ' ').trim();
    setLines((prev) => (prev.trim() ? `${prev.trim()}\n${line}` : line));
  };

  const grouped = useMemo(() => {
    const map = new Map<string, WorkoutSession[]>();
    for (const item of items) {
      const list = map.get(item.workout_date) ?? [];
      list.push(item);
      map.set(item.workout_date, list);
    }
    return [...map.entries()];
  }, [items]);

  const openNew = () => {
    setEditingId(null);
    setDate(todayIso());
    setCategory('cali');
    setProgram('');
    setLines('');
    setRpe('');
    setNotes('');
    setError(null);
    setNotice(null);
    setOpen(true);
  };

  const openEdit = (workout: WorkoutSession) => {
    setEditingId(workout.id);
    setDate(workout.workout_date);
    setCategory(workout.category ?? 'other');
    setProgram(workout.program_key ?? '');
    setLines(
      workout.exercises
        .map((exercise) => exercise.rawText ?? exerciseLabel(exercise))
        .join('\n')
    );
    setRpe(workout.rpe == null ? '' : String(workout.rpe));
    setNotes(workout.notes ?? '');
    setError(null);
    setNotice(null);
    setOpen(true);
  };

  const save = async () => {
    const exercises = lines
      .split('\n')
      .map(parseExerciseLine)
      .filter((exercise): exercise is SessionExercise => exercise != null);
    if (!date || exercises.length === 0) {
      setError('Добавь хотя бы одно упражнение');
      return;
    }
    const rpeNumber = Number(rpe);
    setBusy(true);
    setError(null);
    try {
      const payload = {
        date,
        programKey: program.trim() || null,
        category,
        exercises,
        rpe:
          rpe.trim() && Number.isFinite(rpeNumber)
            ? Math.min(10, Math.max(1, rpeNumber))
            : null,
        notes: notes.trim() || null,
      };
      if (editingId) {
        await api.workoutUpdate(editingId, payload);
        setNotice('Тренировка обновлена');
      } else {
        await api.workoutCreate(payload);
        setNotice('Тренировка записана');
      }
      setOpen(false);
      await load();
    } catch {
      setError('Не удалось сохранить тренировку');
    } finally {
      setBusy(false);
    }
  };

  const deleteEditing = async () => {
    if (!editingId) return;
    setBusy(true);
    setError(null);
    try {
      await api.workoutDelete(editingId);
      setOpen(false);
      setNotice('Тренировка удалена');
      await load();
    } catch {
      setError('Не удалось удалить тренировку');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="prep-panel prep-panel-static">
      <div className="prep-toolbar">
        <span className="prep-hint">
          Запись факта: калистеника, СБУ, ОФП, стопы и голеностоп.
        </span>
        <Button size="small" onClick={openNew}>
          <AppIcon name="add" size={16} />
          <span>Записать</span>
        </Button>
      </div>

      {(error || notice) && (
        <div className={error ? 'timeline-error' : 'account-notice'}>
          {error ?? notice}
        </div>
      )}

      {loading && <div className="prep-loading">Загружаем тренировки…</div>}

      {!loading && items.length === 0 && (
        <div className="empty-state empty-state--inline">
          <AppIcon name="fitness_center" size={36} />
          <div>Пока нет записей — начни с калистеники или СБУ.</div>
          <Button size="small" onClick={openNew}>
            <AppIcon name="add" size={16} />
            <span>Записать тренировку</span>
          </Button>
        </div>
      )}

      <div className="strength-list">
        {grouped.map(([day, workouts]) => (
          <div className="strength-day" key={day}>
            <div className="strength-day-head">{fmtDate(day)}</div>
            {workouts.map((workout) => (
              <article className="strength-card" key={workout.id}>
                <div className="strength-card-head">
                  <span className="cal-rubric">
                    {labelCategory(workout.category)}
                  </span>
                  {labelProgram(workout.program_key) && (
                    <span
                      className="strength-program"
                      title={workout.program_key ?? undefined}
                    >
                      {labelProgram(workout.program_key)}
                    </span>
                  )}
                  {workout.rpe != null && (
                    <span className="strength-rpe">RPE {workout.rpe}</span>
                  )}
                  {workout.source === 'prana' && (
                    <span className="strength-source">Prana</span>
                  )}
                  <div className="strength-actions">
                    <Button
                      size="small"
                      text
                      aria-label="Изменить тренировку"
                      onClick={() => openEdit(workout)}
                    >
                      <AppIcon name="edit" size={16} />
                    </Button>
                  </div>
                </div>
                <ul className="strength-exercises">
                  {workout.exercises.map((exercise, index) => (
                    <li key={`${exercise.movementKey}-${index}`}>
                      {(() => {
                        const names = exerciseNames(exercise, catalogIndex);
                        return (
                          <>
                            <div className="strength-ex-main">
                              <span className="strength-ex-name">
                                {names.ru}
                              </span>
                              {names.en && names.en !== names.ru && (
                                <span className="strength-ex-en">
                                  {names.en}
                                </span>
                              )}
                            </div>
                            {exercise.level != null && (
                              <span className="strength-ex-level">
                                L{exercise.level}
                              </span>
                            )}
                            <em>{exerciseVolume(exercise)}</em>
                            <button
                              type="button"
                              className="strength-ex-help"
                              aria-label={`Справка: ${names.ru}`}
                              onClick={() => {
                                setHelpCopied(false);
                                setHelpExercise(exercise);
                              }}
                            >
                              ?
                            </button>
                          </>
                        );
                      })()}
                    </li>
                  ))}
                </ul>
                {workout.notes && (
                  <div className="strength-notes">{workout.notes}</div>
                )}
              </article>
            ))}
          </div>
        ))}
      </div>

      <Dialog
        visible={open}
        onHide={() => setOpen(false)}
        header={editingId ? 'Правка тренировки' : 'Новая тренировка'}
        className="strength-dialog"
        style={{ width: '560px', maxWidth: '96vw' }}
        modal
      >
        <div className="strength-form">
          <div className="strength-form-row">
            <label className="pub-field">
              <span>Дата</span>
              <InputText
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-label="Дата тренировки"
              />
            </label>
            <label className="pub-field">
              <span>Категория</span>
              <Dropdown
                value={category}
                options={CATEGORY_OPTIONS}
                onChange={(e) => setCategory(e.value)}
                aria-label="Категория тренировки"
                className="w-full"
              />
            </label>
          </div>

          <label className="pub-field">
            <span>Программа (необязательно)</span>
            <InputText
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              placeholder="например, Базовые СБУ"
              aria-label="Программа тренировки"
              className="w-full"
            />
          </label>

          <label className="pub-field">
            <span>Упражнения — по одному в строке</span>
            <InputTextarea
              value={lines}
              onChange={(e) => setLines(e.target.value)}
              rows={8}
              autoResize
              placeholder={
                'Push-ups W3 3x10\nSquats 12 10 8\nPlank 30s\nTibialis raises 2x15'
              }
              aria-label="Упражнения"
              className="w-full"
            />
            <small className="pub-counter">
              Формат: название, уровень W#, подходы 3x10, список 12 10 8 или
              время 30s
            </small>
          </label>

          <div className="account-actions">
            <Button
              size="small"
              text
              onClick={() => setPickerOpen(true)}
              disabled={catalog.length === 0}
            >
              <AppIcon name="list" size={16} />
              <span>
                {catalog.length === 0
                  ? 'Каталог пуст — синхронизируй Prana'
                  : 'Выбрать из каталога'}
              </span>
            </Button>
          </div>

          <div className="strength-form-row">
            <label className="pub-field">
              <span>RPE (1–10)</span>
              <InputText
                value={rpe}
                onChange={(e) => setRpe(e.target.value)}
                inputMode="numeric"
                placeholder="необязательно"
                aria-label="RPE"
              />
            </label>
            <label className="pub-field">
              <span>Заметка</span>
              <InputText
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="самочувствие, условия"
                aria-label="Заметка"
                className="w-full"
              />
            </label>
          </div>

          <div className="account-actions">
            <Button disabled={busy} onClick={() => void save()}>
              <AppIcon name="check" size={17} />
              <span>{busy ? 'Сохраняем…' : 'Сохранить'}</span>
            </Button>
            <Button text severity="secondary" onClick={() => setOpen(false)}>
              Отмена
            </Button>
          </div>

          {editingId && (
            <div className="prep-delete">
              <div className="prep-form-label">Удаление тренировки</div>
              <div className="account-hint">
                Сдвинь ползунок до конца — запись удалится из «Бега» и из
                Праны при следующей синхронизации.
              </div>
              <SlideToConfirm
                label="Сдвинь, чтобы удалить"
                busyLabel="Удаляем…"
                busy={busy}
                color="#e05a5a"
                onConfirm={deleteEditing}
              />
            </div>
          )}
        </div>
      </Dialog>

      <Dialog
        visible={pickerOpen}
        onHide={() => setPickerOpen(false)}
        header="Каталог упражнений"
        className="catalog-picker-dialog"
        style={{ width: '640px', maxWidth: '96vw' }}
        modal
      >
        <div className="catalog-picker">
          <InputText
            value={catalogQuery}
            onChange={(e) => setCatalogQuery(e.target.value)}
            placeholder="Поиск: отжимания, СБУ, стопа…"
            aria-label="Поиск по каталогу"
            className="w-full"
          />
          <div className="catalog-picker-chips">
            <button
              type="button"
              className={catalogCategory == null ? 'cal-rubric is-active' : 'cal-rubric'}
              onClick={() => setCatalogCategory(null)}
            >
              Все
            </button>
            {catalogCategories.map((category) => (
              <button
                key={category}
                type="button"
                className={
                  catalogCategory === category
                    ? 'cal-rubric is-active'
                    : 'cal-rubric'
                }
                onClick={() => setCatalogCategory(category)}
              >
                {CATALOG_CATEGORY_LABELS[category] ?? category}
              </button>
            ))}
          </div>
          <div className="catalog-picker-list">
            {filteredCatalog.map((item) => (
              <div className="catalog-picker-item" key={`${item.key}-${item.level}`}>
              <button
                type="button"
                className="catalog-picker-row"
                onClick={() => addFromCatalog(item)}
              >
                <span className="catalog-picker-name">
                  {CYRILLIC.test(item.label)
                    ? item.label
                    : item.nameRu ?? item.label}
                  {CYRILLIC.test(item.label) &&
                    item.nameRu &&
                    item.nameRu !== item.label && (
                      <span className="catalog-picker-level">
                        {' '}
                        ({item.nameRu})
                      </span>
                    )}
                  {(item.icuName ||
                    !CYRILLIC.test(item.label)) && (
                    <span className="strength-ex-alias">
                      {' '}
                      · {item.icuName ?? item.label}
                    </span>
                  )}
                </span>
                <span className="catalog-picker-meta">
                  {item.kind === 'progression'
                    ? `L${item.level}`
                    : item.defaultDuration ?? 'named'}
                  {item.benchmark.length > 0
                    ? ` · ${item.benchmark[item.benchmark.length - 1]}`
                    : ''}
                </span>
              </button>
              <button
                type="button"
                className="catalog-picker-help"
                aria-label={`Справка: ${item.label}`}
                onClick={() => {
                  setHelpCopied(false);
                  setHelpExercise({
                    movementKey: item.key,
                    level: item.kind === 'progression' ? item.level : undefined,
                  });
                }}
              >
                ?
              </button>
              </div>
            ))}
            {filteredCatalog.length === 0 && (
              <div className="account-hint">
                {catalog.length === 0
                  ? 'Каталог пуст — синхронизируй Prana.'
                  : visibleCatalog.length === 0
                    ? 'Все категории скрыты. Включи нужные в «Настройках» → «Каталог упражнений».'
                    : 'Ничего не найдено.'}
              </div>
            )}
          </div>
          <div className="account-hint">
            Упражнение добавится строкой в форму. Подходы и RPE поправь
            вручную.
          </div>
        </div>
      </Dialog>

      <Dialog
        visible={helpExercise != null}
        onHide={() => setHelpExercise(null)}
        header="Об упражнении"
        style={{ width: '560px', maxWidth: '96vw' }}
        modal
      >
        {helpExercise &&
          (() => {
            const names = exerciseNames(helpExercise, catalogIndex);
            const item = catalogItemFor(helpExercise);
            const levelName =
              item && item.nameRu && item.nameRu !== item.label
                ? item.nameRu
                : null;
            const hasGuide = Boolean(
              item?.muscles || item?.technique || item?.guideKeys || item?.guideRest
            );
            return (
              <div className="strength-help">
                <div className="strength-help-head">
                  <b>{names.ru}</b>
                  {names.en && (
                    <span className="strength-ex-en">{names.en}</span>
                  )}
                </div>

                <div className="strength-help-meta">
                  {helpExercise.level != null && (
                    <span>
                      <em>Уровень</em> L{helpExercise.level}
                      {levelName ? ` · ${levelName}` : ''}
                    </span>
                  )}
                  {item?.label && (
                    <span>
                      <em>Канон</em> {item.label}
                    </span>
                  )}
                  {item?.pattern && (
                    <span>
                      <em>Паттерн</em> {item.pattern}
                    </span>
                  )}
                  {item?.key && (
                    <span>
                      <em>Ключ</em> <code>{item.key}</code>
                    </span>
                  )}
                </div>

                {item?.muscles && (
                  <section>
                    <h4>Целевые мышцы</h4>
                    <p>{item.muscles}</p>
                  </section>
                )}
                {item?.technique && (
                  <section>
                    <h4>Техника</h4>
                    <p>{item.technique}</p>
                  </section>
                )}
                {item?.guideKeys && (
                  <section>
                    <h4>Ключевые моменты</h4>
                    <p>{item.guideKeys}</p>
                  </section>
                )}
                {item?.guideRest && (
                  <section>
                    <h4>Отдых</h4>
                    <p>{item.guideRest}</p>
                  </section>
                )}

                {!hasGuide && (
                  <div className="account-hint">
                    Описание пока не заполнено — добавим в Пране и
                    синхронизируем каталог.
                  </div>
                )}

                <div className="strength-help-parse">
                  <span>Строка для плана и парсера:</span>
                  <code>{parserLine(helpExercise)}</code>
                  <Button
                    size="small"
                    text
                    onClick={() => void copyParserLine(helpExercise)}
                  >
                    <AppIcon
                      name={helpCopied ? 'check' : 'content_copy'}
                      size={16}
                    />
                    <span>{helpCopied ? 'Скопировано' : 'Копировать'}</span>
                  </Button>
                </div>
              </div>
            );
          })()}
      </Dialog>
    </section>
  );
}
