// src/components/GarminAccessCard.tsx
//
// Свитчер доступа к Garmin Connect по email/паролю и выбор пользователей.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputSwitch } from 'primereact/inputswitch';

import { api, type AdminUser } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

type AccessProvider = 'garmin' | 'coros' | 'polar' | 'suunto';

export default function GarminAccessCard({
  users,
  provider = 'garmin',
}: {
  users: AdminUser[];
  provider?: AccessProvider;
}) {
  const meta =
    provider === 'coros'
      ? {
          title: 'COROS (OAuth, экспериментально)',
          hint: 'Официальный OAuth 2.0 через COROS MCP (без пароля). Запасной вход по логину/паролю реализован в API, но выключен и в интерфейсе не показывается. Доступ открывается только выбранным пользователям.',
          switchLabel: 'Разрешить подключение COROS',
          error: 'Не удалось загрузить доступ COROS',
          saved: 'Доступ COROS сохранён',
          saveError: 'Не удалось сохранить доступ COROS',
        }
      : provider === 'polar'
        ? {
            title: 'Polar AccessLink (OAuth, экспериментально)',
            hint: 'Официальный OAuth 2.0 Polar AccessLink. Нужны POLAR_CLIENT_ID и POLAR_CLIENT_SECRET на сервере. Доступ открывается только выбранным пользователям.',
            switchLabel: 'Разрешить подключение Polar',
            error: 'Не удалось загрузить доступ Polar',
            saved: 'Доступ Polar сохранён',
            saveError: 'Не удалось сохранить доступ Polar',
          }
        : provider === 'suunto'
          ? {
              title: 'Suunto API (OAuth, экспериментально)',
              hint: 'Официальный OAuth 2.0 Suunto API. Нужны SUUNTO_CLIENT_ID, SUUNTO_CLIENT_SECRET и SUUNTO_SUBSCRIPTION_KEY на сервере (доступ выдаёт apizone.suunto.com). Доступ открывается только выбранным пользователям.',
              switchLabel: 'Разрешить подключение Suunto',
              error: 'Не удалось загрузить доступ Suunto',
              saved: 'Доступ Suunto сохранён',
              saveError: 'Не удалось сохранить доступ Suunto',
            }
          : {
              title: 'Garmin Connect (логин и пароль)',
              hint: 'Неофициальное подключение по email и паролю Garmin Connect. Пока доступно только выбранным пользователям. Пароль не сохраняется — в аккаунте остаются только токены Garmin.',
              switchLabel: 'Разрешить Garmin по логину и паролю',
              error: 'Не удалось загрузить доступ Garmin',
              saved: 'Доступ Garmin сохранён',
              saveError: 'Не удалось сохранить доступ Garmin',
            };
  const [enabled, setEnabled] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [allowed, setAllowed] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminProviderAccess(provider);
      setEnabled(res.enabled);
      setConfigured(res.configured !== false);
      setAllowed(
        new Set(res.items.filter((item) => item.allowed).map((item) => item.id))
      );
    } catch {
      setError(meta.error);
    } finally {
      setLoading(false);
    }
  }, [provider]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleUser = (id: string) => {
    setNotice(null);
    setAllowed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api.adminSaveProviderAccess(provider, {
        enabled,
        userIds: [...allowed],
      });
      setNotice(meta.saved);
    } catch {
      setError(meta.saveError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="watch" size={20} /> {meta.title}
        </span>
        <span className={`survey-state${enabled ? ' is-on' : ''}`}>
          {enabled ? 'включено' : 'выключено'}
        </span>
      </div>
      <div className="account-hint">{meta.hint}</div>
      {!loading && !configured && (
        <div className="account-error">
          На сервере не заданы ключи доступа для{' '}
          {provider === 'polar' ? 'Polar' : provider === 'suunto' ? 'Suunto' : provider} —
          подключение не заработает, пока их не добавить в .env.
        </div>
      )}
      {loading ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем…
        </div>
      ) : (
        <>
          <div className="account-row">
            <span className="account-label">Мастер-переключатель</span>
            <InputSwitch
              checked={enabled}
              onChange={(e) => {
                setEnabled(Boolean(e.value));
                setNotice(null);
              }}
              aria-label={meta.switchLabel}
            />
          </div>
          <div className="account-subtitle">Кому разрешено</div>
          {users.length === 0 ? (
            <div className="account-hint">Пользователей пока нет.</div>
          ) : (
            <div className="garmin-access-list">
              {users.map((user) => (
                <label key={user.id} className="garmin-access-user">
                  <input
                    type="checkbox"
                    checked={allowed.has(user.id)}
                    onChange={() => toggleUser(user.id)}
                    disabled={busy}
                  />
                  <span>
                    {user.display_name ??
                      user.username ??
                      user.email ??
                      user.id}
                    {user.email ? ` · ${user.email}` : ''}
                  </span>
                </label>
              ))}
            </div>
          )}
          <div className="account-actions">
            <Button disabled={busy} onClick={() => void save()}>
              <AppIcon name="save" size={17} />
              <span>{busy ? 'Сохраняем…' : 'Сохранить доступ'}</span>
            </Button>
            <Button text disabled={busy} onClick={() => void load()}>
              <AppIcon name="refresh" size={17} />
              <span>Обновить</span>
            </Button>
          </div>
          {notice && <div className="account-hint">{notice}</div>}
          {error && <div className="account-error">{error}</div>}
        </>
      )}
    </section>
  );
}
