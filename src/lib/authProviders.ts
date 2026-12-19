// src/lib/authProviders.ts

import { api } from '../api';
import { API_BASE } from '../config';

export interface AuthProviderInfo {
  id: string;
  label: string;
  icon: string;
}

let cached: Promise<AuthProviderInfo[]> | null = null;

export function fetchAuthProviders(force = false): Promise<AuthProviderInfo[]> {
  if (!cached || force) {
    cached = api
      .authProviders()
      .then((res) => res.providers)
      .catch(() => {
        cached = null;
        return [];
      });
  }
  return cached;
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
