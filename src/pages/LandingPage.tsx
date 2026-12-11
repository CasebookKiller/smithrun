// src/pages/LandingPage.tsx

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type KnowledgeItem } from '../api';
import AppIcon from '../components/AppIcon';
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

  useEffect(() => {
    api
      .knowledgeList({ type: 'article', limit: 3 })
      .then((res) => setArticles(res.items))
      .catch(() => undefined);
  }, []);

  useSeo({
    title: 'Бег — план подготовки, прогноз и знания',
    description:
      'Тренируйся по данным: план подготовки к старту, прогноз темпа, оценка готовности, статьи и энциклопедия о беге.',
    path: '/',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: brand,
        url: 'https://smthrun.ru/',
        logo: 'https://smthrun.ru/icons/icon-512.png',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Бег',
        url: 'https://smthrun.ru/',
        inLanguage: 'ru',
      },
    ],
  });

  return (
    <div className="landing">
      <header className="landing-header">
        <a className="landing-brand" href={withBase('/')}>
          <AppIcon name="directions_run" size={22} />
          <span>{brand}</span>
        </a>
        <nav className="landing-nav">
          <a href={learnPath(null, 'article')}>Статьи</a>
          <a href={learnPath(null, 'term')}>Энциклопедия</a>
        <a href={withBase('/privacy')}>Политика конфиденциальности</a>
          <button type="button" className="landing-login" onClick={onLogin}>
            <AppIcon name="login" size={17} />
            <span>Войти</span>
          </button>
        </nav>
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
                  href={`#/learn/${article.slug}`}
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
          <Button onClick={onLogin}>Войти и начать</Button>
        </section>
      </main>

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
