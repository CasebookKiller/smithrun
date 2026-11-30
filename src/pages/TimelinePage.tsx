// src/pages/TimelinePage.tsx

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { Tag as PrimeTag } from 'primereact/tag';

import { api, type Entry, type Tag, type User } from '../api';
import EntryEditor from '../components/EntryEditor';

interface Props {
  user: User;
  onLogout: () => void | Promise<void>;
}

const KIND_LABELS: Record<string, string> = {
  note: 'заметка',
  training: 'тренировка',
  idea: 'идея',
  mood: 'настроение',
  task: 'задача',
  food: 'еда',
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function TimelinePage({ user, onLogout }: Props) {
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
        <div className="brand">
          <i className="pi pi-book" />
          <span>smth.run</span>
        </div>
        <div className="header-spacer" />
        <span className="header-user">
          {user.displayName ?? user.username ?? user.email}
        </span>
        <Button
          icon="pi pi-sign-out"
          rounded
          text
          aria-label="Выйти"
          onClick={() => void onLogout()}
        />
      </header>

      <main className="timeline-main">
        <div className="timeline-toolbar">
          <Dropdown
            value={tag}
            options={tags.map((t) => ({
              label: `${t.name}${t.count ? ` · ${t.count}` : ''}`,
              value: t.name,
            }))}
            onChange={(e) => setTag(e.value ?? null)}
            placeholder="Все теги"
            showClear
            className="tag-filter"
          />
          <div className="toolbar-spacer" />
          <Button label="Новая запись" icon="pi pi-plus" onClick={openNew} />
        </div>

        {error && <div className="timeline-error">{error}</div>}

        {items.length === 0 && !loading && (
          <div className="empty-state">
            <i className="pi pi-pencil" />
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
                  icon="pi pi-pencil"
                  rounded
                  text
                  aria-label="Править"
                  onClick={() => openEdit(entry)}
                />
                <Button
                  icon="pi pi-trash"
                  rounded
                  text
                  severity="danger"
                  aria-label="Удалить"
                  onClick={() => void remove(entry)}
                />
              </div>
            </div>

            {entry.title && <h2 className="entry-title">{entry.title}</h2>}
            {entry.body && <div className="entry-body">{entry.body}</div>}

            <div className="entry-foot">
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
                <span className="entry-metric">настроение {entry.mood}/5</span>
              )}
              {entry.energy != null && (
                <span className="entry-metric">энергия {entry.energy}/5</span>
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
