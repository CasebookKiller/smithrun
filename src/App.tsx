// src/App.tsx

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { ProgressSpinner } from 'primereact/progressspinner';

import { api, getToken, setToken, type User } from './api';
import AccountPage from './pages/AccountPage';
import RacePage from './pages/RacePage';
import TimelinePage from './pages/TimelinePage';
import PreparePage from './pages/PreparePage';
import GlobalPlanPage from './pages/GlobalPlanPage';
import TrainingPage from './pages/TrainingPage';
import NotesPage from './pages/NotesPage';
import OwnerPage from './pages/OwnerPage';
import MethodologyPage from './pages/MethodologyPage';
import LandingPage from './pages/LandingPage';
import KnowledgePage from './pages/KnowledgePage';
import LoginDialog from './components/LoginDialog';
import RegisterPage from './pages/RegisterPage';
import AppIcon from './components/AppIcon';

type View =
  | 'timeline'
  | 'account'
  | 'race'
  | 'prepare'
  | 'training'
  | 'plan'
  | 'notes'
  | 'owner'
  | 'methodology'
  | 'learn'
  | 'register';

function registerInviteFromHash(): string {
  const match = window.location.hash.match(
    /^#\/register(?:\?[^#]*\binvite=([^&#]+))?/
  );
  if (!match?.[1]) return '';
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function viewFromHash(): View {
  if (window.location.hash.startsWith('#/register')) return 'register';
  if (window.location.hash === '#/account') return 'account';
  if (window.location.hash === '#/race') return 'race';
  if (window.location.hash.startsWith('#/prepare')) return 'prepare';
  if (window.location.hash === '#/training') return 'training';
  if (window.location.hash === '#/plan') return 'plan';
  if (window.location.hash === '#/notes') return 'notes';
  if (window.location.hash === '#/owner') return 'owner';
  if (window.location.hash === '#/methodology') return 'methodology';
  if (window.location.hash.startsWith('#/learn')) return 'learn';
  return 'timeline';
}

/** Ждём Telegram WebApp не дольше maxMs: скрипт грузится async и не блокирует приложение. */
function waitForTelegram(maxMs = 2000): Promise<void> {
  return new Promise((resolve) => {
    if ((window as any).Telegram?.WebApp) {
      resolve();
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (
        (window as any).Telegram?.WebApp ||
        Date.now() - started >= maxMs
      ) {
        window.clearInterval(timer);
        resolve();
      }
    }, 50);
  });
}

function learnTypeFromHash(): 'article' | 'term' | 'event' | null {
  const match = window.location.hash.match(
    /^#\/learn\?(?:[^#]*&)?type=(article|term|event)(?:&|$)/
  );
  return (match?.[1] as 'article' | 'term' | 'event') ?? null;
}

