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

function ProviderIcon({ id }: { id: string }) {
  if (id === 'yandex') {
    return (
      <svg viewBox="0 0 24 24" className="auth-icon-svg" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#fc3f1d" />
        <text
          x="12"
          y="17.1"
          textAnchor="middle"
          fontFamily="Arial, sans-serif"
          fontSize="14.5"
          fontWeight="700"
          fill="#ffffff"
        >
          Я
        </text>
      </svg>
    );
  }
  if (id === 'vk') {
    return (
      <svg viewBox="0 0 24 24" className="auth-icon-svg" aria-hidden="true">
        <path
          fill="#0077ff"
          d="m9.489.004.729-.003h3.564l.73.003.914.01.433.007.418.011.403.014.388.016.374.021.36.025.345.03.333.033c1.74.196 2.933.616 3.833 1.516.9.9 1.32 2.092 1.516 3.833l.034.333.029.346.025.36.02.373.025.588.012.41.013.644.009.915.004.98-.001 3.313-.003.73-.01.914-.007.433-.011.418-.014.403-.016.388-.021.374-.025.36-.03.345-.033.333c-.196 1.74-.616 2.933-1.516 3.833-.9.9-2.092 1.32-3.833 1.516l-.333.034-.346.029-.36.025-.373.02-.588.025-.41.012-.644.013-.915.009-.98.004-3.313-.001-.73-.003-.914-.01-.433-.007-.418-.011-.403-.014-.388-.016-.374-.021-.36-.025-.345-.03-.333-.033c-1.74-.196-2.933-.616-3.833-1.516-.9-.9-1.32-2.092-1.516-3.833l-.034-.333-.029-.346-.025-.36-.02-.373-.025-.588-.012-.41-.013-.644-.009-.915-.004-.98.001-3.313.003-.73.01-.914.007-.433.011-.418.014-.403.016-.388.021-.374.025-.36.03-.345.033-.333c.196-1.74.616-2.933 1.516-3.833.9-.9 2.092-1.32 3.833-1.516l.333-.034.346-.029.36-.025.373-.02.588-.025.41-.012.644-.013.915-.009ZM6.79 7.3H4.05c.13 6.24 3.25 9.99 8.72 9.99h.31v-3.57c2.01.2 3.53 1.67 4.14 3.57h2.84c-.78-2.84-2.83-4.41-4.11-5.01 1.28-.74 3.08-2.54 3.51-4.98h-2.58c-.56 1.98-2.22 3.78-3.8 3.95V7.3H10.5v6.92c-1.6-.4-3.62-2.34-3.71-6.92Z"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="auth-icon-svg" aria-hidden="true">
      <path
        fill="#229ed9"
        d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"
      />
    </svg>
  );
}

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
                <ProviderIcon id="telegram" />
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
        <span>или войти через</span>
      </div>
      <div className="auth-oauth-row" role="group" aria-label="Вход через сервисы">
        {providers.map((provider) => (
          <button
            key={provider.id}
            type="button"
            className={`auth-icon-btn auth-icon-${provider.id}`}
            title={`${mode === 'link' ? 'Привязать' : 'Войти через'} ${provider.label}`}
            aria-label={`${mode === 'link' ? 'Привязать' : 'Войти через'} ${provider.label}`}
            onClick={() => {
              window.location.href = oauthStartUrl(provider.id, {
                invite,
                redirect,
                mode,
              });
            }}
          >
            <ProviderIcon id={provider.id} />
          </button>
        ))}
        {showTelegram && (
          <button
            type="button"
            className="auth-icon-btn auth-icon-telegram"
            title="Войти через Telegram"
            aria-label="Войти через Telegram"
            disabled={telegramBusy}
            onClick={() => void startTelegram()}
          >
            <ProviderIcon id="telegram" />
          </button>
        )}
      </div>
      {telegramError && (
        <div className="login-error" role="alert">
          {telegramError}
        </div>
      )}
    </div>
  );
}
