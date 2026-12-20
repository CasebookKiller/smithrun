// src/components/BrandLogo.tsx
//
// Словесный знак smith.run (#15: smth контуром, run заливкой). Название
// бренда не хардкодим: оно приходит в label и уходит в alt.
// compact — в шапке приложения на узких экранах показываем только знак
// s-маршрут из логотипа (logo-mark.svg), чтобы кнопки помещались в одну строку.

import { withBase } from '../lib/router';

interface Props {
  label: string;
  compact?: boolean;
}

export default function BrandLogo({ label, compact = false }: Props) {
  const word = withBase('/logo-smithrun.svg');
  const mark = withBase('/logo-mark.svg');

  if (compact) {
    return (
      <picture>
        <source media="(max-width: 560px)" srcSet={mark} />
        <img
          className="brand-logo"
          src={word}
          alt={label}
          decoding="async"
        />
      </picture>
    );
  }

  return (
    <img
      className="brand-logo"
      src={word}
      alt={label}
      decoding="async"
    />
  );
}
