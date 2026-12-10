# smth.run — web

Фронтенд живого журнала: **React 19 + TypeScript + Vite + PrimeReact**.
Статика на GitHub Pages, данные — через API `smithrun-api`.

Адрес: `https://casebookkiller.github.io/smithrun/`

## Локально

```bash
npm ci
npm run dev          # http://localhost:5173
```

API берётся из `public/config.js` (меняется без пересборки):

```js
window.__SMTH_CONFIG__ = { apiBase: 'https://192-144-14-181.sslip.io' };
```

Для локальной разработки можно указать `http://127.0.0.1:8100`.

## Сборка

```bash
npm run build        # dist/, base=/smithrun/
npm run preview
```

## Деплой

Push в `main` → GitHub Actions собирает и публикует Pages
(`.github/workflows/pages.yml`). Pages включён с типом «GitHub Actions».

Основной адрес — `smthrun.ru` (cloud.ru VPS, Caddy). **GitHub Pages
остаётся зеркалом и резервом**: если основной сайт недоступен, вход
через Pages продолжает работать. В будущем Pages можно превратить
в админ-панель владельца — решение отложено, сейчас не делаем.

## Что уже есть

- вход по email/логину и паролю (токен в localStorage, запросы с `Authorization: Bearer`);
- лента записей с курсорной подгрузкой;
- фильтр по тегу;
- создание/правка записи (заголовок, текст, вид, настроение, энергия, теги, дата);
- мягкое удаление.

## Дальше

- офлайн-очередь и PWA;
- Telegram/VK/MAX mini apps (initData → сессия);
- связка с тренировками (refs на пробежку).
