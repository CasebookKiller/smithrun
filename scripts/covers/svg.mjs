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
 * Фоновый собирательный образ «Алекс Смит» для тем OpenCode / MCP / API.
 * Рисованный, не фотографический образ: смахивающая назад причёска, тёмные
 * прямоугольные очки, гарнитура, строгий костюм и галстук. Слой лежит под
 * текстом и основной иллюстрацией, поэтому содержимое карточки не меняется.
 */
function agentBackdrop(palette, variant) {
  const c = palette;
  const wide = variant === 'wide';
  const rainXs = wide
    ? [530, 574, 618, 662, 706, 750, 794, 838, 882, 926, 970, 1014, 1058, 1102, 1146, 1190]
    : [360, 410, 460, 510, 560, 610, 660, 710, 760, 810, 860, 910, 960, 1010];
  const rainBottom = wide ? 600 : 1280;
  const rain = rainXs
    .map((x, index) => {
      const top = (index * 53) % (wide ? 170 : 240);
      const bottom = rainBottom - ((index * 41) % (wide ? 120 : 190));
      const dash = `${3 + (index % 3)} ${10 + (index % 4) * 5}`;
      const nodeY = top + 24 + ((index * 37) % 140);
      return `<line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" stroke="${c.goldSoft}" stroke-width="${wide ? 2.2 : 2.6}" stroke-linecap="round" stroke-dasharray="${dash}" opacity="${0.16 + (index % 3) * 0.04}"/><rect x="${x - 2}" y="${nodeY}" width="4" height="4" fill="${c.goldSoft}" opacity="0.34"/>`;
    })
    .join('');
  const figure = `
    <path d="M8 560 C18 436 62 372 116 350 L134 340 L186 340 L204 350 C258 372 302 436 312 560 Z" fill="${c.blue}" fill-opacity="0.34" stroke="${c.gold}" stroke-width="3" stroke-opacity="0.62"/>
    <path d="M132 340 L160 438 L188 340 Z" fill="${c.bgTop}" fill-opacity="0.3"/>
    <path d="M116 350 L160 466 L126 486 L70 386 Z" fill="${c.bgDeep}" fill-opacity="0.55" stroke="${c.gold}" stroke-width="2.5" stroke-opacity="0.68"/>
    <path d="M204 350 L160 466 L194 486 L250 386 Z" fill="${c.bgDeep}" fill-opacity="0.55" stroke="${c.gold}" stroke-width="2.5" stroke-opacity="0.68"/>
    <path d="M132 340 L150 368 L160 352 L170 368 L188 340" fill="none" stroke="${c.bgTop}" stroke-width="2.5" opacity="0.58"/>
    <path d="M150 370 L170 370 L176 400 L160 470 L144 400 Z" fill="${c.bgDeep}" fill-opacity="0.88" stroke="${c.goldSoft}" stroke-width="2" stroke-opacity="0.62"/>
    <path d="M131 286 L189 286 L190 350 L160 372 L130 350 Z" fill="${c.gold}" fill-opacity="0.32"/>
    <path d="M160 116 C196 110 222 136 222 186 C222 218 217 246 209 266 C200 292 184 314 160 320 C136 314 120 292 111 266 C103 246 98 218 98 186 C98 136 124 110 160 116 Z" fill="${c.gold}" fill-opacity="0.38"/>
    <path d="M97 196 C88 192 86 216 98 228" fill="${c.gold}" fill-opacity="0.28" stroke="${c.goldSoft}" stroke-width="2" stroke-opacity="0.55"/>
    <path d="M223 196 C232 192 234 216 222 228" fill="${c.gold}" fill-opacity="0.28" stroke="${c.goldSoft}" stroke-width="2" stroke-opacity="0.55"/>
    <path d="M98 190 C92 150 112 110 150 102 C184 94 216 112 222 148 C210 132 188 124 166 126 C138 128 116 150 104 188 Z" fill="${c.bgDeep}" fill-opacity="0.88"/>
    <path d="M118 142 C136 118 178 110 204 128 C186 118 150 120 126 146 Z" fill="${c.goldSoft}" fill-opacity="0.42"/>
    <path d="M100 190 C106 204 108 220 104 236 L98 230 C100 214 98 202 96 196 Z" fill="${c.bgDeep}" fill-opacity="0.72"/>
    <rect x="108" y="199" width="45" height="21" rx="4" fill="${c.bgDeep}" fill-opacity="0.96" stroke="${c.goldSoft}" stroke-width="1.8" stroke-opacity="0.75"/>
    <rect x="167" y="199" width="45" height="21" rx="4" fill="${c.bgDeep}" fill-opacity="0.96" stroke="${c.goldSoft}" stroke-width="1.8" stroke-opacity="0.75"/>
    <path d="M153 207 C157 205 163 205 167 207" stroke="${c.bgDeep}" stroke-width="5"/>
    <path d="M108 206 L96 210 M212 206 L224 210" stroke="${c.bgDeep}" stroke-width="4"/>
    <path d="M115 205 L132 203 M174 205 L191 203" stroke="${c.bgTop}" stroke-width="2" opacity="0.3"/>
    <path d="M160 220 C159 234 154 244 150 252 C155 258 165 258 170 252" fill="none" stroke="${c.bgDeep}" stroke-width="2.5" opacity="0.52"/>
    <path d="M126 238 C130 256 136 268 146 278 M194 238 C190 256 184 268 174 278" fill="none" stroke="${c.bgDeep}" stroke-width="2" opacity="0.34"/>
    <path d="M124 282 C136 304 150 314 160 316 C170 314 184 304 196 282" fill="none" stroke="${c.goldSoft}" stroke-width="2" opacity="0.38"/>
    <path d="M144 284 C153 280 167 280 176 284 C169 290 151 290 144 284 Z" fill="${c.bgDeep}" fill-opacity="0.6"/>
    <path d="M140 282 L136 280 M180 282 L184 280" stroke="${c.bgDeep}" stroke-width="2" opacity="0.48"/>
    <path d="M224 200 C238 204 242 224 234 242 C228 256 220 266 214 280 L208 346" fill="none" stroke="${c.goldSoft}" stroke-width="2.8" opacity="0.88"/>
    <path d="M233 216 C229 226 225 234 221 242" fill="none" stroke="${c.goldSoft}" stroke-width="2" opacity="0.55"/>
    <circle cx="206" cy="286" r="3.5" fill="${c.goldSoft}" fill-opacity="0.95"/>
    <circle cx="160" cy="506" r="4" fill="${c.goldSoft}" fill-opacity="0.42"/>
    <circle cx="160" cy="530" r="4" fill="${c.goldSoft}" fill-opacity="0.42"/>
    <line x1="0" y1="154" x2="320" y2="154" stroke="${c.goldSoft}" stroke-width="1.4" stroke-dasharray="16 8 4 8" opacity="0.45"/>
    <line x1="0" y1="334" x2="320" y2="334" stroke="${c.goldSoft}" stroke-width="1.4" stroke-dasharray="10 6 22 9" opacity="0.4"/>
  `;
  // Смещаем фигуру ближе к центру обложки; текст и иллюстрации остаются сверху.
  const transform = wide
    ? 'translate(418 4) scale(1.14)'
    : 'translate(335 582) scale(1.28)';
  return `<g class="agent-smith-backdrop" aria-hidden="true">
    <g opacity="0.26">${rain}</g>
    <g transform="${transform}" opacity="0.4">${figure}</g>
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
