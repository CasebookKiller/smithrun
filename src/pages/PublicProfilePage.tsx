// src/pages/PublicProfilePage.tsx
//
// Публичная страница бегуна /u/:slug: рекорды, сводка, объём и медали.
// Без клуба, рейтингов и лишних личных данных.

import { useEffect, useState } from 'react';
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
        <section className="public-profile-section">
          <h2>
            Виртуальные медали{' '}
            <small>
              {profile.medals.length} из {profile.totalMedals}
            </small>
          </h2>
          {profile.medals.length === 0 ? (
            <div className="account-hint">
              Медали появятся после первых пробежек и стартов.
            </div>
          ) : (
            <div className="public-profile-medals">
              {profile.medals.map((medal) => (
                <div key={medal.key} className="public-profile-medal">
                  <img src={medal.image} alt={medal.title} loading="lazy" />
                  <b>{medal.title}</b>
                  <small>{medal.description}</small>
                </div>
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
    </div>
  );
}
