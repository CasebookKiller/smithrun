// scripts/build-icons.mjs
//
// Собирает локальный сабсет Material Symbols Outlined только из тех иконок,
// что реально используются в src/. Google Fonts в РФ часто недоступен,
// поэтому шрифт лежит в репозитории.
//
// Запуск: node scripts/build-icons.mjs
// После добавления новой иконки в код — перезапустить и закоммитить woff2.

import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const OUT = join(SRC, 'assets/fonts');
const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (['.ts', '.tsx'].includes(extname(entry.name))) files.push(full);
  }
  return files;
}

const names = new Set();
for (const file of await walk(SRC)) {
  const text = await readFile(file, 'utf8');
  for (const m of text.matchAll(/name="([a-z0-9_]+)"/g)) names.add(m[1]);
  for (const m of text.matchAll(/name=\{[^}]*\}/g)) {
    for (const q of m[0].matchAll(/'([a-z0-9_]+)'/g)) names.add(q[1]);
  }
  for (const m of text.matchAll(/icon:\s*'([a-z0-9_]+)'/g)) names.add(m[1]);
  for (const m of text.matchAll(/icon="([a-z0-9_]+)"/g)) names.add(m[1]);
}

const list = [...names].sort();
if (list.length === 0) throw new Error('Не найдено ни одной иконки');

async function fetchSubset(axes) {
  const params = new URLSearchParams({
    family: `Material Symbols Outlined${axes}`,
    text: list.join(','),
    display: 'swap',
  });
  const cssRes = await fetch(`https://fonts.googleapis.com/css2?${params}`, {
    headers: { 'User-Agent': UA },
  });
  if (!cssRes.ok) throw new Error(`Google Fonts ответил ${cssRes.status}`);
  const css = await cssRes.text();
  const url = css.match(/https:\/\/fonts\.gstatic\.com[^)]*/)?.[0];
  if (!url) throw new Error('В ответе Google Fonts нет ссылки на шрифт');
  const fontRes = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!fontRes.ok) throw new Error(`Шрифт не скачался: ${fontRes.status}`);
  return Buffer.from(await fontRes.arrayBuffer());
}

await mkdir(OUT, { recursive: true });
const regular = await fetchSubset('');
await writeFile(join(OUT, 'material-symbols-outlined.woff2'), regular);
const filled = await fetchSubset(':opsz,wght,FILL,GRAD@24,400,1,0');
await writeFile(join(OUT, 'material-symbols-outlined-filled.woff2'), filled);

console.log(
  `Иконок: ${list.length}. Обычный: ${Math.round(regular.length / 1024)} КБ, залитый: ${Math.round(filled.length / 1024)} КБ`
);
