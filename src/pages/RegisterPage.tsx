// src/pages/RegisterPage.tsx
//
// Регистрация по приглашению: токен из ссылки #/register?invite=...
// Пока приложение закрыто, без токена зарегистрироваться нельзя.

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { Password } from 'primereact/password';

import {
  api,
  setToken,
  type InviteInfo,
  type User,
} from '../api';
import AppIcon from '../components/AppIcon';
import AuthShell from '../components/AuthShell';
import OAuthButtons from '../components/OAuthButtons';
import { fetchAuthMethods, type AuthMethods } from '../lib/authProviders';

const ERROR_TEXT: Record<string, string> = {
  invite_required: 'Нужен код приглашения.',
  invite_invalid:
    'Приглашение не действует: истекло, отозвано или уже использовано.',
  invite_login_mismatch:
    'Это приглашение выдано для другого логина — укажи логин из приглашения.',
  invite_email_mismatch:
    'Это приглашение выдано для другого email — укажи email из приглашения.',
  bad_email: 'Проверь email — похоже, там опечатка.',
  bad_username:
    'Логин: 3–32 символа, латиница, цифры, точка, дефис или подчёркивание.',
  bad_password: 'Пароль должен быть не короче 8 символов.',
  email_taken: 'Этот email уже зарегистрирован.',
  username_taken: 'Этот логин занят. Попробуй другой.',
  too_many_attempts: 'Слишком много попыток. Попробуй через 15 минут.',
  register_failed: 'Не удалось создать аккаунт. Попробуй ещё раз.',
  auth_method_disabled: 'Регистрация по логину и паролю временно отключена.',
};

