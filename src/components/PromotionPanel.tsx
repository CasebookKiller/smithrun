// src/components/PromotionPanel.tsx
//
// Кабинет владельца → «Продвижение»: Яндекс.Вебмастер, Метрика,
// Google Search Console и Bing Webmaster в одной сводке.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type PromotionAnalytics } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

function pct(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${value.toFixed(1).replace('.', ',')}%`;
}

function num(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('ru-RU').format(value);
}

function time(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Moscow',
  });
}

export default function PromotionPanel() {
  const [days, setDays] = useState(28);
  const [data, setData] = useState<PromotionAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (range: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminPromotionAnalytics(range);
      setData(res);
    } catch {
      setError('Не удалось загрузить сводку продвижения.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(days);
  }, [days, load]);

  if (loading && !data) {
    return (
      <section className="account-card">
        <div className="account-hint">
          <LogoSpinner /> Загружаем продвижение…
        </div>
      </section>
    );
  }
  if (error || !data) {
    return (
      <section className="account-card">
        <div className="timeline-error">{error ?? 'Нет данных'}</div>
        <Button size="small" text onClick={() => void load(days)}>
          Повторить
        </Button>
      </section>
    );
  }

  const m = data.metrika;
  const w = data.webmaster;
  const g = data.googleSearchConsole;
  const b = data.bingWebmaster;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <section className="account-card">
        <div className="account-card-head">
          <div>
            <b>
              <AppIcon name="query_stats" size={18} /> Продвижение
            </b>
            <div className="account-hint">
              Трафик, поисковые запросы и индексация из Метрики, Вебмастера,
              GSC и Bing за выбранный период.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {[28, 90].map((value) => (
              <button
                key={value}
                type="button"
                className={`prep-chip${days === value ? ' is-active' : ''}`}
                onClick={() => setDays(value)}
              >
                {value} дн
              </button>
            ))}
            <Button
              size="small"
              text
              icon="pi pi-refresh"
              loading={loading}
              onClick={() => void load(days)}
            />
          </div>
        </div>
        <div className="account-hint">
          Статус: Вебмастер {data.configured.yandexWebmaster ? '✓' : '—'} ·
          Метрика {data.configured.yandexMetrika ? '✓' : '—'} · GSC{' '}
          {data.configured.googleSearchConsole ? '✓' : '—'} · Bing{' '}
          {data.configured.bingWebmaster ? '✓' : '—'}
        </div>
      </section>

      {m && (
        <section className="account-card">
          <div className="account-card-head">
            <b>Яндекс.Метрика</b>
            {m.error && <span className="account-hint">{m.error}</span>}
          </div>
          <div className="dash-load-stats runs-load-stats">
            <div>
              <b>{num(m.visits)}</b>
              <span>Визиты</span>
            </div>
            <div>
              <b>{num(m.users)}</b>
              <span>Пользователи</span>
            </div>
            <div>
              <b>{m.sources.length}</b>
              <span>Источников</span>
            </div>
          </div>
          {m.sources.length > 0 && (
            <div style={{ marginTop: 8 }}>
              {m.sources.map((s) => (
                <div key={s.source} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: 13 }}>
                  <span>{s.source}</span>
                  <b>{num(s.visits)}</b>
                </div>
              ))}
            </div>
          )}
          {m.pages && m.pages.length > 0 && (
            <div style={{ marginTop: 10 }}>
              <div className="account-hint" style={{ marginBottom: 4 }}>Страницы: визиты / пользователи / отказы</div>
              {m.pages.slice(0, 8).map((p) => (
                <div key={p.path} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '2px 0', fontSize: 13 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.path}</span>
                  <b style={{ whiteSpace: 'nowrap' }}>{num(p.visits)} / {num(p.users)} / {pct(p.bounceRate)}</b>
                </div>
              ))}
            </div>
          )}
          {m.searchPages && m.searchPages.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <div className="account-hint" style={{ marginBottom: 4 }}>Из поиска</div>
              {m.searchPages.slice(0, 6).map((p) => (
                <div key={p.path} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '2px 0', fontSize: 13 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.path}</span>
                  <b>{num(p.visits)} / {num(p.users)}</b>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
        <section className="account-card">
          <div className="account-card-head">
            <b>Яндекс.Вебмастер</b>
            {w?.error && <span className="account-hint">{w.error}</span>}
          </div>
          {w ? (
            <>
              <div className="dash-load-stats runs-load-stats">
                <div><b>{num(w.searchablePages)}</b><span>В поиске</span></div>
                <div><b>{num(w.indexedLatest)}</b><span>Индексация</span></div>
                <div><b>{num(w.queriesCount)}</b><span>Запросов</span></div>
              </div>
              {Object.keys(w.problems).length > 0 && (
                <div className="account-hint" style={{ marginTop: 6 }}>
                  Проблемы: {Object.entries(w.problems).map(([k, v]) => `${k} ${v}`).join(', ')}
                </div>
              )}
              {w.topQueries.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  {w.topQueries.slice(0, 6).map((q) => (
                    <div key={q.query} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '2px 0', fontSize: 13 }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{q.query}</span>
                      <b style={{ whiteSpace: 'nowrap' }}>{q.impressions} / {q.clicks}</b>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="account-hint">Не подключён</div>
          )}
        </section>

        <section className="account-card">
          <div className="account-card-head">
            <b>Google Search Console</b>
            {g?.error && <span className="account-hint">{g.error}</span>}
          </div>
          {g ? (
            <>
              <div className="dash-load-stats runs-load-stats">
                <div><b>{num(g.impressions)}</b><span>Показы</span></div>
                <div><b>{num(g.clicks)}</b><span>Клики</span></div>
                <div><b>{pct(g.ctr)}</b><span>CTR</span></div>
              </div>
              {g.topPages && g.topPages.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <div className="account-hint" style={{ marginBottom: 4 }}>Страницы</div>
                  {g.topPages.slice(0, 5).map((p) => (
                    <div key={p.page} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '2px 0', fontSize: 13 }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.page.replace('https://smthrun.ru', '') || '/'}</span>
                      <b style={{ whiteSpace: 'nowrap' }}>{p.impressions} / {p.clicks}</b>
                    </div>
                  ))}
                </div>
              )}
              {g.topQueries.length > 0 ? (
                <div style={{ marginTop: 8 }}>
                  {g.topQueries.slice(0, 6).map((q) => (
                    <div key={q.query} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '2px 0', fontSize: 13 }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{q.query}</span>
                      <b style={{ whiteSpace: 'nowrap' }}>{q.impressions} / {q.clicks}</b>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="account-hint" style={{ marginTop: 6 }}>
                  Пока нет показов за период — Google ещё не накопил данные.
                </div>
              )}
            </>
          ) : (
            <div className="account-hint">Не подключён</div>
          )}
        </section>

        <section className="account-card">
          <div className="account-card-head">
            <b>Bing Webmaster</b>
            {b?.error && <span className="account-hint">{b.error}</span>}
          </div>
          {b ? (
            <>
              <div className="account-hint">
                Сайт: {b.verified ? 'подтверждён' : 'не подтверждён'}
              </div>
              {b.sitemap && (
                <div className="account-hint" style={{ marginTop: 4 }}>
                  Sitemap: {b.sitemap.status ?? '—'} · {num(b.sitemap.urlCount)} URL · обход {time(b.sitemap.lastCrawled)}
                </div>
              )}
              <div className="dash-load-stats runs-load-stats" style={{ marginTop: 8 }}>
                <div><b>{num(b.impressions)}</b><span>Показы</span></div>
                <div><b>{num(b.clicks)}</b><span>Клики</span></div>
                <div><b>{b.topQueries.length}</b><span>Запросов</span></div>
              </div>
              {b.topQueries.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  {b.topQueries.slice(0, 6).map((q) => (
                    <div key={q.query} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '2px 0', fontSize: 13 }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{q.query}</span>
                      <b style={{ whiteSpace: 'nowrap' }}>{q.impressions} / {q.clicks}</b>
                    </div>
                  ))}
                </div>
              )}
              <div className="account-hint" style={{ marginTop: 6 }}>
                Bing обрабатывает статистику до 48 часов.
              </div>
            </>
          ) : (
            <div className="account-hint">Не подключён</div>
          )}
        </section>
      </div>

      {data.notes.length > 0 && (
        <section className="account-card">
          <b>Заметки</b>
          <div className="account-hint">{data.notes.join(' · ')}</div>
        </section>
      )}
    </div>
  );
}
