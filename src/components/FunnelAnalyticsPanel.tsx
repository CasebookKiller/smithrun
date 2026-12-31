// src/components/FunnelAnalyticsPanel.tsx
//
// Аналитика воронки в кабинете владельца: шаги, конверсия, динамика по дням,
// источники запуска бота и последние события.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type FunnelAnalytics } from '../api';
import AppIcon from './AppIcon';
import ClientErrorsPanel from './ClientErrorsPanel';
import LogoSpinner from './LogoSpinner';

const EVENT_LABELS: Record<string, string> = {
  bot_start: 'Запуск бота (/start)',
  channel_subscribed: 'Подписка на канал',
  bonus_granted: 'Начислен бонус +30 дней',
  invite_sent: 'Отправлено приглашение',
  waitlist_notice_sent: 'Уведомление подписчикам',
  onboarding_shown: 'Показ онбординга',
  onboarding_click: 'Клик в онбординге',
};

function fmtDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Moscow',
  });
}

function fmtDay(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  });
}

export default function FunnelAnalyticsPanel() {
  const [platform, setPlatform] = useState<'telegram' | 'max'>('telegram');
  const [data, setData] = useState<FunnelAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminFunnelAnalytics(platform);
      setData(res);
    } catch {
      setError('Не удалось загрузить аналитику воронки.');
    } finally {
      setLoading(false);
    }
  }, [platform]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) {
    return (
      <section className="account-card">
        <div className="account-hint">
          <LogoSpinner /> Загружаем аналитику воронки…
        </div>
      </section>
    );
  }

  if (!data) {
    return (
      <section className="account-card">
        {error && <div className="account-error">{error}</div>}
        <Button size="small" text onClick={() => void load()}>
          <AppIcon name="refresh" size={16} />
          <span>Повторить</span>
        </Button>
      </section>
    );
  }

  const maxDaily = Math.max(
    1,
    ...data.daily.flatMap((item) => [
      item.botStarted,
      item.channelSubscribed,
      item.bonusGranted,
    ])
  );

  return (
    <>
    <section className="account-card funnel-analytics">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="query_stats" size={20} /> Воронка{' '}
          {platform === 'telegram' ? 'Telegram' : 'MAX'}
        </span>
        <Button size="small" text disabled={loading} onClick={() => void load()}>
          <AppIcon name="refresh" size={16} />
          <span>{loading ? 'Обновляем…' : 'Обновить'}</span>
        </Button>
      </div>
      <div className="owner-tabs owner-subtabs" style={{ marginBottom: '0.4rem' }}>
        <button
          type="button"
          className={`owner-tab${platform === 'telegram' ? ' is-active' : ''}`}
          onClick={() => setPlatform('telegram')}
        >
          <AppIcon name="send" size={15} />
          <span>Telegram</span>
        </button>
        <button
          type="button"
          className={`owner-tab${platform === 'max' ? ' is-active' : ''}`}
          onClick={() => setPlatform('max')}
        >
          <AppIcon name="hub" size={15} />
          <span>MAX</span>
        </button>
      </div>
      <div className="account-hint">
        Конверсия по шагам: запуск бота → подписка на канал → бонус. Счёт по
        уникальным Telegram-пользователям; данные с момента включения
        аналитики.
      </div>

      <div className="funnel-steps-grid">
        <div className="funnel-stat">
          <span>Запустили бота</span>
          <b>{data.steps.botStarted}</b>
        </div>
        <div className="funnel-stat">
          <span>Подписались на канал</span>
          <b>{data.steps.channelSubscribed}</b>
          <small>{data.conversion.startToSubscribed}% от запуска</small>
        </div>
        {platform === 'telegram' && (
          <div className="funnel-stat">
            <span>Получили бонус</span>
            <b>{data.steps.bonusGranted}</b>
            <small>{data.conversion.subscribedToBonus}% от подписки</small>
          </div>
        )}
        <div className="funnel-stat">
          <span>Приглашений отправлено</span>
          <b>{data.steps.invitesSent}</b>
        </div>
      </div>

      <div className="funnel-conversion">
        <span>
          Запуск → подписка: <b>{data.conversion.startToSubscribed}%</b>
        </span>
        {platform === 'telegram' && (
          <>
            <span>
              Подписка → бонус: <b>{data.conversion.subscribedToBonus}%</b>
            </span>
            <span>
              Запуск → бонус: <b>{data.conversion.startToBonus}%</b>
            </span>
          </>
        )}
      </div>

      <div className="account-subtitle">По дням (30 дней)</div>
      {data.daily.length === 0 ? (
        <div className="account-hint">Событий пока нет.</div>
      ) : (
        <div className="funnel-daily">
          {data.daily.map((item) => (
            <div className="funnel-day" key={item.date}>
              <span className="funnel-day-date">{fmtDay(item.date)}</span>
              <div className="funnel-day-bars">
                <div className="funnel-bar-row">
                  <i className="funnel-bar is-start" style={{ width: `${Math.round((item.botStarted / maxDaily) * 100)}%` }} />
                  <span>{item.botStarted} старт</span>
                </div>
                <div className="funnel-bar-row">
                  <i className="funnel-bar is-sub" style={{ width: `${Math.round((item.channelSubscribed / maxDaily) * 100)}%` }} />
                  <span>{item.channelSubscribed} подписка</span>
                </div>
                {platform === 'telegram' && (
                  <div className="funnel-bar-row">
                    <i className="funnel-bar is-bonus" style={{ width: `${Math.round((item.bonusGranted / maxDaily) * 100)}%` }} />
                    <span>{item.bonusGranted} бонус</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {data.variants.length > 0 && (
        <>
          <div className="account-subtitle">A/B варианты онбординга</div>
          <div className="invite-list">
            {data.variants.map((item) => (
              <div className="invite-row" key={item.variant}>
                <div className="invite-row-main">
                  <b>Вариант {item.variant}</b>
                  <span>
                    показ: {item.shown} · клики: {item.clicks} (CTR{' '}
                    {item.clickRate}%) · старт бота: {item.botStarted} ·
                    подписка: {item.channelSubscribed}
                    {platform === 'telegram'
                      ? ` · бонус: ${item.bonusGranted}`
                      : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {data.sources.length > 0 && (
        <>
          <div className="account-subtitle">Источники запуска бота</div>
          <div className="invite-list">
            {data.sources.map((item) => (
              <div className="invite-row" key={item.source}>
                <div className="invite-row-main">
                  <b>{item.source}</b>
                  <span>
                    старт: {item.botStarted} · подписка: {item.channelSubscribed} · бонус: {item.bonusGranted}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="account-subtitle">Последние события</div>
      {data.recent.length === 0 ? (
        <div className="account-hint">Событий пока нет.</div>
      ) : (
        <div className="invite-list">
          {data.recent.map((item) => {
            const metaBits = Object.entries(item.meta ?? {})
              .filter(([, value]) => value != null && value !== '')
              .map(([key, value]) => `${key}: ${String(value)}`);
            return (
              <div className="invite-row" key={item.id}>
                <div className="invite-row-main">
                  <b>{EVENT_LABELS[item.event] ?? item.event}</b>
                  <span>
                    {fmtDateTime(item.createdAt)}
                    {item.userName ? ` · ${item.userName}` : ''}
                    {item.telegramUserId ? ` · TG ${item.telegramUserId}` : ''}
                    {item.source ? ` · ${item.source}` : ''}
                    {metaBits.length ? ` · ${metaBits.join(', ')}` : ''}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {error && <div className="account-error">{error}</div>}
    </section>
    <ClientErrorsPanel />
    </>
  );
}
