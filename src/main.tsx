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

import App from './App';
import { isVkMiniApp } from './lib/miniApp';

const isMaxMiniApp =
  /(?:^|[#&])(?:WebAppData|WebAppPlatform)=/.test(window.location.hash) ||
  Boolean((window as any).WebApp?.initData);

// Заголовок Mini App в Telegram/MAX — короткий бренд без SEO-хвоста.
if (
  /tgWebApp/i.test(window.location.hash + window.location.search) ||
  Boolean((window as any).TelegramWebviewProxy) ||
  isMaxMiniApp
) {
  document.title = 'smthrun';
}

// PWA: service worker только в продакшене, чтобы не кэшировать dev-сборку.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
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

// VK Mini App: инициализируем VK Bridge до загрузки основных ресурсов.
if (isVkMiniApp()) {
  document.title = 'smthrun';
  void import('@vkontakte/vk-bridge')
    .then(({ default: bridge }) => {
      try {
        void bridge.send('VKWebAppInit', {});
      } catch {
        /* не критично */
      }
    })
    .catch(() => undefined);
}
