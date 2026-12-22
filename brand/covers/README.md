# Система обложек СмитРан

Единый набор фирменных обложек для статей, терминов, событий, личностей и
новостей. Каждая тема получает две палитры (тёмную и светлую) и, если это
статья/пост, два формата — горизонтальный 1200×630 и вертикальный 1080×1350.

## Из чего состоит

| Файл | Назначение |
|---|---|
| `brand/covers/covers.json` | Манифест тем: `slug`, `kind`, `kicker`, `title`, `subtitle`, `art`, `tall`, `themes`, для серий — `no` |
| `scripts/covers/art.mjs` | Библиотека из 68 фирменных рисунков (`art()`), их описания и ключевые слова для автоподбора (`ART_KEYWORDS`, `suggestArt()`) |
| `scripts/covers/palettes.mjs` | Две палитры: тёмная и светлая |
| `scripts/covers/svg.mjs` | SVG-шаблоны широкой и вертикальной обложки, автоподбор размера шрифта и перенос заголовка |
| `scripts/social-covers.mjs` | Генератор PNG по манифесту (Chrome headless) |
| `scripts/covers.mjs` | CLI: `list`, `arts`, `add` — добавить тему и сразу собрать обложки |
| `scripts/covers-index.mjs` | Индекс `brand/covers/index.json` для галереи и навыка `smithrun-covers` |
| `brand/covers/gallery.html` | Галерея пар «светлая + тёмная» с фильтрами |

## Быстрый старт: новая тема

```sh
cd ~/Документы/GitHub/smithrun

# посмотреть доступные рисунки и ключевые слова
node scripts/covers.mjs arts

# добавить тему: рисунок подберётся по смыслу, создадутся обе темы и форматы,
# обновится индекс галереи
node scripts/covers.mjs add \
  --title "Как бегать в жару" \
  --subtitle "Питьё, темп и признаки перегрева" \
  --kind article
```

Если нужен конкретный рисунок — добавьте `--art pulse`. Если тема —
термин, укажите `--kind term` (вертикальная версия не создаётся, только
широкая). Для серии с нумерацией — `--kind series` (номер добавится
автоматически). Проверить без записи: `--dry-run`.

Старые обложки и ручные правки манифеста пересобираются так:

```sh
node scripts/social-covers.mjs                 # все темы, обе палитры
node scripts/social-covers.mjs puls-v-bege     # одна тема
node scripts/social-covers.mjs --light         # только светлая тема
node scripts/social-covers.mjs --wide --dark   # только wide в тёмной теме
```

## Куда сохраняются файлы

- тёмная тема: `public/images/social/<slug>-wide.png` и `<slug>-tall.png`
- светлая тема: `public/images/social/light/<slug>-wide.png` и `-tall.png`
- любая дополнительная палитра `<name>`: `public/images/social/<name>/...`

## Другая цветовая гамма

Все шаблоны, рисунки и тексты хранятся отдельно от цветов, поэтому новая
гамма делается без перерисовки обложек:

1. Добавьте палитру в `scripts/covers/palettes.mjs` (например, `mint` или
   `sand`) — скопируйте блок `dark` и поменяйте цвета `bg`, `gold`, `text`,
   `line`, `card`.
2. Пересоберите обложки в новой гамме:
   ```sh
   node scripts/social-covers.mjs --theme mint            # все темы
   node scripts/social-covers.mjs puls-v-bege --theme mint
   ```
   Файлы появятся в `public/images/social/mint/`. Можно перечислить
   несколько палитр: `--theme dark,light,mint`.
3. `node scripts/covers-index.mjs` добавит новые файлы в индекс галереи
   (дополнительные поля `wideMint` / `tallMint`). Старые `--dark` и
   `--light` продолжают работать как псевдонимы.

Тексты и заголовки темы лежат в `brand/covers/covers.json`, графика — в
`scripts/covers/art.mjs`, сетка и шрифты — в `scripts/covers/svg.mjs`.

## После генерации

1. Обновите индекс галереи: `node scripts/covers-index.mjs`
   (подтянет названия из API `/knowledge`, если он доступен).
2. Пропишите `knowledge_entries.cover_url` =
   `https://smthrun.ru/images/social/<slug>-wide.png`.
3. Для постов в Telegram / MAX / VK прикрепите вертикальную обложку в
   `publications.attachments`:
   `[{"type":"image","payload":{"url":"https://smthrun.ru/images/social/<slug>-tall.png"}}]`.
4. Для светлой темы позже меняется только путь на
   `https://smthrun.ru/images/social/light/<slug>-...png` — обложки уже готовы.

## Правила

- Обе палитры обязательны с первого дня публикации.
- У каждой темы свой рисунок; не ставьте одинаковую графику на соседние
  обложки. Если подходящего рисунка нет — добавьте новый `case` в
  `scripts/covers/art.mjs` и ключевые слова в `ART_KEYWORDS`.
- Не используйте случайные картинки, скриншоты и квадратные кропы.
- Посмотреть все обложки: навык `smithrun-covers` («покажи обложки»,
  «покажи светлые обложки», «покажи обложку пульса») или
  `brand/covers/gallery.html` через локальный сервер.
