// src/pages/LoginPage.tsx

import { useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { Password } from 'primereact/password';

import { api, setToken, type User } from '../api';
import AppIcon from '../components/AppIcon';

interface Props {
  brand: string;
  onLogin: (user: User) => void;
}

export default function LoginPage({ brand, onLogin }: Props) {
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
      onLogin(res.user);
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
    <div className="app-center">
      <form
        className="login-card"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="login-brand">
          <AppIcon name="menu_book" size={26} />
          <span>{brand}</span>
        </div>
        <div className="login-sub">живой журнал</div>

        <InputText
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          placeholder="email или логин"
          autoComplete="username"
          className="w-full"
        />

        <Password
          value={password}
          onChange={(e) => setPassword(e.target.value)}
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
    </div>
  );
}
