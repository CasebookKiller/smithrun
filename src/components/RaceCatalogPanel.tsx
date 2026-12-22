// src/components/RaceCatalogPanel.tsx
//
// Owner-инструмент: очередь проверки предстоящих забегов, редакционные
// заметки и модерация. Публично попадают только одобренные события.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import {
  api,
  type RaceCatalogItem,
  type RaceCatalogStats,
  type RaceCatalogStatus,
} from '../api';
import AppIcon from './AppIcon';

const SOURCE_LABELS: Record<string, string> = {
  russiarunning: 'RussiaRunning',
  marathonec: 'Марафонец',
  myrace: 'Myrace',
};

const STATUS_LABELS: Record<RaceCatalogStatus, string> = {
  candidate: 'Кандидат',
  needs_review: 'На проверке',
  approved: 'Одобрено',
  rejected: 'Отклонено',
  archived: 'Архив',
};

type StatusTab = 'queue' | 'approved' | 'rejected' | 'archived' | 'all';

function fmtDate(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'short',
  });
}

function itemSources(item: RaceCatalogItem): string[] {
  const list =
    Array.isArray(item.source_links) && item.source_links.length > 0
      ? item.source_links.map((link) => link.source)
      : [item.source];
  return [...new Set(list)];
}

function RaceCatalogCard({
  item,
  busy,
  onStatus,
  onEditorial,
}: {
  item: RaceCatalogItem;
  busy: boolean;
  onStatus: (item: RaceCatalogItem, status: RaceCatalogStatus) => void;
  onEditorial: (
    item: RaceCatalogItem,
    patch: { editorNote?: string | null; editorPick?: boolean }
  ) => Promise<void>;
}) {
  const [note, setNote] = useState(item.editor_note ?? '');
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    setNote(item.editor_note ?? '');
  }, [item.editor_note]);

  const dirty = note.trim() !== (item.editor_note ?? '').trim();
  const linkUrl = item.official_url ?? item.url;

  const saveNote = async () => {
    setSavingNote(true);
    try {
      await onEditorial(item, { editorNote: note.trim() || null });
    } finally {
      setSavingNote(false);
    }
  };

  const togglePick = async () => {
    setSavingNote(true);
    try {
      await onEditorial(item, {
        editorPick: !item.editor_pick,
        editorNote: note.trim() || null,
      });
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <article className={`race-catalog-item is-${item.status}`}>
      <div className="race-catalog-date">
        <span>{fmtDate(item.date)}</span>
        <small>{item.city ?? item.region ?? '—'}</small>
      </div>
      <div className="race-catalog-main">
        <div className="race-catalog-title-row">
          {item.editor_pick && (
            <span className="race-catalog-pick">★ Выбор редакции</span>
          )}
          <b>{item.title}</b>
          {itemSources(item).map((source) => (
            <span
              key={source}
              className={`race-catalog-source is-${source}`}
            >
              {SOURCE_LABELS[source] ?? source}
            </span>
          ))}
          <span className={`race-catalog-status is-${item.status}`}>
            {STATUS_LABELS[item.status]}
          </span>
          {item.status === 'candidate' && (
            <span className="race-catalog-score" title="Приоритет проверки">
              {item.score}
            </span>
          )}
        </div>
        <div className="race-catalog-meta">
          {item.distances && <span>{item.distances}</span>}
          {item.event_type && (
            <span>
              {item.event_type === 'trejl' ? 'трейл' : 'шоссе'}
            </span>
          )}
          {item.editor_pick && <span>отобрано вручную</span>}
          {linkUrl && (
            <a href={linkUrl} target="_blank" rel="noreferrer">
              Официальная страница ↗
            </a>
          )}
          {item.verified_at && item.status === 'approved' && (
            <span>проверено {item.verified_at.slice(0, 10)}</span>
          )}
        </div>
        {item.needs_review_reason && (
          <div className="race-catalog-reason">
            <AppIcon name="info" size={14} /> {item.needs_review_reason}
          </div>
        )}
        {item.missing_at && item.status !== 'archived' && (
          <div className="race-catalog-reason">
            Исчезло из источника {item.missing_at.slice(0, 10)}
          </div>
        )}
        <div className="race-catalog-editor">
          <InputTextarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={1}
            autoResize
            placeholder="Заметка редакции для сайта: почему стоит внимания"
            aria-label="Заметка редакции"
            className="race-catalog-note-input"
          />
          <button
            type="button"
            className={`race-catalog-pick-btn${item.editor_pick ? ' is-active' : ''}`}
            disabled={busy || savingNote}
            onClick={() => void togglePick()}
          >
            ★ Выбор редакции
          </button>
          <Button
            size="small"
            text
            disabled={!dirty || busy || savingNote}
            onClick={() => void saveNote()}
          >
            {savingNote ? 'Сохраняем…' : 'Сохранить заметку'}
          </Button>
        </div>
      </div>
      <div className="race-catalog-actions">
        {item.status !== 'approved' && (
          <Button
            size="small"
            disabled={busy}
            onClick={() => onStatus(item, 'approved')}
          >
            <AppIcon name="verified" size={15} /> Одобрить
          </Button>
        )}
        {item.status === 'candidate' && (
          <>
            <Button
              size="small"
              text
              disabled={busy}
              onClick={() => onStatus(item, 'needs_review')}
            >
              На проверку
            </Button>
            <Button
              size="small"
              text
              severity="danger"
              disabled={busy}
              onClick={() => onStatus(item, 'rejected')}
            >
              Отклонить
            </Button>
          </>
        )}
        {item.status === 'needs_review' && (
          <Button
            size="small"
            text
            severity="danger"
            disabled={busy}
            onClick={() => onStatus(item, 'rejected')}
          >
            Отклонить
          </Button>
        )}
        {item.status === 'approved' && (
          <Button
            size="small"
            text
            disabled={busy}
            onClick={() => onStatus(item, 'needs_review')}
          >
            Снять одобрение
          </Button>
        )}
        {item.status === 'rejected' && (
          <Button
            size="small"
            text
            disabled={busy}
            onClick={() => onStatus(item, 'candidate')}
          >
            В очередь
          </Button>
        )}
        {item.status === 'archived' && (
          <Button
            size="small"
            text
            disabled={busy}
            onClick={() => onStatus(item, 'candidate')}
          >
            В очередь
          </Button>
        )}
      </div>
    </article>
  );
}

