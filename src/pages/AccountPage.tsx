// src/pages/AccountPage.tsx

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { Password } from 'primereact/password';

import { api, type Device, type User } from '../api';
import AppIcon from '../components/AppIcon';

interface Props {
  user: User;
  onBack: () => void;
}

const ZEPP = 'zepp-direct';

export default function AccountPage({ user, onBack }: Props) {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [token, setToken] = useState('');
  const [label, setLabel] = useState('ZeppDirect');
  const [busy, setBusy] = useState(false);

  const zepp = devices.find((d) => d.provider === ZEPP) ?? null;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.account();
      setDevices(res.devices);
    } catch {
      setError('Не удалось загрузить аккаунт');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openForm = () => {
    setToken('');
    setLabel(zepp?.label ?? 'ZeppDirect');
    setFormOpen(true);
  };

  const save = async () => {
    if (token.trim().length < 8) {
      setError('Токен слишком короткий');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.linkDevice(ZEPP, token.trim(), label.trim() || undefined);
      setFormOpen(false);
      setToken('');
      await load();
    } catch {
      setError('Не удалось сохранить токен');
    } finally {
      setBusy(false);
    }
  };

  const unlink = async () => {
    if (!window.confirm('Отвязать ZeppDirect?')) return;
    setBusy(true);
    try {
      await api.unlinkDevice(ZEPP);
      await load();
    } catch {
      setError('Не удалось отвязать устройство');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="timeline">
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <div className="brand">
          <AppIcon name="manage_accounts" size={22} />
          <span>Аккаунт</span>
        </div>
        <div className="header-spacer" />
      </header>

      <main className="timeline-main">
        <section className="account-card">
          <div className="account-row">
            <span className="account-label">Пользователь</span>
            <b>{user.displayName ?? user.username ?? user.email}</b>
          </div>
          {user.email && (
            <div className="account-row">
              <span className="account-label">Email</span>
              <span>{user.email}</span>
            </div>
          )}
        </section>

        <section className="account-card">
          <div className="account-card-head">
            <span className="account-title">
              <AppIcon name="watch" size={20} /> Устройства
            </span>
          </div>

          {loading ? (
            <div className="account-hint">Загрузка…</div>
          ) : zepp ? (
            <>
              <div className="account-row">
                <span className="account-label">ZeppDirect</span>
                <b>{zepp.label ?? 'без названия'}</b>
              </div>
              <div className="account-row">
                <span className="account-label">Токен</span>
                <span className="account-mono">{zepp.hint}</span>
              </div>
              <div className="account-row">
                <span className="account-label">Привязан</span>
                <span>{new Date(zepp.createdAt).toLocaleString('ru-RU')}</span>
              </div>
              <div className="account-actions">
                <Button className="w-full" onClick={openForm}>
                  <AppIcon name="sync" size={18} />
                  <span>Обновить токен</span>
                </Button>
                <Button
                  severity="danger"
                  outlined
                  className="w-full"
                  onClick={() => void unlink()}
                  disabled={busy}
                >
                  <AppIcon name="link_off" size={18} />
                  <span>Отвязать</span>
                </Button>
              </div>
            </>
          ) : (
            <div className="account-empty">
              <AppIcon name="watch_off" size={32} />
              <div>ZeppDirect не привязан</div>
              <Button onClick={openForm}>
                <AppIcon name="add_link" size={18} />
                <span>Привязать токен</span>
              </Button>
            </div>
          )}

          {formOpen && (
            <div className="account-form">
              <Password
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Токен ZeppDirect"
                feedback={false}
                toggleMask
                className="w-full"
                inputClassName="w-full"
              />
              <InputText
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Название устройства"
                className="w-full"
              />
              <div className="account-form-actions">
                <Button onClick={() => void save()} disabled={busy}>
                  <AppIcon name="check" size={18} />
                  <span>{busy ? 'Сохраняем…' : 'Сохранить'}</span>
                </Button>
                <Button
                  severity="secondary"
                  text
                  onClick={() => setFormOpen(false)}
                  disabled={busy}
                >
                  Отмена
                </Button>
              </div>
            </div>
          )}

          {error && <div className="timeline-error">{error}</div>}
        </section>
      </main>
    </div>
  );
}
