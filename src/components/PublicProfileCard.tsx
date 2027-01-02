// src/components/PublicProfileCard.tsx
//
// Настройка публичного профиля бегуна: ссылка /u/slug, видимость разделов,
// индексация в поиске и копирование ссылки.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import { api, type PublicProfileSettings } from '../api';
import { withBase } from '../lib/router';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

const EMPTY: PublicProfileSettings = {
  enabled: false,
  slug: '',
  indexable: false,
  city: '',
  bio: '',
  avatarUrl: null,
  showRecords: true,
  showSummary: true,
  showVolume: true,
  showMedals: true,
};

export default function PublicProfileCard() {
  const [settings, setSettings] = useState<PublicProfileSettings>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.accountPublicProfile();
      setSettings({ ...EMPTY, ...res.settings });
    } catch {
      setError('Не удалось загрузить настройки публичного профиля.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const patch = (next: Partial<PublicProfileSettings>) => {
    setSettings((prev) => ({ ...prev, ...next }));
    setNotice(null);
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.saveAccountPublicProfile({
        enabled: settings.enabled,
        slug: settings.slug,
        indexable: settings.indexable,
        city: settings.city,
        bio: settings.bio,
        avatarUrl: settings.avatarUrl,
        showRecords: settings.showRecords,
        showSummary: settings.showSummary,
        showVolume: settings.showVolume,
        showMedals: settings.showMedals,
      });
      setSettings({ ...EMPTY, ...res.settings });
      setNotice('Сохранено');
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'slug_taken'
          ? 'Эта ссылка уже занята — выберите другой адрес.'
          : code === 'bad_slug'
            ? 'Адрес: 3–31 символ, латиница, цифры, дефис или подчёркивание.'
            : code === 'bad_avatar_url'
              ? 'Ссылка на аватар должна начинаться с https://'
              : 'Не удалось сохранить настройки.'
      );
    } finally {
      setBusy(false);
    }
  };

  const link =
    typeof window !== 'undefined'
      ? `${window.location.origin}${withBase(`/u/${settings.slug}`)}`
      : `https://smthrun.ru/u/${settings.slug}`;

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Мой беговой профиль в СмитРан',
          url: link,
        });
        return;
      }
      await navigator.clipboard.writeText(link);
      setNotice('Ссылка скопирована');
    } catch {
      setNotice(null);
    }
  };

  return (
    <details className="account-card account-fold" data-fold="public-profile">
      <summary className="account-card-head">
        <span className="account-title">
          <AppIcon name="public" size={20} /> Публичный профиль
        </span>
        <span className="account-fold-summary">
          <span className="account-fold-hint">
            {settings.enabled
              ? `включён · /u/${settings.slug}`
              : 'выключен'}
          </span>
          <AppIcon
            name="expand_more"
            size={18}
            className="account-fold-chevron"
          />
        </span>
      </summary>
      <div className="account-fold-body">
        <div className="account-hint">
          Страница с вашими личными рекордами, сводкой, объёмом и виртуальными
          достижениями. По умолчанию выключена и доступна только по ссылке.
        </div>
        {loading ? (
          <div className="account-hint">
            <LogoSpinner /> Загружаем…
          </div>
        ) : (
          <>
            <div className="account-row">
              <span className="account-label">Показывать профиль</span>
              <div className="param-chips">
                <button
                  type="button"
                  className={`prep-chip${settings.enabled ? ' is-active' : ''}`}
                  onClick={() => patch({ enabled: true })}
                >
                  Включён
                </button>
                <button
                  type="button"
                  className={`prep-chip${!settings.enabled ? ' is-active' : ''}`}
                  onClick={() => patch({ enabled: false })}
                >
                  Выключен
                </button>
              </div>
            </div>
            <div className="account-row">
              <span className="account-label">Адрес страницы</span>
              <div className="public-profile-slug">
                <span>smthrun.ru/u/</span>
                <InputText
                  value={settings.slug}
                  onChange={(event) =>
                    patch({
                      slug: event.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9_-]/g, '')
                        .slice(0, 31),
                    })
                  }
                  placeholder="ivan-runner"
                  aria-label="Адрес публичного профиля"
                />
              </div>
            </div>
            <div className="account-row">
              <span className="account-label">Город</span>
              <InputText
                value={settings.city}
                onChange={(event) => patch({ city: event.target.value })}
                placeholder="необязательно"
                maxLength={80}
              />
            </div>
            <div className="account-row">
              <span className="account-label">О себе</span>
              <InputTextarea
                value={settings.bio}
                onChange={(event) => patch({ bio: event.target.value })}
                rows={2}
                autoResize
                maxLength={300}
                placeholder="Коротко: цель, любимая дистанция, следующий старт"
              />
            </div>
            <div className="account-row">
              <span className="account-label">Аватар</span>
              <InputText
                value={settings.avatarUrl ?? ''}
                onChange={(event) =>
                  patch({ avatarUrl: event.target.value || null })
                }
                placeholder="https://... (необязательно)"
              />
            </div>
            <div className="account-subtitle">Что показывать</div>
            <div className="public-profile-toggles">
              {(
                [
                  ['showRecords', 'Личные рекорды'],
                  ['showSummary', 'Сводка пробежек'],
                  ['showVolume', 'Объём по месяцам'],
                  ['showMedals', 'Достижения и медали'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="public-profile-toggle">
                  <input
                    type="checkbox"
                    checked={settings[key]}
                    onChange={(event) =>
                      patch({ [key]: event.target.checked })
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <div className="account-row">
              <span className="account-label">Индексация в поиске</span>
              <label className="public-profile-toggle">
                <input
                  type="checkbox"
                  checked={settings.indexable}
                  onChange={(event) =>
                    patch({ indexable: event.target.checked })
                  }
                />
                <span>
                  Разрешить поисковикам показывать страницу (иначе noindex)
                </span>
              </label>
            </div>
            {settings.enabled && (
              <div className="account-hint">
                Ссылка: <code>{link}</code>{' '}
                <Button
                  size="small"
                  text
                  onClick={() => {
                    void navigator.clipboard.writeText(link).then(
                      () => setNotice('Ссылка скопирована'),
                      () => setError('Не удалось скопировать')
                    );
                  }}
                >
                  Скопировать
                </Button>
                <Button size="small" text onClick={() => void share()}>
                  Поделиться
                </Button>
                <a
                  className="term-link"
                  href={withBase(`/u/${settings.slug}`)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Открыть
                </a>
              </div>
            )}
            <div className="account-actions">
              <Button disabled={busy} onClick={() => void save()}>
                <AppIcon name="save" size={16} />
                <span>{busy ? 'Сохраняем…' : 'Сохранить'}</span>
              </Button>
            </div>
            {notice && <div className="account-hint">{notice}</div>}
            {error && <div className="account-error">{error}</div>}
          </>
        )}
      </div>
    </details>
  );
}
