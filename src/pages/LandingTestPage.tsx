// src/pages/LandingTestPage.tsx
//
// Тестовая облегчённая главная (/landing-test): короткая воронка без
// интерактивных песочниц, статей и тяжёлых блоков. После утверждения
// заменим основной LandingPage.

import { useEffect, useRef, useState } from 'react';
import { Button } from 'primereact/button';

import { api, ApiError } from '../api';
import AppIcon from '../components/AppIcon';
import AppUsageCard from '../components/AppUsageCard';
import InsightRadar, { scoreColor } from '../components/InsightRadar';
import EarlyAccessDialog, { hasEarlyAccessRequest } from '../components/EarlyAccessDialog';
import PublicHeader from '../components/PublicHeader';
import ChannelLinks from '../components/ChannelLinks';
import { learnPath, withBase } from '../lib/router';
import { isVkMiniApp } from '../lib/miniApp';
import { useSeo } from '../lib/seo';
import { metrikaGoal } from '../lib/metrica';
import { PLAN_PHASE_COLORS, PLAN_PHASE_LABELS } from '../lib/phaseColors';
import {
  getOnboardingVariant,
  onboardingCopy,
} from '../lib/onboardingVariant';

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
    q: 'Как считается прогноз времени?',
    a: 'По вашим пробежкам: модель учитывает GAP и рельеф, пульс, свежесть, качество усилий, погодную поправку и проверяет себя на прошлых данных. Поэтому показывается интервал, а не одна гарантированная цифра.',
  },
  {
    q: 'Есть ли API и MCP для агентов?',
    a: 'Да. В «СмитРан Про» доступен личный API с токенами и MCP-сервер для OpenCode, Claude Code, Cursor и других клиентов. Документация — в разделе «Разработчикам».',
  },
  {
    q: 'Можно ли перенести уже накопленную историю?',
    a: 'Да: через Intervals.icu, архив Strava, файлы FIT/GPX/TCX или HealthFit для Apple Watch. Подключение не обязательно — можно просто загрузить архив.',
  },
];

const HERO_PLAN_WEEKS: Array<{
  week: number;
  km: number;
  phase: 'base' | 'build' | 'peak' | 'taper' | 'race';
}> = [
  { week: 1, km: 30, phase: 'base' },
  { week: 2, km: 32, phase: 'base' },
  { week: 3, km: 34, phase: 'base' },
  { week: 4, km: 27, phase: 'base' },
  { week: 5, km: 36, phase: 'base' },
  { week: 6, km: 39, phase: 'build' },
  { week: 7, km: 43, phase: 'build' },
  { week: 8, km: 31, phase: 'build' },
  { week: 9, km: 45, phase: 'build' },
  { week: 10, km: 49, phase: 'build' },
  { week: 11, km: 51, phase: 'peak' },
  { week: 12, km: 54, phase: 'peak' },
  { week: 13, km: 43, phase: 'taper' },
  { week: 14, km: 34, phase: 'taper' },
  { week: 15, km: 24, phase: 'taper' },
  { week: 16, km: 21, phase: 'race' },
];

const HERO_RADAR_COMPONENTS = [
  {
    key: 'aerobic',
    label: 'Аэробная база',
    score: 84,
    detail: 'CTL относительно ориентира 75',
  },
  {
    key: 'long',
    label: 'Длинные тренировки',
    score: 86,
    detail: 'Длинных ≥90 мин за 8 недель: 6',
  },
  {
    key: 'quality',
    label: 'Качественная работа',
    score: 74,
    detail: 'Темповые, интервальные и стартовые тренировки за 6 недель',
  },
  {
    key: 'volume',
    label: 'Недельный объём',
    score: 82,
    detail: 'Средний объём за 4 недели: 48 км/нед',
  },
  {
    key: 'freshness',
    label: 'Свежесть',
    score: 84,
    detail: 'TSB +2; комфортная зона вне тейпера',
  },
];

