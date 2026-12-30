// src/components/MaxFunnelCard.tsx
//
// Воронка MAX в Аккаунте: запуск бота @se13803859_bot и подписка на канал MAX.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type MaxFunnelStatus } from '../api';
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

export default function MaxFunnelCard({
  collapsible = false,
}: {
  collapsible?: boolean;
}) {
  const [status, setStatus] = useState<MaxFunnelStatus | null>(null);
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
      const res = await api.accountMaxFunnel();
      setStatus(res);
    } catch {
      setError('Не удалось загрузить статус MAX-воронки');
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
      const res = await api.accountMaxFunnelCheck();
      setStatus(res);
      if (res.channelSubscribed && res.botStarted) {
        setNotice({
          text: 'Готово: подписка на канал MAX и запуск бота подтверждены.',
          ok: true,
        });
      } else if (res.channelSubscribed) {
        setNotice({
          text: 'Подписка на канал MAX подтверждена — осталось запустить бота.',
          ok: false,
        });
      } else {
        setNotice({
          text: 'Подписка на канал MAX пока не подтверждена — подпишитесь и нажмите «Проверить подписку» ещё раз.',
          ok: false,
        });
      }
    } catch (err) {
      const code = (err as { message?: string }).message ?? '';
      setError(
        code === 'max_not_linked'
          ? 'MAX не привязан к аккаунту — привяжите его в разделе «Вход и безопасность → Соцсети».'
          : code === 'max_channel_not_found'
            ? 'Канал MAX ещё не найден в списке каналов бота.'
            : 'Не удалось проверить подписку. Попробуйте ещё раз.'
      );
    } finally {
      setBusy(false);
    }
  };

  if (!status && loading) {
    return collapsible ? (
      <details className="account-card account-fold max-funnel-card">
        <summary className="account-card-head">
          <span className="account-title">
            <AppIcon name="hub" size={20} /> MAX-канал и бот
          </span>
          <AppIcon
            name="expand_more"
            size={18}
            className="account-fold-chevron"
          />
        </summary>
        <div className="account-fold-body">
          <div className="account-hint">
            <LogoSpinner /> Загружаем MAX-воронку…
          </div>
        </div>
      </details>
    ) : (
      <section className="account-card">
        <div className="account-hint">
          <LogoSpinner /> Загружаем MAX-воронку…
        </div>
      </section>
    );
  }

  if (!status || !status.configured) return null;
  const allDone = status.channelSubscribed && status.botStarted;
  const body = (
    <>
      <div className="account-hint">
        Запустите бота @{status.botUsername} и подпишитесь на канал MAX, чтобы
        получать новости и приглашения в MAX.
      </div>

      <div className="tg-funnel-steps">
        <div
          className={`tg-funnel-step${status.botStarted ? ' is-done' : ''}`}
        >
          <span className="tg-funnel-num">1</span>
          <div className="tg-funnel-text">
            <b>Запуск бота @{status.botUsername}</b>
            <span>
              {status.botStarted
                ? `Бот запущен${
                    status.botStartedAt
                      ? ` · ${fmtDateTime(status.botStartedAt)}`
                      : ''
                  }`
                : 'Откройте бота и нажмите «Начать»'}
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
        <div
          className={`tg-funnel-step${status.channelSubscribed ? ' is-done' : ''}`}
        >
          <span className="tg-funnel-num">2</span>
          <div className="tg-funnel-text">
            <b>Подписка на канал MAX</b>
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
        <Button
          size="small"
          text
          disabled={loading || busy}
          onClick={() => void load()}
        >
          <AppIcon name="refresh" size={16} />
          <span>Обновить</span>
        </Button>
      </div>

      {!status.linked && (
        <div className="account-hint">
          Чтобы проверять подписку, привяжите MAX в разделе «Вход и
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
      <details className="account-card account-fold max-funnel-card">
        <summary className="account-card-head">
          <span className="account-title">
            <AppIcon name="hub" size={20} /> MAX-канал и бот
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
    <section className="account-card max-funnel-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="hub" size={20} /> MAX-канал и бот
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
