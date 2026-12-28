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
import ChannelLinks from '../components/ChannelLinks';
import { learnPath, withBase } from '../lib/router';
import { isVkMiniApp } from '../lib/miniApp';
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
    q: 'Как строится план подготовки?',
    a: 'План генерируется автоматически под выбранную дистанцию — 5, 10, 21,1 или 42,2 км — по вашим пробежкам: объёму, длинным, качеству и пульсу. План обновляется по факту выполнения.',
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
  aboutEnabled = false,
  onLogin,
  onRegister,
  onHome,
}: {
  brand: string;
  authenticated?: boolean;
  testAccessOpen?: boolean;
  aboutEnabled?: boolean;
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
    title: `${brand} — персональный план подготовки к забегу по вашим пробежкам`,
    description:
      'СмитРан строит персональный план подготовки к 5, 10, 21.1 или 42.2 км по вашим пробежкам, считает прогноз времени и показывает беговую форму.',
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
       
      />

      <main className="lt-main">
        <section className="lt-hero">
          <div className="lt-hero-copy">
            <div className="lt-kicker">Персональный план подготовки</div>
            <h1>
              План подготовки, собранный из ваших пробежек
            </h1>
            <p className="lt-lead">
              СмитРан анализирует ваши пробежки и автоматически строит план
              под выбранную дистанцию — 5, 10, 21,1 или 42,2 км. Внутри —
              прогноз к старту, нагрузка, восстановление и подстройка плана
              по факту.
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

        <section className="lt-plan" id="plan">
          <div className="lt-section-head">
            <div className="lt-kicker">Главное</div>
            <h2>План подготовки под вашу дистанцию и ваши пробежки</h2>
            <p className="lt-plan-lead">
              Не универсальный шаблон из интернета: объём, интенсивность и
              длинные считаются от вашей текущей формы. План показывает, что
              делать на неделе и как он выполняется.
            </p>
          </div>
          <div className="lt-plan-grid">
            <div className="lt-plan-board" aria-hidden="true">
              <div className="lt-plan-board-head">
                <div>
                  <span>План подготовки</span>
                  <b>Полумарафон · 21,1 км</b>
                </div>
                <span className="lt-chip lt-chip--ok">неделя 4 из 12</span>
              </div>
              <div className="lt-plan-week">
                <div className="lt-day"><span>Пн</span><b>Отдых</b><small>восстановление</small></div>
                <div className="lt-day lt-day--quality"><span>Вт</span><b>Интервалы</b><small>6 × 800 м</small></div>
                <div className="lt-day"><span>Ср</span><b>Отдых</b><small>лёгкая растяжка</small></div>
                <div className="lt-day"><span>Чт</span><b>Лёгкая</b><small>7 км · пульс 2</small></div>
                <div className="lt-day"><span>Пт</span><b>Отдых</b><small>восстановление</small></div>
                <div className="lt-day lt-day--long"><span>Сб</span><b>Длинная</b><small>16 км · ровно</small></div>
                <div className="lt-day"><span>Вс</span><b>Восстановление</b><small>5 км · легко</small></div>
              </div>
              <div className="lt-plan-board-foot">
                <div><span>Объём недели</span><b>44 км</b></div>
                <div><span>Выполнено</span><b>31 км</b></div>
                <div><span>До старта</span><b>8 недель</b></div>
              </div>
              <div className="lt-plan-progress"><span style={{ width: '70%' }} /></div>
              <div className="lt-plan-note">
                <AppIcon name="auto_awesome" size={15} />
                План подстроится под факт: пропуск или перегруз меняют следующую неделю
              </div>
            </div>
            <div className="lt-plan-points">
              <div>
                <AppIcon name="flag" size={20} />
                <b>5, 10, 21,1 или 42,2 км</b>
                <span>Один генератор под любую цель — от первых 5 км до марафона.</span>
              </div>
              <div>
                <AppIcon name="query_stats" size={20} />
                <b>На основе ваших пробежек</b>
                <span>Учитывает объём, длинные, качество, пульс и текущую форму.</span>
              </div>
              <div>
                <AppIcon name="sync" size={20} />
                <b>План и факт рядом</b>
                <span>Видно, что выполнено и где отставание; план меняется по факту.</span>
              </div>
            </div>
          </div>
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
              Твои пробежки за год — на 3D-карте и глобусе: города, районы,
              любимые маршруты и самая длинная пробежка. Импортируешь архив
              Strava — получаешь красивый ролик для соцсетей.
            </p>
            <div className="lt-routes-actions">
              <span className="lt-routes-badge">Скоро</span>
              <a className="lt-routes-link" href={learnPath('kak-perenesti-istoriyu-iz-strava')}>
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
        {!isVkMiniApp() && <ChannelLinks />}
        <a href={withBase('/tariffs')}>Тарифы</a>
        <a href={withBase('/offer')}>Оферта</a>
        <a href={withBase('/terms')}>Соглашение</a>
        <a href={withBase('/requisites')}>Реквизиты</a>
        {aboutEnabled && <a href={withBase('/about')}>Об авторе</a>}
        <a href={withBase('/developers')}>Разработчикам</a>
        <a href={withBase('/calculators/pace')}>Калькулятор темпа</a>
        <a href={withBase('/calculators/vdot')}>VDOT-калькулятор</a>
        <a href={withBase('/calculators/forecast')}>Прогноз времени</a>
        <a href={withBase('/calculators/hr-zones')}>Пульсовые зоны</a>
        <a href={learnPath(null, 'article')}>Статьи</a>
        <a href={learnPath(null, 'term')}>Энциклопедия</a>
        <a href={withBase('/privacy')}>Политика конфиденциальности</a>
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
