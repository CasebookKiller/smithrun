// SVG-шаблоны обложек: горизонтальная 1200×630 и вертикальная 1080×1350.
// Тема задаётся палитрой, заголовок и подзаголовок автоматически подгоняются
// по ширине, если пришли строкой.

import { PALETTES } from './palettes.mjs';
import { art } from './art.mjs';

let C = PALETTES.dark;

const KIND_LABELS = {
  article: 'СТАТЬЯ',
  term: 'ЭНЦИКЛОПЕДИЯ',
  event: 'СОБЫТИЕ',
  person: 'ЛИЧНОСТЬ',
  news: 'НОВОСТЬ',
  guide: 'ИНСТРУКЦИЯ',
  series: null,
};

function pad2(value) {
  return String(Number(value) || 1).padStart(2, '0');
}

export function rightLabel(item) {
  if (item.label) return String(item.label);
  if (item.kind === 'series') {
    return `${pad2(item.no)} / ${pad2(item.seriesTotal ?? 12)}`;
  }
  return KIND_LABELS[item.kind] || 'МАТЕРИАЛ';
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function wrapTwoLines(text) {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [text];
  let best = null;
  for (let i = 1; i < words.length; i += 1) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const score = Math.max(l1.length, l2.length) * 10 + Math.abs(l1.length - l2.length);
    if (!best || score < best.score) best = { lines: [l1, l2], score };
  }
  return best ? best.lines : [text];
}

function normalizeTitle(item) {
  if (Array.isArray(item.title)) {
    const lines = item.title.map((s) => String(s).trim()).filter(Boolean).slice(0, 2);
    return lines.length ? lines : ['Без названия'];
  }
  const raw = String(item.title ?? '').trim() || 'Без названия';
  if (raw.includes('|')) {
    const lines = raw.split('|').map((s) => s.trim()).filter(Boolean).slice(0, 2);
    return lines.length ? lines : ['Без названия'];
  }
  if (raw.length <= 20) return [raw];
  return wrapTwoLines(raw);
}

function fitFontSize(lines, base, maxChars, minSize) {
  const longest = Math.max(...lines.map((line) => line.length), 1);
  if (longest <= maxChars) return base;
  return Math.max(minSize, Math.round((base * maxChars) / longest));
}

function defs() {
  return `<defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${C.bgTop}"/>
      <stop offset="0.55" stop-color="${C.bg}"/>
      <stop offset="1" stop-color="${C.bgDeep}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${C.gold}" stop-opacity="${C.glowStrong}"/>
      <stop offset="0.55" stop-color="${C.gold}" stop-opacity="${C.glowSoft}"/>
      <stop offset="1" stop-color="${C.gold}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${C.blue}" stop-opacity="${C.glowBlue}"/>
      <stop offset="1" stop-color="${C.blue}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rule" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.gold}" stop-opacity="0.75"/>
      <stop offset="0.5" stop-color="${C.gold}" stop-opacity="0.18"/>
      <stop offset="1" stop-color="${C.gold}" stop-opacity="0"/>
    </linearGradient>
  </defs>`;
}

function titleBlock(lines, { x, firstY, lineHeight, fontSize }) {
  return lines
    .map(
      (line, i) =>
        `<text x="${x}" y="${firstY + i * lineHeight}" fill="${C.text}" font-family="'Roboto Condensed', 'Roboto', 'DejaVu Sans', sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="-0.5">${esc(line)}</text>`
    )
    .join('');
}

/**
 * Фоновый значок «Алекс Смит» для темы OpenCode / MCP / API:
 * шляпа-федора и очки, полупрозрачная заливка, наружный контур и
 * внутренние линии. Цвета берутся из палитры, поэтому значок
 * вписывается и в тёмную, и в светлую тему. Слой лежит под текстом
 * и основной иллюстрацией.
 */
