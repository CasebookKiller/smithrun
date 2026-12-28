// src/pages/LandingPage.tsx

import { useEffect, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { Checkbox } from 'primereact/checkbox';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { Dropdown } from 'primereact/dropdown';

import { api, ApiError, type KnowledgeItem } from '../api';
import AppIcon from '../components/AppIcon';
import BrandLogo from '../components/BrandLogo';
import ChannelLinks from '../components/ChannelLinks';
import AppUsageCard from '../components/AppUsageCard';
import PlanSandbox from '../components/PlanSandbox';
import ForecastExample from '../components/ForecastExample';
import { learnPath, withBase } from '../lib/router';
import { isVkMiniApp } from '../lib/miniApp';
import {
  getOnboardingVariant,
  onboardingCopy,
} from '../lib/onboardingVariant';
import { useSeo } from '../lib/seo';
import { metrikaGoal } from '../lib/metrica';
import { fmtShort } from '../lib/format';
import PublicHeader from '../components/PublicHeader';

const FAQ_ITEMS = [
  {
    q: 'Что такое СмитРан?',
    a: 'СмитРан — беговой сервис для аналитики и подготовки к стартам: собирает пробежки из часов и приложений, показывает форму и нагрузку, считает прогноз времени и помогает строить план. Это не социальная сеть и не замена Strava.',
  },
  {
    q: 'Какие часы и приложения поддерживаются?',
    a: 'Garmin, COROS, Polar, Suunto, Zepp и Intervals.icu; Apple Watch — через HealthFit или Intervals.icu. Также можно загрузить файлы FIT, GPX и TCX.',
  },
  {
    q: 'Сколько стоит СмитРан?',
    a: 'Есть бесплатный тариф «Старт» с дневником, синхронизацией и базовым прогнозом. «СмитРан Про» добавляет расширенные планы, ИИ-разбор, глубокую аналитику и API/MCP. Актуальные условия — на странице «Тарифы».',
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
    a: 'Да: через Intervals.icu, файлы FIT/GPX/TCX или HealthFit для Apple Watch. Инструкции по подключению собраны в разделе «Знания».',
  },
];

const WATCH_OPTIONS = [
  { value: 'garmin', label: 'Garmin' },
  { value: 'polar', label: 'Polar' },
  { value: 'coros', label: 'COROS' },
  { value: 'huami', label: 'Amazfit (Huami), приложение Zepp' },
  { value: 'huawei', label: 'Huawei' },
  { value: 'apple', label: 'Apple Watch' },
  { value: 'phone', label: 'Только телефон' },
  { value: 'other', label: 'Другие часы' },
];

const EXPERIENCE_OPTIONS = [
  { value: 'lt1', label: 'Меньше года' },
  { value: '1-3', label: '1–3 года' },
  { value: '3plus', label: 'Больше 3 лет' },
];

const WEEKLY_OPTIONS = [
  { value: '1-2', label: '1–2 тренировки' },
  { value: '3-4', label: '3–4 тренировки' },
  { value: '5plus', label: '5 и больше' },
];

const RACE_OPTIONS = [
  { value: '5', label: '5 км' },
  { value: '10', label: '10 км' },
  { value: '21.1', label: '21,1 км' },
  { value: '42.2', label: '42,2 км' },
  { value: 'trail', label: 'Трейлы' },
  { value: 'none', label: 'Пока не бегал' },
];

const REQUEST_COOKIE = 'smithrun_test_requested';
const REQUEST_EMAIL_COOKIE = 'smithrun_test_email';

function readCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${name}=([^;]*)`)
  );
  return match?.[1] ? decodeURIComponent(match[1]) : '';
}

function writeCookie(name: string, value: string, days: number) {
  document.cookie = `${name}=${encodeURIComponent(
    value
  )}; max-age=${days * 86400}; path=/; samesite=lax`;
}

export default function LandingPage({
  brand,
  testAccessOpen,
  telegramLandingEnabled = false,
  aboutEnabled = false,
  noindex = false,
  onLogin,
  onRegister,
}: {
  brand: string;
  testAccessOpen: boolean;
  telegramLandingEnabled?: boolean;
  aboutEnabled?: boolean;
  noindex?: boolean;
  onLogin: () => void;
  onRegister: () => void;
}) {
  const [articles, setArticles] = useState<KnowledgeItem[]>([]);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [waitlistStep, setWaitlistStep] = useState(0);
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [wantsTest, setWantsTest] = useState(true);
  const [wantsLaunch, setWantsLaunch] = useState(true);
  const [waitlistBusy, setWaitlistBusy] = useState(false);
  const [waitlistNotice, setWaitlistNotice] = useState<string | null>(null);
  const [waitlistError, setWaitlistError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<{
    id: string;
    question: string;
  } | null>(null);
  const [challengeAnswer, setChallengeAnswer] = useState('');
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [tgBusy, setTgBusy] = useState(false);
  const [tgNotice, setTgNotice] = useState<string | null>(null);
  const onboardingVariant = getOnboardingVariant();
  const onboarding = onboardingCopy(onboardingVariant);
  const tgShownRef = useRef(false);
  const [watchBrand, setWatchBrand] = useState('garmin');
  const [watchModel, setWatchModel] = useState('');
  const [experience, setExperience] = useState('1-3');
  const [races, setRaces] = useState<string[]>([]);
  const [weekly, setWeekly] = useState('3-4');
  const [helpMessage, setHelpMessage] = useState('');
  const [requestSent, setRequestSent] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      readCookie(REQUEST_COOKIE) === '1' ||
      window.localStorage.getItem(REQUEST_COOKIE) === '1'
    );
  });
  const [requestEmail, setRequestEmail] = useState(() => {
    if (typeof window === 'undefined') return '';
    return (
      readCookie(REQUEST_EMAIL_COOKIE) ||
      window.localStorage.getItem(REQUEST_EMAIL_COOKIE) ||
      ''
    );
  });

  useEffect(() => {
    if (!noindex) return;
    const existing = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const had = existing?.getAttribute('content') ?? null;
    if (existing) existing.setAttribute('content', 'noindex,nofollow');
    else {
      const meta = document.createElement('meta');
      meta.name = 'robots';
      meta.content = 'noindex,nofollow';
      document.head.appendChild(meta);
    }
    return () => {
      const current = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
      if (!current) return;
      if (had == null) current.remove();
      else current.setAttribute('content', had);
    };
  }, [noindex]);

  const toggleRace = (value: string, checked: boolean) => {
    if (value === 'none') {
      setRaces(checked ? ['none'] : []);
      return;
    }
    setRaces((prev) => {
      const next = prev.filter((item) => item !== 'none');
      return checked
        ? [...next.filter((item) => item !== value), value]
        : next.filter((item) => item !== value);
    });
  };

  const loadChallenge = async () => {
    setChallengeLoading(true);
    setChallenge(null);
    setChallengeAnswer('');
    try {
      const res = await api.waitlistChallenge();
      setChallenge({ id: res.id, question: res.question });
    } catch {
      setWaitlistError('Не удалось загрузить проверку. Обновите диалог.');
    } finally {
      setChallengeLoading(false);
    }
  };

  const openWaitlist = () => {
    metrikaGoal('landing_cta_click');
    setWaitlistStep(0);
    setWaitlistNotice(null);
    setWaitlistError(null);
    setWaitlistOpen(true);
    if (!challenge && !(testAccessOpen && requestSent)) void loadChallenge();
  };

  const WAITLIST_STEPS = [
    { title: 'Контакты', hint: 'Куда прислать приглашение' },
    { title: 'Часы', hint: 'С каких устройств бегаете' },
    { title: 'Опыт и старты', hint: 'Что уже бегали' },
    { title: 'Тренировки', hint: 'Режим и чем можете помочь' },
  ];

  const nextWaitlistStep = () => {
    if (
      waitlistStep === 0 &&
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(waitlistEmail.trim())
    ) {
      setWaitlistError('Проверьте email.');
      return;
    }
    setWaitlistError(null);
    setWaitlistStep((value) => Math.min(WAITLIST_STEPS.length - 1, value + 1));
  };

  const prevWaitlistStep = () => {
    setWaitlistError(null);
    setWaitlistStep((value) => Math.max(0, value - 1));
  };

  const subscribe = async () => {
    const email = waitlistEmail.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setWaitlistStep(0);
      setWaitlistError('Проверьте email.');
      return;
    }
    if (!testAccessOpen && !wantsTest && !wantsLaunch) {
      setWaitlistError('Выберите хотя бы одно уведомление.');
      return;
    }
    if (!challenge || !challengeAnswer.trim()) {
      setWaitlistError('Ответьте на проверку «не робот».');
      return;
    }
    setWaitlistBusy(true);
    setWaitlistError(null);
    try {
      if (testAccessOpen) {
        const res = await api.testAccessRequest({
          email,
          watchBrand,
          watchModel: watchModel.trim() || undefined,
          experience,
          raceDistances: races,
          weeklySessions: weekly,
          helpMessage: helpMessage.trim() || undefined,
          challengeId: challenge.id,
          answer: challengeAnswer,
        });
        writeCookie(REQUEST_COOKIE, '1', 30);
        writeCookie(REQUEST_EMAIL_COOKIE, email, 30);
        try {
          window.localStorage.setItem(REQUEST_COOKIE, '1');
          window.localStorage.setItem(REQUEST_EMAIL_COOKIE, email);
        } catch {
          /* localStorage недоступен */
        }
        setRequestSent(true);
        setRequestEmail(email);
        setWaitlistNotice(
          res.alreadyRequested
            ? 'Анкета уже была отправлена ранее. Мы напишем на этот email.'
            : 'Анкета отправлена. Если подходите под текущую волну — пришлём приглашение.'
        );
      } else {
        await api.waitlistSubscribe({
          email,
          wantsTest,
          wantsLaunch,
          challengeId: challenge.id,
          answer: challengeAnswer,
        });
        setWaitlistNotice('Готово. Напишем на этот email.');
      }
      setWaitlistEmail('');
      setChallenge(null);
      setChallengeAnswer('');
    } catch (err) {
      const code = (err as { message?: string }).message;
      setWaitlistError(
        code === 'too_many_requests'
          ? 'Слишком много попыток. Попробуйте позже.'
          : code === 'captcha_failed' || code === 'captcha_required'
            ? 'Неверный ответ. Попробуйте ещё раз.'
            : code === 'test_closed'
              ? 'Ранний доступ сейчас закрыт. Подпишитесь на уведомления.'
              : 'Не удалось отправить. Попробуйте ещё раз.'
      );
      if (code === 'captcha_failed' || code === 'captcha_required') {
        void loadChallenge();
      }
    } finally {
      setWaitlistBusy(false);
    }
  };

  useEffect(() => {
    api
      .knowledgeList({ type: 'article', limit: 3 })
      .then((res) => setArticles(res.items))
      .catch(() => undefined);
  }, []);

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

  useSeo({
    title: `${brand} - план подготовки, оценка беговой формы и прогноз на забег`,
    description:
      'СмитРан — беговой сервис: персональный план подготовки к забегу, оценка беговой формы по вашим тренировкам, прогноз времени на старт, разбор пробежек и статьи о беге.',
    path: '/',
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
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  });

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

  const primaryCta =
    testAccessOpen
      ? requestSent
        ? 'Анкета отправлена'
        : 'Участвовать в раннем доступе'
      : 'Получить ранний доступ';

  return (
    <div className="landing">
      <PublicHeader brand={brand} onLogin={() => { metrikaGoal('landing_login_click'); onLogin(); }} />

      <main className="landing-main">
        <section className="landing-hero">
          <div className="landing-kicker">Бег, форма и подготовка</div>
          <h1>
            Тренируйся по данным,
            <br />
            а не по ощущениям
          </h1>
          <p>
            Прогноз на старт, персональный план и понятная неделя — по вашим
            пробежкам из часов или файла. Без таблиц в блокноте и догадок
            «хватит ли объёма».
          </p>
          <div className="landing-hero-actions">
            <div className="landing-auth-actions">
              <Button onClick={openWaitlist}>
                <AppIcon
                  name={testAccessOpen ? 'rocket_launch' : 'notifications'}
                  size={18}
                />
                <span>{primaryCta}</span>
              </Button>
              <Button severity="secondary" outlined onClick={() => { metrikaGoal('landing_login_click'); onLogin(); }}>
                <AppIcon name="login" size={18} />
                <span>Войти</span>
              </Button>
            </div>
            <div className="landing-hero-secondary">
              <button
                type="button"
                className="landing-hero-invite"
                onClick={() => { metrikaGoal('landing_register_click'); onRegister(); }}
              >
                У меня есть приглашение
              </button>
              <span className="landing-hero-note">
                {testAccessOpen
                  ? 'Бесплатно · тестовая волна'
                  : 'Напишем один раз, когда откроем доступ'}
              </span>
            </div>
          </div>
        </section>

        <section className="landing-features" id="features">
          {[
            {
              icon: 'query_stats',
              title: 'Форма и прогноз',
              text: 'На что вы готовы сейчас и что ожидать к старту — с честным интервалом, а не одной цифрой.',
            },
            {
              icon: 'calendar_month',
              title: 'План на неделю',
              text: 'Что бежать сегодня, где длинная и когда разгрузка. План и факт рядом — видно отставание.',
            },
            {
              icon: 'battery_charging_full',
              title: 'Восстановление',
              text: 'Сон, пульс покоя и нагрузка из часов. Подскажем, когда сбавить, чтобы не перегореть.',
            },
          ].map((item) => (
            <article className="landing-feature" key={item.title}>
              <AppIcon name={item.icon} size={22} />
              <b>{item.title}</b>
              <span>{item.text}</span>
            </article>
          ))}
        </section>

        <PlanSandbox onCta={openWaitlist} />

        <ForecastExample onCta={openWaitlist} />

        <section className="landing-cta">
          <div>
            <h2>Узнайте свой прогноз и план</h2>
            <p>
              Загрузите пробежки из часов или файла — покажем форму, прогноз
              к старту и что делать на этой неделе.
            </p>
          </div>
          <div className="landing-cta-actions">
            <Button onClick={openWaitlist}>
              <AppIcon
                name={testAccessOpen ? 'rocket_launch' : 'notifications'}
                size={17}
              />
              <span>{primaryCta}</span>
            </Button>
            <Button text onClick={() => { metrikaGoal('landing_login_click'); onLogin(); }}>
              Уже есть аккаунт? Войти
            </Button>
          </div>
        </section>

        <section className="landing-section landing-usage">
          <div className="landing-section-head">
            <div>
              <div className="landing-kicker">Где открыть</div>
              <h2>СмитРан на сайте и в мессенджерах</h2>
            </div>
          </div>
          <p className="landing-usage-lead">
            {isVkMiniApp()
              ? 'Один аккаунт для сайта и ВКонтакте. Открывайте дневник, прогноз и план там, где удобно.'
              : 'Один аккаунт для сайта и мини-приложений. Открывайте дневник, прогноз и план там, где удобно: в Telegram, MAX или ВКонтакте.'}
          </p>
          <AppUsageCard variant="landing" />
        </section>

        {telegramLandingEnabled && !isVkMiniApp() && (
          <section className="landing-section landing-tg-onboarding">
            <div className="landing-section-head">
              <div>
                <div className="landing-kicker">Telegram</div>
                <h2>{onboarding.heading}</h2>
              </div>
            </div>
            <p className="landing-usage-lead">{onboarding.lead}</p>
            <div className="tg-funnel-steps">
              <div className="tg-funnel-step">
                <span className="tg-funnel-num">1</span>
                <div className="tg-funnel-text">
                  <b>Подписка на канал @smthrun</b>
                  <span>Откройте канал и нажмите «Подписаться»</span>
                </div>
                <a
                  className="tg-funnel-link"
                  href="https://t.me/smthrun"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackTgClick('channel')}
                >
                  Открыть канал
                </a>
              </div>
              <div className="tg-funnel-step">
                <span className="tg-funnel-num">2</span>
                <div className="tg-funnel-text">
                  <b>Запуск бота @smthrun_bot</b>
                  <span>Откройте бота и нажмите «Запустить» / Start</span>
                </div>
                <a
                  className="tg-funnel-link"
                  href={`https://t.me/smthrun_bot?start=site_${onboardingVariant.toLowerCase()}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackTgClick('bot')}
                >
                  Открыть бота
                </a>
              </div>
            </div>
            <div className="tg-onboarding-actions">
              <Button
                size="small"
                disabled={tgBusy}
                onClick={() => {
                  trackTgClick('check');
                  void checkTelegramFunnel();
                }}
              >
                <AppIcon name="verified_user" size={16} />
                <span>
                  {tgBusy ? 'Проверяем…' : onboarding.checkButton}
                </span>
              </Button>
              <a
                className="tg-rules-link"
                href={withBase('/tariffs#promo')}
                target="_blank"
                rel="noreferrer"
              >
                Правила акции
              </a>
            </div>
            {tgNotice && <div className="account-hint">{tgNotice}</div>}
          </section>
        )}

        <section className="landing-section">
          <div className="landing-section-head">
            <div>
              <div className="landing-kicker">Знания</div>
              <h2>Статьи и энциклопедия</h2>
            </div>
            <a href={learnPath()}>Все материалы</a>
          </div>
          {articles.length > 0 ? (
            <div className="landing-articles">
              {articles.map((article) => (
                <a
                  className="landing-article"
                  href={learnPath(article.slug)}
                  key={article.id}
                >
                  {article.cover_url && (
                    <img src={article.cover_url} alt="" loading="lazy" />
                  )}
                  <span className="landing-article-meta">
                    {article.published_at
                      ? fmtShort(article.published_at)
                      : 'статья'}
                  </span>
                  <b>{article.title}</b>
                  {article.excerpt && <span>{article.excerpt}</span>}
                </a>
              ))}
            </div>
          ) : (
            <div className="landing-empty">
              Материалы скоро появятся. Загляни в энциклопедию.
            </div>
          )}
        </section>

      </main>

      <Dialog
        visible={waitlistOpen}
        onHide={() => {
          setWaitlistOpen(false);
          setChallenge(null);
          setChallengeAnswer('');
        }}
        header={
          <div className="waitlist-dialog-head">
            <span>{testAccessOpen ? 'Ранний доступ' : 'Уведомления'}</span>
            <img
              src={withBase('/logo-smithrun.svg')}
              alt={brand}
              className="waitlist-dialog-logo"
            />
          </div>
        }
        className={
          testAccessOpen
            ? 'waitlist-dialog'
            : 'waitlist-dialog waitlist-dialog--compact'
        }
        style={{ width: '440px', maxWidth: '94vw' }}
        modal
      >
        {testAccessOpen && requestSent ? (
          <div className="landing-waitlist">
            <p>
              {waitlistNotice ??
                `Вы уже отправляли анкету${
                  requestEmail ? ` на ${requestEmail}` : ''
                }. Мы напишем, если подходите под текущую волну тестирования.`}
            </p>
            <div className="landing-waitlist-actions">
              <Button text onClick={() => setWaitlistOpen(false)}>
                Закрыть
              </Button>
            </div>
          </div>
        ) : (
        <div className="landing-waitlist">
          {testAccessOpen ? (
            <>
              <div className="landing-waitlist-progress">
                <div className="landing-waitlist-progress-top">
                  <b>
                    Шаг {waitlistStep + 1} из {WAITLIST_STEPS.length} ·{' '}
                    {WAITLIST_STEPS[waitlistStep].title}
                  </b>
                  <span>{WAITLIST_STEPS[waitlistStep].hint}</span>
                </div>
                <div
                  className="landing-waitlist-progress-bar"
                  aria-hidden="true"
                >
                  <span
                    style={{
                      width: `${
                        ((waitlistStep + 1) / WAITLIST_STEPS.length) * 100
                      }%`,
                    }}
                  />
                </div>
              </div>

              {waitlistStep === 0 && (
                <label className="landing-waitlist-field">
                  <span>Email</span>
                  <InputText
                    value={waitlistEmail}
                    onChange={(event) => {
                      setWaitlistEmail(event.target.value);
                      if (waitlistError) setWaitlistError(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') nextWaitlistStep();
                    }}
                    placeholder="you@example.com"
                    inputMode="email"
                    autoComplete="email"
                  />
                  <small className="landing-waitlist-note">
                    На него пришлём приглашение, когда откроется доступ.
                  </small>
                </label>
              )}

              {waitlistStep === 1 && (
                <>
                  <label className="landing-waitlist-field">
                    <span>Часы</span>
                    <Dropdown
                      value={watchBrand}
                      options={WATCH_OPTIONS}
                      onChange={(event) => setWatchBrand(event.value)}
                    />
                  </label>
                  <label className="landing-waitlist-field">
                    <span>Модель (если знаете)</span>
                    <InputText
                      value={watchModel}
                      onChange={(event) => setWatchModel(event.target.value)}
                      placeholder="Например, Forerunner 265"
                    />
                  </label>
                </>
              )}

              {waitlistStep === 2 && (
                <>
                  <label className="landing-waitlist-field">
                    <span>Опыт в беге</span>
                    <Dropdown
                      value={experience}
                      options={EXPERIENCE_OPTIONS}
                      onChange={(event) => setExperience(event.value)}
                    />
                  </label>
                  <div className="landing-waitlist-field">
                    <span>Старты</span>
                    <div className="survey-checks">
                      {RACE_OPTIONS.map((option) => (
                        <label key={option.value} className="survey-check">
                          <Checkbox
                            checked={races.includes(option.value)}
                            onChange={(event) =>
                              toggleRace(option.value, Boolean(event.checked))
                            }
                          />
                          <span>{option.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {waitlistStep === 3 && (
                <>
                  <label className="landing-waitlist-field">
                    <span>Тренировок в неделю</span>
                    <Dropdown
                      value={weekly}
                      options={WEEKLY_OPTIONS}
                      onChange={(event) => setWeekly(event.value)}
                    />
                  </label>
                  <label className="landing-waitlist-field">
                    <span>Чем можете помочь проекту</span>
                    <InputTextarea
                      value={helpMessage}
                      onChange={(event) => setHelpMessage(event.target.value)}
                      rows={3}
                      autoResize
                      placeholder="Например: готов тестировать импорт с Polar, писать разборы, звать клуб"
                    />
                  </label>
                  <div className="waitlist-captcha">
                    <span className="waitlist-captcha-label">
                      <AppIcon name="verified_user" size={16} />
                      Проверка «не робот»
                    </span>
                    {challengeLoading ? (
                      <span className="waitlist-captcha-question">
                        Загружаем…
                      </span>
                    ) : challenge ? (
                      <div className="waitlist-captcha-row">
                        <span className="waitlist-captcha-question">
                          Сколько будет {challenge.question}?
                        </span>
                        <InputText
                          value={challengeAnswer}
                          onChange={(event) =>
                            setChallengeAnswer(
                              event.target.value.replace(/[^0-9-]/g, '')
                            )
                          }
                          inputMode="numeric"
                          aria-label="Ответ на проверку"
                          className="waitlist-captcha-input"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="waitlist-captcha-retry"
                        onClick={() => void loadChallenge()}
                      >
                        Загрузить проверку заново
                      </button>
                    )}
                  </div>
                  <p className="landing-waitlist-privacy">
                    Email нужен для ответа по анкете. Данные видит только
                    команда «СмитРан».
                  </p>
                </>
              )}

              {waitlistNotice && (
                <div className="landing-waitlist-ok">{waitlistNotice}</div>
              )}
              {waitlistError && (
                <div className="landing-waitlist-error">{waitlistError}</div>
              )}

              <div className="landing-waitlist-actions">
                {waitlistStep > 0 ? (
                  <Button
                    text
                    onClick={prevWaitlistStep}
                    disabled={waitlistBusy}
                  >
                    <AppIcon name="chevron_left" size={16} />
                    <span>Назад</span>
                  </Button>
                ) : null}
                {waitlistStep < WAITLIST_STEPS.length - 1 ? (
                  <Button onClick={nextWaitlistStep}>
                    <span>Далее</span>
                    <AppIcon name="chevron_right" size={16} />
                  </Button>
                ) : (
                  <Button
                    onClick={() => void subscribe()}
                    disabled={waitlistBusy}
                  >
                    {waitlistBusy ? 'Отправляем…' : 'Отправить анкету'}
                  </Button>
                )}
                <Button
                  text
                  disabled={waitlistBusy}
                  onClick={() => setWaitlistOpen(false)}
                >
                  Закрыть
                </Button>
              </div>
            </>
          ) : (
            <>
              <p>
                Напишем, когда откроем ранний доступ и когда приложение
                запустится. Без спама.
              </p>
              <label className="landing-waitlist-field">
                <span>Email</span>
                <InputText
                  value={waitlistEmail}
                  onChange={(event) => setWaitlistEmail(event.target.value)}
                  placeholder="you@example.com"
                  inputMode="email"
                  autoComplete="email"
                />
              </label>
              <label className="landing-waitlist-check">
                <Checkbox
                  checked={wantsTest}
                  onChange={(event) => setWantsTest(Boolean(event.checked))}
                />
                <span>Сообщить об открытии раннего доступа</span>
              </label>
              <label className="landing-waitlist-check">
                <Checkbox
                  checked={wantsLaunch}
                  onChange={(event) => setWantsLaunch(Boolean(event.checked))}
                />
                <span>Сообщить о запуске приложения</span>
              </label>
              <div className="waitlist-captcha">
                <span className="waitlist-captcha-label">
                  <AppIcon name="verified_user" size={16} />
                  Проверка «не робот»
                </span>
                {challengeLoading ? (
                  <span className="waitlist-captcha-question">Загружаем…</span>
                ) : challenge ? (
                  <div className="waitlist-captcha-row">
                    <span className="waitlist-captcha-question">
                      Сколько будет {challenge.question}?
                    </span>
                    <InputText
                      value={challengeAnswer}
                      onChange={(event) =>
                        setChallengeAnswer(
                          event.target.value.replace(/[^0-9-]/g, '')
                        )
                      }
                      inputMode="numeric"
                      aria-label="Ответ на проверку"
                      className="waitlist-captcha-input"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    className="waitlist-captcha-retry"
                    onClick={() => void loadChallenge()}
                  >
                    Загрузить проверку заново
                  </button>
                )}
              </div>
              <p className="landing-waitlist-privacy">
                Email нужен только для этих писем. Отписаться можно в любом
                письме.
              </p>
              {waitlistNotice && (
                <div className="landing-waitlist-ok">{waitlistNotice}</div>
              )}
              {waitlistError && (
                <div className="landing-waitlist-error">{waitlistError}</div>
              )}
              <div className="landing-waitlist-actions">
                <Button
                  onClick={() => void subscribe()}
                  disabled={waitlistBusy}
                >
                  {waitlistBusy ? 'Отправляем…' : 'Подписаться'}
                </Button>
                <Button text onClick={() => setWaitlistOpen(false)}>
                  Закрыть
                </Button>
              </div>
            </>
          )}
        </div>
        )}
      </Dialog>

            <section className="landing-faq" aria-labelledby="landing-faq-title">
        <div className="landing-kicker">Частые вопросы</div>
        <h2 id="landing-faq-title">О СмитРан коротко</h2>
        <div className="landing-faq-list">
          {FAQ_ITEMS.map((item) => (
            <details className="landing-faq-item" key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
          <p className="landing-faq-more">
            Ещё вопросы — в <a href={learnPath(null, 'article')}>статьях и энциклопедии</a>.
          </p>
        </div>
      </section>

      <footer className="landing-footer">
        <span>
          {brand} · беговой журнал
        </span>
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
    </div>
  );
}
