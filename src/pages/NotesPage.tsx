// src/pages/NotesPage.tsx
//
// Записи и заметки: лента, фильтр по тегу, редактор.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { Tag as PrimeTag } from 'primereact/tag';

import { api, type Entry, type EntryStep, type Tag } from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import EntryEditor from '../components/EntryEditor';

interface Props {
  onBack: () => void;
  onLogout: () => void | Promise<void>;
  onHome: () => void;
}

const KIND_LABELS: Record<string, string> = {
  note: 'заметка',
  training: 'тренировка',
  race: 'забег',
  idea: 'идея',
  plan: 'план',
  health: 'здоровье',
  nutrition: 'питание',
  // старые значения — на случай старых записей
  mood: 'настроение',
  food: 'еда',
  task: 'задача',
};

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

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function NotesPage({ onBack, onLogout, onHome }: Props) {
  const [items, setItems] = useState<Entry[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tag, setTag] = useState<string | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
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

  const load = useCallback(
    async (reset: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.listEntries({
          before: reset ? null : nextBefore,
          tag,
        });
        setItems((prev) => (reset ? res.items : [...prev, ...res.items]));
        setNextBefore(res.nextBefore);
      } catch (err) {
        setError('Не удалось загрузить записи');
        if ((err as Error).message === 'unauthorized') {
          await onLogout();
        }
      } finally {
        setLoading(false);
      }
    },
    [nextBefore, tag, onLogout]
  );

  useEffect(() => {
    void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tag]);

  useEffect(() => {
    void loadTags();
  }, [loadTags]);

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

  const toggleStep = async (entry: Entry, step: EntryStep) => {
    const steps = entrySteps(entry).map((item) =>
      item.id === step.id ? { ...item, done: !item.done } : item
    );
    try {
      await api.updateEntry(entry.id, entry.rev, {
        metrics: { ...entry.metrics, steps },
      });
      onSaved();
    } catch {
      setError('Не удалось обновить шаг');
    }
  };

  const remove = async (entry: Entry) => {
    if (!window.confirm('Удалить запись?')) return;
    try {
      await api.deleteEntry(entry.id);
      onSaved();
    } catch {
      setError('Не удалось удалить запись');
    }
  };

  return (
    <div className="timeline">
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="edit_note" label="Записи" onClick={onHome} />
        <div className="header-spacer" />
        <Button
          rounded
          text
          className="header-add-btn"
          aria-label="Новая запись"
          onClick={openNew}
        >
          <AppIcon name="add" size={22} />
        </Button>
      </header>

      <main className="timeline-main">
        <div className="timeline-toolbar flex flex-wrap gap-2 align-items-center">
          <Dropdown
            value={tag}
            options={tags.map((t) => ({
              label: `${t.name}${t.count ? ` · ${t.count}` : ''}`,
              value: t.name,
            }))}
            onChange={(e) => setTag(e.value ?? null)}
            placeholder="Все теги"
            showClear
            className="tag-filter notes-tag-filter"
          />
        </div>

        {tags.length === 0 && (
          <div className="account-hint">
            Тегов пока нет — добавь их в поле «Теги» при создании записи.
          </div>
        )}

        {error && <div className="timeline-error">{error}</div>}

        {items.length === 0 && !loading && (
          <div className="empty-state">
            <AppIcon name="edit_note" size={40} />
            <div>Пока пусто. Начни с первой записи.</div>
          </div>
        )}

        {items.map((entry) => (
          <article key={entry.id} className="entry-card">
            <div className="entry-head">
              <span className="entry-date">{formatDate(entry.occurredAt)}</span>
              <PrimeTag
                value={KIND_LABELS[entry.kind] ?? entry.kind}
                severity="warning"
              />
              <div className="entry-actions">
                <Button
                  rounded
                  text
                  aria-label="Править"
                  onClick={() => openEdit(entry)}
                >
                  <AppIcon name="edit" size={18} />
                </Button>
                <Button
                  rounded
                  text
                  severity="danger"
                  aria-label="Удалить"
                  onClick={() => void remove(entry)}
                >
                  <AppIcon name="delete" size={18} />
                </Button>
              </div>
            </div>

            {entry.title && <h2 className="entry-title">{entry.title}</h2>}
            {entry.body && <div className="entry-body">{entry.body}</div>}

            {entry.kind === 'idea' && (
              <div className="entry-progress">
                <div className="entry-progress-bar">
                  <span style={{ width: `${entryProgress(entry)}%` }} />
                </div>
                <span className="entry-progress-text">
                  {entryProgress(entry)}%
                </span>
              </div>
            )}

            {entry.kind === 'plan' && entrySteps(entry).length > 0 && (() => {
              const steps = entrySteps(entry);
              const doneCount = steps.filter((step) => step.done).length;
              return (
                <div className="plan-block">
                  <div className="plan-progress">
                    <span>
                      Этапы {doneCount} из {steps.length}
                    </span>
                    <span className="entry-steps-track">
                      <span
                        style={{
                          width: `${(doneCount / steps.length) * 100}%`,
                        }}
                      />
                    </span>
                  </div>
                  <ol className="plan-timeline">
                    {steps.map((step, index) => {
                      const current =
                        !step.done &&
                        steps.slice(0, index).every((item) => item.done);
                      const locked = !step.done && !current;
                      return (
                        <li
                          key={step.id}
                          className={`plan-step${step.done ? ' is-done' : ''}${
                            current ? ' is-current' : ''
                          }${locked ? ' is-locked' : ''}`}
                        >
                          <button
                            type="button"
                            className="plan-dot"
                            disabled={locked}
                            aria-label={
                              step.done
                                ? 'Снять отметку этапа'
                                : current
                                  ? 'Отметить этап выполненным'
                                  : 'Сначала предыдущий этап'
                            }
                            onClick={() => void togglePlanStep(entry, step)}
                          >
                            {step.done && (
                              <AppIcon name="check" size={14} />
                            )}
                          </button>
                          <span className="plan-text">{step.title}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              );
            })()}

            {entry.kind === 'task' && entrySteps(entry).length > 0 && (
              <details className="entry-steps">
                <summary>
                  <AppIcon name="checklist" size={15} />
                  <span>
                    Шаги {entrySteps(entry).filter((s) => s.done).length} из{' '}
                    {entrySteps(entry).length}
                  </span>
                  <span className="entry-steps-track">
                    <span
                      style={{
                        width: `${
                          (entrySteps(entry).filter((s) => s.done).length /
                            entrySteps(entry).length) *
                          100
                        }%`,
                      }}
                    />
                  </span>
                </summary>
                <ul>
                  {entrySteps(entry).map((step) => (
                    <li key={step.id}>
                      <button
                        type="button"
                        className={`entry-step${step.done ? ' is-done' : ''}`}
                        onClick={() => void toggleStep(entry, step)}
                      >
                        <AppIcon
                          name={
                            step.done
                              ? 'check_circle'
                              : 'radio_button_unchecked'
                          }
                          size={16}
                        />
                        <span>{step.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <div className="entry-foot">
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
              {entry.tags.map((t) => (
                <span
                  key={t.id}
                  className="entry-tag"
                  onClick={() => setTag(t.name)}
                >
                  #{t.name}
                </span>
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
              {(entry.kind === 'training' || entry.kind === 'race') &&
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
        ))}

        {nextBefore && (
          <div className="load-more">
            <Button
              label={loading ? 'Загрузка…' : 'Показать ещё'}
              severity="secondary"
              outlined
              disabled={loading}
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
