// scripts/covers.mjs
//
// Управление системой обложек СмитРан: список, библиотека рисунков,
// быстрое добавление новой темы в манифест brand/covers/covers.json.
//
// Команды:
//   node scripts/covers.mjs list [--kind article|term|...]
//   node scripts/covers.mjs arts
//   node scripts/covers.mjs add --title "Заголовок" [--subtitle "..."]
//        [--kind article|term|event|person|news|series|guide]
//        [--kicker "РАЗБОР"] [--art auto|ключ] [--slug slug]
//        [--no-tall] [--dry-run] [--no-generate]
//
// add по умолчанию подбирает рисунок по смыслу, добавляет запись в манифест,
// генерирует тёмную и светлую версии обложек и обновляет индекс галереи.

import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ART_KEYS, ART_KEYWORDS, suggestArt } from './covers/art.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MANIFEST = path.join(ROOT, 'brand/covers/covers.json');

const KINDS = ['article', 'term', 'event', 'person', 'news', 'series', 'guide'];
const DEFAULT_KICKERS = {
  article: 'РАЗБОР',
  term: 'ТЕРМИН',
  event: 'СОБЫТИЕ',
  person: 'ЛИЧНОСТЬ',
  news: 'НОВОСТИ',
  series: 'РАЗБОР',
  guide: 'ИНСТРУКЦИЯ',
};

const TRANSLIT = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh',
  з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu',
  я: 'ya',
};

function slugify(value) {
  return String(value)
    .toLowerCase()
    .split('')
    .map((ch) => TRANSLIT[ch] ?? ch)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'tema';
}

function parseArgs(argv) {
  const positional = [];
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const key = arg.slice(2);
    if (['dry-run', 'no-generate', 'no-tall', 'tall'].includes(key)) {
      opts[key] = true;
      continue;
    }
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`Для --${key} нужно значение`);
    }
    opts[key] = value;
    i += 1;
  }
  return { command: positional[0] || 'list', positional: positional.slice(1), opts };
}

async function loadManifest() {
  return JSON.parse(await readFile(MANIFEST, 'utf8'));
}

async function saveManifest(manifest) {
  await writeFile(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
}

function runNode(script, args) {
  const res = spawnSync(process.execPath, [path.join(ROOT, script), ...args], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    throw new Error(`${script} завершился с кодом ${res.status}`);
  }
}

function cmdList(manifest, opts) {
  const items = manifest.items.filter(
    (item) => !opts.kind || item.kind === opts.kind
  );
  for (const item of items) {
    const title = Array.isArray(item.title) ? item.title.join(' ') : item.title;
    const used = manifest.items.filter((x) => x.art === item.art).length;
    console.log(
      `${item.slug.padEnd(34)} ${String(item.kind).padEnd(8)} ${String(
        item.art
      ).padEnd(12)} ${title}${used > 1 ? `  [art ×${used}]` : ''}`
    );
  }
  console.log(`\nВсего: ${items.length} из ${manifest.items.length}`);
}

function cmdArts() {
  for (const key of ART_KEYS) {
    console.log(`${key.padEnd(14)} ${ART_KEYWORDS[key]}`);
  }
  console.log(`\nВсего рисунков: ${ART_KEYS.length}`);
}

async function cmdAdd(manifest, opts) {
  const title = typeof opts.title === 'string' ? opts.title.trim() : '';
  if (!title) throw new Error('Нужно указать --title "Заголовок"');
  const subtitle = typeof opts.subtitle === 'string' ? opts.subtitle.trim() : '';
  const kind = opts.kind || 'article';
  if (!KINDS.includes(kind)) {
    throw new Error(`Неизвестный --kind. Доступно: ${KINDS.join(', ')}`);
  }
  const slug = (opts.slug || slugify(title)).trim().toLowerCase();
  if (!/^[a-z0-9-]{2,90}$/.test(slug)) {
    throw new Error(`Некорректный slug: ${slug}`);
  }
  if (manifest.items.some((item) => item.slug === slug)) {
    throw new Error(`Обложка с slug "${slug}" уже есть в манифесте`);
  }
  const usedArts = manifest.items.map((item) => item.art);
  let art = typeof opts.art === 'string' ? opts.art.trim() : 'auto';
  let artMatch = null;
  if (art === 'auto' || !art) {
    const picked = suggestArt(`${title} ${subtitle}`, usedArts);
    art = picked.art;
    artMatch = picked.matched;
  } else if (!ART_KEYS.includes(art)) {
    throw new Error(
      `Неизвестный рисунок "${art}". Посмотрите список: node scripts/covers.mjs arts`
    );
  }
  const usedBy = manifest.items.find((item) => item.art === art);
  const tall = opts['no-tall'] ? false : opts.tall ? true : kind !== 'term';
  const item = {
    slug,
    kind,
    kicker: opts.kicker || DEFAULT_KICKERS[kind] || 'МАТЕРИАЛ',
  };
  if (kind === 'series') {
    item.no = Number(opts.no) || Math.max(0, ...manifest.items.filter((x) => x.kind === 'series').map((x) => Number(x.no) || 0)) + 1;
  }
  if (opts.label) item.label = opts.label;
  item.title = title;
  item.subtitle = subtitle;
  item.art = art;
  item.tall = tall;
  item.themes = ['dark', 'light'];

  if (opts['dry-run']) {
    console.log(JSON.stringify({ dryRun: true, item, artMatched: artMatch }, null, 2));
    return;
  }

  manifest.items.push(item);
  await saveManifest(manifest);
  console.log(`Добавлено в манифест: ${slug} (${kind}, рисунок ${art}${artMatch === false ? ', подобран по резерву' : ''})`);
  if (usedBy) {
    console.warn(`Внимание: рисунок "${art}" уже используется у "${usedBy.slug}" — при желании выберите другой через --art.`);
  }
  if (!opts['no-generate']) {
    runNode('scripts/social-covers.mjs', [slug]);
    runNode('scripts/covers-index.mjs', []);
  }
  console.log('Готово. Обложки лежат в public/images/social/[light/].');
}

async function main() {
  const { command, opts } = parseArgs(process.argv.slice(2));
  if (command === 'arts') {
    cmdArts();
    return;
  }
  const manifest = await loadManifest();
  if (command === 'list') {
    cmdList(manifest, opts);
    return;
  }
  if (command === 'add') {
    await cmdAdd(manifest, opts);
    return;
  }
  throw new Error(`Неизвестная команда "${command}". Доступно: list, arts, add`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
