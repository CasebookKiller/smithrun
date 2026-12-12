// src/pages/ResetPage.tsx
//
// Публичная страница сброса пароля: #/reset?token=…
// Токен одноразовый, живёт час. После смены пароля — предложение войти.

import { useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Password } from 'primereact/password';

import { api } from '../api';
import AppIcon from '../components/AppIcon';
import BrandLogo from '../components/BrandLogo';
import { useSeo } from '../lib/seo';

interface Props {
  brand: string;
  onDone: () => void;
}

function tokenFromLocation(): string {
  if (typeof window === 'undefined') return '';
  const base = window.location.hash
    ? window.location.hash
    : window.location.search;
  const match = base.match(/[?#&]token=([^&]+)/);
  return match?.[1] ? decodeURIComponent(match[1]) : '';
}

export default function ResetPage({ brand, onDone }: Props) {
  const token = useMemo(tokenFromLocation, []);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useSeo({
    title: `Сброс пароля — ${brand}`,
    description: 'Задайте новый пароль для аккаунта.',
    path: '/#/reset',
    type: 'website',
  });

  const submit = async () => {
    if (password.length < 8) {
      setError('Пароль должен быть не короче 8 символов');
      return;
    }
    if (password !== repeat) {
      setError('Пароли не совпадают');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.resetPassword(token, password);
      setDone(true);
    } catch {
      setError('Ссылка недействительна или устарела. Запросите новую.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="reset-page">
      <div className="reset-card">
        <div className="login-brand">
          <BrandLogo label={brand} />
        </div>

        {!token ? (
          <>
            <h1 className="reset-title">Ссылка неполная</h1>
            <p className="reset-text">
              В ссылке нет токена. Запросите сброс пароля заново на странице входа.
            </p>
            <Button className="w-full login-submit" onClick={onDone}>
              <AppIcon name="home" size={18} />
              <span>На главную</span>
            </Button>
          </>
        ) : done ? (
          <>
            <h1 className="reset-title">Пароль изменён</h1>
            <p className="reset-text">
              Теперь войдите с новым паролем. Остальные сессии закрыты.
            </p>
            <Button className="w-full login-submit" onClick={onDone}>
              <AppIcon name="login" size={18} />
              <span>Войти</span>
            </Button>
          </>
        ) : (
          <>
            <h1 className="reset-title">Новый пароль</h1>
            <p className="reset-text">Минимум 8 символов.</p>
            <form
              className="reset-form"
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <Password
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="новый пароль"
                feedback={false}
                toggleMask
                className="w-full login-password"
                inputClassName="w-full"
                autoComplete="new-password"
              />
              <Password
                value={repeat}
                onChange={(event) => setRepeat(event.target.value)}
                placeholder="повторите пароль"
                feedback={false}
                toggleMask
                className="w-full login-password"
                inputClassName="w-full"
                autoComplete="new-password"
              />
              {error && <div className="login-error">{error}</div>}
              <Button
                type="submit"
                className="w-full login-submit"
                disabled={busy || !password || !repeat}
              >
                <AppIcon name="lock_reset" size={18} />
                <span>{busy ? 'Сохраняем…' : 'Сохранить пароль'}</span>
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