export default function RaceCatalogPanel() {
  const [items, setItems] = useState<RaceCatalogItem[]>([]);
  const [stats, setStats] = useState<RaceCatalogStats>({
    candidate: 0,
    needs_review: 0,
    approved: 0,
    rejected: 0,
    archived: 0,
    queue: 0,
    all: 0,
  });
  const [statusFilter, setStatusFilter] = useState<StatusTab>('queue');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminRaceCatalog({
        status: statusFilter === 'all' ? undefined : statusFilter,
        q: query.trim() || undefined,
      });
      setItems(res.items);
      setStats(res.stats);
    } catch {
      setError('Не удалось загрузить каталог забегов.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, query]);

  useEffect(() => {
    void load();
  }, [load]);

  const fetchSources = async () => {
    setFetching(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminRaceCatalogFetch();
      const parts = res.results.map((r) => {
        const label = SOURCE_LABELS[r.source] ?? r.source;
        return r.ok
          ? `${label}: найдено ${r.found}, отфильтровано ${r.filtered}, новых ${r.inserted}, обновлено ${r.updated}`
          : `${label}: ошибка — ${r.error ?? 'нет связи'}`;
      });
      setNotice(parts.join(' · '));
      setStats(res.stats);
      await load();
    } catch {
      setError('Не удалось запросить источники забегов.');
    } finally {
      setFetching(false);
    }
  };

  const changeStatus = async (
    item: RaceCatalogItem,
    status: RaceCatalogStatus
  ) => {
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      await api.adminRaceCatalogSetStatus(item.id, status);
      setNotice(`«${item.title}» — ${STATUS_LABELS[status].toLowerCase()}.`);
      await load();
    } catch {
      setError('Не удалось изменить статус забега.');
    } finally {
      setBusyId(null);
    }
  };

  const saveEditorial = async (
    item: RaceCatalogItem,
    patch: { editorNote?: string | null; editorPick?: boolean }
  ) => {
    setError(null);
    try {
      await api.adminRaceCatalogUpdateEditorial(item.id, patch);
      await load();
    } catch {
      setError('Не удалось сохранить редакционную заметку.');
    }
  };

  const statusTabs: Array<{ key: StatusTab; label: string; count: number }> = [
    { key: 'queue', label: 'Очередь на проверку', count: stats.queue },
    { key: 'approved', label: 'Одобрены', count: stats.approved },
    { key: 'rejected', label: 'Отклонены', count: stats.rejected },
    { key: 'archived', label: 'Архив', count: stats.archived },
    { key: 'all', label: 'Все', count: stats.all },
  ];

  return (
    <div className="race-catalog-panel">
      <div className="knowledge-gallery-head">
        <div>
          <b>Забеги: очередь редакции</b>
          <div className="account-hint">
            Сначала кандидаты попадают в очередь, а публикуются только после
            проверки и одобрения. Отклонённые и архивные события на сайт не
            попадают. Полезные ссылки и заметки редакции видны в карточке.
          </div>
        </div>
        <div className="knowledge-gallery-head-actions">
          <Button
            size="small"
            text
            disabled={loading}
            onClick={() => void load()}
          >
            <AppIcon name="refresh" size={16} /> Обновить
          </Button>
          <Button
            size="small"
            disabled={fetching}
            onClick={() => void fetchSources()}
          >
            <AppIcon name="cloud_download" size={16} />
            {fetching ? 'Загружаем…' : 'Загрузить из источников'}
          </Button>
        </div>
      </div>

      <div className="race-catalog-tabs" role="tablist">
        {statusTabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={statusFilter === tab.key}
            className={`race-catalog-tab${statusFilter === tab.key ? ' is-active' : ''}`}
            onClick={() => setStatusFilter(tab.key)}
          >
            {tab.label} <span>{tab.count}</span>
          </button>
        ))}
      </div>

      <div className="knowledge-gallery-filters">
        <InputText
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск: название, город, дистанция, заметка"
          aria-label="Поиск по забегам"
          className="knowledge-gallery-search"
        />
        <span className="knowledge-gallery-count">
          Показано: {items.length}
        </span>
      </div>

      {notice && <div className="prep-params-ok">{notice}</div>}
      {error && <div className="prep-error">{error}</div>}

      {items.length === 0 && !loading ? (
        <div className="account-hint">
          {statusFilter === 'queue'
            ? 'Очередь пуста. Нажмите «Загрузить из источников», чтобы обновить кандидатов.'
            : 'В этой вкладке забегов нет.'}
        </div>
      ) : (
        <div className="race-catalog-list">
          {items.map((item) => (
            <RaceCatalogCard
              key={item.id}
              item={item}
              busy={busyId === item.id}
              onStatus={(row, status) => void changeStatus(row, status)}
              onEditorial={saveEditorial}
            />
          ))}
        </div>
      )}
    </div>
  );
}
