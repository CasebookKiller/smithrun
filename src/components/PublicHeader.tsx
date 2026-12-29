// src/components/PublicHeader.tsx
//
// Единая шапка публичных страниц СмитРан: Знания, Забеги, Тарифы.
// «Маршруты года» в шапку не выносим: название «Маршруты» зарезервировано
// под будущий сервис планирования маршрутов по тепловой карте.

import AppIcon from './AppIcon';
import BrandLogo from './BrandLogo';
import { learnPath, withBase } from '../lib/router';

export default function PublicHeader({
  brand,
  authenticated = false,
  onLogin,
  onBack,
}: {
  brand: string;
  authenticated?: boolean;
  onLogin?: () => void;
  onBack?: () => void;
}) {
  const home = withBase('/');
  return (
    <header className="landing-header">
      <a className="landing-brand" href={home}>
        <BrandLogo label={brand} />
      </a>
      <nav className="landing-nav" aria-label="Основная навигация">
        <a href={learnPath()}>Знания</a>
        <a href={withBase('/races')}>Забеги</a>
        <a href={withBase('/tariffs')}>Тарифы</a>
      </nav>
      {authenticated ? (
        onBack ? (
          <button type="button" className="landing-login" onClick={onBack}>
            <AppIcon name="arrow_back" size={17} />
            <span>В приложение</span>
          </button>
        ) : (
          <a className="landing-login" href={withBase('/#/')}>
            <AppIcon name="arrow_back" size={17} />
            <span>В приложение</span>
          </a>
        )
      ) : onLogin ? (
        <button type="button" className="landing-login" onClick={onLogin}>
          <AppIcon name="login" size={17} />
          <span>Войти</span>
        </button>
      ) : (
        <a className="landing-login" href={withBase('/#/')}>
          <AppIcon name="login" size={17} />
          <span>Войти</span>
        </a>
      )}
    </header>
  );
}
