// src/components/TelegramFunnelCard.tsx
//
// Воронка Telegram в Аккаунте: подписка на канал @smthrun и запуск бота
// @smthrun_bot. Проверка подписки идёт через Telegram Bot API (getChatMember).

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type TelegramFunnelStatus } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

function fmtDateTime(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Moscow',
  });
}

export default function TelegramFunnelCard() {
  const [status, setStatus] = useState<TelegramFunnelStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(
    null
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.accountTelegramFunnel();
      setStatus(res);
    } catch {
      setError('Не удалось загрузить статус Telegram-воронки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const check = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.accountTelegramFunnelCheck();
      setStatus(res);
      setNotice(
        res.channelSubscribed
          ? { text: 'Подписка на канал подтверждена.', ok: true }
          : {
              text: 'Подписка пока не подтверждена — подпишитесь на канал и нажмите «Проверить подписку» ещё раз.',
              ok: false,
            }
      );
    } catch (err) {
      const code = (err as { message?: string }).message ?? '';
      setError(
        code === 'telegram_not_linked'
          ? 'Telegram не привязан к аккаунту — привяжите его в разделе «Вход и безопасность → Соцсети».'
          : 'Не удалось проверить подписку. Попробуйте ещё раз.'
      );
    } finally {
      setBusy(false);
    }
  };

  if (!status && loading) {
    return (
      <section className="account-card telegram-funnel-card">
        <div className="account-hint">
          <LogoSpinner /> Загружаем Telegram-воронку…
        </div>
      </section>
    );
  }

  if (!status) return null;
  if (!status.configured) return null;

  const allDone = status.channelSubscribed && status.botStarted;

  return (
    <section className="account-card telegram-funnel-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="send" size={20} /> Telegram-канал и бот
        </span>
        <span className={`invite-status${allDone ? ' is-open' : ''}`}>
          {allDone
            ? 'всё выполнено'
            : status.linked
              ? 'воронка'
              : 'нужна привязка'}
        </span>
      </div>
      <div className="account-hint">
        Подпишитесь на канал @{status.channelUsername} и запустите бота @
        {status.botUsername}, чтобы не пропускать новости и получать
        тренировки и напоминания в Telegram.
      </div>

      <div className="tg-funnel-steps">
        <div
          className={`tg-funnel-step${status.channelSubscribed ? ' is-done' : ''}`}
        >
          <span className="tg-funnel-num">1</span>
          <div className="tg-funnel-text">
            <b>Подписка на канал @{status.channelUsername}</b>
            <span>
              {status.channelSubscribed
                ? 'Подписка подтверждена'
                : status.channelCheckedAt
                  ? `Проверено ${fmtDateTime(status.channelCheckedAt)}: пока не подписан`
                  : 'Откройте канал и подпишитесь'}
            </span>
          </div>
          <a
            className="tg-funnel-link"
            href={status.channelUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Открыть канал
          </a>
        </div>

        <div
          className={`tg-funnel-step${status.botStarted ? ' is-done' : ''}`}
        >
          <span className="tg-funnel-num">2</span>
          <div className="tg-funnel-text">
            <b>Запуск бота @{status.botUsername}</b>
            <span>
              {status.botStarted
                ? `Бот запущен${
                    status.botStartedAt
                      ? ` · ${fmtDateTime(status.botStartedAt)}`
                      : ''
                  }`
                : 'Откройте бота и нажмите «Запустить» / Start'}
            </span>
          </div>
          <a
            className="tg-funnel-link"
            href={status.botUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Открыть бота
          </a>
        </div>
      </div>

      <div className="account-actions">
        <Button
          size="small"
          disabled={busy || loading || !status.linked}
          onClick={() => void check()}
        >
          <AppIcon name="verified_user" size={16} />
          <span>{busy ? 'Проверяем…' : 'Проверить подписку'}</span>
        </Button>
        <Button size="small" text disabled={loading || busy} onClick={() => void load()}>
          <AppIcon name="refresh" size={16} />
          <span>Обновить</span>
        </Button>
      </div>

      {!status.linked && (
        <div className="account-hint">
          Чтобы проверять подписку, привяжите Telegram в разделе «Вход и
          безопасность → Соцсети».
        </div>
      )}
      {notice && (
        <div className={notice.ok ? 'account-notice' : 'account-hint'}>
          {notice.text}
        </div>
      )}
      {error && <div className="account-error">{error}</div>}
    </section>
  );
}
