// src/components/GarminAccessCard.tsx
//
// Свитчер доступа к Garmin Connect по email/паролю и выбор пользователей.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputSwitch } from 'primereact/inputswitch';

import { api, type AdminUser } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

export default function GarminAccessCard({ users }: { users: AdminUser[] }) {
  const [enabled, setEnabled] = useState(false);
  const [allowed, setAllowed] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminGarminAccess();
      setEnabled(res.enabled);
      setAllowed(
        new Set(res.items.filter((item) => item.allowed).map((item) => item.id))
      );
    } catch {
      setError('Не удалось загрузить доступ Garmin');
    } finally {
      setLoading(false);
    }
  }, []);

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
      await api.adminSaveGarminAccess({
        enabled,
        userIds: [...allowed],
      });
      setNotice('Доступ Garmin сохранён');
    } catch {
      setError('Не удалось сохранить доступ Garmin');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="watch" size={20} /> Garmin Connect (логин и пароль)
        </span>
        <span className={`survey-state${enabled ? ' is-on' : ''}`}>
          {enabled ? 'включено' : 'выключено'}
        </span>
      </div>
      <div className="account-hint">
        Неофициальное подключение по email и паролю Garmin Connect. Пока
        доступно только выбранным пользователям. Пароль не сохраняется — в
        аккаунте остаются только токены Garmin.
      </div>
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
              aria-label="Разрешить Garmin по логину и паролю"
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
