# Стили СмитРан: единая система

Цель — не плодить новые цвета, радиусы и кнопки по экранам, а использовать
один набор токенов и примитивов.

## Файлы

- `src/styles/tokens.css` — дизайн-токены (`--sr-*`): цвета, поверхности,
  границы, текст, золото, статусы, радиусы, отступы, тени, фокус.
- `src/styles/ui.css` — общие примитивы (`.ui-*`) и перевод существующих
  общих классов на токены. Подключается после `styles.css`.
- `src/styles.css` — исторические стили экранов; постепенно заменяются
  токенами и примитивами, без изменения логики.

Порядок импорта в `src/main.tsx`:
`tokens.css` → `styles.css` → `ui.css`.

## Токены

Основные группы:

- поверхности: `--sr-bg`, `--sr-bg-deep`, `--sr-surface`, `--sr-surface-soft`;
- границы: `--sr-border`, `--sr-border-strong`, `--sr-border-gold`;
- текст: `--sr-text`, `--sr-text-strong`, `--sr-text-muted`, `--sr-text-dim`;
- золото: `--sr-gold`, `--sr-gold-soft`, `--sr-gold-hover`, `--sr-gold-bg`,
  `--sr-gold-bg-strong`, `--sr-border-gold`;
- статусы: `--sr-success`, `--sr-danger`, `--sr-info` и их `*-bg`/`*-border`;
- форма: `--sr-radius-sm|md|lg|xl|pill`, `--sr-space-1..6`,
  `--sr-control-h: 44px`, `--sr-shadow-card`, `--sr-shadow-modal`,
  `--sr-focus-ring`.

Правило: новые стили пишем только через `var(--sr-*)`, hex-кодам в новых
правилах не место.

## Примитивы

- `.ui-card` — карточка-поверхность.
- `.ui-panel`, `.ui-panel-head`, `.ui-panel-body` — сворачиваемая/статичная
  панель.
- `.ui-chip` + `.is-active` — чипы-переключатели.
- `.ui-btn` + модификаторы `--primary`, `--secondary`, `--ghost`, `--danger`,
  `--block` — кнопки вне PrimeReact.
- `.ui-notice` + `--success`, `--error`, `--info` — уведомления.
- `.ui-field`, `.ui-hint` — подпись и подсказка поля.

## Что уже переведено

- авторизация (`AuthShell`, вход, регистрация, сброс пароля, OAuth-кнопки);
- общие поверхности: `.account-card`, `.dash-card`, `.prep-panel`,
  `.prep-summary`, `.tariff-card`, `.landing-feature`, `.landing-article`,
  `.knowledge-card`, `.owner-tile`;
- чипы: `.prep-chip`, `.race-type-chip`, `.prep-tab`, `.ask-chip`;
- публичные страницы: лендинг, знания, тарифы/оферта/реквизиты, документация
  разработчиков (фон, шапка, ссылки, карточки, CTA, поиск, таблицы, чипы
  `legal-tab`, футер);
- Аккаунт и кабинет владельца: карточки, сворачиваемые блоки, уведомления,
  ошибки, чипы `owner-tab`, плитки.

## Дальше по плану

1. Переводить экраны по одному: публичные страницы ✅ → Аккаунт ✅ →
   Анализ и Тренировки → диалоги.
2. Заменять локальные `.xxx-btn`/`.xxx-card` на `.ui-btn`/`.ui-card`/`.ui-chip`
   при правках соответствующих экранов.
3. Проверять axe-core и визуал на 375/768/1280 после каждого крупного шага.
