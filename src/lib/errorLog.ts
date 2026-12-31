// src/lib/errorLog.ts
//
// Отправка ошибок клиента владельцу: JS-исключения и сбои API.
// Не использует api.request(), чтобы не зациклиться на собственной ошибке.

import { API_BASE } from '../config';

const TOKEN_KEY = 'smithrun_token';
const DEDUPE_MS = 30_000;
const recent = new Map<string, number>();

export interface ClientErrorReport {
  message: string;
  stack?: string | null;
  context?: string | null;
  status?: number | null;
  method?: string | null;
  path?: string | null;
}

function safeToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function currentUrl(): string {
  try {
    const raw = `${window.location.origin}${window.location.pathname}${window.location.hash}`;
    const cut = raw.indexOf('?');
    return (cut >= 0 ? raw.slice(0, cut) : raw).slice(0, 500);
  } catch {
    return '';
  }
}

export function reportClientError(input: ClientErrorReport): void {
  try {
    const message = String(input.message || 'Unknown error').slice(0, 1000);
    const rawPath = input.path ? String(input.path) : '';
    const path = rawPath.split('?')[0].slice(0, 300);
    const key = `${input.context ?? ''}|${input.method ?? ''}|${path}|${
      input.status ?? ''
    }|${message}`;
    const now = Date.now();
    const last = recent.get(key);
    if (last != null && now - last < DEDUPE_MS) return;
    recent.set(key, now);
    if (recent.size > 100) {
      for (const [itemKey, stamp] of recent) {
        if (now - stamp > DEDUPE_MS) recent.delete(itemKey);
      }
    }
    const token = safeToken();
    const body = JSON.stringify({
      message,
      stack: input.stack ? String(input.stack).slice(0, 6000) : null,
      context: input.context ?? null,
      url: currentUrl(),
      status: input.status ?? null,
      method: input.method ?? null,
      path: path || null,
    });
    void fetch(`${API_BASE}/funnel/client-error`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* журналирование ошибок не должно ломать приложение */
  }
}