export default function LandingTestPage({
  brand,
  authenticated = false,
  testAccessOpen = false,
  aboutEnabled = false,
  telegramLandingEnabled = false,
  onLogin,
  onRegister,
  onHome,
}: {
  brand: string;
  authenticated?: boolean;
  testAccessOpen?: boolean;
  aboutEnabled?: boolean;
  telegramLandingEnabled?: boolean;
  onLogin: () => void;
  onRegister: () => void;
  onHome?: () => void;
}) {
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [requestSent, setRequestSent] = useState(() => hasEarlyAccessRequest());
  const [promoIndex, setPromoIndex] = useState(0);
  const [promoPaused, setPromoPaused] = useState(false);
  const [heroView, setHeroView] = useState<'cards' | 'chart' | 'radial'>('cards');
  const [heroFxEnabled, setHeroFxEnabled] = useState(false);
  const [heroPaused, setHeroPaused] = useState(false);
  const [tgBusy, setTgBusy] = useState(false);
  const [tgNotice, setTgNotice] = useState<string | null>(null);
  const tgShownRef = useRef(false);
  const onboardingVariant = getOnboardingVariant();
  const onboarding = onboardingCopy(onboardingVariant);
  const touchStartX = useRef<number | null>(null);
  const promos = telegramLandingEnabled
    ? ['routes', 'telegram', 'knowledge']
    : ['routes', 'knowledge'];
  const promoCount = promos.length;
  const knowledgeIndex = telegramLandingEnabled ? 2 : 1;
  const promoLabel = (key: string) =>
    key === 'routes'
      ? 'Маршруты'
      : key === 'telegram'
        ? 'Telegram-бот и канал'
        : 'Статьи и энциклопедия';
  const goPromo = (next: number) => {
    setPromoIndex(((next % promoCount) + promoCount) % promoCount);
  };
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
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: brand,
        alternateName: 'smthrun',
        url: 'https://smthrun.ru/',
        logo: 'https://smthrun.ru/icons/icon-512.png',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: brand,
        url: 'https://smthrun.ru/',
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

  useEffect(() => {
    const wide = window.matchMedia('(min-width: 861px)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      const enabled = wide.matches && !reduced.matches;
      setHeroFxEnabled(enabled);
      if (!enabled) setHeroView('cards');
    };
    sync();
    wide.addEventListener('change', sync);
    reduced.addEventListener('change', sync);
    return () => {
      wide.removeEventListener('change', sync);
      reduced.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    if (!heroFxEnabled || heroPaused) return;
    const next: Record<typeof heroView, typeof heroView> = {
      cards: 'chart',
      chart: 'radial',
      radial: 'cards',
    };
    const duration = heroView === 'cards' ? 6000 : 7000;
    const timer = window.setTimeout(() => setHeroView(next[heroView]), duration);
    return () => window.clearTimeout(timer);
  }, [heroFxEnabled, heroPaused, heroView]);

  useEffect(() => {
    if (!telegramLandingEnabled || isVkMiniApp() || tgShownRef.current) return;
    tgShownRef.current = true;
    void api
      .trackFunnelEvent({
        event: 'onboarding_shown',
        platform: 'telegram',
        variant: onboardingVariant,
        meta: { surface: 'landing' },
      })
      .catch(() => undefined);
  }, [telegramLandingEnabled, onboardingVariant]);

  const trackTgClick = (action: string) => {
    void api
      .trackFunnelEvent({
        event: 'onboarding_click',
        platform: 'telegram',
        variant: onboardingVariant,
        meta: { surface: 'landing', action },
      })
      .catch(() => undefined);
  };

  const checkTelegramFunnel = async () => {
    setTgBusy(true);
    setTgNotice(null);
    try {
      const res = await api.accountTelegramFunnelCheck();
      if (res.bonusGrantedNow) {
        setTgNotice(
          `Готово: бонус +${res.bonusDays} дней «СмитРан Про» начислен.`
        );
      } else if (res.channelSubscribed && res.botStarted) {
        setTgNotice('Готово: подписка на канал и запуск бота подтверждены.');
      } else if (res.channelSubscribed) {
        setTgNotice('Подписка на канал подтверждена — осталось запустить бота.');
      } else {
        setTgNotice(
          'Подписка пока не подтверждена — подпишитесь на канал и проверьте ещё раз.'
        );
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setTgNotice(
          'Проверка подписки доступна после входа в аккаунт — войдите, чтобы сохранить шаг.'
        );
      } else {
        setTgNotice('Не удалось проверить подписку. Попробуйте ещё раз позже.');
      }
    } finally {
      setTgBusy(false);
    }
  };

  useEffect(() => {
    if (promoCount < 2 || promoPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setPromoIndex((value) => (value + 1) % promoCount);
    }, 7500);
    return () => window.clearInterval(timer);
  }, [promoCount, promoPaused]);

  useEffect(() => {
    if (promoIndex >= promoCount) setPromoIndex(0);
  }, [promoCount, promoIndex]);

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

          <div
            className={`lt-visual${
              heroFxEnabled && heroView !== 'cards' ? ` is-${heroView}` : ''
            }`}
            aria-hidden="true"
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
          >
            <div className="lt-hero-cards">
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

            <div className="lt-hero-chart">
              <div className="lt-chart-card">
                <div className="lt-chart-race">
                  <b>42,2 км</b>
                  <span>пример · 16 нед. до старта</span>
                </div>
                <div className="lt-chart-expected">
                  <span>Ожидается к старту</span>
                  <b>4:30:17</b>
                </div>
                <div className="lt-chart-plan-head">
                  <span>План по неделям</span>
                  <span>пик 54 км/нед · длинная 32 км</span>
                </div>
                <div className="lt-chart-bars">
                  {HERO_PLAN_WEEKS.map((week, index) => (
                    <div
                      className="lt-chart-week"
                      key={week.week}
                      title={`Неделя ${week.week}: ${week.km} км`}
                    >
                      <span
                        className="lt-chart-bar"
                        style={{
                          height: `${Math.round((week.km / 54) * 100)}%`,
                          background: PLAN_PHASE_COLORS[week.phase] ?? '#4a6fa5',
                          ['--bar-delay' as string]: `${0.24 + index * 0.045}s`,
                        } as React.CSSProperties}
                      />
                      {week.week % 4 === 0 && <em>{week.week}</em>}
                    </div>
                  ))}
                </div>
                <div className="lt-chart-legend">
                  {(['base', 'build', 'peak', 'taper', 'race'] as const).map(
                    (phase) => (
                      <span key={phase}>
                        <i style={{ background: PLAN_PHASE_COLORS[phase] }} />
                        {PLAN_PHASE_LABELS[phase]}
                      </span>
                    )
                  )}
                </div>
                <div className="lt-chart-note">
                  Интервал ±6% — пример. В приложении считается по вашим
                  прошлым ошибкам модели.
                </div>
              </div>
            </div>

            <div className="lt-hero-radial">
              <div className="lt-chart-card lt-radial-card">
                <div className="lt-radial-top">
                  <div>
                    <span>Форма и готовность</span>
                    <b>Готов к нагрузке</b>
                  </div>
                  <div className="lt-radar-score" style={{ color: scoreColor(82) }}>
                    <b>82</b>
                    <span>/100</span>
                  </div>
                </div>
                <div className="lt-radar-appear">
                  <InsightRadar components={HERO_RADAR_COMPONENTS} />
                </div>
                <div className="lt-radar-summary">
                  <span>
                    Готовность{' '}
                    <b style={{ color: scoreColor(76) }}>76</b> · хорошая
                  </span>
                  <span>
                    Нагрузка <b>+12%</b> за неделю
                  </span>
                </div>
              </div>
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

        <section
          className="lt-promo"
          id="promo"
          aria-roledescription="carousel"
          aria-label="Новости и акции СмитРан"
          onMouseEnter={() => setPromoPaused(true)}
          onMouseLeave={() => setPromoPaused(false)}
          onFocus={() => setPromoPaused(true)}
          onBlur={() => setPromoPaused(false)}
          onTouchStart={(event) => {
            touchStartX.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            const start = touchStartX.current;
            const end = event.changedTouches[0]?.clientX ?? null;
            touchStartX.current = null;
            if (start == null || end == null) return;
            const diff = end - start;
            if (Math.abs(diff) > 40) goPromo(promoIndex + (diff < 0 ? 1 : -1));
          }}
        >
          <div className="lt-promo-viewport">
            <div
              className="lt-promo-track"
              style={{ transform: `translateX(-${promoIndex * 100}%)` }}
            >
              <article
                className="lt-promo-slide"
                aria-roledescription="slide"
                aria-label="Маршруты"
                aria-hidden={promoIndex !== 0}
              >
                <div className="lt-promo-copy">
                  <div className="lt-kicker">Скоро</div>
                  <h2>Маршруты</h2>
                  <p>
                    Твои пробежки за год — на 3D-карте и глобусе: города,
                    районы, любимые маршруты и самая длинная пробежка.
                    Импортируешь архив Strava — получаешь красивый ролик для
                    соцсетей.
                  </p>
                  <div className="lt-routes-actions">
                    <span className="lt-routes-badge">Скоро</span>
                    <a
                      className="lt-routes-link"
                      href={learnPath('kak-perenesti-istoriyu-iz-strava')}
                    >
                      Как перенести историю из Strava
                      <AppIcon name="arrow_forward" size={15} />
                    </a>
                  </div>
                </div>
                <div className="lt-promo-visual" aria-hidden="true">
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
              </article>

              {telegramLandingEnabled && (
                <article
                  className="lt-promo-slide"
                  aria-roledescription="slide"
                  aria-label="Telegram-бот и канал"
                  aria-hidden={promoIndex !== 1}
                >
                  <div className="lt-promo-copy">
                    <div className="lt-kicker">Акция</div>
                    <h2>{onboarding.heading}</h2>
                    <p>{onboarding.lead}</p>
                    <div className="lt-promo-actions">
                      <a
                        className="lt-promo-btn"
                        href={`https://t.me/smthrun_bot?start=site_${onboardingVariant.toLowerCase()}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackTgClick('bot')}
                      >
                        Открыть бота
                        <AppIcon name="arrow_forward" size={15} />
                      </a>
                      <a
                        className="lt-routes-link"
                        href="https://t.me/smthrun"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackTgClick('channel')}
                      >
                        Канал «СмитРан»
                        <AppIcon name="send" size={14} />
                      </a>
                      <Button
                        size="small"
                        disabled={tgBusy}
                        onClick={() => {
                          trackTgClick('check');
                          void checkTelegramFunnel();
                        }}
                      >
                        <AppIcon name="verified_user" size={15} />
                        <span>
                          {tgBusy ? 'Проверяем…' : onboarding.checkButton}
                        </span>
                      </Button>
                      <a
                        className="lt-routes-link"
                        href={withBase('/tariffs#promo')}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Правила акции
                        <AppIcon name="arrow_forward" size={14} />
                      </a>
                    </div>
                    {tgNotice && (
                      <div className="lt-tg-notice">{tgNotice}</div>
                    )}
                  </div>
                  <div className="lt-promo-visual" aria-hidden="true">
                    <div className="lt-tg-stack">
                      <div className="lt-tg-chat">
                        <div className="lt-tg-chat-head">
                          <span className="lt-tg-avatar">С</span>
                          <div>
                            <b>СмитРан</b>
                            <span>бот · онлайн</span>
                          </div>
                          <AppIcon name="send" size={16} />
                        </div>
                        <div className="lt-tg-bubble">
                          План на сегодня: лёгкая 7 км · пульс 2
                        </div>
                        <div className="lt-tg-bubble lt-tg-bubble--alt">
                          Прогноз на 10 км — 52:10<br />
                          Форма растёт: +3% за 2 недели
                        </div>
                        <div className="lt-tg-chat-btns">
                          <span>Открыть план</span>
                          <span>Получить прогноз</span>
                        </div>
                      </div>
                      <div className="lt-tg-reward">
                        <span className="lt-tg-reward-icon">
                          <AppIcon name="workspace_premium" size={20} />
                        </span>
                        <div>
                          <b>+30 дней «СмитРан Про»</b>
                          <span>за подписку на канал и запуск бота</span>
                        </div>
                      </div>
                      <div className="lt-tg-channels">
                        <span>
                          <AppIcon name="send" size={13} />
                          @smthrun_bot
                        </span>
                        <span>
                          <AppIcon name="campaign" size={13} />
                          Канал @smthrun
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              )}

              <article
                className="lt-promo-slide"
                aria-roledescription="slide"
                aria-label="Статьи и энциклопедия"
                aria-hidden={promoIndex !== knowledgeIndex}
              >
                <div className="lt-promo-copy">
                  <div className="lt-kicker">Знания</div>
                  <h2>Статьи и энциклопедия</h2>
                  <p>
                    Разбираем, как считаются форма, прогноз и план;
                    инструкции по переносу истории из Strava и подключению
                    часов; словарь беговых терминов.
                  </p>
                  <div className="lt-promo-actions">
                    <a className="lt-promo-btn" href={learnPath(null, 'article')}>
                      Статьи
                      <AppIcon name="arrow_forward" size={15} />
                    </a>
                    <a
                      className="lt-routes-link"
                      href={learnPath(null, 'term')}
                    >
                      Энциклопедия
                      <AppIcon name="menu_book" size={14} />
                    </a>
                    <a className="lt-routes-link" href={learnPath()}>
                      Все материалы
                      <AppIcon name="arrow_forward" size={14} />
                    </a>
                  </div>
                </div>
                <div className="lt-promo-visual" aria-hidden="true">
                  <div className="lt-knowledge-stack">
                    <div className="lt-knowledge-card lt-knowledge-card--article">
                      <span className="lt-knowledge-tag">Статья</span>
                      <b>Как перенести историю из Strava</b>
                      <span>экспорт архива · инструкция</span>
                    </div>
                    <div className="lt-knowledge-card lt-knowledge-card--term">
                      <span className="lt-knowledge-tag">Термин</span>
                      <b>VO2max и VDOT</b>
                      <span>что показывают цифры</span>
                    </div>
                    <div className="lt-knowledge-card lt-knowledge-card--guide">
                      <span className="lt-knowledge-tag">Разбор</span>
                      <b>Готовность к старту</b>
                      <span>форма · нагрузка · свежесть</span>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>

          {promoCount > 1 && (
            <div className="lt-promo-controls">
              <button
                type="button"
                className="lt-promo-arrow"
                aria-label="Предыдущий слайд"
                onClick={() => goPromo(promoIndex - 1)}
              >
                <AppIcon name="chevron_left" size={18} />
              </button>
              <div className="lt-promo-dots" role="tablist" aria-label="Слайды">
                {promos.map((key, index) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={promoIndex === index}
                    aria-label={promoLabel(key)}
                    className={`lt-promo-dot${
                      promoIndex === index ? ' is-active' : ''
                    }`}
                    onClick={() => goPromo(index)}
                  />
                ))}
              </div>
              <button
                type="button"
                className="lt-promo-arrow"
                aria-label="Следующий слайд"
                onClick={() => goPromo(promoIndex + 1)}
              >
                <AppIcon name="chevron_right" size={18} />
              </button>
            </div>
          )}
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

      </main>

      <footer className="lt-footer">
        <div className="lt-footer-where">
          <div className="lt-footer-where-head">
            <div>
              <div className="lt-kicker">Где открыть</div>
              <h2>СмитРан на сайте и в мессенджерах</h2>
            </div>
          </div>
          <p className="lt-block-lead">
            {isVkMiniApp()
              ? 'Один аккаунт для сайта и ВКонтакте. Открывайте дневник, прогноз и план там, где удобно.'
              : 'Один аккаунт для сайта и мини-приложений. Открывайте дневник, прогноз и план там, где удобно: в Telegram, MAX или ВКонтакте.'}
          </p>
          <AppUsageCard variant="landing" />
        </div>

        <div className="lt-footer-divider" aria-hidden="true" />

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

        <div className="lt-footer-bottom">
          <div className="lt-footer-brand">{brand} · беговой журнал</div>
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
            {aboutEnabled && <a href={withBase('/about')}>Об авторе</a>}
            <a href={withBase('/developers')}>Разработчикам</a>
            <a href={withBase('/calculators/pace')}>Калькулятор темпа</a>
            <a href={withBase('/calculators/vdot')}>VDOT-калькулятор</a>
            <a href={withBase('/calculators/forecast')}>Прогноз времени</a>
            <a href={withBase('/calculators/hr-zones')}>Пульсовые зоны</a>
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