function agentBackdrop(palette, variant) {
  const c = palette;
  const wide = variant === 'wide';
  // Светлый фон палитры — используем более тёмное золото для линий.
  const toRgb = (hex) => {
    const h = String(hex).replace('#', '');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
  };
  const [r, g, b] = toRgb(c.bg);
  const lightBg = (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55;
  const line = lightBg ? c.gold : c.goldSoft;
  const fill = c.gold;
  const rainXs = wide
    ? [560, 604, 648, 692, 736, 780, 824, 868, 912, 956, 1000, 1044, 1088, 1132, 1176]
    : [110, 160, 210, 260, 310, 360, 410, 460, 510, 560, 610, 660, 710, 760, 810, 860, 910, 960, 1010];
  const rainBottom = wide ? 600 : 1170;
  const rain = rainXs
    .map((x, index) => {
      const top = wide ? (index * 53) % 170 : 590 + ((index * 37) % 60);
      const bottom = rainBottom - ((index * 41) % (wide ? 120 : 130));
      const dash = `${3 + (index % 3)} ${10 + (index % 4) * 5}`;
      const nodeY = top + 24 + ((index * 37) % 140);
      return `<line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" stroke="${line}" stroke-width="${wide ? 2 : 2.4}" stroke-linecap="round" stroke-dasharray="${dash}" opacity="${0.06 + (index % 3) * 0.015}"/><rect x="${x - 2}" y="${nodeY}" width="4" height="4" fill="${line}" opacity="0.14"/>`;
    })
    .join('');
  const icon = `
    <path d="M 58 162
             C 64 146 96 136 139 133
             C 141 111 150 89 164 77
             C 173 69 185 68 195 76
             C 199 79 201 79 205 76
             C 215 68 227 69 236 77
             C 250 89 259 111 261 133
             C 304 136 336 146 342 162
             C 333 185 278 197 200 197
             C 122 197 67 185 58 162 Z"
          fill="${fill}" fill-opacity="0.06" stroke="${line}" stroke-width="2.6" stroke-opacity="0.24" stroke-linejoin="round"/>
    <g fill="none" stroke="${line}" stroke-width="1.7" stroke-opacity="0.18" stroke-linecap="round" stroke-linejoin="round">
      <path d="M 143 141 C 159 155 178 161 200 161 C 222 161 241 155 257 141"/>
      <path d="M 196 77 C 199 83 201 83 204 77"/>
      <path d="M 83 159 C 98 180 143 191 200 191 C 257 191 302 180 317 159"/>
    </g>
    <path d="M 108 216
             L 113 214
             L 194 214
             C 197 214 200 216 200 220
             C 200 216 203 214 206 214
             L 287 214
             L 292 216
             L 292 225
             C 292 229 289 232 284 232
             L 278 232
             C 276 252 263 271 242 271
             C 223 271 211 259 207 242
             C 205 235 203 232 200 232
             C 197 232 195 235 193 242
             C 189 259 177 271 158 271
             C 137 271 124 252 122 232
             L 116 232
             C 111 232 108 229 108 225
             Z"
          fill="${fill}" fill-opacity="0.06" stroke="${line}" stroke-width="2.5" stroke-opacity="0.24" stroke-linejoin="round"/>
    <g fill="none" stroke="${line}" stroke-width="1.6" stroke-opacity="0.18" stroke-linecap="round" stroke-linejoin="round">
      <path d="M 130 234 C 132 250 142 262 158 262 C 174 262 186 251 190 235"/>
      <path d="M 210 235 C 214 251 226 262 242 262 C 258 262 268 250 270 234"/>
      <path d="M 195 228 C 197 224 203 224 205 228"/>
    </g>`;
  // Wide — по центру обложки; tall — в свободной левой нижней области.
  const transform = wide
    ? 'translate(240 9) scale(1.8)'
    : 'translate(10 654) scale(1.45)';
  return `<g class="agent-smith-backdrop" aria-hidden="true">
    <g opacity="0.5">${rain}</g>
    <g transform="${transform}" opacity="0.55">${icon}</g>
  </g>`;
}

/** Горизонтальная обложка 1200×630: для статьи на сайте и og:image. */
export function wideSvg(item, logoDataUri, palette = PALETTES.dark) {
  C = palette;
  const W = 1200;
  const H = 630;
  const lines = normalizeTitle(item);
  const oneLine = lines.length === 1;
  const firstY = oneLine ? 270 : 238;
  const subtitleY = firstY + (lines.length - 1) * 78 + 70;
  const titleSize = fitFontSize(lines, 68, 21, 46);
  const subtitle = item.subtitle || '';
  const subtitleSize = fitFontSize([subtitle], 25, 52, 18);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${defs()}
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="1010" cy="90" r="420" fill="url(#glow)"/>
  <circle cx="70" cy="620" r="300" fill="url(#glow2)"/>
  <circle cx="930" cy="430" r="270" fill="none" stroke="${C.gold}" stroke-opacity="0.09" stroke-width="2"/>
  <circle cx="930" cy="430" r="200" fill="none" stroke="${C.gold}" stroke-opacity="0.07" stroke-width="2"/>
  ${item.topic === 'OpenCode / MCP / API' ? agentBackdrop(palette, 'wide') : ''}

  <image href="${logoDataUri}" x="60" y="40" width="42" height="47"/>
  <text x="116" y="75" fill="${C.text}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="27" font-weight="700">СмитРан</text>
  <text x="1140" y="66" text-anchor="end" fill="${C.goldSoft}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="19" font-weight="700" letter-spacing="3.5">${esc(item.kicker)}</text>
  <text x="1140" y="94" text-anchor="end" fill="${C.dim}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="18" letter-spacing="1.5">${rightLabel(item)}</text>

  <rect x="60" y="150" width="52" height="5" rx="2.5" fill="${C.gold}"/>

  ${titleBlock(lines, { x: 60, firstY, lineHeight: 78, fontSize: titleSize })}
  <text x="60" y="${subtitleY}" fill="${C.text}" fill-opacity="0.82" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="${subtitleSize}" font-weight="400">${esc(subtitle)}</text>

  <g transform="translate(748 310)">
    ${art(item.art, palette)}
  </g>

  <rect x="60" y="565" width="1080" height="2" fill="url(#rule)"/>
  <text x="60" y="606" fill="${C.muted}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="21">СмитРан · ранний доступ</text>
  <text x="1140" y="606" text-anchor="end" fill="${C.goldSoft}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="21" font-weight="600">smthrun.ru</text>
</svg>`;
}

/** Вертикальная обложка 1080×1350 (4:5): для постов в Telegram / MAX / VK. */
export function tallSvg(item, logoDataUri, palette = PALETTES.dark) {
  C = palette;
  const W = 1080;
  const H = 1350;
  const lines = normalizeTitle(item);
  const oneLine = lines.length === 1;
  const firstY = oneLine ? 410 : 390;
  const subtitleY = firstY + (lines.length - 1) * 98 + 90;
  const titleSize = fitFontSize(lines, 86, 22, 56);
  const subtitle = item.subtitle || '';
  const subtitleSize = fitFontSize([subtitle], 32, 50, 22);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${defs()}
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="940" cy="170" r="540" fill="url(#glow)"/>
  <circle cx="70" cy="1280" r="420" fill="url(#glow2)"/>
  <circle cx="780" cy="920" r="330" fill="none" stroke="${C.gold}" stroke-opacity="0.09" stroke-width="2"/>
  <circle cx="780" cy="920" r="245" fill="none" stroke="${C.gold}" stroke-opacity="0.07" stroke-width="2"/>
  ${item.topic === 'OpenCode / MCP / API' ? agentBackdrop(palette, 'tall') : ''}

  <image href="${logoDataUri}" x="70" y="54" width="54" height="61"/>
  <text x="140" y="99" fill="${C.text}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="36" font-weight="700">СмитРан</text>
  <text x="1010" y="88" text-anchor="end" fill="${C.goldSoft}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="24" font-weight="700" letter-spacing="4">${esc(item.kicker)}</text>
  <text x="1010" y="120" text-anchor="end" fill="${C.dim}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="22" letter-spacing="2">${rightLabel(item)}</text>

  <rect x="72" y="240" width="58" height="6" rx="3" fill="${C.gold}"/>

  ${titleBlock(lines, { x: 72, firstY, lineHeight: 98, fontSize: titleSize })}
  <text x="72" y="${subtitleY}" fill="${C.text}" fill-opacity="0.82" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="${subtitleSize}" font-weight="400">${esc(subtitle)}</text>

  <g transform="translate(566 810) scale(1.06)">
    ${art(item.art, palette)}
  </g>

  <rect x="72" y="1198" width="936" height="2" fill="url(#rule)"/>
  <text x="72" y="1250" fill="${C.muted}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="25">СмитРан · ранний доступ</text>
  <text x="1008" y="1250" text-anchor="end" fill="${C.goldSoft}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="25" font-weight="600">smthrun.ru</text>
</svg>`;
}
