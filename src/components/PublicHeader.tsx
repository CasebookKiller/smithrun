// src/components/PublicHeader.tsx
//
// Единая шапка публичных страниц СмитРан. После запуска «Маршрутов»
// добавим сюда пункт «Маршруты»; пока в навигации 4 стабильных раздела.

import AppIcon from './AppIcon';
import BrandLogo from './BrandLogo';
import { learnPath, withBase } from '../lib/router';
import { getRoutesWindow } from '../lib/routesWindow';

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
        {getRoutesWindow().active && (
          <a href={withBase('/marshruty')}>Маршруты</a>
        )}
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
