// src/components/OwnerPanel.tsx
//
// Настройки владельца: бренд, роли, расход токенов ИИ.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';

import { api, type AdminUser, type AiUsageRow, type Role } from '../api';
import AppIcon from './AppIcon';

interface Props {
  onConfigChanged: () => void;
}

const ROLE_LABELS: Record<Role, string> = {
  owner: 'Владелец',
  admin: 'Администратор',
  user: 'Пользователь',
};

const ROLE_OPTIONS = (Object.keys(ROLE_LABELS) as Role[]).map((role) => ({
  label: ROLE_LABELS[role],
  value: role,
}));

export default function OwnerPanel({ onConfigChanged }: Props) {
  const [prodBrand, setProdBrand] = useState('');
  const [devBrand, setDevBrand] = useState('');
  const [env, setEnv] = useState<'production' | 'development'>('development');
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [aiUsage, setAiUsage] = useState<AiUsageRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
    try {
      const [settings, users, usage] = await Promise.all([
        api.adminSettings(),
        api.adminUsers(),
        api.adminAiUsage(),
      ]);
      setProdBrand(settings.brands.production);
      setDevBrand(settings.brands.development);
      setEnv(settings.activeEnv);
      setAdminUsers(users.items);
      setAiUsage(usage.items);
    } catch {
      setError('Не удалось загрузить настройки владельца');
    }
  }, []);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  const saveSettings = async () => {
    setError(null);
    setNotice(null);
    try {
      await api.adminSaveSettings({
        activeEnv: env,
        brands: { production: prodBrand, development: devBrand },
      });
      setNotice('Названия сохранены');
      onConfigChanged();
      await loadAdmin();
    } catch {
      setError('Не удалось сохранить настройки');
    }
  };

  const changeRole = async (target: AdminUser, role: Role) => {
    setError(null);
    try {
      await api.adminSetRole(target.id, role);
      await loadAdmin();
    } catch (err) {
      setError(
        (err as Error).message === 'last_owner'
          ? 'Нельзя оставить систему без владельца'
          : 'Не удалось изменить роль'
      );
    }
  };

  return (
    <>
      {(error || notice) && (
        <div className={error ? 'timeline-error' : 'account-notice'}>
          {error ?? notice}
        </div>
      )}

      <section className="account-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="admin_panel_settings" size={20} /> Владельцу
          </span>
        </div>

        <div className="account-subtitle">Название приложения</div>
        <div className="account-row">
          <span className="account-label">Показывать сейчас</span>
          <b>{env === 'production' ? prodBrand : devBrand}</b>
        </div>
        <Dropdown
          value={env}
          options={[
            { label: 'Продакшен', value: 'production' },
            { label: 'Разработка', value: 'development' },
          ]}
          onChange={(e) => setEnv(e.value)}
          className="w-full"
        />
        <InputText
          value={prodBrand}
          onChange={(e) => setProdBrand(e.target.value)}
          placeholder="Название для продакшена"
          className="w-full"
        />
        <InputText
          value={devBrand}
          onChange={(e) => setDevBrand(e.target.value)}
          placeholder="Название для разработки"
          className="w-full"
        />
        <Button onClick={() => void saveSettings()}>
          <AppIcon name="save" size={18} />
          <span>Сохранить</span>
        </Button>

        <div className="account-subtitle">Пользователи</div>
        {adminUsers.map((user) => (
          <div key={user.id} className="account-row account-user-row">
            <span className="account-label">
              {user.display_name ?? user.username ?? user.email ?? user.id}
            </span>
            <Dropdown
              value={user.role}
              options={ROLE_OPTIONS}
              onChange={(e) => void changeRole(user, e.value as Role)}
              className="account-role"
            />
          </div>
        ))}

        <div className="account-subtitle">Расход токенов ИИ</div>
        <div className="account-hint">
          DeepSeek по пользователям: день / 7 дней / 30 дней / всего.
        </div>
        <div className="ai-usage-wrap">
          <div className="ai-usage-row ai-usage-head">
            <span>Пользователь</span>
            <span>День</span>
            <span>7 дней</span>
            <span>30 дней</span>
            <span>Всего</span>
          </div>
          {aiUsage.length === 0 ? (
            <div className="account-hint">Пока нет запросов к ИИ.</div>
          ) : (
            aiUsage.map((row) => (
              <div className="ai-usage-row" key={row.id}>
                <span className="ai-usage-name">{row.name ?? row.id}</span>
                {[
                  [row.tokensDay, row.callsDay],
                  [row.tokensWeek, row.callsWeek],
                  [row.tokensMonth, row.callsMonth],
                  [row.tokensTotal, row.callsTotal],
                ].map(([tokens, calls], index) => (
                  <span key={index} className="ai-usage-value">
                    {tokens.toLocaleString('ru-RU')}
                    <small>{calls} запр.</small>
                  </span>
                ))}
              </div>
            ))
          )}
          {aiUsage.length > 0 && (
            <div className="ai-usage-row ai-usage-total">
              <span>Итого</span>
              <span>
                {aiUsage
                  .reduce((sum, row) => sum + row.tokensDay, 0)
                  .toLocaleString('ru-RU')}
              </span>
              <span>
                {aiUsage
                  .reduce((sum, row) => sum + row.tokensWeek, 0)
                  .toLocaleString('ru-RU')}
              </span>
              <span>
                {aiUsage
                  .reduce((sum, row) => sum + row.tokensMonth, 0)
                  .toLocaleString('ru-RU')}
              </span>
              <span>
                {aiUsage
                  .reduce((sum, row) => sum + row.tokensTotal, 0)
                  .toLocaleString('ru-RU')}
              </span>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
