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
