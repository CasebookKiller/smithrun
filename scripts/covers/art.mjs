// Библиотека фирменных иллюстраций и палитр для обложек СмитРан.
// Чтобы добавить новый рисунок: добавьте case в art() и ключевые слова в ART_KEYWORDS.

import { PALETTES } from './palettes.mjs';

let C = PALETTES.dark;

const stroke = (d, color = C.gold, width = 6, extra = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

const dot = (cx, cy, r, fill = C.gold, extra = '') =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;

const ln = (x1, y1, x2, y2, color = C.line, width = 3, extra = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;

const rc = (x, y, w, h, rx, fill, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;

const tick = (x, y1, y2, color = C.muted, width = 4) => ln(x, y1, x, y2, color, width);

/** Тематическая графика в области 400×230. */

export function art(kind, palette = PALETTES.dark) {
  C = palette;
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
    case 'intervals':
      return `
        ${stroke('M8 196 H392', C.line, 3)}
        ${[34, 106, 178, 250, 322]
          .map(
            (x, i) =>
              `<rect x="${x}" y="${74 - (i % 2) * 10}" width="44" height="${118 + (i % 2) * 10}" rx="13" fill="${i === 2 ? C.goldSoft : C.gold}" opacity="${i === 2 ? 1 : 0.82}"/>`
          )
          .join('')}
        ${stroke('M12 210 H388', C.dim, 3, 'stroke-dasharray="6 10"')}`;
    case 'peak':
      return `
        ${stroke('M8 198 H392', C.line, 3)}
        ${stroke('M8 198 C90 194 140 160 200 112 C250 72 286 42 320 48 C356 54 372 112 394 156', C.gold, 8)}
        <line x1="320" y1="22" x2="320" y2="198" stroke="${C.muted}" stroke-width="3" stroke-dasharray="10 12"/>
        ${dot(320, 48, 11, C.goldSoft)}`;
    case 'scale':
      return `
        ${stroke('M10 210 H392', C.line, 3)}
        ${Array.from({ length: 10 }, (_, i) => {
          const h = 18 + i * 17;
          const x = 14 + i * 38;
          const fill = i === 6 || i === 7 ? C.gold : i === 9 ? C.goldSoft : C.line;
          return `<rect x="${x}" y="${210 - h}" width="24" height="${h}" rx="6" fill="${fill}"/>`;
        }).join('')}`;
    case 'steady':
      return `
        ${ln(8, 196, 392, 196, C.line, 3)}
        ${ln(8, 126, 392, 126, C.muted, 3, 'stroke-dasharray="10 12"')}
        ${stroke('M14 164 H386', C.gold, 8)}
        ${dot(14, 164, 9, C.goldSoft)}
        ${dot(386, 164, 9, C.goldSoft)}
        ${tick(140, 180, 192, C.gold, 4)}${tick(260, 180, 192, C.gold, 4)}`;
    case 'recovery':
      return `
        ${stroke('M10 136 C55 110 95 162 140 136 C185 110 225 162 270 136 C315 110 350 148 390 134', C.muted, 4)}
        ${stroke('M10 164 C55 148 95 180 140 164 C185 148 225 180 270 164 C315 148 350 170 390 164', C.gold, 7)}
        ${dot(326, 70, 10, C.goldSoft)}
        ${dot(352, 88, 5, C.muted)}`;
    case 'volume':
      return `
        ${ln(8, 212, 392, 212, C.line, 3)}
        ${[72, 112, 56, 132, 86, 164, 62]
          .map((h, i) => rc(22 + i * 49, 210 - h, 34, h, 8, i === 5 ? C.gold : i === 3 ? C.goldSoft : C.line))
          .join('')}
        ${dot(293, 28, 7, C.goldSoft)}`;
    case 'record':
      return `
        <circle cx="200" cy="116" r="86" fill="none" stroke="${C.line}" stroke-width="4"/>
        <circle cx="200" cy="116" r="62" fill="none" stroke="${C.gold}" stroke-width="6"/>
        ${stroke('M170 120 L192 142 L234 92', C.goldSoft, 9)}`;
    case 'book':
      return `
        ${rc(28, 34, 176, 166, 14, C.card, `stroke="${C.line}" stroke-width="3"`)}
        ${rc(204, 34, 168, 166, 14, C.card, `stroke="${C.line}" stroke-width="3"`)}
        ${ln(204, 42, 204, 192, C.goldSoft, 4)}
        ${[74, 108, 142].map((y) => stroke(`M56 ${y} H174`, C.dim, 5)).join('')}
        ${[74, 108, 142].map((y) => stroke(`M230 ${y} H346`, C.dim, 5)).join('')}
        ${stroke('M262 34 V98', C.gold, 5)}`;
    case 'revise':
      return `
        ${ln(14, 150, 386, 150, C.line, 5)}
        ${[50, 150, 250, 350].map((x) => dot(x, 150, 11, C.gold, `stroke="${C.bg}" stroke-width="5"`)).join('')}
        ${stroke('M150 122 C200 54 300 54 336 118', C.goldSoft, 5)}
        ${stroke('M322 112 L338 122 L342 102', C.goldSoft, 5)}`;
    case 'statuses':
      return `
        ${rc(42, 32, 142, 72, 16, C.card, `stroke="${C.line}" stroke-width="3"`)}
        ${stroke('M88 68 L104 84 L130 54', C.goldSoft, 6)}
        ${rc(216, 32, 142, 72, 16, C.card, `stroke="${C.line}" stroke-width="3"`)}
        ${stroke('M268 50 L306 86 M306 50 L268 86', C.muted, 6)}
        ${rc(42, 126, 142, 72, 16, C.card, `stroke="${C.line}" stroke-width="3"`)}
        <path d="M112 144 A18 18 0 1 0 122 178 A14 14 0 1 1 112 144 Z" fill="${C.muted}"/>
        ${rc(216, 126, 142, 72, 16, C.card, `stroke="${C.line}" stroke-width="3"`)}
        ${stroke('M264 162 H312 M298 148 L314 162 L298 176', C.gold, 6)}`;
    case 'smooth':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${ln(12, 196, 12, 28, C.line, 3)}
        ${stroke('M12 190 C120 186 220 150 300 94 C342 64 366 48 386 40', C.gold, 8)}
        ${ln(12, 88, 388, 88, C.muted, 3, 'stroke-dasharray="10 12"')}
        ${dot(300, 94, 9, C.goldSoft)}`;
    case 'spikes':
      return `
        ${ln(8, 196, 392, 196, C.line, 3)}
        ${stroke('M12 196 L40 196 L52 84 L64 196 L110 196 L122 58 L134 196 L182 196 L194 100 L206 196 L264 196 L276 140 L288 196 L386 196', C.gold, 6)}
        ${dot(122, 58, 8, C.goldSoft)}`;
    case 'ratio':
      return `
        ${rc(20, 104, 110, 32, 16, C.line)}
        ${rc(130, 96, 150, 48, 24, C.gold, 'opacity="0.28"')}
        ${stroke('M130 120 H280', C.gold, 6)}
        ${rc(280, 104, 94, 32, 16, C.line)}
        ${ln(24, 172, 376, 172, C.line, 3)}
        ${dot(210, 120, 12, C.goldSoft, `stroke="${C.bg}" stroke-width="5"`)}`;
    case 'steps':
      return `
        ${stroke('M18 198 H82 V152 H146 V112 H210 V74 H274 V44 H344', C.gold, 7)}
        ${stroke('M330 66 L384 28 M356 26 H386 V56', C.goldSoft, 5)}
        ${ln(12, 204, 392, 204, C.line, 3)}`;
    case 'vdot':
      return `
        ${ln(30, 42, 30, 204, C.line, 3)}
        ${[328, 278, 228, 178, 128]
          .map((w, i) => rc(48, 40 + i * 34, w, 18, 9, i % 2 === 0 ? C.gold : C.goldSoft, `opacity="${1 - i * 0.1}"`))
          .join('')}`;
    case 'rings':
      return `
        <g transform="rotate(-90 200 116)">
          <circle cx="200" cy="116" r="64" fill="none" stroke="${C.gold}" stroke-width="16" pathLength="100" stroke-dasharray="29 71" stroke-dashoffset="0"/>
          <circle cx="200" cy="116" r="64" fill="none" stroke="${C.goldSoft}" stroke-width="16" pathLength="100" stroke-dasharray="24 76" stroke-dashoffset="-31"/>
          <circle cx="200" cy="116" r="64" fill="none" stroke="${C.gold}" stroke-width="16" opacity="0.65" pathLength="100" stroke-dasharray="14 86" stroke-dashoffset="-57"/>
          <circle cx="200" cy="116" r="64" fill="none" stroke="${C.muted}" stroke-width="16" pathLength="100" stroke-dasharray="14 86" stroke-dashoffset="-73"/>
          <circle cx="200" cy="116" r="64" fill="none" stroke="${C.dim}" stroke-width="16" pathLength="100" stroke-dasharray="14 86" stroke-dashoffset="-89"/>
        </g>
        ${dot(200, 116, 12, C.goldSoft)}`;
    case 'heartbeat':
      return `
        <path d="M8 196 H70 L94 150 L120 208 L154 96 L184 170 L214 136 L244 196 H392 V196 H8 Z" fill="${C.gold}" opacity="0.12"/>
        ${stroke('M8 196 H70 L94 150 L120 208 L154 96 L184 170 L214 136 L244 196 H392', C.gold, 6)}`;
    case 'pulse':
      return `
        ${ln(12, 58, 388, 58, C.line, 3, 'stroke-dasharray="5 12"')}
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${stroke('M12 148 H66 L92 112 L118 180 L146 82 L172 152 L198 132 L224 148 H388', C.gold, 7)}
        ${stroke('M236 100 H384', C.muted, 4, 'stroke-dasharray="10 12"')}
        ${dot(146, 82, 9, C.goldSoft)}`;
    case 'pace':
      return `
        ${ln(12, 70, 388, 70, C.line, 3)}
        ${ln(12, 116, 388, 116, C.line, 3)}
        ${ln(12, 162, 388, 162, C.line, 3)}
        ${stroke('M60 116 H240', C.gold, 8)}
        ${stroke('M260 116 H350', C.muted, 8)}
        ${ln(240, 44, 240, 190, C.goldSoft, 4, 'stroke-dasharray="8 10"')}
        ${dot(240, 116, 10, C.goldSoft)}`;
    case 'ef':
      return `
        <path d="M200 194 C138 150 72 110 72 66 C72 36 102 24 128 34 C154 44 184 72 200 98 C216 72 246 44 272 34 C298 24 328 36 328 66 C328 110 262 150 200 194 Z" fill="none" stroke="${C.gold}" stroke-width="7" stroke-linejoin="round"/>
        ${stroke('M140 132 L246 88', C.goldSoft, 6)}
        ${stroke('M218 84 L250 86 L238 116', C.goldSoft, 6)}`;
    case 'decoupling':
      return `
        ${ln(200, 26, 200, 204, C.dim, 3, 'stroke-dasharray="8 10"')}
        ${stroke('M16 176 L200 124', C.gold, 7)}
        ${stroke('M200 124 L384 66', C.gold, 7)}
        ${stroke('M200 124 L384 172', C.muted, 5, 'stroke-dasharray="10 10"')}
        ${dot(16, 176, 8, C.goldSoft)}
        ${dot(200, 124, 10, C.goldSoft)}
        ${dot(384, 66, 8, C.gold)}
        ${dot(384, 172, 8, C.muted)}`;
    case 'world_card':
      return `
        <rect x="30" y="42" width="280" height="164" rx="18" fill="${C.card}" stroke="${C.gold}" stroke-width="6"/>
        <rect x="52" y="78" width="44" height="32" rx="7" fill="${C.goldSoft}"/>
        ${ln(60, 90, 88, 90, C.bg, 3)}
        ${ln(60, 100, 88, 100, C.bg, 3)}
        <path d="M112 84 a14 14 0 0 1 0 24 M122 76 a24 24 0 0 1 0 40 M132 68 a34 34 0 0 1 0 56" fill="none" stroke="${C.gold}" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="232" cy="128" r="38" fill="none" stroke="${C.goldSoft}" stroke-width="4"/>
        <ellipse cx="232" cy="128" rx="15" ry="38" fill="none" stroke="${C.goldSoft}" stroke-width="3"/>
        ${ln(194, 128, 270, 128, C.goldSoft, 3)}
        ${ln(202, 108, 262, 108, C.goldSoft, 3)}
        ${ln(202, 148, 262, 148, C.goldSoft, 3)}
        ${ln(54, 180, 158, 180, C.line, 5)}
        ${ln(54, 192, 114, 192, C.muted, 4)}
        ${dot(356, 58, 9, C.goldSoft)}
        ${ln(342, 88, 372, 88, C.muted, 3)}
        ${ln(350, 102, 364, 102, C.muted, 3)}
        ${dot(356, 190, 5, C.gold)}`;
    case 'deepseek_key':
      return `
        <circle cx="112" cy="118" r="42" fill="none" stroke="${C.gold}" stroke-width="10"/>
        ${dot(112, 118, 13, C.goldSoft)}
        ${ln(158, 118, 346, 118, C.gold, 10)}
        ${ln(270, 118, 270, 158, C.gold, 8)}
        ${ln(320, 118, 320, 150, C.gold, 8)}
        <path d="M 318 42 L 326 58 L 344 62 L 326 70 L 320 88 L 314 70 L 296 64 L 314 58 Z" fill="${C.goldSoft}"/>
        ${ln(42, 60, 84, 60, C.muted, 4)}
        ${ln(42, 76, 70, 76, C.muted, 4)}
        ${dot(356, 180, 6, C.goldSoft)}${dot(286, 190, 5, C.muted)}
        ${ln(210, 168, 210, 196, C.line, 4)}
        ${ln(192, 182, 228, 182, C.line, 4)}`;
    case 'key':
      return `
        <circle cx="120" cy="116" r="44" fill="none" stroke="${C.gold}" stroke-width="10"/>
        ${dot(120, 116, 14, C.goldSoft)}
        ${ln(164, 116, 356, 116, C.gold, 10)}
        ${ln(280, 116, 280, 160, C.gold, 8)}
        ${ln(320, 116, 320, 154, C.gold, 8)}`;
    case 'zones':
      return `
        ${[0, 1, 2, 3, 4]
          .map((i) => rc(24, 46 + i * 32, 352, 22, 8, i < 2 ? C.line : i < 4 ? C.gold : C.goldSoft, `opacity="${0.38 + i * 0.15}"`))
          .join('')}
        ${dot(362, 186, 7, C.goldSoft)}`;
    case 'ceiling':
      return `
        ${ln(12, 198, 388, 198, C.line, 3)}
        ${stroke('M14 192 C100 184 170 150 230 100 C272 66 306 62 350 62 H388', C.gold, 8)}
        ${ln(12, 62, 388, 62, C.muted, 3, 'stroke-dasharray="10 12"')}
        ${dot(350, 62, 10, C.goldSoft)}`;
    case 'ai':
      return `
        ${ln(90, 70, 200, 112, C.muted, 4)}
        ${ln(300, 56, 200, 112, C.muted, 4)}
        ${ln(130, 170, 200, 112, C.muted, 4)}
        ${ln(310, 164, 200, 112, C.muted, 4)}
        ${dot(90, 70, 13, C.goldSoft)}${dot(300, 56, 13, C.goldSoft)}
        ${dot(130, 170, 13, C.goldSoft)}${dot(310, 164, 13, C.goldSoft)}
        <circle cx="200" cy="112" r="26" fill="${C.gold}" opacity="0.92"/>
        ${dot(200, 112, 8, C.bg)}`;
    case 'efforts':
      return `
        ${ln(12, 198, 392, 198, C.line, 3)}
        ${stroke('M40 180 L122 164 L210 136 L300 106 L376 84', C.gold, 7)}
        ${[40, 122, 210, 300, 376].map((x, i) => dot(x, [180, 164, 136, 106, 84][i], 9, i === 4 ? C.goldSoft : C.gold)).join('')}`;
    case 'endurance':
      return `
        ${stroke('M12 138 C110 130 170 156 250 134 C310 118 350 128 388 116', C.gold, 7)}
        ${stroke('M12 162 C110 156 170 178 250 158 C310 144 350 152 388 142', C.muted, 4, 'stroke-dasharray="10 10"')}
        ${[60, 150, 240, 330].map((x, i) => dot(x, [138, 148, 133, 125][i], 6, i === 3 ? C.goldSoft : C.muted)).join('')}`;
    case 'hrmax':
      return `
        <path d="M200 196 C140 152 78 112 78 70 C78 42 106 30 132 40 C158 50 186 76 200 100 C214 76 242 50 268 40 C294 30 322 42 322 70 C322 112 260 152 200 196 Z" fill="none" stroke="${C.gold}" stroke-width="6" stroke-linejoin="round"/>
        ${ln(20, 48, 380, 48, C.muted, 3, 'stroke-dasharray="10 12"')}
        ${dot(200, 100, 9, C.goldSoft)}`;
    case 'rr':
      return `
        ${ln(12, 158, 388, 158, C.line, 2)}
        ${[[30, 58], [54, 34], [86, 74], [104, 42], [142, 66], [170, 38], [190, 80], [226, 46], [262, 62], [282, 36], [318, 72], [350, 44], [376, 58]]
          .map(([x, h]) => ln(x, 158 - h / 2, x, 158 + h / 2, C.gold, 5))
          .join('')}
        ${[42, 120, 210, 300, 364].map((x) => dot(x, 186, 5, C.muted)).join('')}`;
    case 'gauge':
      return `
        <circle cx="200" cy="116" r="68" fill="none" stroke="${C.line}" stroke-width="16"/>
        <circle cx="200" cy="116" r="68" fill="none" stroke="${C.gold}" stroke-width="16" pathLength="100" stroke-dasharray="76 24" transform="rotate(-90 200 116)" stroke-linecap="round"/>
        ${dot(200, 116, 13, C.goldSoft)}`;
    case 'dial': {
      const ticks = Array.from({ length: 7 }, (_, i) => {
        const a = Math.PI - (i * Math.PI) / 6;
        return ln(
          Math.round(200 + Math.cos(a) * 148),
          Math.round(168 - Math.sin(a) * 148),
          Math.round(200 + Math.cos(a) * 126),
          Math.round(168 - Math.sin(a) * 126),
          i >= 4 ? C.gold : C.muted,
          4
        );
      }).join('');
      return `
        <path d="M52 168 A148 148 0 0 1 348 168" fill="none" stroke="${C.line}" stroke-width="10" stroke-linecap="round"/>
        ${ticks}
        ${stroke('M200 168 L272 84', C.gold, 7)}
        ${dot(200, 168, 13, C.goldSoft)}`;
    }
    case 'balance':
      return `
        ${ln(200, 44, 200, 198, C.gold, 6)}
        ${ln(104, 66, 296, 58, C.gold, 7)}
        ${ln(104, 66, 64, 138, C.muted, 4)}${ln(104, 66, 144, 138, C.muted, 4)}
        ${ln(296, 58, 256, 132, C.muted, 4)}${ln(296, 58, 336, 132, C.muted, 4)}
        <path d="M54 138 Q104 168 154 138 Z" fill="none" stroke="${C.goldSoft}" stroke-width="5"/>
        <path d="M246 132 Q296 162 346 132 Z" fill="none" stroke="${C.goldSoft}" stroke-width="5"/>
        ${ln(156, 198, 244, 198, C.gold, 6)}`;
    case 'oxygen':
      return `
        ${stroke('M12 176 C100 166 160 184 240 168 C300 156 340 164 388 150', C.gold, 6)}
        ${[[112, 92, 15, 10], [220, 70, 16, 11], [312, 112, 14, 9]]
          .map(([x, y, r1, r2]) => `<circle cx="${x}" cy="${y}" r="${r1}" fill="none" stroke="${C.goldSoft}" stroke-width="5"/><circle cx="${x + r1 + r2 + 6}" cy="${y + 8}" r="${r2}" fill="${C.gold}" opacity="0.85"/>`)
          .join('')}`;
    case 'backtest':
      return `
        ${ln(12, 190, 388, 190, C.line, 3)}
        ${ln(180, 34, 180, 190, C.muted, 3, 'stroke-dasharray="8 10"')}
        ${stroke('M24 154 L60 148 L96 128 L132 132 L168 108', C.gold, 6)}
        ${stroke('M168 108 L210 96 L252 112 L300 74 L352 86', C.muted, 5, 'stroke-dasharray="10 10"')}
        ${[24, 60, 96, 132, 168].map((x, i) => dot(x, [154, 148, 128, 132, 108][i], 7, C.goldSoft)).join('')}
        ${[210, 252, 300, 352].map((x, i) => dot(x, [96, 112, 74, 86][i], 7, C.muted)).join('')}`;
    case 'crossing':
      return `
        ${stroke('M6 208 C70 168 118 158 174 196', C.line, 5)}
        ${stroke('M6 190 C66 146 120 138 180 174', C.line, 3, 'opacity="0.75"')}
        ${stroke('M6 172 C62 124 124 118 186 152', C.line, 3, 'opacity="0.5"')}
        ${[246, 280, 314, 348, 382]
          .map((x, i) => {
            const h = [34, 58, 42, 76, 64][i];
            return `<line x1="${x}" y1="${210 - h}" x2="${x}" y2="210" stroke="${C.line}" stroke-width="9" stroke-linecap="round" opacity="0.85"/>`;
          })
          .join('')}
        ${stroke('M226 204 L392 204', C.line, 2, 'opacity="0.8"')}
        ${stroke('M14 176 C88 172 140 150 198 116 C252 84 304 86 386 56', C.gold, 7)}
        ${stroke('M14 60 C88 74 144 94 198 116 C256 140 318 156 386 186', C.goldSoft, 7)}
        <circle cx="198" cy="116" r="22" fill="${C.gold}" opacity="0.18"/>
        <circle cx="198" cy="116" r="12" fill="${C.bg}" stroke="${C.goldSoft}" stroke-width="7"/>
        ${dot(198, 116, 4, C.gold)}`;
    case 'windows':
      return `
        <g transform="rotate(-90 160 116)">
          <circle cx="160" cy="116" r="98" fill="none" stroke="${C.muted}" stroke-width="8" pathLength="100" stroke-dasharray="34 66"/>
          <circle cx="160" cy="116" r="72" fill="none" stroke="${C.gold}" stroke-width="8" pathLength="100" stroke-dasharray="52 48"/>
          <circle cx="160" cy="116" r="46" fill="none" stroke="${C.goldSoft}" stroke-width="8" pathLength="100" stroke-dasharray="72 28"/>
        </g>
        ${dot(160, 116, 12, C.goldSoft)}`;
    case 'hills':
      return `
        ${stroke('M14 196 L130 84 L196 196', C.gold, 7)}
        ${stroke('M196 196 L262 84 L328 196', C.gold, 7)}
        ${stroke('M328 196 L360 146 L388 196', C.muted, 5)}
        ${stroke('M148 52 C190 34 226 34 270 52', C.goldSoft, 4, 'stroke-dasharray="8 10"')}
        ${dot(130, 84, 9, C.goldSoft)}${dot(262, 84, 9, C.goldSoft)}`;
    case 'rangebar':
      return `
        ${stroke('M64 156 C64 96 80 74 200 74 C320 74 336 96 336 156', C.muted, 4, 'stroke-dasharray="10 10"')}
        ${ln(64, 156, 336, 156, C.gold, 7)}
        ${ln(60, 140, 60, 170, C.goldSoft, 6)}
        ${ln(340, 140, 340, 170, C.goldSoft, 6)}
        ${dot(200, 156, 11, C.goldSoft)}`;
    case 'mix':
      return `
        ${ln(8, 196, 392, 196, C.line, 3)}
        ${[92, 58, 116, 70, 100, 54]
          .map((h, i) => rc(34 + i * 52, 196 - h, 34, h, 10, i % 2 ? C.goldSoft : C.gold))
          .join('')}
        ${stroke('M18 150 H382', C.muted, 3, 'stroke-dasharray="8 12"')}`;
    case 'checkpoint':
      return `
        ${ln(140, 44, 140, 200, C.gold, 7)}
        ${stroke('M140 52 L246 76 L140 102 Z', C.gold, 5)}
        ${stroke('M200 166 L226 190 L280 132', C.goldSoft, 8)}`;
    case 'hyperbola':
      return `
        ${ln(16, 198, 392, 198, C.line, 3)}
        ${ln(16, 198, 16, 22, C.line, 3)}
        ${ln(16, 110, 392, 110, C.muted, 3, 'stroke-dasharray="10 12"')}
        ${stroke('M40 52 C110 98 160 106 220 110 C290 114 340 112 386 112', C.gold, 8)}
        ${dot(200, 110, 9, C.goldSoft)}`;
    case 'formula':
      return `
        ${ln(40, 116, 360, 116, C.line, 12)}
        ${ln(40, 116, 190, 116, C.muted, 12)}
        ${ln(190, 116, 360, 116, C.gold, 12)}
        ${ln(190, 84, 190, 148, C.goldSoft, 6)}
        ${dot(40, 116, 11, C.muted)}${dot(360, 116, 11, C.goldSoft)}
        ${tick(120, 58, 74, C.dim, 4)}${tick(280, 58, 74, C.dim, 4)}`;
    case 'sleep':
      return `
        <path d="M120 54 A58 58 0 1 0 178 150 A44 44 0 1 1 120 54 Z" fill="${C.gold}" opacity="0.9"/>
        ${dot(310, 80, 7, C.goldSoft)}${dot(350, 120, 5, C.goldSoft)}${dot(300, 160, 4, C.muted)}`;
    case 'baseline':
      return `
        ${ln(12, 162, 388, 162, C.line, 3)}
        ${stroke('M12 160 C80 158 110 150 160 150 C210 150 230 162 300 160 C340 159 360 156 388 156', C.gold, 7)}
        ${dot(70, 86, 22, C.goldSoft)}
        ${ln(70, 50, 70, 62, C.gold, 4)}${ln(38, 86, 50, 86, C.gold, 4)}${ln(90, 86, 102, 86, C.gold, 4)}`;
    case 'pie':
      return `
        <g transform="rotate(-90 200 116)">
          <circle cx="200" cy="116" r="68" fill="none" stroke="${C.line}" stroke-width="26"/>
          <circle cx="200" cy="116" r="68" fill="none" stroke="${C.gold}" stroke-width="26" pathLength="100" stroke-dasharray="78 22"/>
          <circle cx="200" cy="116" r="68" fill="none" stroke="${C.goldSoft}" stroke-width="26" pathLength="100" stroke-dasharray="18 82" stroke-dashoffset="-81"/>
        </g>
        ${dot(200, 116, 10, C.goldSoft)}`;
    case 'lock':
      return `
        ${rc(110, 112, 180, 110, 20, C.card, `stroke="${C.gold}" stroke-width="7"`)}
        <path d="M148 112 V82 C148 42 252 42 252 82 V112" fill="none" stroke="${C.gold}" stroke-width="9" stroke-linecap="round"/>
        ${dot(200, 158, 14, C.goldSoft)}
        ${ln(200, 158, 200, 186, C.goldSoft, 7)}`;
    case 'bell':
      return `
        <path d="M20 196 C90 196 110 60 200 60 C290 60 310 196 380 196 Z" fill="${C.gold}" opacity="0.12"/>
        ${stroke('M20 196 C90 196 110 60 200 60 C290 60 310 196 380 196', C.gold, 7)}
        ${ln(200, 60, 200, 190, C.muted, 3, 'stroke-dasharray="8 10"')}
        ${dot(200, 60, 9, C.goldSoft)}`;
    case 'progression':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${stroke('M18 184 L140 150 L250 108 L384 44', C.gold, 7)}
        ${[18, 140, 250, 384].map((x, i) => dot(x, [184, 150, 108, 44][i], 8, i === 3 ? C.goldSoft : C.gold)).join('')}`;
    case 'chat':
      return `
        <path d="M46 50 H354 A20 20 0 0 1 374 70 V160 A20 20 0 0 1 354 180 H190 L140 220 V180 H46 A20 20 0 0 1 26 160 V70 A20 20 0 0 1 46 50 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="6" stroke-linejoin="round"/>
        ${[86, 118, 150].map((y, i) => stroke(`M70 ${y} H${i === 2 ? 240 : 320}`, i === 0 ? C.goldSoft : C.dim, 6)).join('')}`;
    case 'tokens':
      return `
        ${Array.from({ length: 12 }, (_, i) => {
          const x = 54 + (i % 4) * 78;
          const y = 46 + Math.floor(i / 4) * 58;
          return rc(x, y, 56, 40, 12, i === 5 ? C.gold : i === 8 ? C.goldSoft : C.line);
        }).join('')}`;
    case 'decline':
      return `
        ${ln(16, 198, 392, 198, C.line, 3)}
        ${ln(16, 198, 16, 22, C.line, 3)}
        ${stroke('M30 58 C120 72 250 114 380 168', C.gold, 8)}
        ${[70, 130, 190, 250, 310, 370].map((x, i) => dot(x, [68, 80, 98, 118, 140, 164][i], 6, C.muted)).join('')}`;
    case 'powerlaw':
      return `
        ${ln(16, 198, 392, 198, C.line, 3)}
        ${ln(16, 198, 16, 22, C.line, 3)}
        ${stroke('M20 190 C100 186 190 160 260 118 C310 88 350 52 384 26', C.gold, 8)}
        ${ln(60, 190, 340, 70, C.muted, 3, 'stroke-dasharray="8 10"')}
        ${dot(260, 118, 9, C.goldSoft)}`;
    case 'range':
      return `
        ${ln(118, 44, 118, 196, C.muted, 4)}
        ${ln(282, 44, 282, 196, C.muted, 4)}
        ${stroke('M118 196 H282', C.line, 8)}
        ${stroke('M118 44 H282', C.gold, 7)}
        ${dot(118, 196, 11, C.muted)}${dot(282, 44, 11, C.goldSoft)}
        ${ln(150, 130, 250, 130, C.goldSoft, 4, 'stroke-dasharray="6 8"')}`;
    case 'taper':
      return `
        ${ln(8, 196, 392, 196, C.line, 3)}
        ${[150, 118, 86, 56].map((h, i) => rc(40 + i * 68, 196 - h, 44, h, 10, i === 3 ? C.goldSoft : C.gold)).join('')}
        ${ln(330, 50, 330, 196, C.goldSoft, 5)}
        ${stroke('M330 58 L376 70 L330 82 Z', C.goldSoft, 4)}`;
    case 'deload':
      return `
        ${ln(8, 196, 392, 196, C.line, 3)}
        ${[120, 140, 155, 92, 135, 158, 172, 196]
          .map((h, i) => rc(22 + i * 46, 196 - h, 30, h, 7, i === 3 ? C.goldSoft : C.line))
          .join('')}
        ${dot(161, 76, 7, C.goldSoft)}`;
    case 'regression':
      return `
        ${ln(16, 198, 392, 198, C.line, 3)}
        ${ln(16, 198, 16, 22, C.line, 3)}
        ${stroke('M34 178 L376 62', C.gold, 7)}
        ${[[60, 150], [110, 166], [150, 120], [210, 132], [250, 96], [300, 108], [340, 68], [365, 84]]
          .map(([x, y]) => dot(x, y, 7, C.goldSoft))
          .join('')}`;
    case 'anchor':
      return `
        ${stroke('M12 190 C110 180 180 150 230 100 C280 60 330 54 388 42', C.gold, 7)}
        <circle cx="230" cy="100" r="24" fill="none" stroke="${C.goldSoft}" stroke-width="6"/>
        ${ln(230, 60, 230, 140, C.muted, 3)}
        ${ln(190, 100, 270, 100, C.muted, 3)}
        ${dot(230, 100, 7, C.goldSoft)}`;
    case 'start':
      return `
        ${stroke('M18 200 C110 190 130 130 210 122 C290 114 310 66 384 42', C.gold, 8)}
        ${ln(18, 214, 388, 214, C.line, 3)}
        ${dot(18, 200, 12, C.goldSoft)}
        <path d="M112 186 C116 166 144 168 146 188 C132 194 116 194 112 186 Z" fill="${C.card}" stroke="${C.muted}" stroke-width="4"/>
        <path d="M158 158 C162 138 190 140 192 160 C178 166 162 166 158 158 Z" fill="${C.card}" stroke="${C.muted}" stroke-width="4"/>
        ${stroke('M352 28 L384 42 L354 64', C.goldSoft, 6)}`;
    case 'runwalk':
      return `
        ${ln(8, 198, 392, 198, C.line, 3)}
        ${[0, 1, 2, 3, 4, 5]
          .map((i) => {
            const x = 26 + i * 62;
            const run = i % 2 === 0;
            const h = run ? 112 : 70;
            return rc(x, 198 - h, 42, h, 14, run ? C.gold : C.muted, `opacity="${run ? 1 : 0.7}"`);
          })
          .join('')}
        ${[0, 3].map((i) => dot(47 + i * 62, 56, 7, C.goldSoft)).join('')}`;
    case 'rhythm':
      return `
        ${ln(8, 196, 392, 196, C.line, 3)}
        ${Array.from({ length: 7 }, (_, i) => {
          const x = 32 + i * 52;
          const active = [0, 2, 4, 6].includes(i);
          return `<circle cx="${x}" cy="116" r="23" fill="${active ? C.gold : C.card}" stroke="${active ? C.goldSoft : C.line}" stroke-width="5"/>${
            active ? stroke(`M${x - 9} 116 L${x - 2} 123 L${x + 10} 108`, C.bg, 5) : ''
          }`;
        }).join('')}
        ${[32, 136, 240, 344].map((x) => ln(x, 196, x, 152, C.line, 3)).join('')}`;
    case 'warmup':
      return `
        <circle cx="200" cy="116" r="78" fill="none" stroke="${C.line}" stroke-width="8"/>
        <path d="M200 116 L200 74 A42 42 0 0 1 237 137 Z" fill="${C.gold}" opacity="0.25"/>
        ${stroke('M200 116 V58', C.gold, 8)}
        ${stroke('M200 116 L244 142', C.goldSoft, 8)}
        ${dot(200, 116, 10, C.goldSoft)}
        ${stroke('M92 74 C72 96 72 138 92 160', C.muted, 5)}
        ${stroke('M308 74 C328 96 328 138 308 160', C.muted, 5)}`;
    case 'shoe':
      return `
        <path d="M62 176 H130 L172 122 C180 112 196 112 204 122 L234 152 C264 164 312 168 344 170 C354 172 360 180 358 190 H62 C52 190 46 182 46 172 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="7" stroke-linejoin="round"/>
        ${stroke('M150 146 L176 126 M176 152 L202 130 M202 158 L228 138', C.goldSoft, 5)}
        ${stroke('M46 184 H358', C.gold, 6)}
        ${dot(110, 152, 7, C.goldSoft)}`;
    case 'plate':
      return `
        <circle cx="154" cy="116" r="82" fill="none" stroke="${C.line}" stroke-width="6"/>
        <path d="M154 34 A82 82 0 0 1 236 116 L154 116 Z" fill="${C.gold}" opacity="0.24"/>
        <path d="M154 198 A82 82 0 0 0 236 116 L154 116 Z" fill="${C.goldSoft}" opacity="0.16"/>
        <circle cx="154" cy="116" r="50" fill="none" stroke="${C.muted}" stroke-width="4" stroke-dasharray="8 10"/>
        ${stroke('M286 56 V178 M286 56 C304 56 312 70 312 86 C312 102 304 116 286 116', C.gold, 6)}
        ${stroke('M338 56 V178 M326 56 V94 C326 106 350 106 350 94 V56', C.goldSoft, 6)}`;
    case 'recharge':
      return `
        ${rc(52, 82, 252, 94, 20, 'none', `stroke="${C.gold}" stroke-width="8"`)}
        ${rc(306, 108, 24, 42, 6, C.gold)}
        ${rc(82, 104, 52, 50, 10, C.gold)}
        ${rc(148, 104, 52, 50, 10, C.gold)}
        ${rc(214, 104, 52, 50, 10, C.line)}
        ${stroke('M112 62 L132 38 H162 L140 62 Z', C.goldSoft, 4)}`;
    case 'nurmi':
      return `
        <circle cx="200" cy="122" r="78" fill="${C.card}" stroke="${C.gold}" stroke-width="8"/>
        ${rc(182, 26, 36, 20, 6, C.gold)}
        ${stroke('M200 44 V56', C.gold, 7)}
        ${Array.from({ length: 12 }, (_, i) => {
          const a = (i * Math.PI) / 6;
          const x1 = 200 + Math.sin(a) * 62;
          const y1 = 122 - Math.cos(a) * 62;
          const x2 = 200 + Math.sin(a) * 70;
          const y2 = 122 - Math.cos(a) * 70;
          return ln(x1, y1, x2, y2, C.muted, 3);
        }).join('')}
        ${stroke('M200 122 L200 78', C.gold, 7)}
        ${stroke('M200 122 L236 140', C.goldSoft, 7)}
        ${dot(200, 122, 9, C.goldSoft)}
        ${stroke('M56 200 C74 160 82 126 66 90', C.muted, 4)}
        ${stroke('M344 200 C326 160 318 126 334 90', C.muted, 4)}
        ${[0, 1, 2, 3].map((i) => dot(66 + (i % 2) * 8, 106 + i * 24, 5, C.goldSoft)).join('')}
        ${[0, 1, 2, 3].map((i) => dot(334 - (i % 2) * 8, 106 + i * 24, 5, C.goldSoft)).join('')}`;
    case 'zatopek':
      return `
        ${stroke('M18 202 H382', C.line, 4)}
        <path d="M62 174 H318 L350 142 H208 L178 112 H110 L92 142 H62 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="7" stroke-linejoin="round"/>
        ${rc(88, 118, 70, 26, 5, C.gold)}
        ${[116, 178, 248, 310].map((x) => `<circle cx="${x}" cy="176" r="17" fill="${C.bg}" stroke="${C.goldSoft}" stroke-width="6"/>`).join('')}
        ${[86, 62, 38].map((r, i) => `<circle cx="${34 + i * 26}" cy="${96 - i * 22}" r="${r / 3}" fill="none" stroke="${C.muted}" stroke-width="4"/>`).join('')}
        ${[0, 1, 2].map((i) => `<circle cx="${310 + i * 30}" cy="${44 + (i === 1 ? 0 : 18)}" r="13" fill="${C.goldSoft}"/><text x="${310 + i * 30}" y="${49 + (i === 1 ? 0 : 18)}" text-anchor="middle" fill="${C.bg}" font-family="sans-serif" font-size="16" font-weight="700">${i + 1}</text>`).join('')}`;
    case 'bikila':
      return `
        <circle cx="330" cy="58" r="34" fill="none" stroke="${C.goldSoft}" stroke-width="5"/>
        ${Array.from({ length: 12 }, (_, i) => {
          const a = (i * Math.PI) / 6;
          return stroke(`M${330 + Math.cos(a) * 42} ${58 + Math.sin(a) * 42} L${330 + Math.cos(a) * 50} ${58 + Math.sin(a) * 50}`, C.goldSoft, 4);
        }).join('')}
        <path d="M116 44 C128 82 112 126 122 168 C128 196 150 216 176 210 C202 204 198 172 190 146 C180 112 188 78 176 44 C166 20 128 20 116 44 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="7"/>
        <path d="M108 196 C140 212 176 218 210 202 C242 188 266 162 286 130" fill="none" stroke="${C.goldSoft}" stroke-width="7" stroke-linecap="round"/>
        ${[0, 1, 2, 3].map((i) => dot(96 + i * 25, 54 - Math.sin(i) * 14, 10 - i, C.goldSoft)).join('')}
        ${[0, 1, 2, 3, 4].map((i) => dot(98 + i * 24, 30 + (i === 2 ? -4 : 4), 9 - (i > 2 ? 2 : 0), C.gold)).join('')}`;
    case 'bannister':
      return `
        <circle cx="200" cy="122" r="86" fill="${C.card}" stroke="${C.gold}" stroke-width="8"/>
        <circle cx="200" cy="122" r="70" fill="none" stroke="${C.line}" stroke-width="3"/>
        ${Array.from({ length: 12 }, (_, i) => {
          const a = (i * Math.PI) / 6;
          const x1 = 200 + Math.sin(a) * 60;
          const y1 = 122 - Math.cos(a) * 60;
          const x2 = 200 + Math.sin(a) * 68;
          const y2 = 122 - Math.cos(a) * 68;
          return ln(x1, y1, x2, y2, i % 3 === 0 ? C.goldSoft : C.muted, i % 3 === 0 ? 5 : 3);
        }).join('')}
        <text x="200" y="132" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="54" font-weight="700">3:59</text>
        ${stroke('M184 26 H216', C.gold, 8)}
        ${stroke('M200 26 V40', C.gold, 8)}
        ${stroke('M40 184 C84 170 126 176 162 204', C.goldSoft, 5)}
        ${stroke('M360 184 C316 170 274 176 238 204', C.goldSoft, 5)}`;
    case 'kuts':
      return `
        ${stroke('M26 200 H150', C.line, 4)}
        <path d="M66 62 C52 90 58 114 76 124 L76 172" fill="none" stroke="${C.muted}" stroke-width="5" stroke-linecap="round"/>
        <path d="M100 62 C114 90 108 114 90 124 L90 172" fill="none" stroke="${C.muted}" stroke-width="5" stroke-linecap="round"/>
        ${stroke('M64 124 C78 138 88 138 102 124', C.muted, 5)}
        ${stroke('M88 48 C104 62 112 68 124 72', C.goldSoft, 5)}
        ${stroke('M88 156 L62 190 M88 156 L116 190', C.gold, 6)}
        ${stroke('M150 118 L184 90 L218 146 L252 70 L286 156 L320 96 L354 132 L386 58', C.gold, 8)}
        ${[184, 252, 320, 386].map((x, i) => dot(x, [90, 70, 96, 58][i], 8, C.goldSoft)).join('')}
        ${stroke('M150 206 H386', C.line, 3)}`;
    case 'bolotnikov':
      return `
        <ellipse cx="200" cy="132" rx="146" ry="78" fill="none" stroke="${C.line}" stroke-width="8"/>
        <ellipse cx="200" cy="132" rx="118" ry="58" fill="none" stroke="${C.muted}" stroke-width="4" stroke-dasharray="10 12"/>
        <ellipse cx="200" cy="132" rx="78" ry="34" fill="none" stroke="${C.gold}" stroke-width="5"/>
        <text x="200" y="144" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="46" font-weight="700">10 000</text>
        ${stroke('M40 44 C68 34 96 36 122 50', C.goldSoft, 5)}
        ${stroke('M360 44 C332 34 304 36 278 50', C.goldSoft, 5)}
        ${dot(200, 44, 10, C.goldSoft)}`;
    case 'moscow':
      return `
        ${stroke('M18 204 H382', C.line, 4)}
        <path d="M92 204 V94 H108 V70 L124 54 L140 70 V94 H156 V204 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="6" stroke-linejoin="round"/>
        ${stroke('M124 54 V30', C.gold, 5)}
        ${stroke('M114 32 L124 20 L134 32 Z', C.gold, 4)}
        <path d="M156 204 V128 H246 V204 Z" fill="${C.card}" stroke="${C.muted}" stroke-width="4"/>
        ${[176, 200, 224].map((x) => rc(x, 142, 16, 62, 6, 'none', `stroke="${C.muted}" stroke-width="3"`)).join('')}
        ${stroke('M262 204 C300 190 322 160 346 126 C360 108 374 100 388 96', C.gold, 8)}
        ${dot(262, 204, 11, C.goldSoft)}
        ${dot(388, 96, 11, C.gold)}
        ${[282, 318, 354].map((x, i) => ln(x, 204, x, 176 - i * 4, C.muted, 3)).join('')}`;
    case 'kazan':
      return `
        ${stroke('M18 204 H382', C.line, 4)}
        <path d="M118 204 V122 H282 V204 Z" fill="${C.card}" stroke="${C.muted}" stroke-width="4"/>
        <path d="M160 122 C160 84 240 84 240 122 Z" fill="${C.gold}" opacity="0.86"/>
        ${stroke('M200 84 V50', C.gold, 6)}
        ${dot(200, 42, 8, C.goldSoft)}
        ${[136, 264].map((x) => `<path d="M${x - 10} 204 V104 L${x} 80 L${x + 10} 104 V204 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="5"/><rect x="${x - 16}" y="74" width="32" height="8" rx="4" fill="${C.gold}"/>`).join('')}
        ${stroke('M104 204 H296', C.goldSoft, 4)}
        ${stroke('M122 204 C120 180 134 170 148 170 H252 C266 170 280 180 278 204', C.line, 5)}
        ${[0, 1, 2].map((i) => dot(154 + i * 46, 132, 6, C.goldSoft)).join('')}`;
    case 'whitenights':
      return `
        ${stroke('M18 204 H382', C.line, 4)}
        <circle cx="200" cy="70" r="38" fill="${C.gold}" opacity="0.22" stroke="${C.goldSoft}" stroke-width="5"/>
        ${stroke('M18 154 H382', C.muted, 5)}
        ${stroke('M278 154 L278 78 L372 96', C.muted, 5)}
        ${stroke('M122 154 L122 78 L28 96', C.muted, 5)}
        ${stroke('M122 154 C160 120 240 120 278 154', C.gold, 7)}
        ${[0, 1, 2, 3].map((i) => ln(40 + i * 70, 190, 100 + i * 70, 190, C.line, 4)).join('')}
        ${dot(200, 70, 10, C.goldSoft)}`;
    case 'siberia':
      return `
        ${stroke('M18 204 H382', C.line, 4)}
        ${[52, 86, 120].map((x, i) => `<path d="M${x} 196 L${x + 22} ${98 + i * 18} L${x + 44} 196 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="5" stroke-linejoin="round"/>`).join('')}
        <path d="M178 140 C232 108 302 108 372 140" fill="none" stroke="${C.muted}" stroke-width="6"/>
        ${[196, 238, 280, 322, 360].map((x, i) => ln(x, 132 - (i === 2 ? 12 : 6), x, 190, C.muted, 4)).join('')}
        ${stroke('M178 160 H372', C.gold, 6)}
        ${stroke('M290 204 C316 192 346 188 382 190', C.goldSoft, 5)}
        ${dot(232, 56, 10, C.goldSoft)}`;
    case 'roadlife':
      return `
        ${stroke('M18 206 H382', C.line, 4)}
        <path d="M200 204 C170 156 150 116 126 62 L150 62 C170 104 192 142 212 166 C238 130 262 94 282 62 L308 62 C288 114 254 156 200 204 Z" fill="${C.line}" opacity="0.55"/>
        ${stroke('M200 204 C172 158 152 118 130 66', C.gold, 5, 'stroke-dasharray="10 12"')}
        ${stroke('M128 62 L152 62 M282 62 L306 62', C.goldSoft, 5)}
        ${[0, 1, 2, 3].map((i) => `<path d="M${130 + i * 50} ${56 - (i % 2) * 10} v-18 M${122 + i * 50} ${47 - (i % 2) * 10} h16 M${125 + i * 50} ${42 - (i % 2) * 10} l10 10 M${135 + i * 50} ${42 - (i % 2) * 10} l-10 10" fill="none" stroke="${C.muted}" stroke-width="3" stroke-linecap="round"/>`).join('')}
        ${dot(220, 74, 9, C.gold)}`;
    case 'boston':
      return `
        ${stroke('M18 204 H382', C.line, 4)}
        <path d="M74 204 V96 C74 46 326 46 326 96 V204" fill="none" stroke="${C.gold}" stroke-width="8"/>
        ${[88, 112, 136, 160, 184].map((y) => ln(74, y, 92, y, C.goldSoft, 4)).join('')}
        <rect x="144" y="58" width="112" height="38" rx="10" fill="${C.card}" stroke="${C.goldSoft}" stroke-width="4"/>
        <text x="200" y="84" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="25" font-weight="700">1897</text>
        ${stroke('M150 204 C170 176 196 168 220 172 C246 176 270 190 300 176 C320 166 338 152 352 132', C.goldSoft, 5)}
        ${dot(150, 204, 9, C.goldSoft)}${dot(352, 132, 9, C.gold)}
        ${stroke('M44 156 C60 136 84 132 100 148', C.muted, 4)}
        ${stroke('M300 148 C316 132 340 136 356 156', C.muted, 4)}
        ${dot(40, 190, 5, C.muted)}${dot(360, 190, 5, C.muted)}`;
    case 'why_api':
      return `
        ${dot(86, 56, 18, C.gold)}
        ${stroke('M86 78 V142', C.gold, 8)}
        ${stroke('M86 96 L58 122 M86 96 L116 118', C.goldSoft, 6)}
        ${stroke('M86 142 L60 190 M86 142 L118 188', C.goldSoft, 6)}
        ${stroke('M108 70 C158 58 178 72 214 74', C.muted, 4, 'stroke-dasharray="6 8"')}
        ${stroke('M108 100 C156 112 178 118 214 118', C.muted, 4, 'stroke-dasharray="6 8"')}
        ${rc(224, 42, 150, 42, 12, C.card, `stroke="${C.gold}" stroke-width="4"`)}
        ${stroke('M240 72 L260 60 L280 66 L302 48 L326 54 L354 40', C.goldSoft, 4)}
        ${rc(224, 98, 150, 42, 12, C.card, `stroke="${C.line}" stroke-width="4"`)}
        ${[0, 1, 2, 3].map((i) => rc(240 + i * 28, 110, 18, 18, 4, i === 2 ? C.gold : C.line)).join('')}
        ${rc(224, 154, 150, 42, 12, C.card, `stroke="${C.line}" stroke-width="4"`)}
        ${stroke('M242 184 H260 L270 168 L282 194 L294 176 H354', C.gold, 4)}`;
    case 'opencode_connect':
      return `
        ${rc(30, 36, 226, 154, 16, C.card, `stroke="${C.gold}" stroke-width="5"`)}
        ${rc(30, 36, 226, 30, 16, C.line)}
        ${[52, 70, 88].map((x, i) => dot(x, 51, 4, i === 0 ? C.gold : C.muted)).join('')}
        <text x="52" y="104" fill="${C.gold}" font-family="monospace" font-size="18" font-weight="700">&gt; opencode</text>
        <text x="52" y="134" fill="${C.goldSoft}" font-family="monospace" font-size="18" font-weight="700">mcp list</text>
        <text x="52" y="166" fill="${C.muted}" font-family="monospace" font-size="15">smithrun  ✓</text>
        ${stroke('M256 112 C286 112 292 96 310 96', C.gold, 7)}
        ${rc(304, 74, 54, 44, 12, C.card, `stroke="${C.gold}" stroke-width="5"`)}
        ${stroke('M322 86 V106 M334 86 V106', C.goldSoft, 4)}
        ${dot(384, 96, 10, C.goldSoft)}
        ${stroke('M340 154 L364 178 L392 142', C.gold, 7)}`;
    case 'first_chat':
      return `
        ${rc(26, 34, 174, 82, 18, C.card, `stroke="${C.gold}" stroke-width="5"`)}
        <path d="M56 116 L58 140 L84 116 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="5" stroke-linejoin="round"/>
        ${[0, 1, 2, 3].map((i) => stroke(`M46 ${96 - i * 14} H${130 + (i % 2) * 34}`, i === 0 ? C.gold : C.muted, 5)).join('')}
        ${rc(188, 118, 184, 82, 18, C.card, `stroke="${C.goldSoft}" stroke-width="5"`)}
        <path d="M340 118 L354 98 L362 118 Z" fill="${C.card}" stroke="${C.goldSoft}" stroke-width="5" stroke-linejoin="round"/>
        ${[42, 78, 58, 96, 70].map((h, i) => rc(208 + i * 28, 190 - h, 16, h, 4, i === 3 ? C.gold : C.line)).join('')}
        ${stroke('M214 132 H324', C.muted, 3, 'stroke-dasharray="5 7"')}
        ${dot(354, 48, 12, C.gold)}`;
    case 'agent_plan':
      return `
        ${rc(36, 28, 304, 174, 16, C.card, `stroke="${C.gold}" stroke-width="5"`)}
        ${rc(36, 28, 304, 36, 16, C.gold)}
        ${[0, 1, 2, 3, 4, 5, 6].map((i) => ln(84 + i * 40, 76, 84 + i * 40, 188, C.line, 2)).join('')}
        ${[0, 1, 2].map((i) => ln(50, 96 + i * 34, 326, 96 + i * 34, C.line, 2)).join('')}
        ${rc(92, 102, 66, 22, 7, C.gold, 'opacity="0.9"')}
        ${rc(172, 136, 66, 22, 7, C.goldSoft, 'opacity="0.75"')}
        ${stroke('M128 148 C152 156 154 168 174 170', C.goldSoft, 4, 'stroke-dasharray="5 6"')}
        ${dot(128, 148, 8, C.gold)}
        ${stroke('M258 154 L276 172 L306 134', C.gold, 7)}`;
    case 'activity_insight':
      return `
        ${stroke('M12 198 C70 198 82 164 136 170 C190 176 210 132 268 138 C318 142 348 112 392 104', C.gold, 6)}
        ${ln(12, 204, 392, 204, C.line, 3)}
        ${[0, 1, 2, 3, 4, 5].map((i) => rc(36 + i * 56, 156 - (i % 2 === 0 ? 44 : 20), 28, i % 2 === 0 ? 44 : 20, 8, i % 2 === 0 ? C.gold : C.goldSoft, `opacity="${i % 2 === 0 ? 0.9 : 0.45}"`)).join('')}
        <circle cx="322" cy="60" r="22" fill="none" stroke="${C.goldSoft}" stroke-width="4"/>
        ${Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return ln(322 + Math.cos(a) * 28, 60 + Math.sin(a) * 28, 322 + Math.cos(a) * 36, 60 + Math.sin(a) * 36, C.goldSoft, 3);
        }).join('')}
        <path d="M88 70 C96 54 118 54 126 70 C136 56 158 58 164 74 L70 74 C68 64 76 58 88 70 Z" fill="${C.card}" stroke="${C.muted}" stroke-width="3"/>`;
    case 'morning_report':
      return `
        <path d="M34 130 A62 62 0 0 1 126 130 Z" fill="${C.gold}" opacity="0.22"/>
        <path d="M34 130 A62 62 0 0 1 126 130" fill="none" stroke="${C.goldSoft}" stroke-width="5"/>
        ${ln(18, 130, 142, 130, C.line, 4)}
        ${stroke('M80 68 V50 M52 82 L40 70 M108 82 L120 70', C.goldSoft, 4)}
        ${rc(156, 28, 142, 174, 14, C.card, `stroke="${C.gold}" stroke-width="5"`)}
        ${[0, 1, 2, 3, 4, 5].map((i) => ln(176, 58 + i * 22, 276 - (i % 2) * 24, 58 + i * 22, i === 0 ? C.gold : C.muted, 4)).join('')}
        ${rc(176, 162, 44, 12, 4, C.goldSoft)}
        <circle cx="334" cy="122" r="42" fill="none" stroke="${C.line}" stroke-width="6"/>
        ${stroke('M334 122 L334 94', C.gold, 6)}
        ${stroke('M334 122 L354 136', C.goldSoft, 6)}
        ${dot(334, 122, 7, C.goldSoft)}
        ${stroke('M370 66 L386 82 M380 56 L396 72', C.muted, 4)}`;
    case 'mcp_dev':
      return `
        ${[0, 1, 2].map((i) => {
          const x = [44, 250, 44][i];
          const y = [36, 96, 152][i];
          return `<g><rect x="${x}" y="${y}" width="110" height="42" rx="12" fill="${C.card}" stroke="${i === 1 ? C.gold : C.line}" stroke-width="4"/><text x="${x + 18}" y="${y + 28}" fill="${i === 1 ? C.gold : C.goldSoft}" font-family="monospace" font-size="18" font-weight="700">${['{ }', '</>', 'tools'][i]}</text></g>`;
        }).join('')}
        ${stroke('M154 58 C186 58 196 82 208 92', C.muted, 4)}
        ${stroke('M154 174 C186 174 198 146 210 130', C.muted, 4)}
        ${stroke('M250 118 H222', C.muted, 4)}
        ${dot(210, 110, 18, C.gold)}
        ${rc(276, 150, 92, 48, 14, C.card, `stroke="${C.goldSoft}" stroke-width="4"`)}
        ${[0, 1, 2].map((i) => dot(298 + i * 24, 174, 6, C.goldSoft)).join('')}`;
    case 'agent_security':
      return `
        <path d="M200 24 L302 58 V128 C302 170 254 200 200 212 C146 200 98 170 98 128 V58 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="7" stroke-linejoin="round"/>
        ${rc(172, 112, 56, 46, 10, C.bg, `stroke="${C.goldSoft}" stroke-width="6"`)}
        ${stroke('M182 112 V94 C182 72 218 72 218 94 V112', C.goldSoft, 6)}
        ${dot(200, 134, 7, C.gold)}
        ${dot(62, 86, 22, C.bg, `stroke="${C.goldSoft}" stroke-width="4"`)}
        ${stroke('M52 86 L60 94 L74 76', C.goldSoft, 5)}
        ${dot(338, 86, 22, C.bg, `stroke="${C.muted}" stroke-width="4"`)}
        ${stroke('M330 78 L346 94 M346 78 L330 94', C.muted, 5)}
        ${dot(62, 162, 14, C.muted)}${dot(338, 162, 14, C.muted)}`;
    case 'season_limits':
      return `
        ${ln(24, 198, 374, 198, C.line, 4)}
        ${[0, 1, 2, 3, 4].map((i) => rc(54 + i * 34, 198 - [84, 126, 104, 152, 136][i], 22, [84, 126, 104, 152, 136][i], 6, i === 3 ? C.gold : C.line)).join('')}
        ${[0, 1, 2, 3, 4].map((i) => rc(226 + i * 34, 198 - [98, 164, 148, 182, 170][i], 22, [98, 164, 148, 182, 170][i], 6, i === 4 ? C.goldSoft : C.muted)).join('')}
        ${stroke('M312 34 L312 78 M304 70 L312 78 L320 70', C.gold, 5)}
        <circle cx="170" cy="104" r="46" fill="none" stroke="${C.goldSoft}" stroke-width="6"/>
        ${stroke('M202 136 L236 170', C.goldSoft, 6)}
        ${stroke('M150 104 H190', C.muted, 4, 'stroke-dasharray="5 6"')}
        ${[0, 1, 2].map((i) => ln(288 + i * 20, 42 + i * 28, 352, 42 + i * 28, C.muted, 4)).join('')}`;
    case 'prompt_sheet':
      return `
        ${rc(52, 24, 220, 184, 16, C.card, `stroke="${C.gold}" stroke-width="5"`)}
        ${rc(118, 16, 88, 24, 10, C.gold)}
        ${[0, 1, 2, 3, 4].map((i) => {
          const y = 66 + i * 26;
          const active = i === 1 || i === 3;
          return `${dot(80, y, 10, active ? C.gold : C.bg, `stroke="${active ? C.goldSoft : C.muted}" stroke-width="4"`)}${ln(102, y, 236 - (i % 2) * 30, y, active ? C.goldSoft : C.line, 5)}`;
        }).join('')}
        ${rc(288, 46, 76, 46, 12, C.card, `stroke="${C.goldSoft}" stroke-width="4"`)}
        <text x="304" y="76" fill="${C.gold}" font-family="monospace" font-size="22" font-weight="700">10</text>
        ${stroke('M352 110 L364 134 L392 144 L364 154 L352 180 L340 154 L312 144 L340 134 Z', C.gold, 4)}`;
    case 'ai_intro':
      return `
        ${rc(110, 58, 180, 132, 28, C.card, `stroke="${C.gold}" stroke-width="6"`)}
        ${rc(146, 96, 34, 34, 10, C.bg, `stroke="${C.goldSoft}" stroke-width="5"`)}
        ${rc(220, 96, 34, 34, 10, C.bg, `stroke="${C.goldSoft}" stroke-width="5"`)}
        ${dot(163, 113, 7, C.gold)}${dot(237, 113, 7, C.gold)}
        ${stroke('M170 158 C188 172 212 172 230 158', C.goldSoft, 5)}
        ${stroke('M200 58 V34', C.gold, 5)}
        ${dot(200, 28, 8, C.goldSoft)}
        ${stroke('M84 78 L60 62 M316 78 L340 62 M84 172 L60 188 M316 172 L340 188', C.muted, 4)}
        ${stroke('M34 144 C48 132 62 140 70 152', C.goldSoft, 4)}
        ${stroke('M330 136 L348 120 L366 134', C.goldSoft, 4)}`;
    case 'ai_prompt':
      return `
        ${rc(30, 86, 268, 62, 18, C.card, `stroke="${C.gold}" stroke-width="6"`)}
        ${stroke('M54 118 H116 M132 118 H214', C.gold, 5)}
        ${dot(258, 118, 11, C.goldSoft)}
        ${[0, 1, 2].map((i) => rc(64 + i * 84, 26, 68, 32, 10, i === 1 ? C.gold : C.line, `opacity="${i === 1 ? 0.9 : 0.8}"`)).join('')}
        ${stroke('M82 42 H114 M166 42 H198 M250 42 H282', C.bg, 4)}
        ${stroke('M78 178 C106 160 132 194 160 174 C188 154 214 190 242 170 C270 152 300 184 328 164', C.goldSoft, 5)}
        ${stroke('M318 42 L342 66 L386 22', C.gold, 7)}`;
    case 'ai_everyday':
      return `
        ${[0, 1].map((r) => [0, 1].map((c) => {
          const x = 30 + c * 184;
          const y = 26 + r * 98;
          return rc(x, y, 156, 78, 16, C.card, `stroke="${r === 0 && c === 0 ? C.gold : C.line}" stroke-width="4"`);
        }).join('')).join('')}
        ${rc(52, 42, 76, 46, 8, C.bg, `stroke="${C.goldSoft}" stroke-width="4"`)}
        ${[0, 1, 2].map((i) => [0, 1, 2].map((j) => rc(60 + j * 20, 52 + i * 12, 12, 8, 2, i === 1 && j === 2 ? C.gold : C.line)).join('')).join('')}
        ${stroke('M270 42 H302 L296 62 C302 80 270 80 276 62 Z', C.goldSoft, 4)}
        ${stroke('M274 42 C272 32 280 28 288 34 C294 26 304 32 302 42', C.goldSoft, 4)}
        ${rc(74, 132, 64, 46, 8, C.bg, `stroke="${C.goldSoft}" stroke-width="4"`)}
        ${[0, 1, 2].map((i) => ln(86, 144 + i * 10, 126 - (i % 2) * 14, 144 + i * 10, C.muted, 4)).join('')}
        ${rc(254, 142, 64, 40, 10, C.bg, `stroke="${C.goldSoft}" stroke-width="4"`)}
        ${stroke('M274 142 V132 C274 118 298 118 298 132 V142', C.goldSoft, 4)}
        ${ln(286, 132, 286, 182, C.line, 3)}`;
    case 'ai_mistakes':
      return `
        <path d="M200 26 L326 188 H74 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="7" stroke-linejoin="round"/>
        ${stroke('M200 84 V134', C.gold, 9)}
        ${dot(200, 160, 9, C.gold)}
        ${[0, 1, 2].map((i) => ln(42 + i * 0, 50 + i * 30, 88, 50 + i * 30, C.muted, 4)).join('')}
        <circle cx="86" cy="154" r="34" fill="none" stroke="${C.goldSoft}" stroke-width="5"/>
        ${stroke('M110 178 L140 206', C.goldSoft, 6)}
        ${stroke('M72 154 H100', C.muted, 4)}
        ${dot(342, 62, 20, C.bg, `stroke="${C.muted}" stroke-width="4"`)}
        ${stroke('M334 54 L350 70 M350 54 L334 70', C.muted, 5)}
        ${stroke('M318 150 L338 170 L376 126', C.goldSoft, 6)}`;
    case 'elite_zones':
      return `
        ${stroke('M14 212 H392', C.line, 3)}
        ${[40, 110, 190, 290].map((h, i) => `<rect x="${34 + i * 88}" y="${212 - h}" width="46" height="${h}" rx="9" fill="${i === 3 ? C.gold : C.line}" opacity="${i === 3 ? 0.85 : 0.75}"/>`).join('')}
        ${stroke('M28 168 C110 146 190 126 282 104 C330 92 366 72 390 56', C.goldSoft, 6)}
        ${[57, 145, 239, 313].map((x, i) => dot(x, 168 - i * 30, 9, C.goldSoft)).join('')}
        <circle cx="336" cy="42" r="24" fill="${C.bg}" stroke="${C.gold}" stroke-width="5"/>
        ${stroke('M326 42 H330 L334 32 L340 52 L344 42 H348', C.gold, 4)}`;
    case 'footstrike':
      return `
        ${stroke('M12 190 H392', C.line, 5)}
        ${stroke('M58 190 C52 156 74 132 108 126 C136 121 160 138 172 166 C178 180 168 190 150 190 Z', C.card, 4)}
        ${stroke('M58 190 C84 170 116 166 148 178', C.line, 3)}
        ${dot(76, 184, 11, C.gold)}
        ${stroke('M220 190 C216 152 238 128 274 122 C304 117 330 136 344 164 C352 180 338 190 318 190 Z', C.card, 4)}
        ${stroke('M220 190 C252 168 296 166 330 182', C.line, 3)}
        ${dot(334, 180, 11, C.goldSoft)}
        <path d="M86 100 C84 76 92 54 108 36" fill="none" stroke="${C.goldSoft}" stroke-width="5" stroke-linecap="round" stroke-dasharray="8 10"/>
        <path d="M258 96 C258 70 268 48 286 30" fill="none" stroke="${C.gold}" stroke-width="5" stroke-linecap="round"/>
        ${stroke('M34 64 H112 M34 64 L48 50 M34 64 L48 78', C.muted, 4)}
        ${stroke('M212 62 H292 M292 62 L278 48 M292 62 L278 76', C.goldSoft, 4)}`;
    case 'volume_guard':
      return `
        ${stroke('M14 212 H392', C.line, 3)}
        ${[52, 88, 132, 176, 150, 168].map((h, i) => `<rect x="${36 + i * 52}" y="${212 - h}" width="32" height="${h}" rx="7" fill="${i === 3 ? C.gold : i > 3 ? C.line : C.muted}" opacity="${i > 3 ? 0.55 : 0.9}"/>`).join('')}
        <line x1="18" y1="64" x2="388" y2="64" stroke="${C.goldSoft}" stroke-width="4" stroke-dasharray="10 12"/>
        <path d="M330 96 L372 82 L374 124 C374 150 352 166 330 174 C308 166 286 150 286 124 L288 82 Z" fill="${C.bg}" stroke="${C.gold}" stroke-width="5"/>
        ${stroke('M312 128 L326 142 L350 110', C.goldSoft, 6)}`;
    case 'pfitzinger':
      return `
        ${stroke('M24 198 H376', C.line, 4)}
        <circle cx="200" cy="112" r="68" fill="${C.card}" stroke="${C.gold}" stroke-width="7"/>
        ${Array.from({ length: 12 }, (_, i) => {
          const a = (i * Math.PI) / 6;
          return ln(200 + Math.sin(a) * 54, 112 - Math.cos(a) * 54, 200 + Math.sin(a) * 64, 112 - Math.cos(a) * 64, i % 3 === 0 ? C.goldSoft : C.muted, i % 3 === 0 ? 5 : 3);
        }).join('')}
        <text x="200" y="130" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="56" font-weight="700">12</text>
        ${stroke('M200 44 V24', C.gold, 8)}
        ${stroke('M42 170 C104 142 168 150 230 170 C282 188 326 178 358 156', C.goldSoft, 6)}
        ${dot(358, 156, 9, C.gold)}`;
    case 'higdon':
      return `
        ${[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4, 5, 6].map((c) => {
          const hot = r === 2 && c === 4;
          return rc(46 + c * 44, 40 + r * 42, 32, 30, 6, hot ? C.gold : C.card, `stroke="${hot ? C.goldSoft : C.line}" stroke-width="3"`);
        }).join('')).join('')}
        ${stroke('M46 28 H322', C.goldSoft, 5)}
        ${stroke('M50 172 H350', C.line, 3)}
        <text x="200" y="218" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="44" font-weight="700">18 / 24 / 30</text>`;
    case 'daniels':
      return `
        ${stroke('M54 28 V194 H356', C.line, 5)}
        ${[0, 1, 2, 3].map((i) => stroke(`M54 ${168 - i * 36} H356`, C.card, 2)).join('')}
        ${stroke('M72 170 C128 150 172 116 214 84 C254 56 294 44 334 38', C.gold, 7)}
        ${[100, 152, 204, 256, 308].map((x, i) => dot(x, [158, 128, 96, 66, 48][i], 8, C.goldSoft)).join('')}
        <text x="292" y="104" fill="${C.goldSoft}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="36" font-weight="700">VDOT</text>
        ${stroke('M74 56 C106 72 128 92 146 118', C.muted, 4, 'stroke-dasharray="7 9"')}`;
    case 'hansons':
      return `
        ${stroke('M24 200 H376', C.line, 4)}
        ${[0, 1, 2].map((i) => `<path d="M${74 + i * 94} 166 L${118 + i * 94} 72 L${162 + i * 94} 166" fill="none" stroke="${i === 1 ? C.gold : C.goldSoft}" stroke-width="${i === 1 ? 9 : 6}" stroke-linejoin="round" opacity="${1 - i * 0.2}"/>`).join('')}
        ${[0, 1, 2].map((i) => dot(118 + i * 94, 64, 10, i === 1 ? C.gold : C.goldSoft)).join('')}
        <text x="200" y="232" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="46" font-weight="700">16</text>`;
    case 'douglas':
      return `
        <path d="M200 70 C154 46 102 44 54 62 V196 C102 178 154 180 200 204 C246 180 298 178 346 196 V62 C298 44 246 46 200 70 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="6" stroke-linejoin="round"/>
        ${stroke('M200 70 V204', C.goldSoft, 5)}
        ${[0, 1, 2].map((i) => stroke(`M80 ${92 + i * 26} H166`, i === 0 ? C.gold : C.muted, 4)).join('')}
        ${[0, 1, 2].map((i) => stroke(`M234 ${92 + i * 26} H320`, i === 0 ? C.gold : C.muted, 4)).join('')}
        ${stroke('M44 176 C92 156 140 164 184 188', C.goldSoft, 5, 'stroke-dasharray="8 10"')}
        ${dot(342, 46, 9, C.gold)}`;
    case 'esteve_lanao':
      return `
        ${stroke('M40 194 H368', C.line, 4)}
        ${stroke('M40 28 V194', C.line, 4)}
        ${stroke('M58 166 C112 158 164 134 214 104 C258 78 302 60 346 48', C.gold, 7)}
        ${[58, 132, 206, 280, 346].map((x, i) => dot(x, [166, 140, 106, 70, 48][i], 8, C.goldSoft)).join('')}
        ${stroke('M40 62 H368', C.muted, 3, 'stroke-dasharray="7 10"')}
        <text x="86" y="52" fill="${C.goldSoft}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="30" font-weight="700">16 недель</text>
        ${stroke('M320 36 V166 M320 36 L300 50 M320 36 L340 50', C.goldSoft, 4)}`;
    case 'toresdahl':
      return `
        <path d="M200 26 L304 62 V126 C304 166 258 194 200 214 C142 194 96 166 96 126 V62 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="7" stroke-linejoin="round"/>
        ${stroke('M124 116 H168 M232 116 H276', C.gold, 8)}
        ${rc(160, 96, 20, 40, 6, C.gold)}
        ${rc(220, 96, 20, 40, 6, C.gold)}
        ${stroke('M180 116 H220', C.gold, 8)}
        ${stroke('M164 154 C178 168 194 174 200 174 C206 174 222 168 236 154', C.goldSoft, 5)}
        <text x="200" y="92" text-anchor="middle" fill="${C.goldSoft}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="30" font-weight="700">12</text>`;
    case 'laily':
      return `
        <path d="M200 174 C148 138 110 106 110 72 C110 46 130 30 154 30 C174 30 190 42 200 58 C210 42 226 30 246 30 C270 30 290 46 290 72 C290 106 252 138 200 174 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="7" stroke-linejoin="round"/>
        ${[44, 32, 20].map((r) => `<circle cx="200" cy="100" r="${r}" fill="none" stroke="${C.goldSoft}" stroke-width="3" opacity="${0.35 + (44 - r) / 80}"/>`).join('')}
        ${stroke('M200 100 L200 66', C.gold, 6)}
        ${stroke('M200 100 L232 114', C.goldSoft, 6)}
        ${dot(200, 100, 7, C.gold)}
        <text x="200" y="214" text-anchor="middle" fill="${C.goldSoft}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="30" font-weight="700">16 недель</text>`;
    case 'casado':
      return `
        ${stroke('M40 198 H368', C.line, 4)}
        ${[60, 110, 160, 210, 260, 310].map((x, i) => `<rect x="${x}" y="${198 - [42, 70, 104, 138, 112, 84][i]}" width="34" height="${[42, 70, 104, 138, 112, 84][i]}" rx="7" fill="${i === 3 ? C.gold : i > 3 ? C.goldSoft : C.line}" opacity="${i === 3 ? 0.95 : 0.75}"/>`).join('')}
        ${stroke('M46 70 C108 86 160 118 220 130 C274 140 322 132 360 112', C.goldSoft, 6)}
        ${[90, 180, 270].map((x, i) => dot(x, [78, 128, 134][i], 8, C.gold)).join('')}`;
    case 'haugen':
      return `
        <circle cx="150" cy="112" r="84" fill="${C.card}" stroke="${C.gold}" stroke-width="7"/>
        <path d="M150 112 L150 28 A84 84 0 0 1 230 146 Z" fill="${C.gold}" opacity="0.85"/>
        <path d="M150 112 L230 146 A84 84 0 1 1 150 28 Z" fill="${C.line}" opacity="0.75"/>
        <text x="150" y="122" text-anchor="middle" fill="${C.bg}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="34" font-weight="700">80/20</text>
        ${[0, 1, 2, 3].map((i) => stroke(`M286 ${72 + i * 34} H366`, i === 0 ? C.gold : C.muted, 6)).join('')}
        ${[0, 1, 2].map((i) => dot(278, 72 + i * 34, 7, C.goldSoft)).join('')}
        ${stroke('M286 190 C310 176 338 176 366 190', C.goldSoft, 5)}`;
    case 'popov58':
      return `
        ${stroke('M18 206 H382', C.line, 4)}
        ${stroke('M60 206 L150 58 M340 206 L250 58', C.muted, 4)}
        ${stroke('M105 135 H295 M84 166 H316 M70 190 H330', C.line, 3, 'stroke-dasharray="14 12"')}
        ${stroke('M150 58 L250 58', C.gold, 6)}
        ${rc(118, 22, 164, 42, 12, C.card, `stroke="${C.gold}" stroke-width="4"`)}
        <text x="200" y="51" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="25" font-weight="700">2:15:17</text>
        ${dot(112, 148, 8, C.goldSoft)}
        ${dot(288, 148, 8, C.goldSoft)}`;
    case 'vanin42':
      return `
        <circle cx="200" cy="124" r="82" fill="${C.card}" stroke="${C.gold}" stroke-width="8"/>
        <circle cx="200" cy="124" r="66" fill="none" stroke="${C.line}" stroke-width="3"/>
        ${Array.from({ length: 12 }, (_, i) => {
          const a = (i * Math.PI) / 6;
          const x1 = 200 + Math.sin(a) * 54;
          const y1 = 124 - Math.cos(a) * 54;
          const x2 = 200 + Math.sin(a) * 64;
          const y2 = 124 - Math.cos(a) * 64;
          return ln(x1, y1, x2, y2, i % 3 === 0 ? C.goldSoft : C.muted, i % 3 === 0 ? 5 : 3);
        }).join('')}
        <text x="200" y="120" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="34" font-weight="700">1:03:51</text>
        <text x="200" y="148" text-anchor="middle" fill="${C.goldSoft}" font-family="'Roboto', sans-serif" font-size="15" font-weight="600">20 000 м · 1942</text>
        ${stroke('M180 24 H220', C.gold, 8)}
        ${stroke('M200 24 V38', C.gold, 8)}
        ${stroke('M38 198 C90 184 132 188 172 202', C.goldSoft, 5)}
        ${dot(38, 198, 8, C.goldSoft)}`;
    case 'baykov':
      return `
        ${stroke('M24 204 C120 180 170 140 230 110 C284 82 332 86 380 64', C.gold, 7)}
        ${[64, 126, 188, 250].map((x, i) => {
          const y = 74 + (i % 2) * 10;
          const col = i === 0 ? C.gold : C.goldSoft;
          return `<circle cx="${x}" cy="${y}" r="24" fill="${C.card}" stroke="${col}" stroke-width="4"/><path d="M${x - 8} ${y} L${x - 2} ${y + 6} L${x + 10} ${y - 8}" fill="none" stroke="${col}" stroke-width="4"/>`;
        }).join('')}
        ${dot(380, 64, 9, C.goldSoft)}
        ${stroke('M24 204 H380', C.line, 3)}`;
    case 'dzhumanazarov':
      return `
        <path d="M14 196 L98 78 L150 142 L208 54 L290 196 Z" fill="${C.line}" opacity="0.55"/>
        <path d="M208 54 L236 96 L216 92 L204 106 L190 86 Z" fill="${C.goldSoft}" opacity="0.8"/>
        ${stroke('M208 54 L250 196', C.gold, 7)}
        ${stroke('M120 196 C170 170 240 170 300 196', C.muted, 4)}
        <circle cx="326" cy="78" r="30" fill="${C.card}" stroke="${C.gold}" stroke-width="5"/>
        <text x="326" y="90" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="28" font-weight="700">3</text>
        ${stroke('M310 48 L326 32 L342 48', C.goldSoft, 4)}
        ${stroke('M300 196 H388', C.line, 4)}`;
    case 'moseev':
      return `
        <path d="M16 196 L84 112 L136 156 L194 84 L258 196 Z" fill="${C.line}" opacity="0.5"/>
        <rect x="256" y="52" width="94" height="124" rx="16" fill="${C.card}" stroke="${C.gold}" stroke-width="5"/>
        <text x="303" y="94" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="27" font-weight="700">1978</text>
        <text x="303" y="126" text-anchor="middle" fill="${C.goldSoft}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="23" font-weight="700">ЧЕ</text>
        ${stroke('M282 150 H324', C.goldSoft, 5)}
        ${dot(303, 170, 8, C.gold)}
        ${stroke('M20 196 H380', C.line, 3)}`;
    case 'smekhnova':
      return `
        ${stroke('M18 200 C90 188 150 196 220 184 C290 172 330 182 384 170', C.line, 4)}
        ${[48, 92, 136].map((x, i) => `<path d="M${x} 170 L${x + 16} ${116 - i * 10} L${x + 32} 170 Z" fill="${C.card}" stroke="${C.muted}" stroke-width="4"/><line x1="${x + 16}" y1="170" x2="${x + 16}" y2="186" stroke="${C.muted}" stroke-width="4"/>`).join('')}
        ${stroke('M220 184 C250 160 290 150 330 156', C.goldSoft, 5)}
        <circle cx="326" cy="84" r="30" fill="${C.card}" stroke="${C.gold}" stroke-width="5"/>
        <text x="326" y="94" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="26" font-weight="700">83</text>
        ${stroke('M326 54 V34', C.goldSoft, 4)}`;
    case 'egorova':
      return `
        ${stroke('M26 204 H374', C.line, 4)}
        ${rc(156, 112, 88, 92, 6, C.gold, 'opacity="0.9"')}
        ${rc(80, 146, 76, 58, 6, C.card, `stroke="${C.goldSoft}" stroke-width="4"`)}
        ${rc(244, 160, 76, 44, 6, C.card, `stroke="${C.muted}" stroke-width="4"`)}
        <text x="200" y="174" text-anchor="middle" fill="${C.bg}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="58" font-weight="700">1</text>
        ${[0, 1, 2].map((i) => `<path d="M40 ${40 + i * 18} Q200 ${0 + i * 18} 360 ${40 + i * 18}" fill="none" stroke="${i === 2 ? C.gold : C.line}" stroke-width="4"/>`).join('')}
        ${dot(200, 64, 10, C.goldSoft)}`;
    case 'arkhipova':
      return `
        ${stroke('M20 200 H380', C.line, 4)}
        ${[58, 106].map((x, i) => `<line x1="${x}" y1="${104 + i * 10}" x2="${x}" y2="196" stroke="${C.muted}" stroke-width="5"/><line x1="${x - 16}" y1="${104 + i * 10}" x2="${x + 44}" y2="${104 + i * 10}" stroke="${C.goldSoft}" stroke-width="5"/>`).join('')}
        ${stroke('M150 196 C210 176 260 152 310 112 C334 94 356 86 380 82', C.gold, 7)}
        <circle cx="336" cy="54" r="26" fill="${C.card}" stroke="${C.gold}" stroke-width="5"/>
        <text x="336" y="64" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="26" font-weight="700">3</text>`;
    case 'safronov':
      return `
        ${stroke('M18 202 H382', C.line, 4)}
        ${stroke('M40 190 C110 150 170 168 220 128 C270 88 318 110 372 66', C.goldSoft, 7)}
        <circle cx="292" cy="86" r="36" fill="${C.card}" stroke="${C.gold}" stroke-width="6"/>
        <text x="292" y="96" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="23" font-weight="700">2:09</text>
        ${dot(292, 86, 5, C.gold)}
        ${stroke('M48 66 H152', C.goldSoft, 6)}
        <text x="100" y="58" text-anchor="middle" fill="${C.goldSoft}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="20" font-weight="700">2010</text>`;
    case 'reunkov':
      return `
        ${stroke('M18 202 H382', C.line, 4)}
        ${stroke('M70 202 C120 140 170 96 220 54 C250 84 300 140 340 202', C.muted, 4, 'stroke-dasharray="14 12"')}
        ${stroke('M84 202 C132 148 178 108 222 70 C256 96 300 146 330 202', C.gold, 7)}
        <circle cx="330" cy="56" r="32" fill="${C.card}" stroke="${C.goldSoft}" stroke-width="5"/>
        <text x="330" y="68" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="28" font-weight="700">14</text>
        <circle cx="60" cy="64" r="12" fill="none" stroke="${C.muted}" stroke-width="4"/>
        <circle cx="82" cy="64" r="12" fill="none" stroke="${C.muted}" stroke-width="4"/>
        <circle cx="71" cy="84" r="12" fill="none" stroke="${C.muted}" stroke-width="4"/>`;
    case 'kashapov':
      return `
        ${stroke('M18 202 H382', C.line, 4)}
        ${Array.from({ length: 7 }, (_, i) => {
          const h = [44, 58, 38, 66, 48, 62, 32][i];
          return `<rect x="${42 + i * 48}" y="${200 - h}" width="30" height="${h}" rx="6" fill="${i === 3 ? C.gold : C.line}" opacity="${i === 3 ? 0.95 : 0.8}"/>`;
        }).join('')}
        <text x="200" y="84" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="56" font-weight="700">450</text>
        <text x="200" y="114" text-anchor="middle" fill="${C.goldSoft}" font-family="'Roboto', sans-serif" font-size="19" font-weight="600">км в неделю</text>`;
    case 'kiselev':
      return `
        ${stroke('M18 202 H382', C.line, 4)}
        ${[112, 288].map((x, i) => `<path d="M${x - 28} 150 H${x + 28} V118 H${x + 40} V96 H${x - 40} V118 H${x - 28} Z" fill="${C.card}" stroke="${C.gold}" stroke-width="5"/><line x1="${x}" y1="150" x2="${x}" y2="186" stroke="${C.goldSoft}" stroke-width="6"/><rect x="${x - 34}" y="186" width="68" height="14" rx="5" fill="${C.goldSoft}"/>`).join('')}
        <text x="112" y="138" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="25" font-weight="700">17</text>
        <text x="288" y="138" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="25" font-weight="700">19</text>
        ${stroke('M34 70 C120 54 200 90 280 60 C320 46 352 44 380 52', C.goldSoft, 5)}`;
    case 'yadgarov':
      return `
        <rect x="28" y="36" width="230" height="158" rx="16" fill="${C.card}" stroke="${C.line}" stroke-width="4"/>
        <circle cx="54" cy="60" r="6" fill="${C.gold}"/>
        <circle cx="74" cy="60" r="6" fill="${C.muted}"/>
        <circle cx="94" cy="60" r="6" fill="${C.muted}"/>
        <text x="66" y="142" fill="${C.gold}" font-family="monospace" font-size="46" font-weight="700">&lt;/&gt;</text>
        ${stroke('M288 190 C310 160 334 146 366 108', C.goldSoft, 6, 'stroke-dasharray="10 10"')}
        ${dot(288, 190, 9, C.gold)}
        ${dot(366, 108, 9, C.gold)}
        <text x="304" y="74" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="34" font-weight="700">2:14</text>`;
    case 'volume450':
      return `
        ${stroke('M24 200 H376', C.line, 4)}
        ${[64, 116, 168].map((x, i) => `<rect x="${x}" y="${200 - [52, 64, 46][i]}" width="38" height="${[52, 64, 46][i]}" rx="7" fill="${C.line}"/>`).join('')}
        ${stroke('M252 200 V92 M252 92 L356 48', C.gold, 8)}
        ${dot(356, 48, 9, C.goldSoft)}
        <text x="300" y="140" text-anchor="middle" fill="${C.gold}" font-family="'Roboto Condensed', 'Roboto', sans-serif" font-size="42" font-weight="700">450</text>
        <text x="300" y="172" text-anchor="middle" fill="${C.goldSoft}" font-family="'Roboto', sans-serif" font-size="17" font-weight="600">км/нед</text>`;
    case 'hrss_bars':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${[70, 48, 120, 80, 102, 58, 88].map((h, i) => rc(34 + i * 48, 196 - h, 30, h, 8, i === 2 ? C.gold : C.goldSoft, i === 2 ? 'opacity="0.82"' : 'opacity="0.32"')).join('')}
        ${stroke('M14 170 C70 162 110 132 160 138 C220 146 252 74 316 92 C344 100 366 118 388 112', C.gold, 7)}
        ${dot(160, 138, 8, C.goldSoft)}`;
    case 'form_waves':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${stroke('M12 176 C84 168 120 104 196 98 C264 92 310 66 388 52', C.gold, 8)}
        ${stroke('M12 186 C90 160 120 150 190 132 C250 116 300 142 388 118', C.goldSoft, 5)}
        ${ln(212, 62, 212, 188, C.muted, 3, 'stroke-dasharray="8 10"')}
        ${dot(212, 96, 10, C.goldSoft)}`;
    case 'slope_prof':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${stroke('M18 188 L106 120 L166 142 L246 70 L310 108 L382 52', C.gold, 8)}
        ${stroke('M18 196 L382 196', C.muted, 3, 'stroke-dasharray="8 10"')}
        ${[106, 246, 382].map((x, i) => dot(x, [120, 70, 52][i], 8, i === 2 ? C.goldSoft : C.gold)).join('')}`;
    case 'sport_watch':
      return `
        ${rc(146, 18, 108, 58, 18, C.line)}
        ${rc(146, 156, 108, 58, 18, C.line)}
        ${rc(116, 58, 168, 112, 30, C.card, `stroke="${C.gold}" stroke-width="6"`)}
        ${stroke('M144 116 H166 L178 94 L194 138 L208 108 H258', C.goldSoft, 5)}
        ${dot(200, 58, 5, C.gold)}`;
    case 'olympic_gold':
      return `
        ${stroke('M150 32 L200 76 L250 32', C.goldSoft, 8)}
        <circle cx="200" cy="128" r="62" fill="${C.card}" stroke="${C.gold}" stroke-width="8"/>
        <circle cx="200" cy="128" r="44" fill="none" stroke="${C.goldSoft}" stroke-width="3" stroke-dasharray="8 8"/>
        ${stroke('M200 92 L212 116 L238 120 L219 138 L224 164 L200 151 L176 164 L181 138 L162 120 L188 116 Z', C.gold, 5)}`;
    case 'marathon_road':
      return `
        ${stroke('M12 196 H388', C.line, 3)}
        ${stroke('M70 196 L164 64 M330 196 L236 64', C.muted, 4)}
        ${stroke('M200 196 V160 M200 142 V112 M200 94 V64', C.gold, 7, 'stroke-dasharray="14 14"')}
        ${ln(176, 64, 224, 64, C.goldSoft, 7)}
        ${dot(200, 64, 11, C.gold)}`;
    case 'load_ratio':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        <path d="M70 160 A130 130 0 0 1 330 160" fill="none" stroke="${C.line}" stroke-width="18" stroke-linecap="round"/>
        <path d="M70 160 A130 130 0 0 1 148 42" fill="none" stroke="${C.goldSoft}" stroke-width="18" stroke-linecap="round"/>
        <path d="M190 30 A130 130 0 0 1 250 38" fill="none" stroke="${C.gold}" stroke-width="18" stroke-linecap="round"/>
        ${ln(200, 160, 282, 82, C.gold, 8)}
        ${dot(200, 160, 15, C.goldSoft)}`;
    case 'fuel_bottle':
      return `
        ${rc(150, 58, 100, 144, 24, C.card, `stroke="${C.gold}" stroke-width="6"`)}
        ${rc(168, 28, 64, 32, 10, C.gold)}
        ${stroke('M168 116 H232 M168 146 H232', C.goldSoft, 6)}
        ${rc(286, 148, 52, 52, 12, C.goldSoft, 'opacity="0.45"')}
        ${dot(88, 92, 16, C.goldSoft)}${dot(108, 126, 9, C.muted)}`;
    case 'biomech':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${stroke('M28 180 C100 172 140 104 196 92 C252 80 310 58 372 42', C.gold, 8)}
        ${stroke('M28 186 C110 180 156 188 214 198 C270 208 330 192 372 174', C.goldSoft, 5)}
        ${dot(196, 92, 9, C.goldSoft)}${dot(372, 42, 8, C.gold)}
        ${ln(24, 82, 376, 82, C.muted, 2, 'stroke-dasharray="7 9"')}`;
    case 'monotony':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${[0,1,2,3,4,5,6].map((i) => rc(26 + i * 50, 196 - (i === 5 ? 96 : 74), 30, i === 5 ? 96 : 74, 8, i === 5 ? C.gold : C.line)).join('')}
        ${ln(20, 96, 380, 96, C.goldSoft, 4, 'stroke-dasharray="10 10"')}
        ${dot(200, 62, 10, C.goldSoft)}`;
    case 'shape_arcs':
      return `
        <circle cx="200" cy="116" r="74" fill="none" stroke="${C.line}" stroke-width="18"/>
        <circle cx="200" cy="116" r="74" fill="none" stroke="${C.gold}" stroke-width="18" pathLength="100" stroke-dasharray="72 28" transform="rotate(-90 200 116)" stroke-linecap="round"/>
        <circle cx="200" cy="116" r="42" fill="none" stroke="${C.goldSoft}" stroke-width="10" pathLength="100" stroke-dasharray="45 55" transform="rotate(-90 200 116)" stroke-linecap="round"/>
        ${dot(200, 116, 9, C.goldSoft)}`;
    case 'ef_dual':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${stroke('M18 164 C86 150 130 118 190 122 C254 126 306 88 380 72', C.gold, 7)}
        ${stroke('M18 124 C92 116 142 94 196 100 C258 106 316 76 380 58', C.goldSoft, 4)}
        ${ln(196, 40, 196, 190, C.muted, 2, 'stroke-dasharray="7 9"')}
        ${dot(196, 100, 8, C.goldSoft)}`;
    case 'weather_thermo':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${stroke('M20 180 C90 176 112 142 180 136 C250 130 320 150 380 174', C.gold, 7)}
        ${stroke('M28 72 C66 52 100 56 132 72 M54 48 C78 34 102 36 126 48', C.muted, 4)}
        ${dot(314, 76, 26, C.goldSoft)}${ln(314, 28, 314, 50, C.gold, 4)}`;
    case 'recovery_drop':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${stroke('M20 60 C70 54 100 108 158 128 C222 150 280 164 380 176', C.gold, 8)}
        ${stroke('M20 60 C78 54 112 84 170 100 C236 118 300 120 380 110', C.goldSoft, 4)}
        ${dot(158, 128, 9, C.goldSoft)}${dot(380, 176, 7, C.muted)}`;
    case 'ethiopia_sun':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        <path d="M200 146 L228 48 L244 146 Z" fill="${C.gold}" opacity="0.85"/>
        ${stroke('M18 198 L150 140 L250 152 L382 40', C.goldSoft, 6)}
        ${dot(382, 40, 8, C.gold)}`;
    case 'uk_road':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${stroke('M18 196 C90 180 160 172 220 132 C280 92 330 74 382 44', C.gold, 8)}
        ${stroke('M40 78 C90 40 140 52 182 76', C.goldSoft, 5)}
        ${dot(220, 132, 9, C.goldSoft)}${dot(382, 44, 7, C.muted)}`;
    case 'kenya_hill':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${stroke('M18 188 L120 116 L196 150 L292 72 L382 118', C.gold, 8)}
        ${dot(292, 72, 10, C.goldSoft)}
        <circle cx="98" cy="58" r="30" fill="${C.gold}" opacity="0.3"/>
        ${stroke('M98 28 V88 M68 58 H128', C.goldSoft, 4)}`;
    case 'track_finish':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${[0,1,2,3].map((i) => stroke(`M20 ${176-i*18} C110 ${128-i*18} 210 ${68-i*18} 380 ${34-i*18}`, i===1?C.gold:C.goldSoft, i===1?8:4)).join('')}
        ${stroke('M302 24 V190', C.gold, 6)}
        ${dot(302, 106, 9, C.goldSoft)}`;
    case 'news':
    default:
      return `
        <rect x="20" y="22" width="104" height="104" rx="22" fill="${C.gold}" opacity="0.16" stroke="${C.gold}" stroke-width="4"/>
        ${stroke('M72 46 V102 M44 74 H100', C.gold, 8)}
        ${[150, 184, 214].map((y, i) => stroke(`M156 ${y} H${i === 1 ? 292 : 344}`, i === 0 ? C.goldSoft : C.muted, 8)).join('')}
        ${[150, 184, 214].map((y, i) => dot(134, y, 7, i === 0 ? C.gold : C.dim)).join('')}
        ${stroke('M352 132 L363 158 L390 168 L363 178 L352 204 L341 178 L314 168 L341 158 Z', C.gold, 5)}`;
  }
}

// Библиотека иллюстраций для обложек. Ключи должны совпадать с case в art().
// Ключевые слова используются для автоматического подбора рисунка под тему.
export const ART_KEYWORDS = {
  form: 'форма, оценка, прогноз, кривая, рост, результаты',
  year: 'год, итоги, месяцы, объём, статистика',
  plan: 'план, подготовка, недели, старт, периодизация, календарь',
  readiness: 'готовность, восстановление, сон, режим, утро',
  lactate: 'лактат, порог, кривая, интенсивность',
  long: 'длинная, маршрут, горы, выносливость, дистанция',
  gap: 'gap, рельеф, горки, темп, профиль, высота',
  missed: 'пропуск, календарь, тренировки, статус, перенос',
  forecast: 'прогноз, интервал, время, результат, темп',
  races: 'старты, флаги, приоритет, гонки, соревнования',
  diary: 'дневник, записи, заметки, блокнот',
  intervals: 'интервалы, отрезки, скорость, повторения',
  peak: 'пик, объём, кривая, максимум, вершина',
  scale: 'шкала, борг, оценка, 1-10, усилие',
  steady: 'темповая, ровный темп, непрерывный бег',
  recovery: 'восстановление, лёгкий бег, волны, отдых',
  volume: 'недельный объём, километры, дни недели',
  record: 'рекорд, pb, личный рекорд, цель, галочка',
  book: 'книга, дневник, записи, журнал, тетрадь',
  revise: 'корректировка, пересборка, план, изменения',
  statuses: 'статусы, тренировки, выполнено, пропущено, отдых',
  smooth: 'ctl, форма, нагрузка, долгосрочная',
  spikes: 'atl, усталость, острая нагрузка, пики',
  ratio: 'acwr, отношение, зоны, нагрузка',
  steps: 'ramp rate, прирост, ступени, рост нагрузки',
  vdot: 'vdot, vo2max, темпы, скорость, эффективный',
  rings: 'marathon shape, готовность, марафон, кольца',
  heartbeat: 'trimp, hrss, пульс, нагрузка, кардио',
  pulse: 'пульс, чсс, кардиограмма, мифы, частота сердечных сокращений',
  pace: 'pace load, темп, порог, скорость',
  ef: 'ef, efficiency factor, эффективность, сердце, экономичность',
  decoupling: 'decoupling, дрейф, половины, пульс, устойчивость',
  key: 'ключ, api, доступ, подключение, intervals.icu, инструкция',
  deepseek_key: 'deepseek, токен deepseek, api key deepseek, оплата, пополнить, opencode.ai, byok',
  world_card: 'карта, плати по всему миру, оплата, пополнение, deepseek, виртуальная карта, сбп',
  zones: 'пульсовые зоны, зоны, пульс, интенсивность',
  elite_zones: 'элита, темп и пульс, дистанции, 5 км, 10 км, марафон, мировые рекорды',
  footstrike: 'с пятки, с носка, техника бега, приземление, стопа, cadence, каденс',
  volume_guard: 'как не надо увеличивать объём, объём, прогрессия, перегрузка, правило 10 процентов',
  ceiling: 'потолок объёма, лимит, ограничение, предел',
  ai: 'ии, нейросеть, агент, помощник, модель',
  efforts: 'best efforts, лучшие усилия, дистанции',
  endurance: 'durability, выносливость, длинная, запас',
  hrmax: 'hrmax, максимальный пульс, сердце',
  rr: 'hrv, вариабельность, ритм, интервалы rr',
  gauge: 'readiness, готовность, датчик, прогресс',
  dial: 'rpe, шкала, усилие, спидометр',
  balance: 'tsb, баланс, нагрузка, восстановление',
  oxygen: 'vo2max, кислород, мпк, молекулы',
  backtest: 'бэктест, проверка, прогноз, прошлое',
  crossing: 'бег и торговля, биржа, трейдер, биржевая торговля, пересечение, риск, аналогия',
  windows: 'временное окно, окна, 35, 90, 220 дней, форма',
  hills: 'горки, подъёмы, бег в гору, повторы',
  rangebar: 'интервал прогноза, коридор, диапазон',
  mix: 'качественная тренировка, микс, интервалы, темп',
  checkpoint: 'контрольный старт, флаг, проверка, старт b',
  hyperbola: 'критическая скорость, d′, гипербола, cs',
  formula: 'карвонен, формула, резерв пульса',
  sleep: 'сон, оценка сна, луна, ночь, восстановление',
  baseline: 'пульс покоя, утро, база, восход',
  pie: '80/20, правило, доли, круг, интенсивность',
  lock: 'предрегистрация, фиксация, замок, прогноз',
  bell: 'приор, распределение, колокол, веса',
  progression: 'прогрессивная пробежка, рост темпа, прогрессия',
  chat: 'промпт, чат, запрос, ии, вопрос',
  tokens: 'токен, токены, языковая модель, стоимость',
  decline: 'танака, формула, возраст, снижение, пульс',
  powerlaw: 'степенная зависимость, время, дистанция, закон',
  range: 'резерв пульса, hrr, диапазон, пульс',
  taper: 'тейпер, снижение объёма, старт, подводка',
  deload: 'разгрузочная неделя, разгрузка, восстановление',
  regression: 'эвристика, регрессия, прогноз, точки',
  anchor: 'якорь, опорное усилие, цель, прицел',
  pfitzinger: 'пит пфитцингер, pfitzinger, advanced marathoning, олимпийский марафонец, физиолог',
  higdon: 'хэл хигдон, hal higdon, novices, планы марафона, 18 недель, 24 недели, 30 недель',
  daniels: 'джек дэниелс, jack daniels, vdot, daniels running formula, тренер, физиолог',
  hansons: 'хансоны, хансон, люк хамфри, hansons, marathon method, 16 недель',
  douglas: 'скотт даглас, scott douglas, advanced marathoning, писатель, соавтор',
  esteve_lanao: 'эстеве ланао, esteve-lanao, марафон, прогноз, макроцикл, исследование',
  toresdahl: 'торесдал, toresdahl, силовая подготовка, марафон, травмы, исследование',
  laily: 'лайли, laily, сердце, мрт, марафон, исследование, кардиология',
  casado: 'касадо, casado, периодизация, интенсивность, обзор, элита',
  haugen: 'хауген, haugen, 80/20, объём, элита, норвегия, обзор',
  popov58: 'попов, сергей попов, 1958, марафон, чемпион европы',
  vanin42: 'ванин, феодосий ванин, 1942, рекорд, марафон, ссср',
  baykov: 'байков, виктор байков, чемпион ссср, марафон, 1962',
  dzhumanazarov: 'джуманазаров, сатымкул, олимпиада 1980, марафон, киргизия',
  moseev: 'мосеев, леонид мосеев, чемпион европы 1978, марафон, челябинск',
  smekhnova: 'смехнова, раиса смехнова, марафон, чемпионат мира 1983, кросс',
  egorova: 'егорова, валентина егорова, олимпиада 1992, марафон, барселона',
  arkhipova: 'архипова, татьяна архипова, стипльчез, марафон, лондон 2012',
  safronov: 'сафронов, дмитрий сафронов, чемпионат европы 2010, марафон',
  reunkov: 'реунков, алексей реунков, олимпиада 2012, марафон, 2:13',
  kashapov: 'кашапов, равиль кашапов, 450 км, объём, марафон, олимпиада 1988',
  kiselev: 'киселёв, степан киселёв, чемпион россии, марафон, казань',
  yadgarov: 'ядгаров, искандер ядгаров, программист, марафон, москва',
  volume450: '450 км в неделю, объём, кашапов, нагрузка, марафон',
  news: 'новости, что нового, изменения, анонс, обновление',
  start: 'старт, начать, новичок, с нуля, первые шаги, дорожка',
  runwalk: 'бег-ходьба, чередование, ходьба, темп новичка, разговорный темп',
  rhythm: 'регулярность, частота, неделя, дни тренировок, режим, привычка',
  warmup: 'разминка, заминка, перед бегом, суставы, подготовка, растяжка',
  shoe: 'обувь, кроссовки, беговые кроссовки, выбор обуви, экипировка',
  plate: 'питание, еда, рацион, белок, углеводы, вода, после пробежки',
  recharge: 'восстановление, сон, отдых, заряд, батарея, восстановление после бега',
  nurmi: 'нурми, пааво нурми, финляндия, летучий финн, олимпиада 1924, стайер',
  zatopek: 'затопек, эмиль затопек, чешский локомотив, хельсинки 1952, три золота',
  bikila: 'бикила, абэбе бикила, эфиопия, марафон 1960, босиком',
  bannister: 'баннистер, роджер баннистер, миля, 4 минуты, 1954, оксфорд',
  kuts: 'куц, владимир куц, мельбурн 1956, советский стайер, рваный бег',
  bolotnikov: 'болотников, пётр болотников, рим 1960, 10000 метров, советский стайер',
  moscow: 'московский марафон, москва, кремль, лужники, марафон россии',
  kazan: 'казанский марафон, казань, кул-шариф, татарстан, марафон',
  whitenights: 'белые ночи, санкт-петербург, питер, разводной мост, нева, марафон',
  siberia: 'сибирский марафон, омск, иртыш, тайга, сибирь, марафон',
  roadlife: 'дорога жизни, блокада, ленинград, зимний марафон, ладога',
  boston: 'бостонский марафон, бостон, 1897, world marathon majors, марафон',
  why_api: 'api, агенты, зачем бегуну, данные, вопросы к данным, автоматизация',
  opencode_connect: 'opencode, подключение, mcp, токен, инструкция, 5 минут',
  first_chat: 'первый разговор, агент, недельный разбор, форма, прогноз, чат',
  agent_plan: 'агент и план, неделя, сдвинуть тренировки, адаптация, календарь',
  activity_insight: 'пробежка, rpe, gap, погода, интервалы, аналитика',
  morning_report: 'автоматизация, сводка, отчёт, cron, утренняя сводка, без чата',
  mcp_dev: 'mcp, разработчики, инструменты, ресурсы, промпты, скоупы',
  agent_security: 'безопасность, агенты, скоупы, токены, что можно менять',
  season_limits: 'сезон, сравнение годов, ограничитель, цифры, марафон shape',
  prompt_sheet: 'промпты, сценарии, opencode, cli, шпаргалка, 10 промптов',
  ai_intro: 'зачем бегуну ии, нейросеть, помощник, тренировки, обычная жизнь',
  ai_prompt: 'как просить ии, промпт, контекст, уточнения, проверка фактов',
  ai_everyday: 'ии в повседневных задачах, неделя, покупки, документы, поездка',
  ai_mistakes: 'ошибки ии, безопасность, галлюцинации, проверка, нельзя доверять',
  hrss_bars: 'hrss, trimp, нагрузка, пульс, интервалы, кардио',
  form_waves: 'ctl, atl, tsb, форма, усталость, баланс, окна',
  slope_prof: 'gap, рельеф, горки, уклон, темп, профиль',
  sport_watch: 'часы, garmin, coros, polar, suunto, apple watch, обзор, гаджет',
  olympic_gold: 'кипчоге, олимпиада, медаль, марафон, кения, рекорд',
  marathon_road: 'киптум, марафон, дорога, финиш, рекорд, кения',
  load_ratio: 'acwr, ramp rate, monotony, нагрузка, перегрузка, баланс',
  fuel_bottle: 'питание, углеводы, электролиты, вода, гель, марафон, длинная',
  biomech: 'биомеханика, физиология, локомоция, минети, энергозатраты, рельеф, бег',
  monotony: 'monotony, монотонность, strain, фостер, нагрузка, rpe, восстановление',
  shape_arcs: 'marathon shape, готовность к марафону, объём, длинная, форма',
  ef_dual: 'эффективность бега, ef, decoupling, дрейф пульса, экономичность',
  weather_thermo: 'погода, жара, влажность, ветер, высота, темп, термометр',
  recovery_drop: 'восстановление, интервалы, полумарафон, марафон, отдых, сон',
  ethiopia_sun: 'гебреселассие, эфиопия, марафон, олимпиада, рекорд',
  uk_road: 'рэдклифф, британия, лондон, марафон, рекорд, женщина',
  kenya_hill: 'косгей, кения, чикаго, марафон, рекорд, женщина',
  track_finish: 'мо фара, британия, олимпиада, трек, 5000, 10000, марафон',
};

export const ART_KEYS = Object.keys(ART_KEYWORDS);

export function suggestArt(text, exclude = []) {
  const hay = String(text || '').toLowerCase();
  const used = new Set(exclude);
  const scored = [];
  for (const [key, raw] of Object.entries(ART_KEYWORDS)) {
    let score = 0;
    let hit = '';
    for (const kw of raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)) {
      if (kw && hay.includes(kw) && kw.length > hit.length) {
        hit = kw;
        score = Math.max(score, kw.length);
      }
    }
    if (score > 0) scored.push({ key, score, used: used.has(key) });
  }
  scored.sort((a, b) => Number(a.used) - Number(b.used) || b.score - a.score);
  if (scored.length > 0 && (!scored[0].used || scored.every((s) => s.used))) {
    return { art: scored[0].key, matched: scored[0].score > 0 ? true : false };
  }
  const fallback = ART_KEYS.find((key) => !used.has(key)) || ART_KEYS[0];
  return { art: fallback, matched: false };
}
