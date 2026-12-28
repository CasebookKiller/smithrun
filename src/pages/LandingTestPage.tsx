// src/pages/LandingTestPage.tsx
//
// Тестовая облегчённая главная (/landing-test): короткая воронка без
// интерактивных песочниц, статей и тяжёлых блоков. После утверждения
// заменим основной LandingPage.

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import AppIcon from '../components/AppIcon';
import EarlyAccessDialog, { hasEarlyAccessRequest } from '../components/EarlyAccessDialog';
import PublicHeader from '../components/PublicHeader';
import { learnPath, withBase } from '../lib/router';
import { useSeo } from '../lib/seo';
import { metrikaGoal } from '../lib/metrica';

const PROVIDERS =
  'Garmin, COROS, Polar, Suunto, Zepp, Intervals.icu · импорт Strava-архива';

const BENEFITS = [
  {
    icon: 'query_stats',
    title: 'Форма и нагрузка',
    text: 'Видно, сколько вы реально набегали, как растёт форма и где перебор. Без таблиц и ощущений.',
  },
  {
    icon: 'insights',
    title: 'Прогноз на старт',
    text: 'Оценка времени на 5, 10, 21.1 и 42.2 км — с интервалом, а не одной «магической» цифрой.',
  },
  {
    icon: 'calendar_month',
    title: 'План подготовки',
    text: 'План на неделю и до старта: что бежать сегодня, где длинная, когда разгрузка и как план идёт по факту.',
  },
];

const STEPS = [
  {
    n: '01',
    title: 'Подключите часы или загрузите историю',
    text: 'Garmin, COROS, Polar, Suunto, Zepp, Intervals.icu или архив Strava / FIT / GPX / TCX.',
  },
  {
    n: '02',
    title: 'Посмотрите форму и прогноз',
    text: 'СмитРан соберёт пробежки в один журнал и покажет, на что вы готовы сейчас.',
  },
  {
    n: '03',
    title: 'Тренируйтесь по плану',
    text: 'План на неделю и до старта, прогресс, восстановление и подсказки по объёму.',
  },
];

const FAQ = [
  {
    q: 'Что такое СмитРан?',
    a: 'Беговой сервис для аналитики и подготовки к стартам: собирает пробежки из часов и приложений, показывает форму и нагрузку, считает прогноз времени и помогает строить план.',
  },
  {
    q: 'Какие часы и приложения поддерживаются?',
    a: 'Garmin, COROS, Polar, Suunto, Zepp и Intervals.icu. Также можно загрузить архив Strava, файлы FIT, GPX и TCX.',
  },
  {
    q: 'Сколько стоит СмитРан?',
    a: 'Есть бесплатный тариф «Старт» с дневником, синхронизацией и базовым прогнозом. «СмитРан Про» добавляет расширенные планы, ИИ-разбор и глубокую аналитику.',
  },
  {
    q: 'Можно ли перенести уже накопленную историю?',
    a: 'Да: через Intervals.icu, архив Strava, файлы FIT/GPX/TCX или HealthFit для Apple Watch. Подключение не обязательно — можно просто загрузить архив.',
  },
];

