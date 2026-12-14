// src/pages/LandingPage.tsx

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Checkbox } from 'primereact/checkbox';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';

import { api, type KnowledgeItem } from '../api';
import AppIcon from '../components/AppIcon';
import BrandLogo from '../components/BrandLogo';
import { learnPath, withBase } from '../lib/router';
import { useSeo } from '../lib/seo';
import { fmtShort } from '../lib/format';

export default function LandingPage({
  brand,
  onLogin,
  onRegister,
}: {
  brand: string;
  onLogin: () => void;
  onRegister: () => void;
}) {
  const [articles, setArticles] = useState<KnowledgeItem[]>([]);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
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
    setWaitlistNotice(null);
    setWaitlistError(null);
    setWaitlistOpen(true);
    if (!challenge) void loadChallenge();
  };

  const subscribe = async () => {
    const email = waitlistEmail.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setWaitlistError('Проверьте email.');
      return;
    }
    if (!wantsTest && !wantsLaunch) {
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
      await api.waitlistSubscribe({
        email,
        wantsTest,
        wantsLaunch,
        challengeId: challenge.id,
        answer: challengeAnswer,
      });
      setWaitlistNotice('Готово. Напишем на этот email.');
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
            : 'Не удалось подписаться. Попробуйте ещё раз.'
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

  useSeo({
    title: `${brand} — план подготовки, прогноз и знания`,
    description:
      'Тренируйся по данным: план подготовки к старту, прогноз темпа, оценка готовности, статьи и энциклопедия о беге.',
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
    ],
  });

  return (
    <div className="landing">
      <header className="landing-header">
        <a className="landing-brand" href={withBase('/')}>
          <BrandLogo label={brand} />
        </a>
        <nav className="landing-nav">
          <a href={learnPath(null, 'article')}>Статьи</a>
          <a href={learnPath(null, 'term')}>Энциклопедия</a>
        </nav>
        <button type="button" className="landing-login" onClick={onLogin}>
          <AppIcon name="login" size={17} />
          <span>Войти</span>
        </button>
      </header>

      <main className="landing-main">
        <section className="landing-hero">
          <div className="landing-kicker">Бег, форма и подготовка</div>
          <h1>
            Тренируйся по данным,
            <br />
            а не по ощущениям
          </h1>
          <p>
            Прогноз темпа, план подготовки, выполнение и восстановление — в
            одном месте. Без таблиц в блокноте и догадок «хватит ли объёма».
          </p>
          <div className="landing-hero-actions">
            <div className="landing-auth-actions">
              <Button onClick={onLogin}>
                <AppIcon name="login" size={18} />
                <span>Войти</span>
              </Button>
              <Button severity="secondary" outlined onClick={onRegister}>
                <AppIcon name="person_add" size={18} />
                <span>Есть приглашение</span>
              </Button>
            </div>
            <button
              type="button"
              className="landing-subscribe"
              onClick={openWaitlist}
            >
              <AppIcon name="notifications" size={17} />
              <span>Уведомить о запуске</span>
            </button>
            <a className="landing-link" href={learnPath()}>
              Читать статьи
              <AppIcon name="arrow_forward" size={17} />
            </a>
          </div>
        </section>

        <section className="landing-features">
          {[
            {
              icon: 'query_stats',
              title: 'Форма и прогноз',
              text: 'Модель учитывает свежесть, длинные, погоду и RPE — и показывает не одно число, а интервал.',
            },
            {
              icon: 'calendar_month',
              title: 'План и факт',
              text: 'Неделя-аккордеон: план, факт, перевыполнение и пропуски. Видно, где ты ушёл за план.',
            },
            {
              icon: 'battery_charging_full',
              title: 'Нагрузка и сон',
              text: 'Тренированность, усталость, форма и сон из часов. Предупреждение, когда пора разгрузиться.',
            },
          ].map((item) => (
            <article className="landing-feature" key={item.title}>
              <AppIcon name={item.icon} size={22} />
              <b>{item.title}</b>
              <span>{item.text}</span>
            </article>
          ))}
        </section>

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

        <section className="landing-cta">
          <div>
            <h2>Начни с одной пробежки</h2>
            <p>
              Подключи часы, получи первую оценку формы и план — без ручных
              таблиц.
            </p>
          </div>
          <div className="landing-cta-actions">
            <Button onClick={onLogin}>Войти и начать</Button>
            <Button severity="secondary" outlined onClick={openWaitlist}>
              <AppIcon name="notifications" size={17} />
              <span>Сообщить о запуске</span>
            </Button>
          </div>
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
            <span>Уведомления</span>
            <img
              src={withBase('/logo-smithrun.svg')}
              alt={brand}
              className="waitlist-dialog-logo"
            />
          </div>
        }
        style={{ width: '440px', maxWidth: '94vw' }}
        modal
      >
        <div className="landing-waitlist">
          <p>
            Напишем, когда откроем тестовый доступ и когда приложение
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
            <span>Сообщить об открытии тестового доступа</span>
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
              {waitlistBusy ? 'Сохраняем…' : 'Подписаться'}
            </Button>
            <Button
              text
              onClick={() => setWaitlistOpen(false)}
            >
              Закрыть
            </Button>
          </div>
        </div>
      </Dialog>

      <footer className="landing-footer">
        <span>
          {brand} · беговой журнал
        </span>
        <a href={learnPath(null, 'article')}>Статьи</a>
        <a href={learnPath(null, 'term')}>Энциклопедия</a>
        <a href={withBase('/privacy')}>Политика конфиденциальности</a>
      </footer>
    </div>
  );
}
