// src/pages/RoutesPage.tsx
//
// «Маршруты года»: публичная страница-воронка и рабочее место для
// авторизованных (сборка ролика, история, скачивание).

import { useState } from 'react';
import { Button } from 'primereact/button';

import AppIcon from '../components/AppIcon';
import EarlyAccessDialog, { hasEarlyAccessRequest } from '../components/EarlyAccessDialog';
import PublicHeader from '../components/PublicHeader';
import ChannelLinks from '../components/ChannelLinks';
import RoutesVideoCard from '../components/RoutesVideoCard';
import { learnPath, withBase } from '../lib/router';
import { isVkMiniApp } from '../lib/miniApp';
import { useSeo } from '../lib/seo';
import { metrikaGoal } from '../lib/metrica';
import { getRoutesWindow } from '../lib/routesWindow';

const STEPS = [
  {
    n: '01',
    title: 'Загрузите историю Strava или подключите часы',
    text: 'Архив Strava, Garmin, COROS, Polar, Suunto, Zepp или Intervals.icu — GPS-маршруты попадут в один журнал.',
  },
  {
    n: '02',
    title: 'СмитРан соберёт маршруты за год',
    text: 'Города и районы, любимые маршруты и самая длинная пробежка — на 3D-карте и глобусе.',
  },
  {
    n: '03',
    title: 'Получите ролик для соцсетей',
    text: 'Бесплатный тизер 10 секунд — сразу. Полный ролик 28 секунд в вертикальном формате 9:16 — в «СмитРан Про».',
  },
];

const FEATURES = [
  {
    icon: 'public',
    title: '3D-карта и глобус',
    text: 'Полёт над городами года, любимые маршруты и самая длинная пробежка — как в приложении, только в ролике.',
  },
  {
    icon: 'map',
    title: 'Города и районы',
    text: 'Видно, где вы бегали в течение года: города, районы и домашние маршруты.',
  },
  {
    icon: 'movie',
    title: '9:16 для соцсетей',
    text: 'Вертикальный ролик с музыкой из библиотеки СмитРан — удобно публиковать в Reels, Shorts и VK Клипах.',
  },
];

const FAQ = [
  {
    q: 'Когда доступны Маршруты года?',
    a: 'Сборка открыта с 1 декабря по 31 января. 1 февраля она закрывается и снова открывается 1 декабря. В следующем году — больше сцен и анимаций.',
  },
  {
    q: 'Сколько стоит ролик «Маршруты года»?',
    a: 'Один бесплатный тизер 10 секунд доступен каждому аккаунту за сборку. Полный ролик 28 секунд и до четырёх полных роликов за сборку входят в «СмитРан Про».',
  },
  {
    q: 'Откуда берутся маршруты?',
    a: 'Из GPS-пробежек в вашем журнале: импорт архива Strava, синхронизация часов или загрузка FIT/GPX/TCX.',
  },
  {
    q: 'Как получить готовый ролик?',
    a: 'Соберите его на этой странице в приложении. Если Telegram привязан к аккаунту, ролик придёт в чат с ботом; также его можно скачать на сайте.',
  },
  {
    q: 'Сколько хранится ролик?',
    a: 'Активный ролик хранится 5 дней, затем без Telegram переносится в архив на 30 дней. Перед удалением придут напоминания.',
  },
];

