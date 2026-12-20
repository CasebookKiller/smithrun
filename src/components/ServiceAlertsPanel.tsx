// src/components/ServiceAlertsPanel.tsx
//
// Журнал сервисных алертов (Uptime Kuma) в ЛК владельца: поиск и фильтры.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';

import { api } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

interface AlertItem {
  id: string;
  source: string;
  monitor: string | null;
  status: string | null;
  message: string;
  created_at: string;
}

const STATUS_OPTIONS = [
  { label: 'Все статусы', value: 'all' },
  { label: 'Недоступен (down)', value: 'down' },
  { label: 'Доступен (up)', value: 'up' },
  { label: 'Ожидание (pending)', value: 'pending' },
  { label: 'Обслуживание', value: 'maintenance' },
];

const RANGE_OPTIONS = [
  { label: 'За 24 часа', value: '24h' },
  { label: 'За 7 дней', value: '7d' },
  { label: 'За 30 дней', value: '30d' },
  { label: 'За всё время', value: 'all' },
];

const STATUS_LABELS: Record<string, string> = {
  down: 'недоступен',
  up: 'доступен',
  pending: 'ожидание',
  maintenance: 'обслуживание',
  unknown: 'неизвестно',
};

function fmtDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('ru-RU', {
    timeZone: 'Europe/Moscow',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ServiceAlertsPanel() {
  const [items, setItems] = useState<AlertItem[]>([]);
  const [total, setTotal] = useState(0);
  const [monitors, setMonitors] = useState<string[]>([]);
  const [telegramChatId, setTelegramChatId] = useState<string | null>(null);
  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [monitor, setMonitor] = useState('all');
  const [range, setRange] = useState('7d');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminServiceAlerts({
        q: query,
        status,
        monitor: monitor === 'all' ? undefined : monitor,
        range,
        limit: 100,
      });
      setItems(res.items);
      setTotal(res.total);
      setMonitors(res.monitors);
      setTelegramChatId(res.telegramChatId);
    } catch {
      setError('Не удалось загрузить сервисные алерты');
    } finally {
      setLoading(false);
    }
  }, [query, status, monitor, range]);

  useEffect(() => {
    void load();
  }, [load]);

  const monitorOptions = [
    { label: 'Все сервисы', value: 'all' },
    ...monitors.map((name) => ({ label: name, value: name })),
  ];

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="notifications" size={20} /> Сервисные алерты
        </span>
        <Button
          size="small"
          text
          disabled={loading}
          onClick={() => void load()}
        >
          <AppIcon name="refresh" size={17} />
          <span>{loading ? 'Загружаем…' : 'Обновить'}</span>
        </Button>
      </div>
      <div className="account-hint">
        Журнал событий Uptime Kuma. Мгновенные алерты приходят в отдельный
        Telegram-чат для сервисных алертов; в боте доступна команда{' '}
        <code>/alerts [текст|down|up|24h|7d]</code>.
        {telegramChatId ? (
          <>
            {' '}
            Чат алертов: <code>{telegramChatId}</code>.
          </>
        ) : (
          <>
            {' '}
            Чтобы назначить чат: добавь бота в группу и отправь в ней{' '}
            <code>/alerts_chat</code>.
          </>
        )}
      </div>

      <div className="service-alerts-toolbar">
        <InputText
          value={queryInput}
          onChange={(e) => setQueryInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') setQuery(queryInput.trim());
          }}
          placeholder="Поиск по монитору, статусу, тексту"
          aria-label="Поиск по сервисным алертам"
          className="service-alerts-search"
        />
        <Button
          size="small"
          onClick={() => setQuery(queryInput.trim())}
          disabled={loading}
        >
          <AppIcon name="search" size={16} />
          <span>Найти</span>
        </Button>
        <Dropdown
          value={status}
          options={STATUS_OPTIONS}
          onChange={(e) => setStatus(String(e.value ?? 'all'))}
          aria-label="Фильтр по статусу"
        />
        <Dropdown
          value={monitor}
          options={monitorOptions}
          onChange={(e) => setMonitor(String(e.value ?? 'all'))}
          aria-label="Фильтр по сервису"
        />
        <Dropdown
          value={range}
          options={RANGE_OPTIONS}
          onChange={(e) => setRange(String(e.value ?? '7d'))}
          aria-label="Фильтр по периоду"
        />
      </div>

      {loading ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем журнал…
        </div>
      ) : error ? (
        <div className="account-error">{error}</div>
      ) : items.length === 0 ? (
        <div className="account-hint">
          По выбранным фильтрам записей нет.
        </div>
      ) : (
        <>
          <div className="account-hint">
            Показано: {items.length} из {total}
            {total > items.length ? ' — уточни фильтр, чтобы увидеть остальные' : ''}.
          </div>
          <div className="service-alerts-list">
            {items.map((item) => {
              const st = String(item.status || 'unknown').toLowerCase();
              return (
                <div className="service-alert-row" key={item.id}>
                  <div className="service-alert-head">
                    <span className={`service-alert-status is-${st}`}>
                      {STATUS_LABELS[st] ?? st}
                    </span>
                    <b>{item.monitor || 'Сервис'}</b>
                    <span className="service-alert-time">
                      {fmtDateTime(item.created_at)}
                    </span>
                  </div>
                  <div className="service-alert-message">{item.message}</div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
