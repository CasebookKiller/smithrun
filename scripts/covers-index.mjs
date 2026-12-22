// scripts/covers-index.mjs
//
// Собирает индекс обложек для галереи brand/covers/gallery.html и навыка
// smithrun-covers. Сканирует public/images/social (тёмная и светлая темы,
// wide/tall) и подтягивает названия материалов из API /knowledge.
//
// Запуск: node scripts/covers-index.mjs [--api-json path]
// Результат: brand/covers/index.json

import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SOCIAL = path.join(ROOT, 'public/images/social');
const OUT = path.join(ROOT, 'brand/covers/index.json');
const FALLBACK_TITLES = {
  'chto-novogo-v-smithrun': 'Что нового в СмитРан',
};
const API_URL =
  process.env.SMTHRUN_API_URL?.replace(/\/+$/, '') ||
  'https://api.smthrun.ru';

function argValue(name) {
  const idx = process.argv.indexOf(name);
  return idx >= 0 ? process.argv[idx + 1] : null;
}

async function loadTitles() {
  const titles = {};
  try {
    const existing = JSON.parse(await readFile(OUT, 'utf8'));
    for (const item of existing.items ?? []) {
      if (item.slug && item.title) titles[item.slug] = item.title;
    }
  } catch {
    // индекса ещё нет
  }
  try {
    const manifest = JSON.parse(
      await readFile(path.join(ROOT, 'brand/covers/covers.json'), 'utf8')
    );
    for (const item of manifest.items ?? []) {
      if (!item.slug || !item.title) continue;
      titles[item.slug] = Array.isArray(item.title)
        ? item.title.join(' ')
        : String(item.title);
    }
  } catch {
    // манифест может отсутствовать
  }
  try {
    const file = argValue('--api-json');
    const raw = file
      ? await readFile(file, 'utf8')
      : await (await fetch(`${API_URL}/knowledge?limit=200`, {
          signal: AbortSignal.timeout(4_000),
        })).text();
    const data = JSON.parse(raw);
    for (const item of data.items ?? []) {
      const m = String(item.cover_url ?? '').match(
        /images\/social\/(?:light\/)?([a-z0-9-]+)-wide\.png/
      );
      if (m && item.title) titles[m[1]] = item.title;
    }
  } catch (err) {
    console.warn('covers-index: не удалось получить названия из API:', err.message);
  }
  return titles;
}

async function loadTopics() {
  const topics = {};
  try {
    const manifest = JSON.parse(
      await readFile(path.join(ROOT, 'brand/covers/covers.json'), 'utf8')
    );
    for (const item of manifest.items ?? []) {
      if (item.slug) topics[item.slug] = item.topic || 'Другие';
    }
  } catch {
    // манифест может отсутствовать
  }
  return topics;
}

function hasFile(set, name) {
  return set.has(name);
}

async function main() {
  const rootEntries = await readdir(SOCIAL, { withFileTypes: true });
  const dark = new Set(
    rootEntries.filter((e) => e.isFile()).map((e) => e.name)
  );
  const themeDirs = {};
  for (const entry of rootEntries) {
    if (!entry.isDirectory()) continue;
    themeDirs[entry.name] = new Set(
      await readdir(path.join(SOCIAL, entry.name))
    );
  }
  const light = themeDirs.light ?? new Set();
  const extraThemes = Object.keys(themeDirs).filter((t) => t !== 'light');
  const titles = await loadTitles();
  const topics = await loadTopics();
  const slugs = [...dark]
    .filter((name) => name.endsWith('-wide.png'))
    .map((name) => name.replace(/-wide\.png$/, ''))
    .sort((a, b) => a.localeCompare(b, 'ru'));
  const items = slugs.map((slug) => {
    const item = {
      slug,
      title: titles[slug] || FALLBACK_TITLES[slug] || null,
      topic: topics[slug] || 'Другие',
      wideDark: hasFile(dark, `${slug}-wide.png`),
      wideLight: hasFile(light, `${slug}-wide.png`),
      tallDark: hasFile(dark, `${slug}-tall.png`),
      tallLight: hasFile(light, `${slug}-tall.png`),
    };
    for (const theme of extraThemes) {
      const set = themeDirs[theme];
      item[`wide${theme[0].toUpperCase()}${theme.slice(1)}`] = hasFile(set, `${slug}-wide.png`);
      item[`tall${theme[0].toUpperCase()}${theme.slice(1)}`] = hasFile(set, `${slug}-tall.png`);
    }
    return item;
  });
  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(
    OUT,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        source: 'public/images/social',
        count: items.length,
        items,
      },
      null,
      2
    ) + '\n'
  );
  console.log(`covers-index: ${items.length} обложек → ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
