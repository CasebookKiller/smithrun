// src/main.tsx

import React from 'react';
import { createRoot } from 'react-dom/client';

import 'primereact/resources/themes/lara-dark-amber/theme.css';
import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';
import 'primeflex/primeflex.css';
import 'katex/dist/katex.min.css';
import './styles/tokens.css';
import './styles.css';
import './styles/ui.css';
import './styles/public-profile.css';

import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { reportClientError } from './lib/errorLog';
import { isMaxMiniApp as detectMaxMiniApp, isVkMiniApp } from './lib/miniApp';

window.addEventListener('error', (event) => {
  reportClientError({
    message: event.message || 'Uncaught error',
    stack: event.error?.stack ?? null,
    context: 'window.error',
  });
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  const message =
    reason instanceof Error
      ? reason.message
      : typeof reason === 'string'
        ? reason
        : 'Unhandled rejection';
  reportClientError({
    message,
    stack: reason instanceof Error ? reason.stack ?? null : null,
    context: 'unhandledrejection',
  });
});

const isMaxMiniApp = detectMaxMiniApp();

// Заголовок Mini App в Telegram/MAX — короткий бренд без SEO-хвоста.
if (
  /tgWebApp/i.test(window.location.hash + window.location.search) ||
  Boolean((window as any).TelegramWebviewProxy) ||
  isMaxMiniApp
) {
  document.title = 'smthrun';
}

// MAX Mini App: класс сразу, до первого рендера, чтобы не было скачка
// из-за safe-area и можно было переопределить отступы в CSS.
if (isMaxMiniApp) {
  document.documentElement.classList.add('max-miniapp');
}

// PWA: service worker только в продакшене, чтобы не кэшировать dev-сборку.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);


// Telegram SDK грузим только внутри Mini App: вне Telegram скрипт
// бесполезен и даёт ошибку MIME при блокировке telegram.org.
if (
  /tgWebApp/i.test(window.location.hash + window.location.search) ||
  Boolean((window as any).TelegramWebviewProxy)
) {
  const script = document.createElement('script');
  script.src = 'https://telegram.org/js/telegram-web-app.js';
  script.async = true;
  document.head.appendChild(script);
}

// MAX Bridge грузим только при запуске внутри MAX Mini App.
if (isMaxMiniApp) {
  const script = document.createElement('script');
  script.src = 'https://st.max.ru/js/max-web-app.js';
  script.async = true;
  document.head.appendChild(script);
}

// VK Mini App: инициализируем VK Bridge и пробрасываем отступы VK
// (нативный крестик/статус-бар сверху и системная зона снизу) в CSS-переменные.
if (isVkMiniApp()) {
  document.title = 'smthrun';
  document.documentElement.classList.add('vk-miniapp');
  void import('@vkontakte/vk-bridge')
    .then(({ default: bridge }) => {
      try {
        const setPx = (name: string, value: unknown) => {
          const n = Number(value);
          document.documentElement.style.setProperty(
            name,
            `${Number.isFinite(n) && n > 0 ? Math.round(n) : 0}px`
          );
        };
        const applyConfig = (data: Record<string, unknown>) => {
          const insets = (data.insets ?? null) as
            | { top?: unknown; bottom?: unknown; left?: unknown; right?: unknown }
            | null;
          // На Android/iOS VK присылает app; на вебе его нет.
          const nativeApp =
            typeof data.app === 'string' && data.app.length > 0;
          document.documentElement.classList.toggle(
            'vk-miniapp-native',
            nativeApp
          );
          let top = Number(insets?.top ?? 0);
          // Если клиент прислал нулевой top, оставляем место под нативный
          // верхний бар VK с кнопкой закрытия, чтобы она не перекрывала шапку.
          if (nativeApp && (!Number.isFinite(top) || top <= 0)) top = 60;
          setPx('--vk-inset-top', top);
          setPx('--vk-inset-bottom', insets?.bottom);
          setPx('--vk-inset-left', insets?.left);
          setPx('--vk-inset-right', insets?.right);
          const viewportRaw = data.viewport_height ?? data.avail_height;
          if (viewportRaw != null) {
            const vh = Number(viewportRaw);
            if (Number.isFinite(vh) && vh > 0) {
              document.documentElement.classList.add('vk-miniapp-sized');
              setPx('--vk-viewport-height', vh);
            }
          }
          // Тёмные системные панели под цвет приложения.
          void bridge
            .send('VKWebAppSetViewSettings', {
              status_bar_style: 'dark',
              action_bar_color: '#12161f',
              navigation_bar_color: '#12161f',
            })
            .catch(() => undefined);
        };
        bridge.subscribe((event) => {
          const detail = (event as {
            detail?: { type?: string; data?: Record<string, unknown> };
          })?.detail;
          if (detail?.type === 'VKWebAppUpdateConfig' && detail.data) {
            applyConfig(detail.data);
          }
        });
        void bridge.send('VKWebAppInit', {});
      } catch {
        /* не критично */
      }
    })
    .catch(() => undefined);
}
