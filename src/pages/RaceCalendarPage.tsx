// src/pages/RaceCalendarPage.tsx
//
// Публичный календарь предстоящих забегов: только события, одобренные
// владельцем в редакционном кабинете.

import { useEffect, useMemo, useState } from 'react';

import { api, type PublicRaceItem } from '../api';
import AppIcon from '../components/AppIcon';
import BrandLogo from '../components/BrandLogo';
import LogoSpinner from '../components/LogoSpinner';
import { useSeo } from '../lib/seo';
import { withBase } from '../lib/router';

function fmtDate(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    weekday: 'short',
  });
}

function monthKey(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString('ru-RU', {
    month: 'long',
    year: 'numeric',
  });
}

export default function RaceCalendarPage({
  brand,
  authenticated,
  onLogin,
  onBack,
}: {
  brand: string;
  authenticated: boolean;
  onLogin: () => void;
  onBack: () => void;
}) {
  const [items, setItems] = useState<PublicRaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    api
      .raceCalendarUpcoming({ limit: 200 })
      .then((res) => {
        if (alive) setItems(res.items);
      })
      .catch(() => {
        if (alive) setError(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  useSeo({
    title: `Календарь забегов России — ${brand}`,
    description:
      'Предстоящие беговые старты России: даты, города, дистанции и ссылки на официальные страницы событий.',
    path: '/races',
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      `${item.title} ${item.city ?? ''} ${item.distances ?? ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [items, query]);

  const grouped = useMemo(() => {
    const groups: Array<{ month: string; rows: PublicRaceItem[] }> = [];
    for (const item of filtered) {
      const month = monthKey(item.date);
      const last = groups[groups.length - 1];
      if (last && last.month === month) last.rows.push(item);
      else groups.push({ month, rows: [item] });
    }
    return groups;
  }, [filtered]);

  return (
    <div className="knowledge-page race-calendar-page">
      <header className="landing-header">
        <a className="landing-brand" href={withBase('/')}>
          <BrandLogo label={brand} />
        </a>
        <nav className="landing-nav">
          <a href={withBase('/tariffs')}>Тарифы</a>
          <a href={withBase('/learn?type=article')}>Статьи</a>
          <a href={withBase('/learn?type=term')}>Энциклопедия</a>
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

      <main className="knowledge-main">
        <div className="knowledge-head">
          <div>
            <div className="landing-kicker">Календарь</div>
            <h1>Предстоящие забеги</h1>
            <p className="account-hint race-calendar-lead">
              События из российских беговых календарей, отобранные редакцией.
              Перед регистрацией проверяйте дату, дистанции и условия на
              официальном сайте организатора.
            </p>
          </div>
        </div>

        <div className="knowledge-search">
          <AppIcon name="search" size={18} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск: город, название, дистанция"
            aria-label="Поиск по забегам"
          />
          {query && (
            <button
              type="button"
              aria-label="Очистить поиск"
              onClick={() => setQuery('')}
            >
              <AppIcon name="close" size={16} />
            </button>
          )}
        </div>

        {loading ? (
          <div className="landing-empty">
            <LogoSpinner />
            Загружаем забеги…
          </div>
        ) : error ? (
          <div className="landing-empty">
            Не удалось загрузить календарь. Попробуйте позже.
          </div>
        ) : grouped.length === 0 ? (
          <div className="landing-empty">
            {query.trim()
              ? 'По запросу ничего не найдено.'
              : 'Одобренные забеги пока не опубликованы.'}
          </div>
        ) : (
          <div className="race-public-groups">
            {grouped.map((group) => (
              <section key={group.month} className="race-public-group">
                <h2>{group.month}</h2>
                <div className="race-public-list">
                  {group.rows.map((item) => {
                    const content = (
                      <>
                        <div className="race-public-date">
                          {fmtDate(item.date)}
                        </div>
                        <div className="race-public-main">
                          <b>
                            {item.editor_pick ? '★ ' : ''}
                            {item.title}
                          </b>
                          <span>
                            {[item.city, item.region]
                              .filter(Boolean)
                              .join(', ') || 'Россия'}
                            {item.distances ? ` · ${item.distances}` : ''}
                            {item.event_type === 'trejl'
                              ? ' · трейл'
                              : item.event_type === 'shosse'
                                ? ' · шоссе'
                                : ''}
                            {item.verified_at ? ' · проверено редакцией' : ''}
                          </span>
                          {item.editor_note && (
                            <em className="race-public-note">
                              {item.editor_note}
                            </em>
                          )}
                        </div>
                        {item.url && (
                          <span className="race-public-link">Сайт ↗</span>
                        )}
                      </>
                    );
                    return item.url ? (
                      <a
                        key={item.id}
                        className="race-public-item"
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {content}
                      </a>
                    ) : (
                      <div key={item.id} className="race-public-item">
                        {content}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
