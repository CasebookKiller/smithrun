# Заметки проекта smithrun (web)

## Что это

- Публичный репозиторий `CasebookKiller/smithrun`, прод:
  `https://casebookkiller.github.io/smithrun/`.
- React 19, TypeScript, Vite, PrimeReact 10, PrimeFlex 4.
- Иконки — Material Symbols через `src/components/AppIcon.tsx`.
- Маршруты — состояние в `src/App.tsx`: `timeline | account | race | prepare`,
  хэши `#/account`, `#/race`, `#/prepare`.
- Бэкенд — соседний репозиторий `../smithrun-api`; его точка входа —
  `docs/HANDOFF.md` (API, схема БД, деплой, следующие задачи).

## Сборка

```bash
npm run typecheck   # tsc --noEmit
npm run build       # tsc + vite build
```

Деплой — GitHub Actions → Pages после `git push` в `main`.

## Навигация по коду и экономия токенов

Скрипты скопированы из `wetothemoon-electron` (`typescript5` → `typescript`),
лежат в `scripts/mjs/`:

```bash
npm run dep -- reverse src/pages/PreparePage.tsx   # кто импортирует
npm run dep -- deps src/pages/PreparePage.tsx      # что импортирует
npm run dep -- affected src/api.ts --depth 2       # радиус правки
npm run dep -- list --filter prepare               # карта файлов
npm run idx -- --filter PreparePage                # file:line символов
npm run slice -- src/pages/PreparePage.tsx --lines 450:520
npm run tokens                                     # цена файлов в токенах
```

Крупные файлы читать только через `idx` + `slice`, не целиком:
`PreparePage.tsx` ~11k токенов, `RacePage.tsx` ~9k, `styles.css` ~6k.

## Процесс

1. Правки → `npm run build` (включает `tsc --noEmit`).
2. Коммит только в этом репозитории; API коммитится отдельно.
3. **Пользователь** выполняет `git push` — Pages деплоится сам.
4. Агент проверяет результат сам: GitHub Actions API + бандл на Pages.
5. Полные успешные логи не пересылать: достаточно «ок» или кода ошибки.
   При ошибке — последние 20–30 строк, не весь лог.

## Правила

- UI и комментарии — по-русски.
- Не трогать чужие репозитории и `cbk-server`.
- Секреты — только в `.env` на сервере, в чат не выводить.
- Не делать массовых перезаписей данных и не пушить за пользователя.


## Лендинг и публичные страницы

Согласованные правила по главной, hero-анимации, карусели, футеру, мобильной
оптимизации и свитчерам владельца — в `docs/LANDING.md`. Перед правками
лендинга читать его и не пересогласовывать заново.
