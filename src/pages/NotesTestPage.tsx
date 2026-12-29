// src/pages/NotesTestPage.tsx
//
// Тестовая страница «Записи» (`#/notes-test`). Текущая страница `#/notes`
// не изменяется. Фильтры по типу и тегу, поиск, группировка по дням,
// компактные карточки с раскрытием длинного текста.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type Entry, type EntryStat, type EntryStep, type Tag } from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import EntryEditor from '../components/EntryEditor';
import LogoSpinner from '../components/LogoSpinner';

interface Props {
  onBack: () => void;
  onLogout: () => void | Promise<void>;
  onHome: () => void;
  onOpenCurrent: () => void;
}

const KIND_META: Array<{
  key: string;
  label: string;
  one: string;
  icon: string;
}> = [
  { key: 'note', label: 'Заметки', one: 'заметка', icon: 'edit_note' },
  { key: 'idea', label: 'Идеи', one: 'идея', icon: 'lightbulb' },
  { key: 'plan', label: 'Планы', one: 'план', icon: 'route' },
  { key: 'task', label: 'Задачи', one: 'задача', icon: 'task_alt' },
  { key: 'health', label: 'Здоровье', one: 'здоровье', icon: 'health_and_safety' },
  { key: 'nutrition', label: 'Питание', one: 'питание', icon: 'restaurant' },
  { key: 'training', label: 'Тренировки', one: 'тренировка', icon: 'sprint' },
  { key: 'race', label: 'Забеги', one: 'забег', icon: 'emoji_events' },
];

function kindLabel(kind: string): string {
  return (
    KIND_META.find((item) => item.key === kind)?.one ??
    ({ mood: 'настроение', food: 'еда' } as Record<string, string>)[kind] ??
    kind
  );
}

function kindIcon(kind: string): string {
  return KIND_META.find((item) => item.key === kind)?.icon ?? 'label';
}

function entryProgress(entry: Entry): number {
  const value = Number(entry.metrics?.progress);
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function entryDone(entry: Entry): boolean {
  return entry.metrics?.done === true;
}

function entrySteps(entry: Entry): EntryStep[] {
  const raw = entry.metrics?.steps;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (step): step is EntryStep =>
        Boolean(step) &&
        typeof step === 'object' &&
        typeof (step as EntryStep).title === 'string'
    )
    .map((step) => ({
      id: String(step.id ?? ''),
      title: step.title,
      done: step.done === true,
    }));
}

