// src/pages/YearRecapPage.tsx
//
// Итоги года: свайп-слайды (тип года, месяцы, ритм, рекорды, старты),
// сохранение слайда в PNG 1080×1920 и дополнительная карточка периода.

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type YearRecap } from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import LogoSpinner from '../components/LogoSpinner';
import PeriodCardDialog from '../components/PeriodCardDialog';
import YearStorySlides from '../components/YearStorySlides';
import { withBase } from '../lib/router';
import { getRoutesWindow } from '../lib/routesWindow';

interface Props {
  year?: number;
  allowHideLogo?: boolean;
  isOwner?: boolean;
  onBack: () => void;
  onHome: () => void;
}

export default function YearRecapPage({
  year,
  allowHideLogo = false,
  isOwner = false,
  onBack,
  onHome,
}: Props) {
  const [recap, setRecap] = useState<YearRecap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [retry, setRetry] = useState(0);
  const routesWindow = getRoutesWindow();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    api
      .trainingYearRecap(year)
      .then((res) => {
        if (!alive) return;
        setRecap(res.recap);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setError('Не удалось загрузить итоги года.');
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [year, retry]);

  return (
    <div className="timeline">
      <h1 className="sr-only">Итоги года</h1>
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="emoji_events" label="Итоги года" onClick={onHome} />
        <div className="header-spacer" />
      </header>

      <main className="timeline-main year-recap">
        {loading && (
          <div className="prep-hint">
            <LogoSpinner /> Собираем итоги года…
          </div>
        )}
        {error && (
          <div className="timeline-error">
            {error}{' '}
            <Button text size="small" onClick={() => setRetry((v) => v + 1)}>
              Повторить
            </Button>
          </div>
        )}

        {!loading && !error && recap && (
          <>
            <YearStorySlides recap={recap} isOwner={isOwner} />

            {routesWindow.active && routesWindow.year === recap.year && (
              <section className="account-card routes-year-promo">
                <div className="account-card-head">
                  <span className="account-title">
                    <AppIcon name="movie" size={20} /> Маршруты года
                  </span>
                  <span className="survey-state is-on">
                    сборка до 31 января
                  </span>
                </div>
                <div className="account-hint">
                  Соберите ролик из GPS-пробежек за {recap.year} год: города и
                  районы, любимые маршруты и самая длинная пробежка на
                  3D-карте и глобусе. Бесплатный тизер 10 секунд, полный ролик
                  28 секунд — в «СмитРан Про». Бегать в январе не обязательно —
                  ролик собирается по всем пробежкам за год.
                </div>
                <div className="account-actions">
                  <a
                    className="p-button p-component routes-year-promo-btn"
                    href={withBase('/marshruty')}
                  >
                    <AppIcon name="movie" size={17} />
                    <span>Собрать Маршруты года</span>
                  </a>
                </div>
              </section>
            )}

            <section className="account-card year-card-extra">
              <div className="account-card-head">
                <span className="account-title">
                  <AppIcon name="calendar_month" size={20} /> Ещё один формат
                </span>
              </div>
              <div className="account-hint">
                Если нужна классическая карточка года со столбиками по месяцам
                или хитмэпом — она открывается в формате 9:16, 4:5, 1:1 и
                1.91:1.
              </div>
              <div className="account-actions">
                <Button outlined onClick={() => setCardOpen(true)}>
                  <AppIcon name="calendar_month" size={17} />
                  <span>Карточка года</span>
                </Button>
              </div>
            </section>
          </>
        )}
      </main>

      {cardOpen && recap && (
        <PeriodCardDialog
          key={`year-card-${recap.year}`}
          visible={cardOpen}
          onHide={() => setCardOpen(false)}
          initialPeriod="year"
          initialAnchor={`${recap.year}-12-31`}
          allowHideLogo={allowHideLogo}
          isOwner={isOwner}
        />
      )}
    </div>
  );
}
