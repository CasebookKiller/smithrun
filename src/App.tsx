// src/App.tsx

import { useCallback, useEffect, useState } from 'react';
import { ProgressSpinner } from 'primereact/progressspinner';

import { api, getToken, setToken, type User } from './api';
import AccountPage from './pages/AccountPage';
import RacePage from './pages/RacePage';
import LoginPage from './pages/LoginPage';
import TimelinePage from './pages/TimelinePage';
import PreparePage from './pages/PreparePage';

type View = 'timeline' | 'account' | 'race' | 'prepare';

function viewFromHash(): View {
  if (window.location.hash === '#/account') return 'account';
  if (window.location.hash === '#/race') return 'race';
  if (window.location.hash === '#/prepare') return 'prepare';
  return 'timeline';
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>(viewFromHash);
  const [brand, setBrand] = useState(
    () => localStorage.getItem('smithrun_brand') ?? 'Живой журнал'
  );

  const loadConfig = useCallback(async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const cfg = await api.appConfig();
        setBrand(cfg.brandName);
        document.title = cfg.brandName;
        localStorage.setItem('smithrun_brand', cfg.brandName);
        return;
      } catch {
        if (attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 800));
        }
      }
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const tg = (window as any).Telegram?.WebApp;
      const initData = typeof tg?.initData === 'string' ? tg.initData : '';

      const vkRawQuery = window.location.search.replace(/^\?/, '');
      const hasVk = /(?:^|&)vk_user_id=/.test(vkRawQuery) && /(?:^|&)sign=/.test(vkRawQuery);

      if (hasVk) {
        if (!getToken()) {
          try {
            const res = await api.vkLogin(vkRawQuery);
            setToken(res.token);
            if (alive) setUser(res.user);
            return;
          } catch {
            /* fallback */
          }
        } else {
          await api.linkVk(vkRawQuery).catch(() => undefined);
        }
      }

      if (initData) {
        try {
          tg?.ready?.();
          tg?.expand?.();
        } catch {
          /* не критично */
        }

        if (!getToken()) {
          try {
            const res = await api.telegramLogin(initData);
            setToken(res.token);
            if (alive) setUser(res.user);
            return;
          } catch {
            /* fallback на обычный вход */
          }
        } else {
          // Уже есть сессия — привязываем Telegram к этому аккаунту.
          await api.linkTelegram(initData).catch(() => undefined);
        }
      }

      if (!getToken()) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.me();
        if (alive) setUser(res.user);
      } catch {
        setToken(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="app-center">
        <ProgressSpinner />
      </div>
    );
  }

  if (!user) {
    return <LoginPage brand={brand} onLogin={setUser} />;
  }

  const navigate = (next: View) => {
    window.location.hash =
      next === 'account'
        ? '#/account'
        : next === 'race'
          ? '#/race'
          : next === 'prepare'
            ? '#/prepare'
            : '';
    setView(next);
  };

  if (view === 'race') {
    return <RacePage onBack={() => navigate('timeline')} />;
  }

  if (view === 'prepare') {
    return (
      <PreparePage
        brand={brand}
        onBack={() => navigate('timeline')}
        onOpenAccount={() => navigate('account')}
      />
    );
  }

  if (view === 'account') {
    return (
      <AccountPage
        user={user}
        onBack={() => navigate('timeline')}
        onConfigChanged={() => void loadConfig()}
      />
    );
  }

  return (
    <TimelinePage
      user={user}
      brand={brand}
      onOpenAccount={() => navigate('account')}
      onOpenRace={() => navigate('race')}
      onOpenPrepare={() => navigate('prepare')}
      onLogout={async () => {
        await api.logout().catch(() => undefined);
        setToken(null);
        setUser(null);
      }}
    />
  );
}
