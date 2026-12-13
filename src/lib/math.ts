// src/lib/math.ts
//
// Формулы в статьях: LaTeX → HTML через KaTeX.
// Ошибку рендера не роняем — показываем исходный текст.

import katex from 'katex';

export function renderMath(tex: string, displayMode = false): string {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      output: 'htmlAndMathml',
    });
  } catch {
    return tex;
  }
}

/** Грубый текст из формулы — для meta-описаний и поиска. */
export function mathToPlain(text: string): string {
  return String(text)
    .replace(/\$([^$]+)\$/g, (_m, tex) =>
      String(tex)
        .replace(/\\(?:mathrm|text)\{([^}]*)\}/g, '$1')
        .replace(/\\times/g, '×')
        .replace(/\\cdot/g, '·')
        .replace(/\\approx/g, '≈')
        .replace(/\\ge/g, '≥')
        .replace(/\\le/g, '≤')
        .replace(/[{}\\]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    );
}
