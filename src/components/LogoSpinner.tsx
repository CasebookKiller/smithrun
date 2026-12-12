// src/components/LogoSpinner.tsx
//
// Загрузка в стиле логотипа.
//   word — стартовый экран приложения: словесный знак, по которому бежит свет;
//   dots — подгрузка данных: три квадратные точки (как период в знаке) пульсируют;
//   mark / inline — знак с переливанием, если понадобится в карточках.
// Форма знака берётся из SVG через CSS-маску, цвет один — золото.

import { withBase } from '../lib/router';

type Variant = 'word' | 'dots' | 'mark' | 'inline';

interface Props {
  variant?: Variant;
  label?: string;
}

export default function LogoSpinner({ variant = 'dots', label = 'Загрузка' }: Props) {
  if (variant === 'dots') {
    return (
      <span className="logo-dots" role="status" aria-label={label}>
        <i />
        <i />
        <i />
      </span>
    );
  }

  const src = withBase(variant === 'word' ? '/logo-smithrun.svg' : '/favicon.svg');
  const mask = `url("${src}")`;

  return (
    <span
      className={`logo-spinner logo-spinner--${variant}`}
      role="status"
      aria-label={label}
      style={{ WebkitMaskImage: mask, maskImage: mask }}
    />
  );
}
