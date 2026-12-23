// src/pages/AboutPage.tsx
//
// Публичная страница «Об авторе». Видна всем только при включённом
// свитчере в ЛК владельца; владелец может смотреть предпросмотр.

import { useEffect, useState } from 'react';

import { api, ApiError, type AboutContent } from '../api';
import AppIcon from '../components/AppIcon';
import BrandLogo from '../components/BrandLogo';
import ChannelLinks from '../components/ChannelLinks';
import LogoSpinner from '../components/LogoSpinner';
import { learnPath, withBase } from '../lib/router';
import { useSeo } from '../lib/seo';

function Paragraphs({ text }: { text: string }) {
  const parts = text
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
  return (
    <>
      {parts.map((part, index) => (
        <p key={index} className="about-paragraph">
          {part}
        </p>
      ))}
    </>
  );
}

export default function AboutPage({
  brand,
  authenticated = false,
  isOwner = false,
  onLogin,
  onBack,
}: {
  brand: string;
  authenticated?: boolean;
  isOwner?: boolean;
  onLogin: () => void;
  onBack: () => void;
}) {
  const [content, setContent] = useState<AboutContent | null>(null);
  const [preview, setPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useSeo({
    title: `${content?.title ?? 'Об авторе'} — ${brand}`,
    description:
      content?.subtitle ??
      'Кто делает СмитРан: разработчик, юрист и марафонец Алексей Кузнецов.',
    path: '/about',
  });

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setUnavailable(false);
    setPreview(false);
    api
      .aboutPage()
      .then((res) => {
        if (!alive) return;
        setContent(res.content);
      })
      .catch(async (err) => {
        if (!alive) return;
        const status = (err as ApiError)?.status;
        if (status === 404 && isOwner) {
          try {
            const res = await api.adminAboutPage();
            if (!alive) return;
            setContent(res.content);
            setPreview(!res.enabled);
            return;
          } catch {
            /* покажем недоступность */
          }
        }
        if (alive) {
          setContent(null);
          setUnavailable(true);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [isOwner]);

  return (
    <div className="knowledge-page about-page">
      <header className="landing-header">
        <a className="landing-brand" href={withBase('/')}>
          <BrandLogo label={brand} />
        </a>
        <nav className="landing-nav">
          <a href={withBase('/tariffs')}>Тарифы</a>
          <a href={learnPath(null, 'article')}>Статьи</a>
          <a href={learnPath(null, 'term')}>Энциклопедия</a>
          <a href={withBase('/races')}>Забеги</a>
        </nav>
        {authenticated ? (
          <button type="button" className="landing-login" onClick={onBack}>
            <AppIcon name="arrow_back" size={17} />
            <span>В приложение</span>
          </button>
        ) : (
          <button type="button" className="landing-login" onClick={onLogin}>
            <AppIcon name="login" size={17} />
            <span>Войти</span>
          </button>
        )}
      </header>

      <main className="about-main">
        {loading && (
          <div className="about-state">
            <LogoSpinner /> Загружаем…
          </div>
        )}

        {!loading && unavailable && (
          <div className="about-state about-unavailable">
            <AppIcon name="lock" size={30} />
            <h1>Страница пока недоступна</h1>
            <p>
              Материал готовится. Вернись чуть позже или открой{' '}
              <a href={withBase('/')}>главную</a>.
            </p>
          </div>
        )}

        {!loading && content && (
          <>
            {preview && (
              <div className="about-preview-banner">
                <AppIcon name="visibility" size={18} />
                <span>
                  Предпросмотр: страница пока видна только владельцу. Включи
                  показ в{' '}
                  <a href={withBase('/#/owner?tab=about')}>
                    ЛК владельца → «Обо мне»
                  </a>
                  .
                </span>
              </div>
            )}

            <section className="about-hero">
              <div className="about-hero-copy">
                <div className="landing-kicker">{content.kicker}</div>
                <h1>{content.title}</h1>
                <div className="about-subtitle">{content.subtitle}</div>
                <div className="about-lead">
                  <Paragraphs text={content.lead} />
                </div>
              </div>
              <div className="about-hero-card">
                {content.photoUrl ? (
                  <img
                    src={content.photoUrl}
                    alt={content.subtitle}
                    className="about-photo"
                  />
                ) : (
                  <div className="about-monogram" aria-hidden="true">
                    АК
                  </div>
                )}
                <b>Алексей Кузнецов</b>
                <span>разработчик · юрист · марафонец</span>
              </div>
            </section>

            {content.timeline.length > 0 && (
              <section className="about-timeline" aria-label="Коротко обо мне">
                {content.timeline.map((item, index) => (
                  <div className="about-timeline-item" key={index}>
                    <b>{item.label}</b>
                    <span>{item.text}</span>
                  </div>
                ))}
              </section>
            )}

            <section className="about-sections">
              {content.sections.map((section, index) => (
                <article
                  className={`about-section${index === 0 ? ' is-wide' : ''}`}
                  key={index}
                >
                  <h2>{section.title}</h2>
                  <Paragraphs text={section.body} />
                </article>
              ))}
            </section>

            <section className="about-tech">
              <h2>{content.techTitle}</h2>
              <Paragraphs text={content.techText} />
            </section>

            {content.closing && (
              <blockquote className="about-closing">
                {content.closing}
              </blockquote>
            )}

            <div className="about-links">
              <a href={withBase('/developers')}>API и MCP для агентов</a>
              <a href={learnPath(null, 'article')}>Статьи о беге</a>
              <a href={withBase('/requisites')}>Реквизиты</a>
              <a href="mailto:i@casebookkiller.ru">Написать автору</a>
            </div>
          </>
        )}
      </main>

      <footer className="landing-footer">
        <span>{brand} · об авторе</span>
        <ChannelLinks />
        <a href={withBase('/tariffs')}>Тарифы</a>
        <a href={withBase('/offer')}>Оферта</a>
        <a href={withBase('/terms')}>Соглашение</a>
        <a href={withBase('/requisites')}>Реквизиты</a>
        <a href={withBase('/developers')}>Разработчикам</a>
        <a href={learnPath(null, 'article')}>Статьи</a>
        <a href={learnPath(null, 'term')}>Энциклопедия</a>
        <a href={withBase('/privacy')}>Политика конфиденциальности</a>
      </footer>
    </div>
  );
}
