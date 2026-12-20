// src/lib/authProviders.ts

import { api } from '../api';
import { API_BASE } from '../config';

export interface AuthProviderInfo {
  id: string;
  label: string;
  icon: string;
}

export interface AuthMethods {
  providers: AuthProviderInfo[];
  telegramEnabled: boolean;
  passwordEnabled: boolean;
}

let cached: Promise<AuthMethods> | null = null;

export function fetchAuthMethods(force = false): Promise<AuthMethods> {
  if (!cached || force) {
    cached = api
      .authProviders()
      .then((res) => ({
        providers: res.providers,
        telegramEnabled: res.telegramEnabled === true,
        passwordEnabled: res.passwordEnabled !== false,
      }))
      .catch(() => {
        cached = null;
        return { providers: [], telegramEnabled: false, passwordEnabled: true };
      });
  }
  return cached;
}

export async function fetchAuthProviders(
  force = false
): Promise<AuthProviderInfo[]> {
  return (await fetchAuthMethods(force)).providers;
}

export function resetAuthProvidersCache(): void {
  cached = null;
}

export function oauthStartUrl(
  providerId: string,
  opts: { invite?: string; redirect?: string; mode?: 'login' | 'link' } = {}
): string {
  const params = new URLSearchParams();
  if (opts.invite) params.set('invite', opts.invite);
  if (opts.redirect) params.set('redirect', opts.redirect);
  if (opts.mode) params.set('mode', opts.mode);
  const query = params.toString();
  return `${API_BASE}/auth/oauth/${encodeURIComponent(providerId)}/start${
    query ? `?${query}` : ''
  }`;
}
