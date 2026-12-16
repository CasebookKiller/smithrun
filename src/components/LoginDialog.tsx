// src/components/LoginDialog.tsx

import { useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { Password } from 'primereact/password';

import { api, setToken, type User } from '../api';
import AppIcon from './AppIcon';
import BrandLogo from './BrandLogo';

export default function LoginDialog({
  visible,
  brand,
  onHide,
  onLogin,
}: {
  visible: boolean;
  brand: string;
  onHide: () => void;
  onLogin: (user: User) => void;
}) {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Забыли пароль: просим логин и отправляем ссылку.
  const [forgot, setForgot] = useState(false);
  const [forgotLogin, setForgotLogin] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

  const submit = async () => {
    if (!login.trim() || !password) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.login(login.trim(), password);
      setToken(res.token);
      setLogin('');
      setPassword('');
      onLogin(res.user);
      onHide();
    } catch (err) {
      const message = (err as Error).message;
      setError(
        message === 'invalid_credentials'
          ? 'Неверный логин или пароль'
          : 'Не удалось войти. Попробуй ещё раз.'
      );
    } finally {
      setBusy(false);
    }
  };

  const sendReset = async () => {
    if (!forgotLogin.trim()) return;
    setForgotBusy(true);
    try {
      await api.requestPasswordReset(forgotLogin.trim());
      setForgotSent(true);
    } catch {
      setForgotSent(true); // не раскрываем, есть ли аккаунт
    } finally {
      setForgotBusy(false);
    }
  };

  const close = () => {
    setForgot(false);
    setForgotSent(false);
    setForgotLogin('');
    setError(null);
    onHide();
  };

  return (
    <Dialog
      visible={visible}
      onHide={close}
      showHeader={false}
      closable={false}
      className="login-dialog"
      style={{ width: '360px', maxWidth: '92vw' }}
      modal
    >
      <form
        className="login-dialog-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (forgot) void sendReset();
          else void submit();
        }}
      >
        <button
          type="button"
          className="login-dialog-close"
          aria-label="Закрыть"
          onClick={close}
        >
          <AppIcon name="close" size={20} />
        </button>
        <div className="login-brand">
          <BrandLogo label={brand} />
        </div>

        {forgot ? (
          <>
            <div className="login-dialog-hint">Сброс пароля</div>
            {forgotSent ? (
              <>
                <div className="login-dialog-note">
                  Если такой аккаунт есть, мы отправили письмо со ссылкой.
                  Проверьте почту — ссылка действует 1 час.
                </div>
                <Button
                  type="button"
                  className="w-full login-submit"
                  onClick={() => {
                    setForgot(false);
                    setForgotSent(false);
                  }}
                >
                  <AppIcon name="arrow_back" size={18} />
                  <span>Назад ко входу</span>
                </Button>
              </>
            ) : (
              <>
                <label className="login-field">
                  <span>Email или логин</span>
                  <InputText
                    value={forgotLogin}
                    onChange={(event) => setForgotLogin(event.target.value)}
                    placeholder="email или логин"
                    autoComplete="username"
                    className="w-full"
                  />
                </label>
                <Button
                  type="submit"
                  className="w-full login-submit"
                  disabled={forgotBusy || !forgotLogin.trim()}
                >
                  <AppIcon name="mail" size={18} />
                  <span>{forgotBusy ? 'Отправляем…' : 'Отправить ссылку'}</span>
                </Button>
                <button
                  type="button"
                  className="login-forgot"
                  onClick={() => setForgot(false)}
                >
                  Назад ко входу
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <div className="login-dialog-hint">Вход в личный кабинет</div>
            <label className="login-field">
              <span>Email или логин</span>
              <InputText
                value={login}
                onChange={(event) => setLogin(event.target.value)}
                placeholder="email или логин"
                autoComplete="username"
                className="w-full"
              />
            </label>
            <label className="login-field">
              <span>Пароль</span>
              <Password
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="пароль"
                feedback={false}
                toggleMask
                className="w-full login-password"
                inputClassName="w-full"
                autoComplete="current-password"
              />
            </label>
            {error && <div className="login-error">{error}</div>}
            <Button
              type="submit"
              className="w-full login-submit"
              disabled={busy || !login.trim() || !password}
            >
              <AppIcon name="login" size={18} />
              <span>{busy ? 'Вход…' : 'Войти'}</span>
            </Button>
            <button
              type="button"
              className="login-forgot"
              onClick={() => {
                setForgotLogin(login);
                setForgot(true);
              }}
            >
              Забыли пароль?
            </button>
          </>
        )}
      </form>
    </Dialog>
  );
}
