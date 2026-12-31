// src/components/ClientErrorsPanel.tsx
//
// ЛК владельца: ошибки пользователей (JS-исключения и сбои API).
// На раннем доступе — главный источник, по которому чиним проблемы.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type ClientErrorItem } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

function fmtDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Europe/Moscow',
  });
}

export default function ClientErrorsPanel() {
  const [filter, setFilter] = useState<'open' | 'all' | 'resolved'>('open');
  const [items, setItems] = useState<ClientErrorItem[]>([]);
  const [counts, setCounts] = useState({
    total24h: 0,
    total7d: 0,
    open: 0,
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminClientErrors(filter);
      setItems(res.items);
      setCounts(res.counts);
    } catch {
      setError('Не удалось загрузить ошибки пользователей.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleResolved = async (item: ClientErrorItem) => {
    setBusy(item.id);
    setError(null);
    try {
      await api.adminResolveClientError(item.id, !item.resolved_at);
      await load();
    } catch {
      setError('Не удалось изменить статус ошибки.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="bug_report" size={20} /> Ошибки пользователей
        </span>
        <Button size="small" text disabled={loading} onClick={() => void load()}>
          <AppIcon name="refresh" size={16} />
          <span>{loading ? 'Обновляем…' : 'Обновить'}</span>
        </Button>
      </div>
      <div className="account-hint">
        Клиентские исключения и сбои запросов к API. Собираются автоматически:
        видно пользователя, экран, метод и текст ошибки.
      </div>
      <div className="waitlist-counts">
        <div>
          <span>Открытых</span>
          <b>{counts.open}</b>
        </div>
        <div>
          <span>За 24 часа</span>
          <b>{counts.total24h}</b>
        </div>
        <div>
          <span>За 7 дней</span>
          <b>{counts.total7d}</b>
        </div>
      </div>
      <div className="waitlist-filters">
        <div className="waitlist-filter-pills">
          {(
            [
              { key: 'open', label: 'Открытые' },
              { key: 'all', label: 'Все' },
              { key: 'resolved', label: 'Исправленные' },
            ] as const
          ).map((chip) => (
            <button
              key={chip.key}
              type="button"
              className={`prep-chip${filter === chip.key ? ' is-active' : ''}`}
              onClick={() => setFilter(chip.key)}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>
      {error && <div className="account-error">{error}</div>}
      {loading ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем ошибки…
        </div>
      ) : items.length === 0 ? (
        <div className="account-hint">
          {filter === 'open'
            ? 'Открытых ошибок нет.'
            : 'Записей нет.'}
        </div>
      ) : (
        <div className="waitlist-list">
          {items.map((item) => (
            <div className="waitlist-row" key={item.id}>
              <div className="waitlist-row-main">
                <span className="waitlist-badges">
                  {item.context && <i className="is-test">{item.context}</i>}
                  {item.status_code != null && (
                    <i className="is-launch">HTTP {item.status_code}</i>
                  )}
                  {item.resolved_at && (
                    <i className="is-test">исправлено</i>
                  )}
                </span>
                <b>{item.message}</b>
                <span className="waitlist-date">
                  {fmtDateTime(item.created_at)}
                </span>
              </div>
              <div className="waitlist-request-details">
                {[
                  item.username ? `@${item.username}` : item.user_email,
                  item.method && item.path
                    ? `${item.method} ${item.path}`
                    : null,
                  item.url,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              {item.stack && (
                <details>
                  <summary>Стек</summary>
                  <pre
                    style={{
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      fontSize: 12,
                      margin: '6px 0 0',
                    }}
                  >
                    {item.stack}
                  </pre>
                </details>
              )}
              <div className="waitlist-request-action">
                <Button
                  size="small"
                  text
                  disabled={busy === item.id}
                  onClick={() => void toggleResolved(item)}
                >
                  <AppIcon
                    name={item.resolved_at ? 'undo' : 'task_alt'}
                    size={15}
                  />
                  <span>
                    {item.resolved_at
                      ? 'Вернуть в открытые'
                      : 'Исправлено'}
                  </span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
