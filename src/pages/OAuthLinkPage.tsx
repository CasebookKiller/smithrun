// src/pages/OAuthLinkPage.tsx
//
// Одноразовая ссылка из письма: #/oauth-link?token=…
// Подтверждает привязку внешнего входа к существующему аккаунту и входит в него.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type User } from '../api';
import AppIcon from '../components/AppIcon';
import AuthShell from '../components/AuthShell';
import { useSeo } from '../lib/seo';

function tokenFromHash(): string {
  if (typeof window === 'undefined') return '';
  const match = window.location.hash.match(/[?&]token=([^&#]+)/);
  return match?.[1] ? decodeURIComponent(match[1]) : '';
}

export default function OAuthLinkPage({
  brand,
  onDone,
  onCancel,
}: {
  brand: string;
  onDone: (input: { token: string; user: User; provider: string }) => void;
  onCancel: () => void;
}) {
  const token = useMemo(tokenFromHash, []);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useSeo({
    title: `Подтверждение входа — ${brand}`,
    description: 'Подтверждение привязки внешнего входа к аккаунту.',
    path: '/#/oauth-link',
    type: 'website',
  });

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!token) {
      setChecking(false);
      setError('В ссылке нет токена подтверждения.');
      return;
    }
    api
      .oauthLinkConfirm(token)
      .then((res) => {
        onDone({
          token: res.token,
          user: res.user,
          provider: res.provider,
        });
      })
      .catch((err) => {
        const code = (err as { message?: string }).message ?? '';
        setChecking(false);
        setError(
          code === 'link_token_invalid'
            ? 'Ссылка подтверждения устарела или уже использована. Войди через Яндекс ID ещё раз — придёт новое письмо.'
            : code === 'oauth_linked_elsewhere'
              ? 'Этот внешний аккаунт уже привязан к другому пользователю.'
              : 'Не удалось подтвердить привязку. Попробуй ещё раз.'
        );
      });
  }, [onDone, token]);

  return (
    <div className="auth-page">
      <AuthShell
        brand={brand}
        title={checking ? 'Подтверждаем вход' : 'Не удалось подтвердить'}
        subtitle="Привязка внешнего входа"
      >
        {checking ? (
          <p className="reset-text">Проверяем ссылку из письма…</p>
        ) : (
          <>
            <div className="login-error" role="alert">
              {error}
            </div>
            <Button className="w-full login-submit" onClick={onCancel}>
              <AppIcon name="home" size={18} />
              <span>На главную</span>
            </Button>
          </>
        )}
      </AuthShell>
    </div>
  );
}