/** Принимает и код, и полную ссылку вида .../register?invite=... */
function parseInvite(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/[?&]invite=([^&#\s]+)/);
  if (match?.[1]) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }
  return trimmed;
}

function messageFor(err: unknown): string {
  const code = (err as { message?: string }).message ?? '';
  return ERROR_TEXT[code] ?? 'Не удалось зарегистрироваться. Попробуй ещё раз.';
}

export default function RegisterPage({
  brand,
  invite,
  onBack,
  onLogin,
  onRegistered,
}: {
  brand: string;
  invite: string;
  onBack: () => void;
  onLogin: () => void;
  onRegistered: (user: User) => void;
}) {
  const [code, setCode] = useState(invite);
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authMethods, setAuthMethods] = useState<AuthMethods | null>(null);

  useEffect(() => {
    let alive = true;
    void fetchAuthMethods().then((methods) => {
      if (alive) setAuthMethods(methods);
    });
    return () => {
      alive = false;
    };
  }, []);

  const passwordEnabled = authMethods?.passwordEnabled !== false;

  useEffect(() => {
    if (!invite) {
      setInfo(null);
      return;
    }
    let alive = true;
    setChecking(true);
    setInviteError(null);
    api
      .inviteInfo(invite)
      .then((res) => {
        if (alive) {
          setInfo(res);
          if (res.login) setUsername((v) => v || (res.login ?? ''));
          if (res.email) setEmail((v) => v || (res.email ?? ''));
        }
      })
      .catch(() => {
        if (alive) {
          setInfo(null);
          setInviteError(ERROR_TEXT.invite_invalid);
        }
      })
      .finally(() => {
        if (alive) setChecking(false);
      });
    return () => {
      alive = false;
    };
  }, [invite]);

  const checkCode = async () => {
    const trimmed = parseInvite(code);
    if (!trimmed) {
      setInviteError('Вставь код или ссылку из приглашения.');
      return;
    }
    setChecking(true);
    setInviteError(null);
    try {
      const res = await api.inviteInfo(trimmed);
      setInfo(res);
      setCode(trimmed);
      if (res.login) setUsername((v) => v || (res.login ?? ''));
      if (res.email) setEmail((v) => v || (res.email ?? ''));
    } catch {
      setInfo(null);
      setInviteError(ERROR_TEXT.invite_invalid);
    } finally {
      setChecking(false);
    }
  };

  const submit = async () => {
    if (!info || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.register({
        invite: parseInvite(code),
        email: email.trim(),
        username: username.trim(),
        password,
        displayName: displayName.trim(),
      });
      setToken(res.token);
      onRegistered(res.user);
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <AuthShell
        brand={brand}
        title="Регистрация по приглашению"
        onBack={onBack}
        footer={
          <div className="auth-footer-row">
            <span>Уже есть аккаунт?</span>
            <button type="button" className="auth-footer-btn" onClick={onLogin}>
              <AppIcon name="login" size={16} />
              <span>Войти</span>
            </button>
          </div>
        }
      >
        <div className="register-body">
          {!info && (
            <>
              <p className="register-text">
                Пока приложение закрыто для всех: нужен код приглашения.
                Вставь его из письма или открой ссылку целиком.
              </p>
              <label className="register-label" htmlFor="register-invite">
                Код приглашения
              </label>
              <InputText
                id="register-invite"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Код или ссылка с invite="
                aria-label="Код приглашения"
                className="w-full"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void checkCode();
                }}
              />
              {inviteError && (
                <div className="register-error">{inviteError}</div>
              )}
              <Button
                onClick={() => void checkCode()}
                disabled={checking || !code.trim()}
              >
                <AppIcon name="check" size={18} />
                <span>{checking ? 'Проверяем…' : 'Проверить код'}</span>
              </Button>
            </>
          )}

          {info && (
            <>
              <div className="register-invite-ok">
                <AppIcon name="verified" size={18} />
                <div>
                  <b>Приглашение действует</b>
                  {(info.eventName || info.place) && (
                    <span>
                      {[info.eventName, info.place]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                  {(info.login || info.email) && (
                    <span>
                      Персональное приглашение:{' '}
                      {[info.login ? `@${info.login}` : null, info.email]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                  {info.remaining != null && (
                    <span>Осталось использований: {info.remaining}</span>
                  )}
                </div>
              </div>

              {passwordEnabled ? (
                <>
              <label className="register-label" htmlFor="register-email">
                Email
              </label>
              <InputText
                id="register-email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email"
                inputMode="email"
                autoComplete="email"
                className="w-full"
              />

              <label className="register-label" htmlFor="register-username">
                Логин
              </label>
              <InputText
                id="register-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="латиница, 3–32 символа"
                aria-label="Логин"
                autoComplete="username"
                className="w-full"
              />

              <label className="register-label" htmlFor="register-name">
                Имя (необязательно)
              </label>
              <InputText
                id="register-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Как обращаться"
                aria-label="Имя"
                autoComplete="name"
                className="w-full"
              />

              <label className="register-label" htmlFor="register-password">
                Пароль
              </label>
              <Password
                inputId="register-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Не короче 8 символов"
                aria-label="Пароль"
                autoComplete="new-password"
                toggleMask
                feedback={false}
                className="w-full"
                inputClassName="w-full"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void submit();
                }}
              />

              {error && <div className="register-error">{error}</div>}

              <Button onClick={() => void submit()} disabled={busy}>
                <AppIcon name="person_add" size={18} />
                <span>{busy ? 'Создаём…' : 'Создать аккаунт'}</span>
              </Button>
                </>
              ) : (
                <div className="register-text">
                  Регистрация по email и паролю временно отключена — используй
                  доступные сервисы ниже.
                </div>
              )}

              <OAuthButtons
                invite={parseInvite(code)}
                redirect="/"
                onTelegramLogin={onRegistered}
              />

              <button
                type="button"
                className="auth-secondary-btn"
                onClick={() => {
                  setInfo(null);
                  setInviteError(null);
                }}
              >
                <AppIcon name="key" size={18} />
                <span>Ввести другой код</span>
              </button>
            </>
          )}
        </div>
      </AuthShell>
    </div>
  );
}
