// src/components/LoginDialog.tsx

import { useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { Password } from 'primereact/password';

import { api, setToken, type User } from '../api';
import AppIcon from './AppIcon';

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

  return (
    <Dialog
      visible={visible}
      onHide={onHide}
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
          void submit();
        }}
      >
        <button
          type="button"
          className="login-dialog-close"
          aria-label="Закрыть"
          onClick={onHide}
        >
          <AppIcon name="close" size={20} />
        </button>
        <div className="login-brand">
          <AppIcon name="directions_run" size={24} />
          <span>{brand}</span>
        </div>
        <div className="login-dialog-hint">Вход в личный кабинет</div>
        <InputText
          value={login}
          onChange={(event) => setLogin(event.target.value)}
          placeholder="email или логин"
          autoComplete="username"
          className="w-full"
        />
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
        {error && <div className="login-error">{error}</div>}
        <Button
          type="submit"
          className="w-full login-submit"
          disabled={busy || !login.trim() || !password}
        >
          <AppIcon name="login" size={18} />
          <span>{busy ? 'Вход…' : 'Войти'}</span>
        </Button>
      </form>
    </Dialog>
  );
}
