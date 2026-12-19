// src/components/OAuthButtons.tsx
//
// Кнопки входа через настроенные на сервере OAuth-провайдеры.
// Показываются только те, для которых в API заданы ключи.

import { useEffect, useState } from 'react';

import {
  fetchAuthProviders,
  oauthStartUrl,
  type AuthProviderInfo,
} from '../lib/authProviders';

export default function OAuthButtons({
  invite,
  redirect,
  mode = 'login',
}: {
  invite?: string;
  redirect?: string;
  mode?: 'login' | 'link';
}) {
  const [providers, setProviders] = useState<AuthProviderInfo[]>([]);

  useEffect(() => {
    let alive = true;
    void fetchAuthProviders().then((items) => {
      if (alive) setProviders(items);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (providers.length === 0) return null;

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
    </div>
  );
}
