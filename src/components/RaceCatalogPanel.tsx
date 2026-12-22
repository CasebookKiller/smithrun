// src/components/RaceCatalogPanel.tsx
//
// Owner-инструмент: предстоящие забеги из российских источников,
// модерация и одобрение к публикации.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';

import {
  api,
  type RaceCatalogItem,
  type RaceCatalogStats,
} from '../api';
import AppIcon from './AppIcon';

const SOURCE_LABELS: Record<string, string> = {
  marathonec: 'Марафонец',
  myrace: 'Myrace',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'На модерации',
  approved: 'Одобрено',
  rejected: 'Отклонено',
};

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

export default function RaceCatalogPanel() {
  const [items, setItems] = useState<RaceCatalogItem[]>([]);
  const [stats, setStats] = useState<RaceCatalogStats>({
    pending: 0,
    approved: 0,
    rejected: 0,
    all: 0,
  });
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'approved' | 'rejected'
  >('pending');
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
          ? `${label}: найдено ${r.found}, новых ${r.inserted}, обновлено ${r.updated}`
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
    status: 'pending' | 'approved' | 'rejected'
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

  const statusTabs: Array<{
    key: 'pending' | 'approved' | 'rejected' | 'all';
    label: string;
    count: number;
  }> = [
    { key: 'pending', label: 'На модерации', count: stats.pending },
    { key: 'approved', label: 'Одобрены', count: stats.approved },
    { key: 'rejected', label: 'Отклонены', count: stats.rejected },
    { key: 'all', label: 'Все', count: stats.all },
  ];

  return (
    <div className="race-catalog-panel">
      <div className="knowledge-gallery-head">
        <div>
          <b>Предстоящие забеги</b>
          <div className="account-hint">
            События подтягиваются из календаря «Марафонца» и Myrace. Публикуются
            только одобренные — остальные ждут модерации.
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
          placeholder="Поиск: название, город, дистанция"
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
          {statusFilter === 'pending'
            ? 'На модерации пока ничего нет. Нажмите «Загрузить из источников».'
            : 'В этой вкладке забегов нет.'}
        </div>
      ) : (
        <div className="race-catalog-list">
          {items.map((item) => (
            <article
              key={item.id}
              className={`race-catalog-item is-${item.status}`}
            >
              <div className="race-catalog-date">
                <span>{fmtDate(item.date)}</span>
                <small>{item.city ?? item.region ?? '—'}</small>
              </div>
              <div className="race-catalog-main">
                <div className="race-catalog-title-row">
                  <b>{item.title}</b>
                  <span className={`race-catalog-source is-${item.source}`}>
                    {SOURCE_LABELS[item.source] ?? item.source}
                  </span>
                  <span className={`race-catalog-status is-${item.status}`}>
                    {STATUS_LABELS[item.status]}
                  </span>
                </div>
                <div className="race-catalog-meta">
                  {item.distances && <span>{item.distances}</span>}
                  {item.event_type && (
                    <span>
                      {item.event_type === 'trejl' ? 'трейл' : 'шоссе'}
                    </span>
                  )}
                  {item.url && (
                    <a href={item.url} target="_blank" rel="noreferrer">
                      Источник ↗
                    </a>
                  )}
                </div>
              </div>
              <div className="race-catalog-actions">
                {item.status !== 'approved' && (
                  <Button
                    size="small"
                    disabled={busyId === item.id}
                    onClick={() => void changeStatus(item, 'approved')}
                  >
                    <AppIcon name="verified" size={15} /> Одобрить
                  </Button>
                )}
                {item.status === 'pending' && (
                  <Button
                    size="small"
                    text
                    severity="danger"
                    disabled={busyId === item.id}
                    onClick={() => void changeStatus(item, 'rejected')}
                  >
                    Отклонить
                  </Button>
                )}
                {item.status === 'approved' && (
                  <Button
                    size="small"
                    text
                    disabled={busyId === item.id}
                    onClick={() => void changeStatus(item, 'pending')}
                  >
                    Снять одобрение
                  </Button>
                )}
                {item.status === 'rejected' && (
                  <Button
                    size="small"
                    text
                    disabled={busyId === item.id}
                    onClick={() => void changeStatus(item, 'pending')}
                  >
                    Вернуть в ожидание
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
