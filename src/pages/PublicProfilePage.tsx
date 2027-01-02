// src/pages/PublicProfilePage.tsx
//
// Публичная страница бегуна /u/:slug: рекорды, сводка, объём и медали.
// Без клуба, рейтингов и лишних личных данных.

import { useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type PublicProfileData } from '../api';
import AppIcon from '../components/AppIcon';
import LogoSpinner from '../components/LogoSpinner';
import { useSeo } from '../lib/seo';
import { withBase } from '../lib/router';

function fmtTime(sec: number | null): string {
  if (sec == null) return '—';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

function fmtDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function fmtKm(value: number): string {
  return `${value.toLocaleString('ru-RU', {
    maximumFractionDigits: 1,
  })} км`;
}

function fmtHours(sec: number): string {
  const h = Math.round(sec / 360) / 10;
  return `${h.toLocaleString('ru-RU')} ч`;
}

function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, (m || 1) - 1, 1));
  return d.toLocaleDateString('ru-RU', { month: 'short', timeZone: 'UTC' });
}

export default function PublicProfilePage({ slug }: { slug: string }) {
  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [medalState, setMedalState] = useState<'earned' | 'remaining'>('earned');
  const [medalTab, setMedalTab] = useState<'all' | 'record' | 'achievement'>('all');
  const [activeMedalKey, setActiveMedalKey] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    void api
      .publicProfile(slug)
      .then((res) => {
        if (alive) setProfile(res.profile);
      })
      .catch(() => {
        if (alive) setError('Профиль не найден или отключён владельцем.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  useSeo({
    title: profile
      ? `${profile.displayName} — беговой профиль | СмитРан`
      : 'Беговой профиль | СмитРан',
    description: profile
      ? `Личные рекорды, сводка пробежек и виртуальные медали бегуна ${profile.displayName} в СмитРан.`
      : 'Публичный беговой профиль в СмитРан.',
    path: `/u/${slug}`,
    image: profile?.avatarUrl ?? undefined,
  });

  useEffect(() => {
    let robots = document.querySelector<HTMLMetaElement>(
      'meta[name="robots"]'
    );
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = profile?.indexable ? 'index,follow' : 'noindex,nofollow';
    return () => {
      robots?.remove();
    };
  }, [profile?.indexable]);

  const allMedals = profile?.medals ?? [];
  const earnedCount =
    profile?.earnedMedals ?? allMedals.filter((item) => item.earned).length;
  const visibleMedals = useMemo(
    () =>
      allMedals.filter((item) => {
        if (medalState === 'earned' ? !item.earned : item.earned) return false;
        if (medalTab !== 'all' && item.category !== medalTab) return false;
        return true;
      }),
    [allMedals, medalState, medalTab]
  );
  const activeMedalIndex = visibleMedals.findIndex(
    (item) => item.key === activeMedalKey
  );
  const activeMedal =
    activeMedalIndex >= 0 ? visibleMedals[activeMedalIndex] : null;

  useEffect(() => {
    if (!activeMedalKey) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveMedalKey(null);
        return;
      }
      if (visibleMedals.length < 2) return;
      const index = visibleMedals.findIndex((item) => item.key === activeMedalKey);
      if (index < 0) return;
      if (event.key === 'ArrowLeft') {
        const next =
          visibleMedals[(index - 1 + visibleMedals.length) % visibleMedals.length];
        setActiveMedalKey(next.key);
      } else if (event.key === 'ArrowRight') {
        const next = visibleMedals[(index + 1) % visibleMedals.length];
        setActiveMedalKey(next.key);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [activeMedalKey, visibleMedals]);

  if (loading) {
    return (
      <div className="public-profile-page">
        <div className="account-hint">
          <LogoSpinner /> Загружаем профиль…
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="public-profile-page">
        <div className="public-profile-card">
          <h1>Профиль недоступен</h1>
          <p>{error ?? 'Профиль не найден.'}</p>
          <a className="term-link" href={withBase('/')}>
            Перейти на СмитРан
          </a>
        </div>
      </div>
    );
  }

  const share = async () => {
    const url = `${window.location.origin}${withBase(`/u/${profile.slug}`)}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${profile.displayName} — беговой профиль`,
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
    } catch {
      /* пользователь отменил шаринг */
    }
  };

  const shareText = encodeURIComponent(
    `${profile.displayName} — беговой профиль в СмитРан`
  );
  const shareUrl = encodeURIComponent(
    typeof window !== 'undefined'
      ? `${window.location.origin}${withBase(`/u/${profile.slug}`)}`
      : `https://smthrun.ru/u/${profile.slug}`
  );

  const maxVolume = Math.max(
    1,
    ...profile.volume.map((item) => item.distanceKm)
  );

  return (
    <div className="public-profile-page">
      <header className="public-profile-top">
        <a href={withBase('/')} className="public-profile-brand">
          СмитРан
        </a>
        <Button
          size="small"
          outlined
          onClick={() => void share()}
        >
          <AppIcon name="share" size={16} />
          <span>Поделиться</span>
        </Button>
      </header>

      <section className="public-profile-hero">
        <div className="public-profile-avatar">
          {profile.avatarUrl ? (
            <img src={profile.avatarUrl} alt="" />
          ) : (
            <span>
              {(profile.displayName || 'Б').slice(0, 1).toUpperCase()}
            </span>
          )}
        </div>
        <div>
          <h1>{profile.displayName}</h1>
          <div className="public-profile-meta">
            {[profile.city, `в СмитРан с ${fmtDate(profile.memberSince)}`]
              .filter(Boolean)
              .join(' · ')}
          </div>
          {profile.bio && <p className="public-profile-bio">{profile.bio}</p>}
        </div>
      </section>

      {profile.showSummary && (
        <section className="public-profile-stats">
          <div>
            <span>Пробежек</span>
            <b>{profile.summary.runs}</b>
          </div>
          <div>
            <span>Всего</span>
            <b>{fmtKm(profile.summary.distanceKm)}</b>
          </div>
          <div>
            <span>Время</span>
            <b>{fmtHours(profile.summary.durationSec)}</b>
          </div>
          <div>
            <span>Самая длинная</span>
            <b>{fmtKm(profile.summary.longestKm)}</b>
          </div>
        </section>
      )}

      {profile.showRecords && profile.records.length > 0 && (
        <section className="public-profile-section">
          <h2>Личные рекорды</h2>
          <div className="public-profile-records">
            {profile.records.map((record) => (
              <div key={record.distanceKm} className="public-profile-record">
                <span>{record.label}</span>
                <b>{record.timeSec ? fmtTime(record.timeSec) : '—'}</b>
                <small>
                  {record.timeSec
                    ? record.source === 'race'
                      ? [record.name, fmtDate(record.date)]
                          .filter(Boolean)
                          .join(' · ')
                      : 'лучший отрезок на тренировке'
                    : 'пока нет данных'}
                </small>
              </div>
            ))}
          </div>
        </section>
      )}

      {profile.showMedals && (
        <section className="public-profile-section pp-medals-section">
          <div className="pp-medals-top">
            <h2>
              Достижения{' '}
              <small>
                {earnedCount} из {profile.totalMedals}
              </small>
            </h2>
            <div className="pp-medal-seg" role="tablist" aria-label="Статус достижений">
              <button
                type="button"
                role="tab"
                aria-selected={medalState === 'earned'}
                className={medalState === 'earned' ? 'is-active' : undefined}
                onClick={() => setMedalState('earned')}
              >
                Заработано
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={medalState === 'remaining'}
                className={medalState === 'remaining' ? 'is-active' : undefined}
                onClick={() => setMedalState('remaining')}
              >
                Осталось
              </button>
            </div>
          </div>
          <div className="pp-medal-tabs" role="tablist" aria-label="Категория достижений">
            {(
              [
                ['all', 'Все'],
                ['record', 'Личные рекорды'],
                ['achievement', 'Достижения'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={medalTab === key}
                className={medalTab === key ? 'is-active' : undefined}
                onClick={() => setMedalTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
          {visibleMedals.length === 0 ? (
            <div className="pp-medals-empty">
              {medalState === 'earned'
                ? 'Пока нет заработанных достижений — первые появятся после пробежек и стартов.'
                : 'В этой категории всё уже заработано.'}
              {medalState === 'earned' && allMedals.length > 0 && (
                <button
                  type="button"
                  className="pp-medals-link"
                  onClick={() => setMedalState('remaining')}
                >
                  Посмотреть, что можно получить →
                </button>
              )}
            </div>
          ) : (
            <div className="pp-medal-grid">
              {visibleMedals.map((medal) => (
                <button
                  key={medal.key}
                  type="button"
                  className={`pp-medal-card${medal.earned ? '' : ' is-locked'}${
                    activeMedal?.key === medal.key ? ' is-active' : ''
                  }`}
                  onClick={() => setActiveMedalKey(medal.key)}
                  aria-label={`${medal.title}${medal.earned ? '' : ' — не заработано'}`}
                >
                  <span className="pp-medal-art">
                    <img src={medal.image} alt="" loading="lazy" />
                  </span>
                  <b className="pp-medal-name">{medal.title}</b>
                  <span className="pp-medal-sub">
                    {medal.earned
                      ? medal.metaText ||
                        fmtDate(medal.achievedAt ?? medal.awardedAt)
                      : medal.progress?.label ?? 'В процессе'}
                  </span>
                  {!medal.earned && medal.progress && (
                    <span className="pp-medal-bar" aria-hidden="true">
                      <i style={{ width: `${medal.progress.percent}%` }} />
                    </span>
                  )}
                  {!medal.earned && medal.progress && (
                    <span className="pp-medal-pct">
                      {medal.progress.percent}%
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {profile.showVolume && profile.volume.length > 0 && (
        <section className="public-profile-section">
          <h2>Объём по месяцам</h2>
          <div className="public-profile-chart">
            {profile.volume.map((item) => (
              <div key={item.month} className="public-profile-bar">
                <div className="public-profile-bar-value">
                  {item.distanceKm > 0 ? Math.round(item.distanceKm) : ''}
                </div>
                <div
                  className="public-profile-bar-fill"
                  style={{
                    height: `${Math.max(
                      item.distanceKm > 0 ? 4 : 0,
                      (item.distanceKm / maxVolume) * 100
                    )}%`,
                  }}
                />
                <span>{monthLabel(item.month)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="public-profile-cta">
        <div>
          <h2>Соберите свой беговой профиль</h2>
          <p>
            СмитРан считает форму, прогноз к старту и строит план подготовки по
            вашим пробежкам.
          </p>
        </div>
        <div className="public-profile-cta-actions">
          <a className="public-profile-btn" href={withBase('/')}>
            Открыть СмитРан
          </a>
          <a
            className="public-profile-btn is-ghost"
            href={`https://t.me/share/url?url=${shareUrl}&text=${shareText}`}
            target="_blank"
            rel="noreferrer"
          >
            Поделиться в Telegram
          </a>
          <a
            className="public-profile-btn is-ghost"
            href={`https://vk.com/share.php?url=${shareUrl}&title=${shareText}`}
            target="_blank"
            rel="noreferrer"
          >
            ВКонтакте
          </a>
        </div>
      </section>

      {activeMedal && (
        <div
          className="pp-medal-modal"
          role="presentation"
          onClick={() => setActiveMedalKey(null)}
        >
          <div
            className="pp-medal-modal-card"
            role="dialog"
            aria-modal="true"
            aria-label={activeMedal.title}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="pp-medal-modal-close"
              aria-label="Закрыть"
              onClick={() => setActiveMedalKey(null)}
            >
              <AppIcon name="close" size={20} />
            </button>
            {visibleMedals.length > 1 && (
              <>
                <button
                  type="button"
                  className="pp-medal-nav is-prev"
                  aria-label="Предыдущее достижение"
                  onClick={() => {
                    const prev =
                      visibleMedals[
                        (activeMedalIndex - 1 + visibleMedals.length) %
                          visibleMedals.length
                      ];
                    setActiveMedalKey(prev.key);
                  }}
                >
                  <AppIcon name="chevron_left" size={26} />
                </button>
                <button
                  type="button"
                  className="pp-medal-nav is-next"
                  aria-label="Следующее достижение"
                  onClick={() => {
                    const next =
                      visibleMedals[(activeMedalIndex + 1) % visibleMedals.length];
                    setActiveMedalKey(next.key);
                  }}
                >
                  <AppIcon name="chevron_right" size={26} />
                </button>
              </>
            )}
            <div className="pp-medal-modal-hero">
              <span
                className={`pp-medal-modal-art${activeMedal.earned ? '' : ' is-locked'}`}
              >
                <img src={activeMedal.image} alt="" />
              </span>
              <h3>{activeMedal.title}</h3>
              <p className="pp-medal-modal-desc">{activeMedal.description}</p>
              {activeMedal.earned ? (
                <>
                  {activeMedal.metaText && (
                    <p className="pp-medal-modal-meta">{activeMedal.metaText}</p>
                  )}
                  <p className="pp-medal-modal-date">
                    {fmtDate(activeMedal.achievedAt ?? activeMedal.awardedAt)}
                  </p>
                </>
              ) : activeMedal.progress ? (
                <div className="pp-medal-modal-progress">
                  <div className="pp-medal-bar" aria-hidden="true">
                    <i
                      style={{ width: `${activeMedal.progress.percent}%` }}
                    />
                  </div>
                  <span>
                    {activeMedal.progress.label} · {activeMedal.progress.percent}%
                  </span>
                </div>
              ) : (
                <p className="pp-medal-modal-date">Ещё не открыто</p>
              )}
            </div>
            <div className="pp-medal-dots">
              {visibleMedals.map((medal) => (
                <button
                  key={medal.key}
                  type="button"
                  aria-label={medal.title}
                  className={medal.key === activeMedal.key ? 'is-active' : undefined}
                  onClick={() => setActiveMedalKey(medal.key)}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
