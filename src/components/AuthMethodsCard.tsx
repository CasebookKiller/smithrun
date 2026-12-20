// src/components/AuthMethodsCard.tsx
//
// Свитчеры способов входа в кабинете владельца: логин/пароль, Яндекс ID,
// VK ID и Telegram (страницы входа и регистрации).

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputSwitch } from 'primereact/inputswitch';

import { api } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';
import { resetAuthProvidersCache } from '../lib/authProviders';

type MethodKey = 'password' | 'yandex' | 'vk' | 'telegram' | 'max';

const METHODS: Array<{
  key: MethodKey;
  title: string;
  hint: string;
}> = [
  {
    key: 'password',
    title: 'Логин и пароль',
    hint: 'Форма входа по email/логину и паролю и регистрация по приглашению с паролем.',
  },
  {
    key: 'yandex',
    title: 'Яндекс ID',
    hint: 'Кнопка входа через Яндекс ID на странице входа и регистрации.',
  },
  {
    key: 'vk',
    title: 'VK ID',
    hint: 'Кнопка входа через VK ID на странице входа и регистрации.',
  },
  {
    key: 'telegram',
    title: 'Telegram',
    hint: 'Кнопка входа через Telegram и QR на страницах входа и регистрации. Вход внутри мини-приложения продолжает работать.',
  },
  {
    key: 'max',
    title: 'MAX',
    hint: 'Вход и привязка аккаунта внутри MAX Mini App (MAX Bridge).',
  },
];

export default function AuthMethodsCard({
  onChanged,
}: {
  onChanged?: () => void;
}) {
  const [methods, setMethods] = useState<Record<MethodKey, boolean>>({
    password: true,
    yandex: true,
    vk: true,
    telegram: true,
    max: true,
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const apply = (res: {
    authPasswordEnabled: boolean;
    authYandexEnabled: boolean;
    authVkEnabled: boolean;
    authTelegramEnabled: boolean;
    authMaxEnabled: boolean;
  }) => {
    setMethods({
      password: res.authPasswordEnabled === true,
      yandex: res.authYandexEnabled === true,
      vk: res.authVkEnabled === true,
      telegram: res.authTelegramEnabled === true,
      max: res.authMaxEnabled === true,
    });
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminExperiments();
      apply(res);
    } catch {
      setError('Не удалось загрузить способы входа');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (key: MethodKey, next: boolean) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    const payload: Record<string, boolean> = {};
    if (key === 'password') payload.authPasswordEnabled = next;
    if (key === 'yandex') payload.authYandexEnabled = next;
    if (key === 'vk') payload.authVkEnabled = next;
    if (key === 'telegram') payload.authTelegramEnabled = next;
    if (key === 'max') payload.authMaxEnabled = next;
    try {
      const res = await api.adminSaveExperiments(payload);
      apply(res);
      resetAuthProvidersCache();
      onChanged?.();
      const item = METHODS.find((m) => m.key === key);
      setNotice(
        `${item?.title ?? 'Способ входа'}: ${next ? 'включён' : 'выключен'}`
      );
    } catch {
      setError('Не удалось сохранить настройку');
    } finally {
      setBusy(false);
    }
  };

  const enabledCount = Object.values(methods).filter(Boolean).length;

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="key" size={20} /> Способы входа
        </span>
        <span className="survey-state is-on">
          {enabledCount} из {METHODS.length}
        </span>
      </div>
      <div className="account-hint">
        Включает и выключает способы входа на страницах логина и регистрации
        сразу для всех пользователей. Выключенный способ скрыт на сайте и
        отклоняется API.
      </div>

      {loading ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем…
        </div>
      ) : (
        METHODS.map((item) => (
          <div className="account-row" key={item.key}>
            <div
              className="owner-user-main"
              style={{ alignItems: 'flex-start' }}
            >
              <div className="owner-user-text">
                <span className="owner-user-name">{item.title}</span>
                <span className="owner-user-meta">{item.hint}</span>
              </div>
            </div>
            <InputSwitch
              checked={methods[item.key]}
              disabled={busy}
              onChange={(e) => void toggle(item.key, Boolean(e.value))}
              aria-label={`Способ входа: ${item.title}`}
            />
          </div>
        ))
      )}

      <div className="account-actions">
        <Button
          size="small"
          text
          disabled={loading || busy}
          onClick={() => void load()}
        >
          <AppIcon name="refresh" size={16} />
          <span>Обновить</span>
        </Button>
      </div>
      {notice && <div className="account-notice">{notice}</div>}
      {error && <div className="account-error">{error}</div>}
    </section>
  );
}
