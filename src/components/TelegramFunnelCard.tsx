// src/components/TelegramFunnelCard.tsx
//
// Воронка Telegram в Аккаунте: подписка на канал @smthrun и запуск бота
// @smthrun_bot. Проверка подписки идёт через Telegram Bot API (getChatMember).

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type TelegramFunnelStatus } from '../api';
import { withBase } from '../lib/router';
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

export default function TelegramFunnelCard({
  bonusEnabled = true,
  collapsible = false,
}: {
  bonusEnabled?: boolean;
  collapsible?: boolean;
}) {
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
      if (res.bonusGrantedNow) {
        window.dispatchEvent(new Event('smithrun:billing-changed'));
        setNotice({
          text: bonusEnabled
            ? `Бонус +${res.bonusDays} дней «СмитРан Про» начислен!`
            : 'Telegram-шаг выполнен.',
          ok: true,
        });
      } else if (res.channelSubscribed && res.botStarted) {
        setNotice({
          text: res.bonusGranted
            ? 'Telegram-шаг выполнен — бонус уже начислен.'
            : 'Telegram-шаг выполнен.',
          ok: true,
        });
      } else if (res.channelSubscribed) {
        setNotice({
          text: 'Подписка на канал подтверждена — осталось запустить бота.',
          ok: false,
        });
      } else {
        setNotice({
          text: 'Подписка пока не подтверждена — подпишитесь на канал и нажмите «Проверить подписку» ещё раз.',
          ok: false,
        });
      }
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
    return collapsible ? (
      <details className="account-card account-fold telegram-funnel-card">
        <summary className="account-card-head">
          <span className="account-title">
            <AppIcon name="send" size={20} /> Telegram-канал и бот
          </span>
          <AppIcon
            name="expand_more"
            size={18}
            className="account-fold-chevron"
          />
        </summary>
        <div className="account-fold-body">
          <div className="account-hint">
            <LogoSpinner /> Загружаем Telegram-воронку…
          </div>
        </div>
      </details>
    ) : (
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
  const body = (
    <>
      <div className="account-hint">
        Подпишитесь на канал @{status.channelUsername} и запустите бота @
        {status.botUsername}, чтобы не пропускать новости и получать
        тренировки и напоминания в Telegram.
      </div>
      {bonusEnabled && (
        <div className="tg-bonus-note">
          <b>Бонус +{status.bonusDays} дней «СмитРан Про»</b> за подписку на
          канал и запуск бота — один раз на аккаунт.{' '}
          {status.bonusGranted ? 'Бонус уже начислен.' : ''}{' '}
          <a href={withBase('/tariffs#promo')} target="_blank" rel="noreferrer">
            Правила акции
          </a>
        </div>
      )}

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
    </>
  );

  if (collapsible) {
    return (
      <details className="account-card account-fold telegram-funnel-card">
        <summary className="account-card-head">
          <span className="account-title">
            <AppIcon name="send" size={20} /> Telegram-канал и бот
          </span>
          <span className="account-fold-summary">
            <span className={`invite-status${allDone ? ' is-open' : ''}`}>
              {allDone ? 'готово' : status.linked ? 'не завершено' : 'не привязан'}
            </span>
            <AppIcon
              name="expand_more"
              size={18}
              className="account-fold-chevron"
            />
          </span>
        </summary>
        <div className="account-fold-body">{body}</div>
      </details>
    );
  }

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
      {body}
    </section>
  );
}
