// scripts/social-covers.mjs
//
// Фирменные обложки 1080×1080 для статей и публикаций в соцсетях.
// Запуск: node scripts/social-covers.mjs
// Результат: public/images/social/<slug>.png
//
// Одна и та же картинка используется как cover_url статьи на сайте
// (og:image для превью в мессенджерах) и как вложение к публикации.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const OUT_DIR = path.join(ROOT, 'public/images/social');
const LOGO_PATH = path.join(ROOT, 'public/logo-mark.svg');

const W = 1080;
const H = 1080;

const C = {
  bg: '#12161f',
  bgDeep: '#0c1017',
  text: '#eef0f4',
  muted: '#9aa3b5',
  dim: '#6f7789',
  gold: '#e8a838',
  goldSoft: '#f1c675',
  line: '#2a2f3a',
  card: '#171c26',
};

const COVERS = [
  {
    slug: 'ocenka-begovoy-formy',
    no: 1,
    kicker: 'ТЕРМИН',
    title: ['Оценка', 'беговой формы'],
    subtitle: 'Что показывает и чего не знает',
    art: 'form',
  },
  {
    slug: 'itogi-goda-v-begu',
    no: 2,
    kicker: 'РАЗБОР',
    title: ['Итоги года', 'в беге'],
    subtitle: 'Что посмотреть в своих данных',
    art: 'year',
  },
  {
    slug: 'plan-k-vesennemu-startu',
    no: 3,
    kicker: 'ТРЕНИРОВКИ',
    title: ['План к', 'весеннему старту'],
    subtitle: 'Как считать недели от даты забега',
    art: 'plan',
  },
  {
    slug: 'kak-schitaetsya-gotovnost',
    no: 4,
    kicker: 'ТРЕНИРОВКИ',
    title: ['Оценка', 'готовности'],
    subtitle: 'Как считается и что в неё входит',
    art: 'readiness',
  },
  {
    slug: 'laktatnyy-porog-bez-formul',
    no: 5,
    kicker: 'ТЕРМИН',
    title: ['Лактатный порог', 'без формул'],
    subtitle: 'Граница между спокойной и напряжённой работой',
    art: 'lactate',
  },
  {
    slug: 'dlinnaya-trenirovka',
    no: 6,
    kicker: 'ТРЕНИРОВКИ',
    title: ['Длинная', 'тренировка'],
    subtitle: 'Зачем она в плане и когда её перенести',
    art: 'long',
  },
  {
    slug: 'temp-usilie-gap',
    no: 7,
    kicker: 'ТЕРМИН',
    title: ['Темп, усилие', 'и GAP'],
    subtitle: 'Почему одинаковый темп — разная нагрузка',
    art: 'gap',
  },
  {
    slug: 'propustil-trenirovku',
    no: 8,
    kicker: 'ТРЕНИРОВКИ',
    title: ['Пропустил', 'тренировку'],
    subtitle: 'Что делать с планом и объёмом',
    art: 'missed',
  },
  {
    slug: 'prognoz-s-intervalom',
    no: 9,
    kicker: 'РАЗБОР',
    title: ['Прогноз времени'],
    subtitle: 'Интервал, точность и ограничения',
    art: 'forecast',
  },
  {
    slug: 'starty-b-i-c',
    no: 10,
    kicker: 'ТРЕНИРОВКИ',
    title: ['Старты B и C'],
    subtitle: 'Зачем они до главного старта',
    art: 'races',
  },
  {
    slug: 'dnevnik-posle-probezhki',
    no: 11,
    kicker: 'ПРАКТИКА',
    title: ['Дневник после', 'пробежки'],
    subtitle: 'Какие заметки помогают видеть динамику',
    art: 'diary',
  },
  {
    slug: 'chto-novogo-v-smithrun',
    no: 12,
    kicker: 'НОВОСТИ',
    title: ['Что нового', 'в СмитРан'],
    subtitle: 'Коротко о правках за последнее время',
    art: 'news',
  },
];

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const stroke = (d, color = C.gold, width = 6, extra = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

const dot = (cx, cy, r, fill = C.gold, extra = '') =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;

/** Тематическая графика в области 400×230 (translate(590 680)). */
function art(kind) {
  switch (kind) {
    case 'form':
      return `
        ${stroke('M8 212 H396', C.line, 3)}
        ${stroke('M8 212 V14', C.line, 3)}
        ${stroke('M20 195 C100 185 140 160 200 128 C260 96 305 78 388 44', C.gold, 8)}
        <line x1="8" y1="78" x2="396" y2="78" stroke="${C.muted}" stroke-width="3" stroke-dasharray="10 12"/>
        <circle cx="300" cy="80" r="16" fill="${C.bg}" stroke="${C.goldSoft}" stroke-width="8"/>
        ${dot(110, 184, 7, C.dim)}
        ${dot(200, 128, 7, C.dim)}
        ${dot(388, 44, 8, C.goldSoft)}`;
    case 'year':
      return `
        ${[42, 88, 150, 62, 110, 175, 138, 92, 196, 160, 120, 205]
          .map((h, i) => {
            const x = 14 + i * 32;
            const fill = i === 8 || i === 11 ? C.gold : i === 6 ? C.goldSoft : C.line;
            return `<rect x="${x}" y="${214 - h}" width="20" height="${h}" rx="5" fill="${fill}"/>`;
          })
          .join('')}
        ${stroke('M8 214 H396', C.line, 3)}
        ${stroke('M22 108 L106 90 L170 116 L234 72 L298 60 L378 36', C.gold, 6)}
        ${dot(378, 36, 8, C.goldSoft)}`;
    case 'plan':
      return `
        ${stroke('M8 130 H392', C.line, 10)}
        ${stroke('M8 130 H150', C.gold, 10)}
        ${stroke('M150 130 H255', C.goldSoft, 10)}
        ${stroke('M255 130 H330', C.muted, 10)}
        ${stroke('M330 130 H392', C.gold, 10)}
        ${[8, 150, 255, 330, 392].map((x) => dot(x, 130, 12, C.bg, `stroke="${C.gold}" stroke-width="5"`)).join('')}
        <rect x="46" y="42" width="72" height="58" rx="12" fill="${C.card}" stroke="${C.line}" stroke-width="3"/>
        <rect x="46" y="42" width="72" height="18" rx="6" fill="${C.gold}" opacity="0.85"/>
        <rect x="222" y="32" width="58" height="58" rx="12" fill="${C.card}" stroke="${C.gold}" stroke-width="4"/>
        ${stroke('M236 62 L248 74 L270 50', C.goldSoft, 5)}
        ${stroke('M356 160 L388 186 L356 212', C.gold, 6)}`;
    case 'readiness':
      return `
        <path d="M96 36 A64 64 0 1 0 146 144 A52 52 0 1 1 96 36 Z" fill="${C.gold}" opacity="0.9"/>
        ${stroke('M8 160 H70 L96 108 L128 194 L160 128 L188 158 H392', C.goldSoft, 7)}
        ${[270, 310, 350, 390].map((x, i) => `<line x1="${x}" y1="192" x2="${x}" y2="214" stroke="${i < 3 ? C.gold : C.line}" stroke-width="8" stroke-linecap="round"/>`).join('')}
        ${dot(330, 74, 8, C.gold)}`;
    case 'lactate':
      return `
        ${stroke('M12 212 H392', C.line, 3)}
        ${stroke('M12 212 V12', C.line, 3)}
        ${stroke('M20 198 C120 190 200 168 260 128 C310 94 352 48 386 20', C.gold, 8)}
        <line x1="260" y1="16" x2="260" y2="212" stroke="${C.muted}" stroke-width="3" stroke-dasharray="10 12"/>
        <line x1="12" y1="128" x2="392" y2="128" stroke="${C.muted}" stroke-width="3" stroke-dasharray="10 12"/>
        <circle cx="260" cy="128" r="14" fill="${C.bg}" stroke="${C.goldSoft}" stroke-width="7"/>
        <rect x="262" y="18" width="130" height="108" rx="14" fill="${C.gold}" opacity="0.08"/>`;
    case 'long':
      return `
        ${stroke('M14 206 C90 206 104 146 176 152 C248 158 260 92 330 96 C370 98 386 66 392 36', C.gold, 8)}
        ${stroke('M22 117 L84 52 L146 117 Z', C.line, 4)}
        ${stroke('M76 117 L128 74 L180 117 Z', C.line, 4)}
        ${dot(14, 206, 11, C.goldSoft)}
        ${dot(392, 36, 11, C.gold)}
        ${[95, 205, 305].map((x) => `<circle cx="${x}" cy="${x === 95 ? 164 : x === 205 ? 137 : 98}" r="6" fill="${C.muted}"/>`).join('')}`;
    case 'gap':
      return `
        <path d="M8 212 L78 128 L148 172 L230 84 L310 152 L392 104 L392 212 Z" fill="${C.line}" opacity="0.55"/>
        ${stroke('M8 170 L78 112 L148 146 L230 78 L310 122 L392 88', C.muted, 4, 'stroke-dasharray="10 12"')}
        ${stroke('M8 152 C84 152 126 106 202 112 C274 118 320 84 392 60', C.gold, 8)}
        ${dot(202, 112, 9, C.goldSoft)}`;
    case 'missed':
      return `
        ${Array.from({ length: 12 }, (_, i) => {
          const x = 22 + (i % 4) * 62;
          const y = 32 + Math.floor(i / 4) * 58;
          const missed = i === 5;
          return `<rect x="${x}" y="${y}" width="44" height="40" rx="9" fill="${missed ? C.gold + '26' : C.card}" stroke="${missed ? C.gold : C.line}" stroke-width="${missed ? 4 : 3}"/>`;
        }).join('')}
        ${stroke('M238 130 L266 154 L300 112', C.gold, 7)}
        ${stroke('M324 128 C350 92 378 80 392 78', C.goldSoft, 6)}
        ${stroke('M378 78 H394 V94', C.goldSoft, 6)}`;
    case 'forecast':
      return `
        ${stroke('M12 60 H392 M12 118 H392 M12 176 H392', C.line, 3, 'stroke-dasharray="6 12"')}
        <rect x="84" y="102" width="252" height="32" rx="16" fill="${C.gold}" opacity="0.22"/>
        ${stroke('M84 118 H336', C.gold, 8)}
        <line x1="84" y1="88" x2="84" y2="148" stroke="${C.goldSoft}" stroke-width="6" stroke-linecap="round"/>
        <line x1="336" y1="88" x2="336" y2="148" stroke="${C.goldSoft}" stroke-width="6" stroke-linecap="round"/>
        ${dot(210, 118, 14, C.gold)}
        ${stroke('M12 212 H392', C.line, 3)}`;
    case 'races':
      return `
        ${stroke('M14 212 H392', C.line, 3)}
        <path d="M40 212 L40 96" stroke="${C.muted}" stroke-width="4"/>
        <path d="M40 96 L92 112 L40 128 Z" fill="${C.muted}"/>
        <path d="M180 212 L180 54" stroke="${C.gold}" stroke-width="6"/>
        <path d="M180 54 L248 76 L180 98 Z" fill="${C.gold}"/>
        <path d="M326 212 L326 126" stroke="${C.muted}" stroke-width="4"/>
        <path d="M326 126 L378 142 L326 158 Z" fill="${C.muted}"/>
        ${stroke('M40 212 C120 180 160 134 204 106 C260 78 320 158 372 186', C.goldSoft, 4, 'stroke-dasharray="8 12"')}
        ${dot(180, 54, 9, C.goldSoft)}`;
    case 'diary':
      return `
        <rect x="28" y="24" width="250" height="186" rx="16" fill="${C.card}" stroke="${C.line}" stroke-width="3"/>
        ${[64, 104, 144, 184].map((y, i) => stroke(`M54 ${y} H${i === 3 ? 198 : 246}`, i === 0 ? C.goldSoft : C.dim, 5)).join('')}
        ${stroke('M314 184 L384 58 L398 74 L328 200 L302 206 Z', C.gold, 5)}
        ${stroke('M306 178 L334 194', C.goldSoft, 4)}
        ${stroke('M60 184 L76 198 L108 154', C.gold, 7)}`;
    case 'news':
    default:
      return `
        <rect x="28" y="28" width="112" height="112" rx="22" fill="${C.gold}" opacity="0.16" stroke="${C.gold}" stroke-width="4"/>
        ${stroke('M84 52 V116 M52 84 H116', C.gold, 8)}
        ${[176, 228, 280].map((y, i) => stroke(`M176 ${y} H${i === 1 ? 330 : 384}`, i === 0 ? C.goldSoft : C.muted, 8)).join('')}
        ${[176, 228, 280].map((y, i) => dot(150, y, 7, i === 0 ? C.gold : C.dim)).join('')}
        ${stroke('M350 150 L362 176 L390 186 L362 196 L350 222 L338 196 L310 186 L338 176 Z', C.gold, 5)}`;
  }
}

function coverSvg(item, logoDataUri) {
  const isOneLine = item.title.length === 1;
  const titleLines = item.title
    .map(
      (line, i) =>
        `<text x="72" y="${isOneLine ? 388 : 378 + i * 92}" fill="${C.text}" font-family="'Roboto Condensed', 'Roboto', 'DejaVu Sans', sans-serif" font-size="78" font-weight="700" letter-spacing="-0.5">${esc(line)}</text>`
    )
    .join('');
  const subtitleY = isOneLine ? 472 : 378 + (item.title.length - 1) * 92 + 92;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#161c28"/>
      <stop offset="0.55" stop-color="${C.bg}"/>
      <stop offset="1" stop-color="${C.bgDeep}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${C.gold}" stop-opacity="0.26"/>
      <stop offset="0.55" stop-color="${C.gold}" stop-opacity="0.07"/>
      <stop offset="1" stop-color="${C.gold}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#4a7fb5" stop-opacity="0.18"/>
      <stop offset="1" stop-color="#4a7fb5" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rule" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.gold}" stop-opacity="0.75"/>
      <stop offset="0.5" stop-color="${C.gold}" stop-opacity="0.18"/>
      <stop offset="1" stop-color="${C.gold}" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="930" cy="160" r="520" fill="url(#glow)"/>
  <circle cx="80" cy="1010" r="420" fill="url(#glow2)"/>
  <circle cx="810" cy="820" r="310" fill="none" stroke="${C.gold}" stroke-opacity="0.09" stroke-width="2"/>
  <circle cx="810" cy="820" r="230" fill="none" stroke="${C.gold}" stroke-opacity="0.07" stroke-width="2"/>

  <image href="${logoDataUri}" x="68" y="54" width="52" height="58"/>
  <text x="136" y="96" fill="${C.text}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="34" font-weight="700">СмитРан</text>
  <text x="1008" y="86" text-anchor="end" fill="${C.goldSoft}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="24" font-weight="700" letter-spacing="4">${esc(item.kicker)}</text>
  <text x="1008" y="118" text-anchor="end" fill="${C.dim}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="22" letter-spacing="2">${String(item.no).padStart(2, '0')} / ${String(COVERS.length).padStart(2, '0')}</text>

  <rect x="72" y="226" width="58" height="6" rx="3" fill="${C.gold}"/>

  ${titleLines}
  <text x="72" y="${subtitleY}" fill="${C.text}" fill-opacity="0.82" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="31" font-weight="400">${esc(item.subtitle)}</text>

  <g transform="translate(590 680)">
    ${art(item.art)}
  </g>

  <rect x="72" y="958" width="936" height="2" fill="url(#rule)"/>
  <text x="72" y="1008" fill="${C.muted}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="25">СмитРан · ранний доступ</text>
  <text x="1008" y="1008" text-anchor="end" fill="${C.goldSoft}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="25" font-weight="600">smthrun.ru</text>
</svg>`;
}

function findChrome() {
  for (const bin of ['google-chrome', 'chromium', 'chromium-browser']) {
    try {
      execFileSync('which', [bin], { stdio: 'ignore' });
      return bin;
    } catch {
      // пробуем следующий
    }
  }
  throw new Error('Chrome не найден');
}

function renderPng(svg, outFile, chrome) {
  const tmp = mkdtempSync(path.join(tmpdir(), 'sr-cover-'));
  const htmlPath = path.join(tmp, 'cover.html');
  const pngPath = path.join(tmp, 'cover.png');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:${C.bg};}svg{display:block}</style></head><body>${svg}</body></html>`;
  writeFileSync(htmlPath, html);
  try {
    execFileSync(
      chrome,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        `--window-size=${W},${H}`,
        '--virtual-time-budget=1500',
        `--screenshot=${pngPath}`,
        `file://${htmlPath}`,
      ],
      { stdio: 'ignore', timeout: 45_000 }
    );
    writeFileSync(outFile, readFileSync(pngPath));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const chrome = findChrome();
  const logo = readFileSync(LOGO_PATH, 'utf8');
  const logoDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logo)}`;
  const only = process.argv[2];
  for (const item of COVERS) {
    if (only && item.slug !== only) continue;
    const svg = coverSvg(item, logoDataUri);
    const out = path.join(OUT_DIR, `${item.slug}.png`);
    renderPng(svg, out, chrome);
    console.log(`cover: ${item.slug}.png`);
  }
}

main();
