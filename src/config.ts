// src/config.ts

type RuntimeConfig = { apiBase?: string };

declare global {
  interface Window {
    __SMTH_CONFIG__?: RuntimeConfig;
  }
}

const raw = window.__SMTH_CONFIG__?.apiBase ?? 'http://127.0.0.1:8100';

export const API_BASE = raw.replace(/\/+$/, '');
