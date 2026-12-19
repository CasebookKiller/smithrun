// src/components/OAuthButtons.tsx
//
// Кнопки входа через настроенные на сервере способы:
// Яндекс ID, VK ID (OAuth) и Telegram (deep-link в бота + подтверждение в Mini App).

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

import { api, setToken, type User } from '../api';
import {
  fetchAuthMethods,
  oauthStartUrl,
  type AuthProviderInfo,
} from '../lib/authProviders';
import AppIcon from './AppIcon';

export default function OAuthButtons({
  invite,
  redirect,
  mode = 'login',
  onTelegramLogin,
}: {
  invite?: string;
  redirect?: string;
  mode?: 'login' | 'link';
  onTelegramLogin?: (user: User) => void;
}) {
  const [providers, setProviders] = useState<AuthProviderInfo[]>([]);
  const [telegramEnabled, setTelegramEnabled] = useState(false);
  const [telegramOpen, setTelegramOpen] = useState(false);
  const [telegramBusy, setTelegramBusy] = useState(false);
  const [telegramUrl, setTelegramUrl] = useState('');
  const [telegramToken, setTelegramToken] = useState('');
  const [telegramQr, setTelegramQr] = useState('');
  const [telegramError, setTelegramError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void fetchAuthMethods().then((methods) => {
      if (!alive) return;
      setProviders(methods.providers);
      setTelegramEnabled(methods.telegramEnabled);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!telegramUrl) {
      setTelegramQr('');
      return;
    }
    let alive = true;
    QRCode.toDataURL(telegramUrl, {
      margin: 1,
      width: 320,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f131b', light: '#ffffff' },
    })
      .then((url) => {
        if (alive) setTelegramQr(url);
      })
      .catch(() => {
        if (alive) setTelegramQr('');
      });
    return () => {
      alive = false;
    };
  }, [telegramUrl]);

  useEffect(() => {
    if (!telegramToken || !telegramOpen) return;
    let alive = true;
    let timer = 0;
    const tick = async () => {
      try {
        const res = await api.telegramLoginStatus(telegramToken);
        if (!alive) return;
        if (res.status === 'confirmed' && res.token && res.user) {
          setToken(res.token);
          const user = res.user;
          setTelegramOpen(false);
          setTelegramToken('');
          setTelegramUrl('');
          setTelegramQr('');
          if (onTelegramLogin) onTelegramLogin(user);
          else window.location.reload();
          return;
        }
        if (res.status === 'expired') {
          setTelegramError('Время ожидания истекло. Попробуй ещё раз.');
          setTelegramOpen(false);
          setTelegramToken('');
          return;
        }
      } catch {
        /* временная ошибка сети — продолжаем опрос */
      }
      if (alive) timer = window.setTimeout(tick, 2000);
    };
    timer = window.setTimeout(tick, 1200);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [telegramOpen, telegramToken, onTelegramLogin]);

  const startTelegram = async () => {
    setTelegramBusy(true);
    setTelegramError(null);
    try {
      const res = await api.telegramLoginStart(invite);
      setTelegramUrl(res.url);
      setTelegramToken(res.token);
      setTelegramOpen(true);
    } catch (err) {
      const code = (err as { message?: string }).message ?? '';
      setTelegramError(
        code === 'telegram_not_configured'
          ? 'Вход через Telegram пока не настроен.'
          : 'Не удалось начать вход через Telegram. Попробуй ещё раз.'
      );
    } finally {
      setTelegramBusy(false);
    }
  };

  const cancelTelegram = () => {
    setTelegramOpen(false);
    setTelegramToken('');
    setTelegramUrl('');
    setTelegramQr('');
    setTelegramError(null);
  };

  const showTelegram = telegramEnabled && mode === 'login';

  if (!telegramOpen && providers.length === 0 && !showTelegram) return null;

  if (telegramOpen) {
    return (
      <div className="auth-oauth">
        <div className="auth-telegram-panel">
          <div className="auth-telegram-title">Вход через Telegram</div>
          {telegramQr && (
            <img
              className="auth-telegram-qr"
              src={telegramQr}
              alt="QR-код для входа через Telegram"
              width={160}
              height={160}
            />
          )}
          <div className="auth-telegram-hint">
            Отсканируй QR-код в Telegram или открой бота и нажми
            «Открыть СмитРан».
          </div>
          {telegramError && (
            <div className="login-error" role="alert">
              {telegramError}
            </div>
          )}
          {telegramUrl && (
            <a
              className="auth-oauth-btn auth-oauth-telegram"
              href={telegramUrl}
              target="_blank"
              rel="noreferrer"
            >
              <span className="auth-oauth-mark" aria-hidden="true">
                <AppIcon name="send" size={18} />
              </span>
              <span>Открыть Telegram</span>
            </a>
          )}
          <div className="auth-telegram-wait" role="status">
            Ожидаем подтверждение…
          </div>
          <button
            type="button"
            className="auth-secondary-btn"
            onClick={cancelTelegram}
          >
            Отмена
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-oauth">
      <div className="auth-divider" aria-hidden="true">
        <span>или</span>
      </div>
      {providers.map((provider) => (
        <button
          key={provider.id}
          type="button"
          className={`auth-oauth-btn auth-oauth-${provider.id}`}
          onClick={() => {
            window.location.href = oauthStartUrl(provider.id, {
              invite,
              redirect,
              mode,
            });
          }}
        >
          <span className="auth-oauth-mark" aria-hidden="true">
            {provider.id === 'yandex'
              ? 'Я'
              : provider.id === 'vk'
                ? 'VK'
                : provider.label.slice(0, 1)}
          </span>
          <span>
            {mode === 'link' ? 'Привязать' : 'Войти через'} {provider.label}
          </span>
        </button>
      ))}
      {showTelegram && (
        <button
          type="button"
          className="auth-oauth-btn auth-oauth-telegram"
          disabled={telegramBusy}
          onClick={() => void startTelegram()}
        >
          <span className="auth-oauth-mark" aria-hidden="true">
            <AppIcon name="send" size={18} />
          </span>
          <span>
            {telegramBusy ? 'Открываем Telegram…' : 'Войти через Telegram'}
          </span>
        </button>
      )}
      {telegramError && (
        <div className="login-error" role="alert">
          {telegramError}
        </div>
      )}
    </div>
  );
}
