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
 * Рисуется отдельным слоем под текстом и основной иллюстрацией, поэтому
 * карточка и её содержимое остаются без изменений.
 */
function agentBackdrop(palette, variant) {
  const c = palette;
  const wide = variant === 'wide';
  const rainXs = wide
    ? [760, 800, 842, 884, 926, 968, 1010, 1052, 1094, 1136, 1178]
    : [640, 690, 740, 790, 840, 890, 940, 990, 1040];
  const rainBottom = wide ? 600 : 1280;
  const rain = rainXs
    .map((x, index) => {
      const top = (index * 53) % (wide ? 170 : 240);
      const bottom = rainBottom - ((index * 41) % (wide ? 120 : 190));
      const dash = `${3 + (index % 3)} ${10 + (index % 4) * 5}`;
      return `<line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" stroke="${c.goldSoft}" stroke-width="${wide ? 2.4 : 2.8}" stroke-linecap="round" stroke-dasharray="${dash}" opacity="${0.22 + (index % 3) * 0.05}"/>`;
    })
    .join('');
  const figure = `
    <path d="M10 548 C16 430 54 370 114 348 L206 348 C266 370 304 430 310 548 Z" fill="${c.blue}" fill-opacity="0.34" stroke="${c.gold}" stroke-width="3" stroke-opacity="0.55"/>
    <path d="M120 348 L160 446 L200 348 Z" fill="${c.bgTop}" fill-opacity="0.25"/>
    <path d="M114 348 L158 464 L128 478 L80 384 Z" fill="${c.bg}" fill-opacity="0.42" stroke="${c.gold}" stroke-width="2.5" stroke-opacity="0.55"/>
    <path d="M206 348 L162 464 L192 478 L240 384 Z" fill="${c.bg}" fill-opacity="0.42" stroke="${c.gold}" stroke-width="2.5" stroke-opacity="0.55"/>
    <path d="M149 370 L171 370 L177 400 L160 460 L143 400 Z" fill="${c.gold}" fill-opacity="0.68"/>
    <path d="M132 296 L188 296 L191 356 L160 376 L129 356 Z" fill="${c.gold}" fill-opacity="0.32"/>
    <path d="M160 136 C207 136 228 178 224 232 C220 288 195 320 160 320 C125 320 100 288 96 232 C92 178 113 136 160 136 Z" fill="${c.gold}" fill-opacity="0.34"/>
    <path d="M104 192 C101 140 131 112 162 112 C197 112 224 140 218 198 C205 167 184 154 160 154 C136 154 118 167 104 192 Z" fill="${c.bgDeep}" fill-opacity="0.52"/>
    <rect x="110" y="210" width="46" height="22" rx="5" fill="${c.bgDeep}" fill-opacity="0.92"/>
    <rect x="164" y="210" width="46" height="22" rx="5" fill="${c.bgDeep}" fill-opacity="0.92"/>
    <path d="M156 219 H164" stroke="${c.bgDeep}" stroke-width="4"/>
    <path d="M110 219 H95 M210 219 H225" stroke="${c.bgDeep}" stroke-width="4"/>
    <path d="M219 230 C234 236 234 254 219 260 L206 266" fill="none" stroke="${c.goldSoft}" stroke-width="3" opacity="0.85"/>
    <circle cx="206" cy="266" r="4.5" fill="${c.goldSoft}" fill-opacity="0.95"/>
    <path d="M160 246 L153 264 L167 264" fill="none" stroke="${c.bgDeep}" stroke-width="3" opacity="0.52"/>
    <path d="M143 286 C153 293 167 293 177 286" fill="none" stroke="${c.bgDeep}" stroke-width="3" opacity="0.48"/>
  `;
  const transform = wide
    ? 'translate(820 10) scale(1.12)'
    : 'translate(610 590) scale(1.27)';
  return `<g class="agent-smith-backdrop" aria-hidden="true">
    <g opacity="0.24">${rain}</g>
    <g transform="${transform}" opacity="0.36">${figure}</g>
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
