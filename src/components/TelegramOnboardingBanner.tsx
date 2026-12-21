// src/components/TelegramOnboardingBanner.tsx
//
// Шаг онбординга в Telegram Mini App: подписаться на канал и запустить бота.
// Не блокирует приложение: можно отложить на сутки, после выполнения скрывается.

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type TelegramFunnelStatus } from '../api';
import { isTelegramMiniApp } from '../lib/miniApp';
import {
  getOnboardingVariant,
  onboardingCopy,
} from '../lib/onboardingVariant';
import { withBase } from '../lib/router';
import AppIcon from './AppIcon';

const SNOOZE_KEY = 'smithrun_tg_onboarding_snooze';

function readSnooze(): number {
  try {
    return Number(window.localStorage.getItem(SNOOZE_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

export default function TelegramOnboardingBanner({
  bonusEnabled = true,
}: {
  bonusEnabled?: boolean;
}) {
  const inTelegram = isTelegramMiniApp();
  const variant = getOnboardingVariant();
  const copy = onboardingCopy(variant);
  const shownRef = useRef(false);
  const [status, setStatus] = useState<TelegramFunnelStatus | null>(null);
  const [hidden, setHidden] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!inTelegram) return;
    if (!silent && readSnooze() > Date.now()) {
      setHidden(true);
      return;
    }
    try {
      const res = await api.accountTelegramFunnel();
      setStatus(res);
    } catch {
      /* баннер не критичен для работы приложения */
    }
  }, [inTelegram]);

  useEffect(() => {
    if (!inTelegram) return;
    void load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [inTelegram, load]);

  useEffect(() => {
    if (
      !inTelegram ||
      hidden ||
      completed ||
      !status ||
      !status.configured ||
      !status.linked
    ) {
      return;
    }
    const allDoneNow = status.channelSubscribed && status.botStarted;
    if (allDoneNow && (!bonusEnabled || status.bonusGranted)) return;
    if (shownRef.current) return;
    shownRef.current = true;
    void api
      .trackFunnelEvent({
        event: 'onboarding_shown',
        platform: 'telegram',
        variant,
        meta: { surface: 'miniapp' },
      })
      .catch(() => undefined);
  }, [inTelegram, hidden, completed, status, bonusEnabled, variant]);

  const trackClick = (action: string) => {
    void api
      .trackFunnelEvent({
        event: 'onboarding_click',
        platform: 'telegram',
        variant,
        meta: { surface: 'miniapp', action },
      })
      .catch(() => undefined);
  };

  const snooze = () => {
    trackClick('snooze');
    try {
      window.localStorage.setItem(SNOOZE_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
    } catch {
      /* ignore */
    }
    setHidden(true);
  };

  const check = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.accountTelegramFunnelCheck();
      setStatus(res);
      if (res.bonusGrantedNow) {
        window.dispatchEvent(new Event('smithrun:billing-changed'));
      }
      const stepsDone = res.channelSubscribed && res.botStarted;
      if (stepsDone && (!bonusEnabled || res.bonusGranted)) {
        setCompleted(true);
        try {
          window.localStorage.removeItem(SNOOZE_KEY);
        } catch {
          /* ignore */
        }
      } else if (!res.channelSubscribed) {
        setNotice({
          text: 'Подписка на канал пока не подтверждена — подпишитесь и нажмите «Проверить» ещё раз.',
          ok: false,
        });
      } else if (!res.botStarted) {
        setNotice({
          text: 'Подписка есть — осталось запустить бота.',
          ok: false,
        });
      } else {
        setNotice({
          text: 'Шаги выполнены, но бонус пока не начислен — попробуйте ещё раз.',
          ok: false,
        });
      }
    } catch (err) {
      const code = (err as { message?: string }).message ?? '';
      setError(
        code === 'telegram_not_linked'
          ? 'Telegram не привязан к аккаунту.'
          : 'Не удалось проверить подписку. Попробуйте ещё раз.'
      );
    } finally {
      setBusy(false);
    }
  };

  if (!inTelegram || hidden || !status || !status.configured || !status.linked) {
    return null;
  }

  const allDone = status.channelSubscribed && status.botStarted;
  if (allDone && (!bonusEnabled || status.bonusGranted) && !completed) {
    return null;
  }
  const botHref = status.botUrl.includes('?')
    ? `${status.botUrl}_${variant.toLowerCase()}`
    : status.botUrl;

  return (
    <section className="tg-onboarding-card" aria-label="Подключение Telegram">
      <div className="tg-onboarding-head">
        <div>
          <div className="landing-kicker">Шаг онбординга</div>
          <b>{copy.heading}</b>
        </div>
        {!completed && (
          <button type="button" className="tg-onboarding-later" onClick={snooze}>
            Позже
          </button>
        )}
      </div>

      {completed ? (
        <div className="tg-onboarding-done">
          <AppIcon name="check_circle" size={20} />
          <span>
            {bonusEnabled
              ? `Готово — бонус +${status.bonusDays} дней «СмитРан Про» начислен.`
              : 'Готово — Telegram-шаг выполнен.'}
          </span>
        </div>
      ) : (
        <>
          {bonusEnabled && (
            <div className="tg-bonus-note">
              <b>Бонус +{status.bonusDays} дней «СмитРан Про»</b>. {copy.lead}{' '}
              <a
                href={withBase('/tariffs#promo')}
                target="_blank"
                rel="noreferrer"
              >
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
                    : 'Откройте канал и подпишитесь'}
                </span>
              </div>
              <a
                className="tg-funnel-link"
                href={status.channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackClick('channel')}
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
                    ? 'Бот запущен'
                    : 'Откройте бота и нажмите «Запустить» / Start'}
                </span>
              </div>
              <a
                className="tg-funnel-link"
                href={botHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackClick('bot')}
              >
                Открыть бота
              </a>
            </div>
          </div>

          <div className="tg-onboarding-actions">
            <Button
              size="small"
              disabled={busy}
              onClick={() => {
                trackClick('check');
                void check();
              }}
            >
              <AppIcon name="verified_user" size={16} />
              <span>
                {busy
                  ? 'Проверяем…'
                  : bonusEnabled && allDone && !status.bonusGranted
                    ? 'Получить бонус'
                    : copy.checkButton}
              </span>
            </Button>
          </div>

          {notice && (
            <div className={notice.ok ? 'account-notice' : 'account-hint'}>
              {notice.text}
            </div>
          )}
          {error && <div className="account-error">{error}</div>}
        </>
      )}
    </section>
  );
}