export default function LandingTestPage({
  brand,
  authenticated = false,
  testAccessOpen = false,
  onLogin,
  onRegister,
  onHome,
}: {
  brand: string;
  authenticated?: boolean;
  testAccessOpen?: boolean;
  onLogin: () => void;
  onRegister: () => void;
  onHome?: () => void;
}) {
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [requestSent, setRequestSent] = useState(() => hasEarlyAccessRequest());
  const primaryLabel = authenticated
    ? 'Открыть приложение'
    : testAccessOpen
      ? requestSent
        ? 'Анкета отправлена'
        : 'Участвовать в раннем доступе'
      : 'Получить ранний доступ';
  useSeo({
    title: `${brand} — беговая форма, прогноз и план подготовки`,
    description:
      'СмитРан — беговой сервис: оценка формы и нагрузки, прогноз времени на старт, персональный план подготовки по вашим пробежкам.',
    path: '/landing-test',
  });

  useEffect(() => {
    const prev = document.head.querySelector<HTMLMetaElement>(
      'meta[name="robots"]'
    );
    const had = prev?.getAttribute('content') ?? null;
    if (prev) prev.setAttribute('content', 'noindex,nofollow');
    else {
      const meta = document.createElement('meta');
      meta.name = 'robots';
      meta.content = 'noindex,nofollow';
      document.head.appendChild(meta);
    }
    return () => {
      const current = document.head.querySelector<HTMLMetaElement>(
        'meta[name="robots"]'
      );
      if (!current) return;
      if (had == null) current.remove();
      else current.setAttribute('content', had);
    };
  }, []);

  const goPrimary = () => {
    metrikaGoal('landing_cta_click');
    if (authenticated && onHome) {
      onHome();
      return;
    }
    if (testAccessOpen || !authenticated) {
      setWaitlistOpen(true);
      return;
    }
    onRegister();
  };

  const goLogin = () => {
    metrikaGoal('landing_login_click');
    if (authenticated && onHome) onHome();
    else onLogin();
  };

  return (
    <div className="lt-page">
      <PublicHeader
        brand={brand}
        authenticated={authenticated}
        onLogin={goLogin}
        onBack={onHome}
        featuresHref="#features"
      />

      <main className="lt-main">
        <section className="lt-hero">
          <div className="lt-hero-copy">
            <div className="lt-kicker">Бег, форма и подготовка</div>
            <h1>
              Беговая форма, прогноз и план подготовки
            </h1>
            <p className="lt-lead">
              СмитРан собирает пробежки из часов или файла, показывает форму
              и нагрузку, считает прогноз к старту и строит план на неделю.
              Без таблиц в блокноте и догадок «хватит ли объёма».
            </p>
            <div className="lt-hero-actions">
              <Button onClick={goPrimary}>
                <AppIcon name="rocket_launch" size={18} />
                <span>{primaryLabel}</span>
              </Button>
              {!authenticated && (
                <Button severity="secondary" outlined onClick={goLogin}>
                  <AppIcon name="login" size={18} />
                  <span>Войти</span>
                </Button>
              )}
            </div>
            <div className="lt-trust">
              <span>
                <AppIcon name="check_circle" size={15} /> Бесплатный «Старт»
              </span>
              <span>
                <AppIcon name="check_circle" size={15} /> Без обязательной Strava
              </span>
              <span>
                <AppIcon name="check_circle" size={15} /> Часы и приложения
              </span>
            </div>
            <div className="lt-providers">{PROVIDERS}</div>
            {!authenticated && (
              <div className="lt-early">
                <span className="lt-early-dot" />
                <span>
                  Сейчас идёт набор заявок на ранний доступ. Оставь email —
                  пришлём приглашение, когда откроем волну.
                </span>
              </div>
            )}
          </div>

          <div className="lt-visual" aria-hidden="true">
            <div className="lt-card lt-card--main">
              <div className="lt-card-head">
                <span>Форма за 30 дней</span>
                <span className="lt-chip lt-chip--ok">Растёт</span>
              </div>
              <div className="lt-big-number">82</div>
              <div className="lt-bars">
                {[44, 58, 52, 70, 66, 82, 76].map((h, i) => (
                  <span key={i} style={{ height: `${h}%` }} />
                ))}
              </div>
              <div className="lt-card-foot">
                <span>Нагрузка</span>
                <b>+12% за неделю</b>
              </div>
            </div>
            <div className="lt-card lt-card--forecast">
              <div className="lt-card-head">
                <span>Прогноз на 10 км</span>
                <AppIcon name="insights" size={18} />
              </div>
              <div className="lt-forecast-time">52:10</div>
              <div className="lt-card-foot">
                <span>Интервал</span>
                <b>± 5%</b>
              </div>
            </div>
            <div className="lt-card lt-card--plan">
              <div className="lt-card-head">
                <span>План на неделю</span>
                <AppIcon name="calendar_month" size={18} />
              </div>
              <ul className="lt-plan-list">
                <li><b>Вт</b><span>Интервалы · 8 км</span></li>
                <li><b>Чт</b><span>Лёгкая · 6 км</span></li>
                <li><b>Сб</b><span>Длинная · 18 км</span></li>
              </ul>
            </div>
          </div>
        </section>

        <section className="lt-features" id="features">
          {BENEFITS.map((item) => (
            <article className="lt-feature" key={item.title}>
              <span className="lt-feature-icon">
                <AppIcon name={item.icon} size={24} />
              </span>
              <h2>{item.title}</h2>
              <p>{item.text}</p>
            </article>
          ))}
        </section>

        <section className="lt-section lt-how" id="lt-how">
          <div className="lt-section-head">
            <div className="lt-kicker">Как это работает</div>
            <h2>Три шага до понятного плана</h2>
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

        <section className="lt-routes" id="lt-routes">
          <div className="lt-routes-copy">
            <div className="lt-kicker">Скоро</div>
            <h2>Маршруты</h2>
            <p>
              Твои пробежки за год — на 3D-карте и глобусе: города, квадраты,
              любимые маршруты и самая длинная пробежка. Импортируешь архив
              Strava — получаешь красивый ролик для соцсетей.
            </p>
            <div className="lt-routes-actions">
              <span className="lt-routes-badge">Скоро</span>
              <a className="lt-routes-link" href={learnPath()}>
                Как перенести историю из Strava
                <AppIcon name="arrow_forward" size={15} />
              </a>
            </div>
          </div>
          <div className="lt-routes-visual" aria-hidden="true">
            <div className="lt-globe">
              <span className="lt-globe-dot lt-globe-dot--1" />
              <span className="lt-globe-dot lt-globe-dot--2" />
              <span className="lt-globe-dot lt-globe-dot--3" />
              <span className="lt-route-line lt-route-line--1" />
              <span className="lt-route-line lt-route-line--2" />
              <AppIcon name="map" size={44} />
            </div>
            <div className="lt-routes-caption">
              <b>Маршруты · 2026</b>
              <span>3 города · 1 357 км</span>
            </div>
          </div>
        </section>

        <section className="lt-cta">
          <div>
            <div className="lt-kicker">Начните сегодня</div>
            <h2>Узнайте свой прогноз и план</h2>
            <p>
              {testAccessOpen && !authenticated
                ? 'Оставьте заявку в ранний доступ — пришлём приглашение, когда откроется следующая волна.'
                : 'Подключите часы или загрузите пробежки — СмитРан покажет форму, прогноз к старту и что делать на этой неделе.'}
            </p>
          </div>
          <div className="lt-cta-actions">
            <Button onClick={goPrimary}>
              <AppIcon name="rocket_launch" size={17} />
              <span>{primaryLabel}</span>
            </Button>
            {!authenticated && (
              <Button text onClick={goLogin}>
                Уже есть аккаунт? Войти
              </Button>
            )}
          </div>
        </section>

        <section className="lt-faq" aria-labelledby="lt-faq-title">
          <div className="lt-kicker">Частые вопросы</div>
          <h2 id="lt-faq-title">О СмитРан коротко</h2>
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
        <span>{brand} · беговой журнал</span>
        <nav aria-label="Ссылки в подвале">
          <a href={learnPath()}>Знания</a>
          <a href={withBase('/races')}>Забеги</a>
          <a href={withBase('/calculators/pace')}>Калькулятор темпа</a>
          <a href={withBase('/calculators/forecast')}>Прогноз времени</a>
          <a href={withBase('/tariffs')}>Тарифы</a>
          <a href={withBase('/privacy')}>Приватность</a>
        </nav>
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