function learnSlugFromHash(): string | null {
  const match = window.location.hash.match(/^#\/learn\/([^/?#]+)$/);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

function focusRaceFromHash(): string | null {
  const match = window.location.hash.match(
    /^#\/prepare\/([0-9a-f-]{36})$/i
  );
  return match?.[1] ?? null;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  // Проверка сессии не удалась из-за сети: токен не трогаем, даём повторить.
  const [connectError, setConnectError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [view, setView] = useState<View>(viewFromHash);
  const [focusRaceId, setFocusRaceId] = useState<string | null>(
    focusRaceFromHash
  );
  const [learnSlug, setLearnSlug] = useState<string | null>(
    learnSlugFromHash
  );
  const [learnType, setLearnType] = useState<'article' | 'term' | 'event' | null>(
    learnTypeFromHash
  );
  const [loginOpen, setLoginOpen] = useState(false);
  const [brand, setBrand] = useState(
    () => localStorage.getItem('smithrun_brand') ?? 'Беговой журнал'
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
    const onHash = () => {
      try {
        const next = window.location.hash;
        const prev = sessionStorage.getItem('smithrun_learn_current');
        if (
          next.startsWith('#/learn') &&
          prev &&
          prev !== next &&
          prev.startsWith('#/learn')
        ) {
          sessionStorage.setItem('smithrun_learn_prev', prev);
        }
        if (next.startsWith('#/learn')) {
          sessionStorage.setItem('smithrun_learn_current', next);
        }
      } catch {
        /* private mode — история не сохраняется */
      }
      setView(viewFromHash());
      setFocusRaceId(focusRaceFromHash());
      setLearnSlug(learnSlugFromHash());
      setLearnType(learnTypeFromHash());
    };
    onHash();
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      // Внутри Telegram ждём загрузку SDK; в обычном браузере не задерживаемся.
      const looksLikeTelegram =
        /tgWebApp/i.test(window.location.hash + window.location.search) ||
        Boolean((window as any).TelegramWebviewProxy);
      if (looksLikeTelegram) await waitForTelegram();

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
        if (alive) {
          setUser(res.user);
          setConnectError(false);
        }
      } catch (err) {
        const status = (err as { status?: number }).status;
        // Выход только при явном отказе в доступе. Обрыв сети или 5xx —
        // не повод стирать сессию: на мобильной связи это выкидывает
        // человека из аккаунта на ровном месте.
        if (status === 401 || status === 403) setToken(null);
        else if (alive) setConnectError(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [retryTick]);

  const navigate = (next: View, raceId?: string) => {
    window.location.hash =
      next === 'account'
        ? '#/account'
        : next === 'race'
          ? '#/race'
          : next === 'prepare'
            ? raceId
              ? `#/prepare/${raceId}`
              : '#/prepare'
            : next === 'training'
              ? '#/training'
              : next === 'plan'
                ? '#/plan'
                : next === 'notes'
                  ? '#/notes'
                  : next === 'owner'
                    ? '#/owner'
                    : next === 'methodology'
                      ? '#/methodology'
                      : '';
    setFocusRaceId(next === 'prepare' ? raceId ?? null : null);
    setView(next);
  };

  if (loading) {
    return (
      <div className="app-center">
        <ProgressSpinner />
      </div>
    );
  }

  if (connectError && !user && getToken()) {
    return (
      <div className="app-center app-connect">
        <div className="dash-card dash-empty">
          <AppIcon name="cloud_off" size={30} />
          <span>
            Нет связи с сервером. Проверь интернет — вход сохранён, можно
            повторить.
          </span>
          <div className="app-connect-actions">
            <Button
              onClick={() => {
                setLoading(true);
                setConnectError(false);
                setRetryTick((v) => v + 1);
              }}
            >
              <AppIcon name="refresh" size={16} />
              <span>Повторить</span>
            </Button>
            <Button
              text
              severity="secondary"
              onClick={() => {
                setToken(null);
                setConnectError(false);
              }}
            >
              Выйти
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        {view === 'register' ? (
          <RegisterPage
            brand={brand}
            invite={registerInviteFromHash()}
            onBack={() => navigate('timeline')}
            onLogin={() => setLoginOpen(true)}
            onRegistered={(next) => {
              setUser(next);
              navigate('timeline');
            }}
          />
        ) : view === 'learn' ? (
          <KnowledgePage
            brand={brand}
            slug={learnSlug}
            initialTab={learnType}
            authenticated={false}
            onLogin={() => setLoginOpen(true)}
            onBack={() => setLoginOpen(true)}
          />
        ) : (
          <LandingPage
            brand={brand}
            onLogin={() => setLoginOpen(true)}
            onRegister={() => navigate('register')}
          />
        )}
        <LoginDialog
          visible={loginOpen}
          brand={brand}
          onHide={() => setLoginOpen(false)}
          onLogin={(next) => {
            setUser(next);
            setLoginOpen(false);
          }}
        />
      </>
    );
  }

  const logout = async () => {
    await api.logout().catch(() => undefined);
    setToken(null);
    setUser(null);
  };


  if (view === 'learn') {
    return (
      <KnowledgePage
        brand={brand}
        slug={learnSlug}
        initialTab={learnType}
        authenticated={true}
        onLogin={() => undefined}
        onBack={() => navigate('timeline')}
      />
    );
  }

  if (view === 'race') {
    return <RacePage onBack={() => navigate('timeline')} />;
  }

  if (view === 'plan') {
    return (
      <GlobalPlanPage
        isOwner={user?.role === 'owner'}
        onBack={() => navigate('timeline')}
        onOpenPrepare={() => navigate('prepare')}
        onOpenRace={(raceId) => navigate('prepare', raceId)}
        onHome={() => navigate('timeline')}
      />
    );
  }

  if (view === 'training') {
    return (
      <TrainingPage
        isOwner={user?.role === 'owner'}
        onBack={() => navigate('timeline')}
        onOpenAccount={() => navigate('account')}
        onOpenPrepare={() => navigate('prepare')}
        onOpenRace={(raceId) => navigate('prepare', raceId)}
        onHome={() => navigate('timeline')}
      />
    );
  }

  if (view === 'notes') {
    return (
      <NotesPage
        onBack={() => navigate('timeline')}
        onLogout={logout}
        onHome={() => navigate('timeline')}
      />
    );
  }

  if (view === 'prepare') {
    return (
      <PreparePage
        brand={brand}
        focusRaceId={focusRaceId}
        onBack={() => navigate('timeline')}
        onOpenAccount={() => navigate('account')}
        onOpenTraining={() => navigate('training')}
        onHome={() => navigate('timeline')}
      />
    );
  }

  if (view === 'methodology') {
    return (
      <MethodologyPage
        onBack={() => navigate('owner')}
        onHome={() => navigate('timeline')}
        onOpenAccount={() => navigate('account')}
      />
    );
  }

  if (view === 'owner') {
    return (
      <OwnerPage
        user={user}
        onBack={() => navigate('account')}
        onConfigChanged={() => void loadConfig()}
        onHome={() => navigate('timeline')}
        onOpenMethodology={() => navigate('methodology')}
      />
    );
  }

  if (view === 'account') {
    return (
      <AccountPage
        user={user}
        onBack={() => navigate('timeline')}
        onOpenOwner={() => navigate('owner')}
        onLogout={logout}
        onHome={() => navigate('timeline')}
      />
    );
  }

  return (
    <TimelinePage
      user={user}
      brand={brand}
      onOpenAccount={() => navigate('account')}
      onOpenRace={() => navigate('race')}
      onOpenPrepare={(raceId) => navigate('prepare', raceId)}
      onOpenTraining={() => navigate('training')}
      onOpenPlan={() => navigate('training')}
      onOpenNotes={() => navigate('notes')}
    />
  );
}
