// src/components/LogoSpinner.tsx
//
// Загрузка в стиле логотипа.
//   word — стартовый экран приложения: словесный знак #15, по которому бежит свет;
//   dots — подгрузка данных: три золотые точки пульсируют;
//   mark / inline — знак s-маршрута (logo-mark.svg) с переливанием, если понадобится в карточках.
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

  const src = withBase(variant === 'word' ? '/logo-smithrun.svg' : '/logo-mark.svg');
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