export default function RoutesPage({
  brand,
  authenticated = false,
  testAccessOpen = false,
  onLogin,
  onRegister,
  onOpenYear,
}: {
  brand: string;
  authenticated?: boolean;
  testAccessOpen?: boolean;
  onLogin: () => void;
  onRegister: () => void;
  onOpenYear?: () => void;
}) {
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [requestSent, setRequestSent] = useState(() => hasEarlyAccessRequest());
  const routesWindow = getRoutesWindow();
  const routesActive = routesWindow.active;
  const routesYear = routesWindow.year;
  const primaryLabel = authenticated
    ? 'Собрать Маршруты года'
    : testAccessOpen
      ? requestSent
        ? 'Анкета отправлена'
        : 'Участвовать в раннем доступе'
      : 'Получить ранний доступ';

  useSeo({
    title: `Маршруты года — 3D-карта пробежек и ролик для соцсетей — ${brand}`,
    description:
      'СмитРан собирает ваши GPS-пробежки за год на 3D-карте и глобусе: города, районы, любимые маршруты. Бесплатный тизер 10 секунд, полный ролик 28 секунд в «СмитРан Про». Сборка открыта с 1 декабря по 31 января.',
    path: '/marshruty',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Маршруты года — пробежки за год на 3D-карте',
        url: 'https://smthrun.ru/marshruty',
        inLanguage: 'ru',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  });

  const goPrimary = () => {
    metrikaGoal('routes_cta_click');
    if (authenticated) {
      document
        .getElementById('routes-workspace')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setWaitlistOpen(true);
  };

  const goLogin = () => {
    metrikaGoal('landing_login_click');
    onLogin();
  };

  return (
    <div className="lt-page mr-page">
      <PublicHeader
        brand={brand}
        authenticated={authenticated}
        onLogin={goLogin}
        onBack={onOpenYear}
      />

      <main className="lt-main mr-main">
        <section className="mr-hero">
          <div className="mr-hero-copy">
            <div className="lt-kicker">Маршруты года</div>
            <h1>Твои пробежки за год — на 3D-карте и глобусе</h1>
            <p className="lt-lead">
              Города, районы, любимые маршруты и самая длинная пробежка.
              Импортируешь историю Strava или подключаешь часы — получаешь
              красивый вертикальный ролик для соцсетей.
            </p>
            {routesActive ? (
              <div className="mr-season-note">
                Сборка Маршрутов {routesYear} года открыта с 1 декабря по
                31 января. Бегать в январе не обязательно — ролик собирается
                по вашим пробежкам за весь год.
              </div>
            ) : (
              <div className="mr-season-note mr-season-note--closed">
                Сборка Маршрутов года завершена. Маршруты{' '}
                {routesWindow.nextYear} откроются 1 декабря. В следующем году —
                больше сцен и анимаций.
              </div>
            )}
            <div className="lt-hero-actions">
              {routesActive ? (
                <Button onClick={goPrimary}>
                  <AppIcon name="movie" size={18} />
                  <span>{primaryLabel}</span>
                </Button>
              ) : (
                <a
                  className="lt-promo-btn"
                  href={learnPath('kak-perenesti-istoriyu-iz-strava')}
                >
                  Подготовить историю Strava
                  <AppIcon name="arrow_forward" size={15} />
                </a>
              )}
              {!authenticated && (
                <Button severity="secondary" outlined onClick={goLogin}>
                  <AppIcon name="login" size={18} />
                  <span>Войти</span>
                </Button>
              )}
            </div>
            {!authenticated && (
              <div className="lt-hero-secondary">
                <button
                  type="button"
                  className="lt-hero-invite"
                  onClick={() => {
                    metrikaGoal('landing_register_click');
                    onRegister();
                  }}
                >
                  У меня есть приглашение
                </button>
              </div>
            )}
            <div className="mr-hero-links">
              <a href={learnPath('kak-perenesti-istoriyu-iz-strava')}>
                Как перенести историю из Strava
                <AppIcon name="arrow_forward" size={15} />
              </a>
            </div>
          </div>

          <div className="mr-hero-visual">
            <div className="mr-phone">
              <video
                className="mr-phone-video"
                src={withBase('/media/routes-demo-preview.mp4')}
                poster={withBase('/media/routes-demo-poster.jpg')}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="Пример ролика «Маршруты года»"
              />
            </div>
            <div className="lt-routes-caption">
              <b>Маршруты · 2026</b>
              <span>пример ролика · 28 секунд</span>
            </div>
            <a
              className="mr-demo-link"
              href={withBase('/media/routes-demo-full.mp4')}
              target="_blank"
              rel="noreferrer"
            >
              Смотреть полный пример со звуком
              <AppIcon name="arrow_forward" size={14} />
            </a>
          </div>
        </section>

        {authenticated && routesActive && routesYear && (
          <div id="routes-workspace" className="mr-workspace">
            <RoutesVideoCard year={routesYear} />
          </div>
        )}

        {!routesActive && (
          <section className="mr-dev-block">
            <div className="mr-dev-copy">
              <div className="lt-kicker">Пока Маршруты закрыты</div>
              <h2>Не ждите декабря — используйте API и MCP</h2>
              <p>
                Пока сборка Маршрутов года спит до 1 декабря, ваши данные уже
                доступны через REST API v1 и MCP-сервер СмитРан. Подключите
                агента к OpenCode, Claude Code или Cursor — он заберёт
                пробежки, GPS-потоки, форму и маршруты и поможет собрать свою
                визуализацию или ролик, а заодно встроит беговые данные в ваш
                проект.
              </p>
              <div className="lt-promo-actions">
                <a
                  className="lt-promo-btn"
                  href={withBase('/developers')}
                  onClick={() => metrikaGoal('routes_closed_dev_click')}
                >
                  Подключить MCP и API
                  <AppIcon name="arrow_forward" size={15} />
                </a>
                <a
                  className="lt-routes-link"
                  href="https://api.smthrun.ru/openapi.json"
                  target="_blank"
                  rel="noreferrer"
                >
                  OpenAPI-спецификация
                  <AppIcon name="link" size={14} />
                </a>
              </div>
            </div>
            <div className="mr-dev-visual" aria-hidden="true">
              <div className="mr-dev-code">
                <span className="mr-dev-code-tag">MCP</span>
                <code>get_activity_streams</code>
                <small>GPS, пульс, темп и высота</small>
              </div>
              <div className="mr-dev-code mr-dev-code--api">
                <span className="mr-dev-code-tag">API v1</span>
                <code>GET /api/v1/activities</code>
                <small>пробежки, маршруты, метрики</small>
              </div>
              <div className="mr-dev-code mr-dev-code--shape">
                <span className="mr-dev-code-tag">MCP</span>
                <code>get_athlete_context</code>
                <small>форма, план и старты</small>
              </div>
            </div>
          </section>
        )}

        <section className="lt-section">
          <div className="lt-section-head">
            <div className="lt-kicker">Как это работает</div>
            <h2>Три шага до ролика</h2>
          </div>
          <div className="lt-steps">
            {STEPS.map((step) => (
              <article className="lt-step" key={step.n}>
                <span className="lt-step-n">{step.n}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="lt-features mr-features">
          {FEATURES.map((item) => (
            <article className="lt-feature" key={item.title}>
              <span className="lt-feature-icon">
                <AppIcon name={item.icon} size={24} />
              </span>
              <h2>{item.title}</h2>
              <p>{item.text}</p>
            </article>
          ))}
        </section>

        <section className="mr-plans">
          <article className="mr-plan">
            <div className="lt-kicker">Бесплатно</div>
            <h2>Тизер 10 секунд</h2>
            <p>Один ролик 720×1280 — чтобы попробовать и показать друзьям.</p>
          </article>
          <article className="mr-plan mr-plan--pro">
            <div className="lt-kicker">СмитРан Про</div>
            <h2>Полный ролик 28 секунд</h2>
            <p>1080×1920, музыка из библиотеки, до 4 полных роликов за сборку.</p>
            <a href={withBase('/tariffs')}>
              Тарифы
              <AppIcon name="arrow_forward" size={15} />
            </a>
          </article>
        </section>

        <section className="lt-cta">
          <div>
            <div className="lt-kicker">Попробуйте</div>
            <h2>
              {routesActive
                ? 'Соберите Маршруты года'
                : `Маршруты ${routesWindow.nextYear} откроются 1 декабря`}
            </h2>
            <p>
              {routesActive
                ? 'Откройте сборку выше в приложении — ролик собирается из ваших GPS-пробежек за год.'
                : 'В следующем году — больше сцен и анимаций. А пока можно перенести историю Strava, чтобы всё было готово к 1 декабря.'}
            </p>
          </div>
          <div className="lt-cta-actions">
            {routesActive ? (
              <Button onClick={goPrimary}>
                <AppIcon name="movie" size={17} />
                <span>{primaryLabel}</span>
              </Button>
            ) : (
              <a
                className="lt-promo-btn"
                href={learnPath('kak-perenesti-istoriyu-iz-strava')}
              >
                Как перенести историю из Strava
                <AppIcon name="arrow_forward" size={15} />
              </a>
            )}
            {!authenticated && (
              <Button text onClick={goLogin}>
                Уже есть аккаунт? Войти
              </Button>
            )}
          </div>
        </section>

        <section className="lt-faq" aria-labelledby="mr-faq-title">
          <div className="lt-kicker">Частые вопросы</div>
          <h2 id="mr-faq-title">О Маршрутах года коротко</h2>
          <div className="lt-faq-list">
            {FAQ.map((item) => (
              <details className="lt-faq-item" key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="lt-footer">
        <div className="lt-footer-bottom mr-footer-bottom">
          <div className="lt-footer-brand">{brand} · маршруты года</div>
          {!isVkMiniApp() && (
            <div className="lt-footer-social">
              <ChannelLinks />
            </div>
          )}
          <nav className="lt-footer-links" aria-label="Ссылки в подвале">
            <a href={withBase('/tariffs')}>Тарифы</a>
            <a href={withBase('/offer')}>Оферта</a>
            <a href={withBase('/terms')}>Соглашение</a>
            <a href={withBase('/requisites')}>Реквизиты</a>
            <a href={withBase('/developers')}>Разработчикам</a>
            <a href={learnPath(null, 'article')}>Статьи</a>
            <a href={learnPath(null, 'term')}>Энциклопедия</a>
            <a href={withBase('/privacy')}>Политика конфиденциальности</a>
          </nav>
        </div>
      </footer>

      <EarlyAccessDialog
        visible={waitlistOpen}
        onHide={() => setWaitlistOpen(false)}
        testAccessOpen={testAccessOpen}
        brand={brand}
        onSent={() => setRequestSent(true)}
      />
    </div>
  );
}
