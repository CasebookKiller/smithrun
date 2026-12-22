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
 * Фоновый рисованный образ «Алекс Смит» для темы OpenCode / MCP / API.
 * Ориентир — классический агент в тёмных очках: высокий лоб, зачёсанные
 * назад тёмные волосы, узкие прямоугольные очки, гарнитура, строгий костюм
 * с белым воротником и чёрным галстуком. Слой лежит под текстом и основной
 * иллюстрацией, поэтому содержимое карточки не меняется.
 */
function agentBackdrop(palette, variant) {
  const c = palette;
  const wide = variant === 'wide';
  const uid = wide ? 'W' : 'T';
  const rainXs = wide
    ? [530, 574, 618, 662, 706, 750, 794, 838, 882, 926, 970, 1014, 1058, 1102, 1146, 1190]
    : [110, 160, 210, 260, 310, 360, 410, 460, 510, 560, 610, 660, 710, 760, 810, 860, 910, 960, 1010];
  const rainBottom = wide ? 600 : 1170;
  const rain = rainXs
    .map((x, index) => {
      const top = wide
        ? (index * 53) % 170
        : 590 + ((index * 37) % 60);
      const bottom = rainBottom - ((index * 41) % (wide ? 120 : 130));
      const dash = `${3 + (index % 3)} ${10 + (index % 4) * 5}`;
      const nodeY = top + 24 + ((index * 37) % 140);
      return `<line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" stroke="${c.goldSoft}" stroke-width="${wide ? 2.2 : 2.6}" stroke-linecap="round" stroke-dasharray="${dash}" opacity="${0.16 + (index % 3) * 0.04}"/><rect x="${x - 2}" y="${nodeY}" width="4" height="4" fill="${c.goldSoft}" opacity="0.34"/>`;
    })
    .join('');
  const defs = `<defs>
    <linearGradient id="alexFace${uid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c.goldSoft}"/>
      <stop offset="0.55" stop-color="${c.gold}"/>
      <stop offset="1" stop-color="${c.blue}"/>
    </linearGradient>
    <linearGradient id="alexSuit${uid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c.blue}"/>
      <stop offset="1" stop-color="${c.bgDeep}"/>
    </linearGradient>
  </defs>`;
  const figure = `
    <!-- костюм и плечи -->
    <path d="M26 560 C34 474 84 420 138 398 L146 388 L174 388 L182 398 C236 420 286 474 294 560 Z" fill="url(#alexSuit${uid})" fill-opacity="0.8" stroke="${c.gold}" stroke-width="2.8" stroke-opacity="0.68"/>
    <!-- белая рубашка и воротник -->
    <path d="M136 392 L160 444 L184 392 L198 400 L160 476 L122 400 Z" fill="${c.bgTop}" fill-opacity="0.82"/>
    <path d="M136 388 L160 412 L184 388 L197 400 L160 430 L123 400 Z" fill="${c.bgTop}" fill-opacity="0.9"/>
    <!-- галстук -->
    <path d="M151 408 L169 408 L175 434 L160 490 L145 434 Z" fill="${c.bgDeep}" fill-opacity="0.95" stroke="${c.goldSoft}" stroke-width="1.8" stroke-opacity="0.65"/>
    <path d="M151 408 L169 408 L166 422 L154 422 Z" fill="${c.bgDeep}" fill-opacity="0.95"/>
    <!-- лацканы -->
    <path d="M123 400 L160 490 L126 512 L78 436 Z" fill="${c.bgDeep}" fill-opacity="0.68" stroke="${c.gold}" stroke-width="2.3" stroke-opacity="0.68"/>
    <path d="M197 400 L160 490 L194 512 L242 436 Z" fill="${c.bgDeep}" fill-opacity="0.68" stroke="${c.gold}" stroke-width="2.3" stroke-opacity="0.68"/>
    <!-- шея -->
    <path d="M137 326 L183 326 L185 388 L160 410 L135 388 Z" fill="url(#alexFace${uid})" fill-opacity="0.72"/>
    <path d="M137 350 C148 362 172 362 183 350 L184 372 C172 380 148 380 136 372 Z" fill="${c.blue}" fill-opacity="0.32"/>
    <!-- уши -->
    <path d="M84 230 C73 225 70 254 86 270 Z" fill="url(#alexFace${uid})" fill-opacity="0.85" stroke="${c.goldSoft}" stroke-width="1.8" stroke-opacity="0.6"/>
    <path d="M236 230 C247 225 250 254 234 270 Z" fill="url(#alexFace${uid})" fill-opacity="0.85" stroke="${c.goldSoft}" stroke-width="1.8" stroke-opacity="0.6"/>
    <!-- лицо: вытянутое, высокий лоб, узкий подбородок -->
    <path d="M160 96 C204 92 232 126 236 188 C239 238 230 292 210 334 C196 358 180 374 160 380 C140 374 124 358 110 334 C90 292 81 238 84 188 C88 126 116 92 160 96 Z" fill="url(#alexFace${uid})" fill-opacity="0.9"/>
    <!-- светотень на лице -->
    <path d="M160 96 C204 92 232 126 236 188 C238 220 235 250 228 276 C218 236 214 190 196 154 C184 130 172 110 160 96 Z" fill="${c.bgTop}" fill-opacity="0.22"/>
    <path d="M84 188 C82 238 90 292 110 334 C124 358 140 374 160 380 C142 350 128 310 122 258 C118 216 124 170 144 128 C112 142 88 160 84 188 Z" fill="${c.blue}" fill-opacity="0.3"/>
    <path d="M106 254 C112 280 120 304 132 322 M214 254 C208 280 200 304 188 322" fill="none" stroke="${c.blue}" stroke-width="2.2" opacity="0.52" stroke-linecap="round"/>
    <path d="M142 292 C136 304 134 314 138 324 M178 292 C184 304 186 314 182 324" fill="none" stroke="${c.bgDeep}" stroke-width="1.8" opacity="0.3"/>
    <!-- зачёсанные назад волосы, высокий лоб -->
    <path d="M84 198 C74 150 92 104 134 88 C160 78 190 80 212 92 C238 108 248 150 236 200 C228 170 212 150 190 144 C174 140 158 146 144 154 C122 166 104 182 94 210 Z" fill="${c.bgDeep}" fill-opacity="0.96"/>
    <path d="M84 198 C86 216 88 238 84 256 L76 244 C80 228 78 212 76 202 Z" fill="${c.bgDeep}" fill-opacity="0.9"/>
    <path d="M236 198 C234 216 232 238 236 256 L244 244 C240 228 242 212 244 202 Z" fill="${c.bgDeep}" fill-opacity="0.9"/>
    <path d="M112 124 C136 100 176 92 204 106 C178 98 144 104 120 134 Z" fill="${c.blue}" fill-opacity="0.55"/>
    <path d="M124 112 C146 92 180 86 206 98" fill="none" stroke="${c.goldSoft}" stroke-width="2" opacity="0.28"/>
    <!-- брови -->
    <path d="M108 202 C122 196 138 196 150 201 M172 201 C184 196 200 196 214 202" fill="none" stroke="${c.bgDeep}" stroke-width="3.2" opacity="0.58" stroke-linecap="round"/>
    <!-- узкие прямоугольные очки -->
    <rect x="102" y="211" width="50" height="23" rx="7" fill="${c.bgDeep}" fill-opacity="0.97" stroke="${c.goldSoft}" stroke-width="1.7" stroke-opacity="0.62"/>
    <rect x="168" y="211" width="50" height="23" rx="7" fill="${c.bgDeep}" fill-opacity="0.97" stroke="${c.goldSoft}" stroke-width="1.7" stroke-opacity="0.62"/>
    <path d="M152 221 C156 217 164 217 168 221" fill="none" stroke="${c.bgDeep}" stroke-width="6"/>
    <path d="M102 220 L90 225 M218 220 L230 225" stroke="${c.bgDeep}" stroke-width="4"/>
    <path d="M111 217 L128 215 M177 217 L194 215" stroke="${c.bgTop}" stroke-width="2" opacity="0.26"/>
    <!-- нос -->
    <path d="M160 232 C159 252 155 268 149 282 C156 289 166 289 173 282" fill="none" stroke="${c.bgDeep}" stroke-width="2.8" opacity="0.58" stroke-linecap="round"/>
    <path d="M164 238 C163 254 161 268 159 277" fill="none" stroke="${c.bgTop}" stroke-width="1.8" opacity="0.28" stroke-linecap="round"/>
    <!-- тонкие губы и подбородок -->
    <path d="M144 322 C152 318 168 318 176 322 C168 326 152 326 144 322 Z" fill="${c.bgDeep}" fill-opacity="0.68"/>
    <path d="M140 320 L136 318 M180 320 L184 318" stroke="${c.bgDeep}" stroke-width="2" opacity="0.5" stroke-linecap="round"/>
    <path d="M150 344 C156 348 164 348 170 344" fill="none" stroke="${c.blue}" stroke-width="2" opacity="0.34" stroke-linecap="round"/>
    <!-- контур челюсти -->
    <path d="M110 334 C124 358 140 374 160 380 C180 374 196 358 210 334" fill="none" stroke="${c.bgDeep}" stroke-width="2.2" opacity="0.35"/>
    <!-- гарнитура справа -->
    <path d="M236 234 C251 240 254 262 246 280 C240 294 232 306 228 322 L222 388" fill="none" stroke="${c.goldSoft}" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M247 254 C242 260 240 268 242 276" fill="none" stroke="${c.goldSoft}" stroke-width="2" opacity="0.7"/>
    <circle cx="245" cy="262" r="3.6" fill="${c.goldSoft}" fill-opacity="0.95"/>
    <!-- блики -->
    <path d="M84 188 C82 238 90 292 110 334" fill="none" stroke="${c.goldSoft}" stroke-width="2.2" opacity="0.5" stroke-linecap="round"/>
    <path d="M236 188 C238 238 232 286 214 326" fill="none" stroke="${c.blue}" stroke-width="2.2" opacity="0.7" stroke-linecap="round"/>
    <line x1="0" y1="154" x2="320" y2="154" stroke="${c.goldSoft}" stroke-width="1.2" stroke-dasharray="16 8 4 8" opacity="0.35"/>
    <line x1="0" y1="336" x2="320" y2="336" stroke="${c.goldSoft}" stroke-width="1.2" stroke-dasharray="10 6 22 9" opacity="0.32"/>
  `;
  // Wide — по центру обложки; tall — в свободной левой нижней области.
  const transform = wide
    ? 'translate(437 -4) scale(1.02)'
    : 'translate(124 548) scale(1.1)';
  return `<g class="agent-smith-backdrop" aria-hidden="true">
    ${defs}
    <g opacity="0.26">${rain}</g>
    <g transform="${transform}" opacity="0.42">${figure}</g>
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
