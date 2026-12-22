// scripts/social-covers.mjs
//
// Генератор фирменных обложек СмитРан по манифесту brand/covers/covers.json.
// Для каждой темы делает две палитры (тёмную и светлую):
// - горизонтальные 1200×630: public/images/social/[light/]<slug>-wide.png
// - вертикальные 1080×1350: public/images/social/[light/]<slug>-tall.png
//   (для статей/событий/серий; терминам обычно достаточно wide)
//
// Запуск:
//   node scripts/social-covers.mjs [slug ...] [--theme dark,light,<своя>] [--wide|--tall]
//   (--dark / --light — старые псевдонимы --theme dark / --theme light)
// Без аргументов пересобирает все обложки всех палитр из palettes.mjs.
// Добавить новую тему и сразу получить обложки:
//   node scripts/covers.mjs add --title "..." --subtitle "..." --kind article
// Полный регламент: brand/covers/README.md.

import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PALETTES } from './covers/palettes.mjs';
import { wideSvg, tallSvg } from './covers/svg.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MANIFEST = path.join(ROOT, 'brand/covers/covers.json');
const OUT_DIR = path.join(ROOT, 'public/images/social');
const LOGO_PATH = path.join(ROOT, 'public/logo-mark.svg');

async function findChrome() {
  for (const bin of ['google-chrome', 'chromium', 'chromium-browser']) {
    try {
      await new Promise((resolve, reject) => {
        execFile('which', [bin], (err) => (err ? reject(err) : resolve(true)));
      });
      return bin;
    } catch {
      // пробуем следующий
    }
  }
  throw new Error('Chrome не найден');
}

async function renderPng(svg, outFile, chrome, width, height, bgColor) {
  const tmp = await mkdtemp(path.join(tmpdir(), 'sr-cover-'));
  const htmlPath = path.join(tmp, 'cover.html');
  const pngPath = path.join(tmp, 'cover.png');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:${bgColor};}svg{display:block}</style></head><body>${svg}</body></html>`;
  await writeFile(htmlPath, html);
  try {
    await new Promise((resolve, reject) => {
      execFile(
        chrome,
        [
          '--headless=new',
          '--disable-gpu',
          '--no-sandbox',
          '--hide-scrollbars',
          '--force-device-scale-factor=1',
          `--window-size=${width},${height}`,
          '--virtual-time-budget=1500',
          `--screenshot=${pngPath}`,
          `file://${htmlPath}`,
        ],
        { timeout: 45_000 },
        (err) => (err ? reject(err) : resolve(true))
      );
    });
    await writeFile(outFile, await readFile(pngPath));
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

function parseArgs(argv) {
  const slugs = [];
  const themes = [];
  const formats = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      slugs.push(arg);
      continue;
    }
    if (arg === '--wide' || arg === '--tall') {
      formats.push(arg.slice(2));
      continue;
    }
    if (arg === '--dark' || arg === '--light') {
      themes.push(arg.slice(2));
      continue;
    }
    if (arg === '--theme' || arg === '--themes') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`Для ${arg} нужно имя палитры (${Object.keys(PALETTES).join(', ')})`);
      }
      themes.push(...value.split(',').map((s) => s.trim()).filter(Boolean));
      i += 1;
      continue;
    }
    throw new Error(`Неизвестный параметр: ${arg}`);
  }
  const unknownThemes = themes.filter((name) => !(name in PALETTES));
  if (unknownThemes.length > 0) {
    throw new Error(
      `Неизвестная палитра: ${unknownThemes.join(', ')}. Доступно: ${Object.keys(PALETTES).join(', ')}`
    );
  }
  return {
    slugs,
    themes: themes.length > 0 ? [...new Set(themes)] : Object.keys(PALETTES),
    formats: formats.length > 0 ? [...new Set(formats)] : ['wide', 'tall'],
  };
}

function themeDir(theme) {
  if (theme === 'dark') return { dir: OUT_DIR, prefix: '' };
  return { dir: path.join(OUT_DIR, theme), prefix: `${theme}/` };
}

async function main() {
  const { slugs, themes: wantedThemes, formats: wantedFormats } = parseArgs(
    process.argv.slice(2)
  );
  await mkdir(OUT_DIR, { recursive: true });
  for (const theme of wantedThemes) {
    await mkdir(themeDir(theme).dir, { recursive: true });
  }
  const manifest = JSON.parse(await readFile(MANIFEST, 'utf8'));
  const allItems = Array.isArray(manifest.items) ? manifest.items : [];
  if (allItems.length === 0) {
    throw new Error('Манифест brand/covers/covers.json пуст');
  }
  const items = allItems.filter(
    (item) => slugs.length === 0 || slugs.includes(item.slug)
  );
  if (slugs.length > 0 && items.length === 0) {
    throw new Error(`В манифесте нет обложек: ${slugs.join(', ')}`);
  }
  const known = new Set(items.map((item) => item.slug));
  const missing = slugs.filter((slug) => !known.has(slug));
  if (missing.length > 0) {
    throw new Error(`Не найдены в манифесте: ${missing.join(', ')}`);
  }
  const chrome = await findChrome();
  const logo = await readFile(LOGO_PATH, 'utf8');
  const logoDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logo)}`;
  const jobs = [];
  for (const item of items) {
    // Палитры глобальные: новая гамма (например, --theme mint) применима ко всем темам.
    for (const theme of wantedThemes) {
      const palette = PALETTES[theme];
      const { dir, prefix } = themeDir(theme);
      if (wantedFormats.includes('wide')) {
        jobs.push({
          svg: wideSvg(item, logoDataUri, palette),
          out: path.join(dir, `${item.slug}-wide.png`),
          w: 1200,
          h: 630,
          bg: palette.bg,
          name: `${prefix}${item.slug}-wide.png`,
        });
      }
      if (wantedFormats.includes('tall') && item.tall !== false) {
        jobs.push({
          svg: tallSvg(item, logoDataUri, palette),
          out: path.join(dir, `${item.slug}-tall.png`),
          w: 1080,
          h: 1350,
          bg: palette.bg,
          name: `${prefix}${item.slug}-tall.png`,
        });
      }
    }
  }
  if (jobs.length === 0) {
    console.log('Нет обложек под выбранные фильтры.');
    return;
  }
  // По 4 параллельных Chrome — быстрее и без перегрузки.
  let index = 0;
  const workers = Array.from({ length: Math.min(4, jobs.length) }, async () => {
    while (index < jobs.length) {
      const job = jobs[index++];
      await renderPng(job.svg, job.out, chrome, job.w, job.h, job.bg);
      console.log(`cover: ${job.name}`);
    }
  });
  await Promise.all(workers);
  console.log(`Готово: ${jobs.length} файлов.`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