function localDayKey(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}`;
}

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const todayKey = localDayKey(today.toISOString());
  const dateKey = localDayKey(iso);
  if (dateKey === todayKey) return 'Сегодня';
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (dateKey === localDayKey(yesterday.toISOString())) return 'Вчера';
  const sameYear = date.getFullYear() === today.getFullYear();
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatFullDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function NotesTestPage({
  onBack,
  onLogout,
  onHome,
  onOpenCurrent,
}: Props) {
  const [items, setItems] = useState<Entry[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [tag, setTag] = useState<string | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [tags, setTags] = useState<Tag[]>([]);
  const [stats, setStats] = useState<{ items: EntryStat[]; total: number }>({
    items: [],
    total: 0,
  });
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [editorVisible, setEditorVisible] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTags = useCallback(async () => {
    try {
      const res = await api.listTags();
      setTags(res.items);
    } catch {
      /* не критично */
    }
  }, []);

  const loadStats = useCallback(async () => {
    try {
      const res = await api.entryStats();
      setStats({ items: res.items ?? [], total: res.total ?? 0 });
    } catch {
      /* не критично */
    }
  }, []);

  const load = useCallback(
    async (reset: boolean) => {
      const before = reset ? null : nextBefore;
      if (reset) {
        setLoading(true);
        setError(null);
      } else {
        setLoadingMore(true);
      }
      try {
        const res = await api.listEntries({ before, tag, kind });
        setItems((prev) => (reset ? res.items : [...prev, ...res.items]));
        setNextBefore(res.nextBefore);
      } catch (err) {
        setError('Не удалось загрузить записи');
        if ((err as Error).message === 'unauthorized') {
          await onLogout();
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [nextBefore, tag, kind, onLogout]
  );

  useEffect(() => {
    void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tag, kind]);

  useEffect(() => {
    void loadTags();
    void loadStats();
  }, [loadTags, loadStats]);

  const openNew = () => {
    setEditing(null);
    setEditorVisible(true);
  };

  const openEdit = (entry: Entry) => {
    setEditing(entry);
    setEditorVisible(true);
  };

  const onSaved = () => {
    void load(true);
    void loadTags();
    void loadStats();
  };

  const toggleTask = async (entry: Entry) => {
    try {
      await api.updateEntry(entry.id, entry.rev, {
        metrics: { ...entry.metrics, done: !entryDone(entry) },
      });
      onSaved();
    } catch {
      setError('Не удалось обновить задачу');
    }
  };

  const togglePlanStep = async (entry: Entry, step: EntryStep) => {
    const steps = entrySteps(entry);
    const index = steps.findIndex((item) => item.id === step.id);
    if (index < 0) return;
    const next = steps[index].done
      ? steps.map((item, i) => (i >= index ? { ...item, done: false } : item))
      : steps.slice(0, index).some((item) => !item.done)
        ? null
        : steps.map((item, i) =>
            i === index ? { ...item, done: true } : item
          );
    if (!next) return;
    try {
      await api.updateEntry(entry.id, entry.rev, {
        metrics: { ...entry.metrics, steps: next },
      });
      onSaved();
    } catch {
      setError('Не удалось обновить план');
    }
  };

  const toggleExpanded = (id: string) => {
    setExpanded((prev) => {
      const copy = new Set(prev);
      if (copy.has(id)) copy.delete(id);
      else copy.add(id);
      return copy;
    });
  };

  const kindCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of stats.items) map[item.kind] = item.count;
    return map;
  }, [stats.items]);

  const kindChips = useMemo(() => {
    const known = KIND_META.filter((meta) => (kindCounts[meta.key] ?? 0) > 0);
    const extra = stats.items
      .filter(
        (item) =>
          !KIND_META.some((meta) => meta.key === item.kind) && item.count > 0
      )
      .map((item) => ({
        key: item.kind,
        label: kindLabel(item.kind),
        one: kindLabel(item.kind),
        icon: 'label',
      }));
    return [...known, ...extra];
  }, [kindCounts, stats.items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((entry) =>
      [entry.title ?? '', entry.body, ...entry.tags.map((t) => t.name)].some(
        (value) => value.toLowerCase().includes(q)
      )
    );
  }, [items, search]);

  const groups = useMemo(() => {
    const list: Array<{ key: string; label: string; items: Entry[] }> = [];
    const byKey = new Map<string, { key: string; label: string; items: Entry[] }>();
    for (const entry of filteredItems) {
      const key = localDayKey(entry.occurredAt);
      let group = byKey.get(key);
      if (!group) {
        group = { key, label: dayLabel(entry.occurredAt), items: [] };
        byKey.set(key, group);
        list.push(group);
      }
      group.items.push(entry);
    }
    return list;
  }, [filteredItems]);

  const hasFilters = Boolean(tag || kind || search.trim());
  const totalCount = stats.total || items.length;

  const resetFilters = () => {
    setTag(null);
    setKind(null);
    setSearch('');
  };

  return (
    <div className="timeline nt-page">
      <h1 className="sr-only">Записи и заметки</h1>
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="edit_note" label="Записи" onClick={onHome} />
        <div className="header-spacer" />
      </header>

      <main className="timeline-main nt-main">
        <div className="nt-testbar">
          <span>
            <b>Новая страница «Записи» · прототип</b>
            <span className="nt-testbar-note">текущая версия не изменена</span>
          </span>
          <button
            type="button"
            className="nt-testbar-link"
            onClick={onOpenCurrent}
          >
            Текущие записи
          </button>
        </div>

        <div className="nt-head">
          <div>
            <div className="landing-kicker">Журнал</div>
            <h2 className="nt-title">Записи и заметки</h2>
            <p className="nt-lead">
              Мысли, планы, задачи, здоровье и питание — в одном месте.
            </p>
          </div>
          <Button className="nt-add-btn" onClick={openNew}>
            <AppIcon name="add" size={18} />
            <span>Новая запись</span>
          </Button>
        </div>

        <section className="nt-filters" aria-label="Фильтры записей">
          <div className="nt-search">
            <AppIcon name="search" size={18} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Поиск по заголовку, тексту и тегам"
              aria-label="Поиск по записям"
            />
            {search && (
              <button
                type="button"
                aria-label="Очистить поиск"
                onClick={() => setSearch('')}
              >
                <AppIcon name="close" size={16} />
              </button>
            )}
          </div>

          <div className="nt-filter-row">
            <button
              type="button"
              className={`nt-filter-chip${kind == null ? ' is-active' : ''}`}
              onClick={() => setKind(null)}
            >
              Все <span>{totalCount}</span>
            </button>
            {kindChips.map((meta) => (
              <button
                key={meta.key}
                type="button"
                className={`nt-filter-chip${
                  kind === meta.key ? ' is-active' : ''
                }`}
                onClick={() => setKind((prev) => (prev === meta.key ? null : meta.key))}
              >
                <AppIcon name={meta.icon} size={15} />
                <span>{meta.label}</span>
                <em>{kindCounts[meta.key] ?? 0}</em>
              </button>
            ))}
          </div>

          {tags.length > 0 && (
            <div className="nt-tags-row" aria-label="Фильтр по тегу">
              {tags.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`nt-tag-chip${tag === item.name ? ' is-active' : ''}`}
                  onClick={() =>
                    setTag((prev) => (prev === item.name ? null : item.name))
                  }
                >
                  #{item.name}
                  {item.count ? <em>{item.count}</em> : null}
                </button>
              ))}
            </div>
          )}

          {hasFilters && (
            <div className="nt-filter-summary">
              <span>
                {filteredItems.length} из {items.length}
                {nextBefore ? ' загруженных' : ''} записей
              </span>
              <button type="button" className="nt-link" onClick={resetFilters}>
                Сбросить фильтры
              </button>
            </div>
          )}
        </section>

        {error && (
          <div className="nt-error">
            <span>{error}</span>
            <button
              type="button"
              className="nt-link"
              onClick={() => void load(true)}
            >
              Повторить
            </button>
          </div>
        )}

        {loading && items.length === 0 && (
          <div className="nt-loading">
            <LogoSpinner variant="dots" label="Загрузка записей" />
            <span>Загружаем записи…</span>
          </div>
        )}

        {!loading && items.length === 0 && (
          <div className="nt-empty">
            <span className="nt-empty-icon">
              <AppIcon name="edit_note" size={34} />
            </span>
            <b>Пока нет записей</b>
            <span>
              Записывай тренировки, идеи, планы и самочувствие — всё
              сохранится в одном журнале.
            </span>
            <Button size="small" onClick={openNew}>
              <AppIcon name="add" size={16} />
              <span>Создать запись</span>
            </Button>
          </div>
        )}

        {!loading && items.length > 0 && filteredItems.length === 0 && (
          <div className="nt-empty">
            <span className="nt-empty-icon">
              <AppIcon name="search_off" size={32} />
            </span>
            <b>Ничего не найдено</b>
            <span>Попробуй изменить запрос или сбросить фильтры.</span>
            <button type="button" className="nt-link" onClick={resetFilters}>
              Сбросить фильтры
            </button>
          </div>
        )}

        {groups.map((group) => (
          <section className="nt-group" key={group.key}>
            <div className="nt-group-head">
              <h3>{group.label}</h3>
              <span>{group.items.length}</span>
            </div>
            <div className="nt-list">
              {group.items.map((entry) => {
                const isLong =
                  entry.body.length > 260 ||
                  entry.body.split('\n').length > 5;
                const isOpen = expanded.has(entry.id);
                const steps = entry.kind === 'plan' ? entrySteps(entry) : [];
                const doneCount = steps.filter((step) => step.done).length;
                return (
                  <article
                    key={entry.id}
                    className={`nt-card nt-card--${entry.kind}`}
                  >
                    <div className="nt-card-head">
                      <span className="nt-kind">
                        <AppIcon name={kindIcon(entry.kind)} size={15} />
                        {kindLabel(entry.kind)}
                      </span>
                      <span
                        className="nt-time"
                        title={formatFullDate(entry.occurredAt)}
                      >
                        {formatTime(entry.occurredAt)}
                      </span>
                      <button
                        type="button"
                        className="nt-edit"
                        aria-label="Править запись"
                        title="Править"
                        onClick={() => openEdit(entry)}
                      >
                        <AppIcon name="edit" size={17} />
                      </button>
                    </div>

                    {entry.title && (
                      <h2 className="nt-card-title">{entry.title}</h2>
                    )}
                    {entry.body && (
                      <div
                        className={`nt-card-body${
                          isLong && !isOpen ? ' is-clamped' : ''
                        }`}
                      >
                        {entry.body}
                      </div>
                    )}
                    {entry.body && isLong && (
                      <button
                        type="button"
                        className="nt-more"
                        onClick={() => toggleExpanded(entry.id)}
                      >
                        {isOpen ? 'Свернуть' : 'Показать полностью'}
                      </button>
                    )}

                    {entry.kind === 'idea' && (
                      <div className="entry-progress nt-idea">
                        <div className="entry-progress-bar">
                          <span
                            style={{ width: `${entryProgress(entry)}%` }}
                          />
                        </div>
                        <span className="entry-progress-text">
                          {entryProgress(entry)}%
                        </span>
                      </div>
                    )}

                    {entry.kind === 'plan' && steps.length > 0 && (
                      <div className="entry-plan">
                        <div className="entry-plan-progress">
                          <span>
                            Этапы {doneCount} из {steps.length}
                          </span>
                          <span className="entry-plan-track">
                            <span
                              style={{
                                width: `${(doneCount / steps.length) * 100}%`,
                              }}
                            />
                          </span>
                        </div>
                        <ol className="entry-plan-timeline">
                          {steps.map((step, index) => {
                            const current =
                              !step.done &&
                              steps
                                .slice(0, index)
                                .every((item) => item.done);
                            const locked = !step.done && !current;
                            return (
                              <li
                                key={step.id}
                                className={`entry-plan-step${
                                  step.done ? ' is-done' : ''
                                }${current ? ' is-current' : ''}${
                                  locked ? ' is-locked' : ''
                                }`}
                              >
                                <button
                                  type="button"
                                  className="entry-plan-dot"
                                  disabled={locked}
                                  aria-label={
                                    step.done
                                      ? 'Снять отметку этапа'
                                      : current
                                        ? 'Отметить этап выполненным'
                                        : 'Сначала предыдущий этап'
                                  }
                                  onClick={() =>
                                    void togglePlanStep(entry, step)
                                  }
                                >
                                  {step.done && (
                                    <AppIcon name="check" size={14} />
                                  )}
                                </button>
                                <span className="entry-plan-text">
                                  {step.title}
                                </span>
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    )}

                    <div className="nt-card-foot">
                      {entry.kind === 'task' && (
                        <button
                          type="button"
                          className={`entry-task-pill${
                            entryDone(entry) ? ' is-done' : ''
                          }`}
                          onClick={() => void toggleTask(entry)}
                          title={
                            entryDone(entry)
                              ? 'Снять отметку выполнения'
                              : 'Отметить выполненной'
                          }
                        >
                          <AppIcon name="check_circle" size={14} />
                          {entryDone(entry) ? 'Выполнено' : 'В работе'}
                        </button>
                      )}
                      {entry.tags.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="entry-tag nt-tag"
                          onClick={() =>
                            setTag((prev) =>
                              prev === item.name ? null : item.name
                            )
                          }
                        >
                          #{item.name}
                        </button>
                      ))}
                      {entry.mood != null && (
                        <span className="entry-metric">
                          <AppIcon name="sentiment_satisfied" size={15} />
                          {entry.mood}/5
                        </span>
                      )}
                      {entry.energy != null && (
                        <span className="entry-metric">
                          <AppIcon name="bolt" size={15} />
                          {entry.energy}/5
                        </span>
                      )}
                      {(entry.kind === 'training' ||
                        entry.kind === 'race') &&
                        entry.mood == null &&
                        entry.energy == null && (
                          <button
                            type="button"
                            className="entry-rate"
                            onClick={() => openEdit(entry)}
                          >
                            <AppIcon name="favorite" size={15} />
                            Оценить самочувствие
                          </button>
                        )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        {nextBefore && (
          <div className="nt-load-more">
            <Button
              label={loadingMore ? 'Загрузка…' : 'Показать ещё'}
              severity="secondary"
              outlined
              disabled={loadingMore}
              onClick={() => void load(false)}
            />
          </div>
        )}
      </main>

      <EntryEditor
        visible={editorVisible}
        editing={editing}
        onHide={() => setEditorVisible(false)}
        onSaved={onSaved}
      />
    </div>
  );
}
