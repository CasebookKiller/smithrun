// src/App.tsx

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, getToken, setToken, type User } from './api';
import AccountPage from './pages/AccountPage';
import AccountTestPage from './pages/AccountTestPage';
import RacePage from './pages/RacePage';
import RaceCalendarPage from './pages/RaceCalendarPage';
import PaceCalculatorPage from './pages/PaceCalculatorPage';
import VdotCalculatorPage from './pages/VdotCalculatorPage';
import ForecastCalculatorPage from './pages/ForecastCalculatorPage';
import HrZonesCalculatorPage from './pages/HrZonesCalculatorPage';
import TimelinePage from './pages/TimelinePage';
import HomeTestPage from './pages/HomeTestPage';
import NotesTestPage from './pages/NotesTestPage';
import TrainingTestPage from './pages/TrainingTestPage';
import RacesTestPage from './pages/RacesTestPage';
import PreparePage from './pages/PreparePage';
import GlobalPlanPage from './pages/GlobalPlanPage';
import TrainingPage, { type TrainingTab } from './pages/TrainingPage';
import NotesPage from './pages/NotesPage';
import OwnerPage from './pages/OwnerPage';
import MethodologyPage from './pages/MethodologyPage';
import YearRecapPage from './pages/YearRecapPage';
import LandingPage from './pages/LandingPage';
import LandingTestPage from './pages/LandingTestPage';
import PublicProfilePage from './pages/PublicProfilePage';
import RoutesPage from './pages/RoutesPage';
import ResetPage from './pages/ResetPage';
import OAuthLinkPage from './pages/OAuthLinkPage';
import KnowledgePage from './pages/KnowledgePage';
import PrivacyPage from './pages/PrivacyPage';
import {
  OfferPage,
  RequisitesPage,
  TariffsPage,
  TermsPage,
} from './pages/LegalPages';
import ReportPage from './pages/ReportPage';
import PlannerPage from './pages/PlannerPage';
import DevelopersPage from './pages/DevelopersPage';
import AboutPage from './pages/AboutPage';
import LoginDialog from './components/LoginDialog';
import MiniAppEarlyAccessDialog, {
  type EarlyAccessPlatform,
} from './components/MiniAppEarlyAccessDialog';
import VkConsentScreen from './components/VkConsentScreen';
import RegisterPage from './pages/RegisterPage';
import AppIcon from './components/AppIcon';
import { pushPath, stripBase, withBase } from './lib/router';
import { metrikaGoal } from './lib/metrica';
import { oauthErrorMessage } from './lib/oauthErrors';
import {
  initDataParam,
  isMaxMiniApp,
  isVkMiniApp,
  readMaxWebAppData,
} from './lib/miniApp';
import { useScrollEdgeFade } from './lib/useScrollEdgeFade';

type View =
  | 'timeline'
  | 'home-v1'
  | 'account'
  | 'account-v1'
  | 'race'
  | 'race-v1'
  | 'prepare'
  | 'prepare-v1'
  | 'training'
  | 'training-v1'
  | 'plan'
  | 'notes'
  | 'notes-v1'
  | 'owner'
  | 'methodology'
  | 'year'
  | 'learn'
  | 'races'
  | 'calculator'
  | 'vdot'
  | 'forecast-calc'
  | 'hr-zones-calc'
  | 'privacy'
  | 'tariffs'
  | 'offer'
  | 'terms'
  | 'requisites'
  | 'developers'
  | 'about'
  | 'public-profile'
  | 'register'
  | 'reset'
  | 'oauth-link'
  | 'report'
  | 'planner'
  | 'landing-test'
  | 'landing-v1'
  | 'marshruty';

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

function viewFromLocation(): View {
  const path = stripBase(window.location.pathname);
  if (path.startsWith('/register')) return 'register';
  if (path === '/learn' || path.startsWith('/learn/')) return 'learn';
  if (path === '/races' || path.startsWith('/races/')) return 'races';
  if (path === '/calculators/forecast' || path.startsWith('/calculators/forecast/')) return 'forecast-calc';
  if (path === '/calculators/hr-zones' || path.startsWith('/calculators/hr-zones/')) return 'hr-zones-calc';
  if (path === '/calculators/vdot' || path.startsWith('/calculators/vdot/')) return 'vdot';
  if (path === '/calculators/pace' || path.startsWith('/calculators/')) return 'calculator';
  if (path === '/privacy' || path.startsWith('/privacy/')) return 'privacy';
  if (path === '/tariffs') return 'tariffs';
  if (path === '/offer') return 'offer';
  if (path === '/terms') return 'terms';
  if (path === '/requisites') return 'requisites';
  if (path === '/developers' || path.startsWith('/developers/')) return 'developers';
  if (path === '/about' || path.startsWith('/about/')) return 'about';
  if (path.startsWith('/u/')) return 'public-profile';
  if (path === '/landing-test') {
    window.history.replaceState({}, '', `${withBase('/')}${window.location.hash}`);
    return 'timeline';
  }
  if (path === '/landing-v1') return 'landing-v1';
  if (path === '/marshruty') return 'marshruty';
  if (path === '/home-v1') return 'home-v1';
  if (path === '/notes-v1') return 'notes-v1';
  if (path === '/training-v1') return 'training-v1';
  if (path === '/prepare-v1') return 'prepare-v1';
  return viewFromHash();
}

function publicProfileSlugFromLocation(): string | null {
  const path = stripBase(window.location.pathname);
  const match = path.match(/^\/u\/([^/?#]+)$/);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

function learnSlugFromLocation(): string | null {
  const path = stripBase(window.location.pathname);
  const match = path.match(/^\/learn\/([^/?#]+)$/);
  if (match?.[1]) return decodeURIComponent(match[1]);
  return learnSlugFromHash();
}

function yearFromHash(): number | undefined {
  const match = window.location.hash.match(/^#\/year\/(\d{4})/);
  if (!match?.[1]) return undefined;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : undefined;
}

function learnTypeFromLocation(): 'article' | 'term' | 'event' | 'person' | null {
  const path = stripBase(window.location.pathname);
  if (!path.startsWith('/learn')) return null;
  const type = new URLSearchParams(window.location.search).get('type');
  if (type === 'article' || type === 'term' || type === 'event' || type === 'person') return type;
  return learnTypeFromHash();
}

function trainingTabFromHash(): TrainingTab | null {
  if (!window.location.hash.startsWith('#/training')) return null;
  const raw = window.location.hash.split('?')[1] ?? '';
  const tab = new URLSearchParams(raw).get('tab');
  if (
    tab === 'plan' ||
    tab === 'runs' ||
    tab === 'fitness' ||
    tab === 'stats' ||
    tab === 'best' ||
    tab === 'totals' ||
    tab === 'strength' ||
    tab === 'daily' ||
    tab === 'settings'
  ) {
    return tab;
  }
  return null;
}

function trainingRunFromHash(): string | null {
  if (!window.location.hash.startsWith('#/training')) return null;
  const raw = window.location.hash.split('?')[1] ?? '';
  return new URLSearchParams(raw).get('run') || null;
}

function viewFromHash(): View {
  if (window.location.hash.startsWith('#/print/planner')) return 'planner';
  if (window.location.hash.startsWith('#/print/report')) return 'report';
  if (window.location.hash.startsWith('#/oauth-link')) return 'oauth-link';
  if (window.location.hash.startsWith('#/register')) return 'register';
  if (window.location.hash.startsWith('#/reset')) return 'reset';
  if (window.location.hash.startsWith('#/account-test')) {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}${window.location.hash.replace('#/account-test', '#/account')}`
    );
    return 'account';
  }
  if (window.location.hash === '#/account-v1') return 'account-v1';
  if (window.location.hash.startsWith('#/account')) return 'account';
  if (window.location.hash.startsWith('#/race-test')) {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}#/race`
    );
    return 'race';
  }
  if (window.location.hash === '#/race-v1') return 'race-v1';
  if (window.location.hash === '#/home-v1') return 'home-v1';
  if (window.location.hash === '#/race') return 'race';
  if (window.location.hash === '#/prepare-v1') return 'prepare-v1';
  if (window.location.hash.startsWith('#/prepare')) return 'prepare';
  if (
    window.location.hash === '#/training' ||
    window.location.hash.startsWith('#/training?')
  ) {
    return 'training';
  }
  if (window.location.hash === '#/plan') return 'plan';
  if (window.location.hash.startsWith('#/home-test')) {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`
    );
    return 'timeline';
  }
  if (window.location.hash.startsWith('#/training-test')) {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}${window.location.hash.replace('#/training-test', '#/training')}`
    );
    return 'training';
  }
  if (window.location.hash === '#/training-v1') return 'training-v1';
  if (window.location.hash.startsWith('#/races-test')) {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}${window.location.hash.replace('#/races-test', '#/prepare')}`
    );
    return 'prepare';
  }
  if (window.location.hash === '#/notes-test') {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}#/notes`
    );
    return 'notes';
  }
  if (window.location.hash === '#/notes-v1') return 'notes-v1';
  if (window.location.hash === '#/notes') return 'notes';
  if (/^#\/year(?:\/|$)/.test(window.location.hash)) return 'year';
  if (window.location.hash.startsWith('#/owner')) return 'owner';
  if (window.location.hash === '#/methodology') return 'methodology';
  if (window.location.hash.startsWith('#/learn')) return 'learn';
  if (window.location.hash.startsWith('#/races')) return 'races';
  return 'timeline';
}

function isTelegramWebView(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    /tgWebApp/i.test(window.location.hash + window.location.search) ||
    Boolean((window as any).TelegramWebviewProxy) ||
    Boolean((window as any).Telegram?.WebApp?.initData)
  );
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

/** Ждём MAX Bridge или initData в нём не дольше maxMs: скрипт грузится async. */
function waitForMaxInitData(maxMs = 4000): Promise<void> {
  return new Promise((resolve) => {
    if (
      typeof (window as any).WebApp?.initData === 'string' &&
      (window as any).WebApp.initData
    ) {
      resolve();
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      const data = (window as any).WebApp?.initData;
      if ((typeof data === 'string' && data) || Date.now() - started >= maxMs) {
        window.clearInterval(timer);
        resolve();
      }
    }, 50);
  });
}

function learnTypeFromHash(): 'article' | 'term' | 'event' | 'person' | null {
  const match = window.location.hash.match(
    /^#\/learn\?(?:[^#]*&)?type=(article|term|event|person)(?:&|$)/
  );
  return (match?.[1] as 'article' | 'term' | 'event' | 'person') ?? null;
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
  // Ждём шрифты и логотип, затем убираем статический стартовый экран.
  const [bootReady, setBootReady] = useState(false);
  // Проверка сессии не удалась из-за сети: токен не трогаем, даём повторить.
  const [connectError, setConnectError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [view, setView] = useState<View>(viewFromLocation);
  const [focusRaceId, setFocusRaceId] = useState<string | null>(
    focusRaceFromHash
  );
  const [focusTrainingCurrentWeek, setFocusTrainingCurrentWeek] = useState(false);
  const [trainingTab, setTrainingTab] = useState<TrainingTab | null>(
    trainingTabFromHash
  );
  const [trainingRunId, setTrainingRunId] = useState<string | null>(
    trainingRunFromHash
  );
  // Переход из онбординга: сразу открыть форму нового старта.
  const [prepareAutoCreate, setPrepareAutoCreate] = useState(false);
  // Переход из «Данных для прогноза»: раскрыть «Устройства» в аккаунте.
  const [accountFocusImport, setAccountFocusImport] = useState(false);
  const [learnSlug, setLearnSlug] = useState<string | null>(
    learnSlugFromLocation
  );
  const [learnType, setLearnType] = useState<'article' | 'term' | 'event' | 'person' | null>(
    learnTypeFromLocation
  );
  const [loginOpen, setLoginOpen] = useState(false);
  const [earlyAccess, setEarlyAccess] = useState<{
    platform: EarlyAccessPlatform;
    proof: string;
    displayName?: string | null;
  } | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [loginNoticeTone, setLoginNoticeTone] = useState<'error' | 'info'>(
    'error'
  );
  const [accountNotice, setAccountNotice] = useState<string | null>(null);
  const [brand, setBrand] = useState(
    () => localStorage.getItem('smithrun_brand') ?? 'СмитРан'
  );
  const [testAccessOpen, setTestAccessOpen] = useState(false);
  const [ultraProfilesEnabled, setUltraProfilesEnabled] = useState(false);
  const [proPlansEnabled, setProPlansEnabled] = useState(false);
  const [telegramLandingEnabled, setTelegramLandingEnabled] = useState(false);
  const [aboutPageEnabled, setAboutPageEnabled] = useState(false);
  const [hasProAccess, setHasProAccess] = useState(false);
  const vkMini = isVkMiniApp();
  const [vkConsent, setVkConsent] = useState(() => {
    if (!isVkMiniApp()) return true;
    try {
      const uid =
        new URLSearchParams(window.location.search).get('vk_user_id') ??
        'anon';
      return localStorage.getItem(`smithrun_vk_consent_${uid}_v1`) === '1';
    } catch {
      return false;
    }
  });
  const [vkConsentBusy, setVkConsentBusy] = useState(false);
  const [vkConsentError, setVkConsentError] = useState<string | null>(null);
  useScrollEdgeFade();

  const vkConsentKey = () => {
    const uid =
      new URLSearchParams(window.location.search).get('vk_user_id') ?? 'anon';
    return `smithrun_vk_consent_${uid}_v1`;
  };
  const hasLocalVkConsent = () => {
    try {
      return localStorage.getItem(vkConsentKey()) === '1';
    } catch {
      return false;
    }
  };
  const rememberLocalVkConsent = () => {
    try {
      localStorage.setItem(vkConsentKey(), '1');
    } catch {
      /* localStorage недоступен */
    }
  };
  const acceptVkConsent = async () => {
    setVkConsentBusy(true);
    setVkConsentError(null);
    try {
      if (getToken()) {
        const res = await api.acceptConsents(['terms', 'privacy']);
        if (!res.allAccepted) throw new Error('consent_failed');
      }
      rememberLocalVkConsent();
      setVkConsent(true);
    } catch {
      setVkConsentError(
        'Не удалось сохранить согласие. Проверьте соединение и попробуйте ещё раз.'
      );
    } finally {
      setVkConsentBusy(false);
    }
  };
  const hasSeed = Boolean(
    (window as unknown as { __SMITHRUN_SEED__?: unknown }).__SMITHRUN_SEED__
  );

  const loadConfig = useCallback(async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const cfg = await api.appConfig();
        setBrand(cfg.brandName);
        setTestAccessOpen(cfg.testAccessOpen === true);
        setUltraProfilesEnabled(cfg.ultraProfilesEnabled === true);
        setProPlansEnabled(cfg.proPlansEnabled === true);
        setTelegramLandingEnabled(cfg.telegramLandingEnabled === true);
        setAboutPageEnabled(cfg.aboutPageEnabled === true);
        if (!isTelegramWebView()) document.title = cfg.brandName;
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
    const started = performance.now();
    const logoReady = new Promise<void>((resolve) => {
      const image = new Image();
      image.onload = () => resolve();
      image.onerror = () => resolve();
      image.src = withBase('/logo-smithrun.svg');
    });
    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    let timer = 0;
    void Promise.all([logoReady, fontsReady]).then(() => {
      const wait = Math.max(0, 400 - (performance.now() - started));
      timer = window.setTimeout(() => setBootReady(true), wait);
    });
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (loading || !bootReady) return;
    const splash = document.getElementById('boot-splash');
    if (!splash) return;
    splash.style.opacity = '0';
    const timer = window.setTimeout(() => splash.remove(), 280);
    return () => window.clearTimeout(timer);
  }, [loading, bootReady]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    if (view !== 'account') setAccountNotice(null);
  }, [view]);

  useEffect(() => {
    if (!user) {
      setHasProAccess(false);
      return;
    }
    const isAdmin = user.role === 'owner' || user.role === 'admin';
    if (!proPlansEnabled) {
      setHasProAccess(true);
      return;
    }
    let alive = true;
    const refresh = () => {
      api
        .billingMe()
        .then((res) => {
          if (alive) {
            setHasProAccess(res.hasProAccess === true || isAdmin);
          }
        })
        .catch(() => {
          if (alive) setHasProAccess(isAdmin);
        });
    };
    refresh();
    window.addEventListener('smithrun:billing-changed', refresh);
    return () => {
      alive = false;
      window.removeEventListener('smithrun:billing-changed', refresh);
    };
  }, [user, proPlansEnabled]);

  // Внутренние ссылки знаний ведём без перезагрузки, чтобы сохранить SPA
  // и историю «назад»; для робота это обычные <a href>.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = (event.target as HTMLElement | null)?.closest('a');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href) return;
      // Старые hash-ссылки #/learn/... переводим в реальный путь и
      // добавляем запись в историю, а не заменяем текущую.
      const isHashLearn = href.startsWith('#/learn');
      if (!href.startsWith('/') && !isHashLearn) return;
      const path = isHashLearn ? href.slice(1) : stripBase(href);
      const isPublic =
        path === '/' ||
        path.startsWith('/learn') ||
        path.startsWith('/u/') ||
        path.startsWith('/races') ||
        path.startsWith('/calculators') ||
        path.startsWith('/privacy') ||
        path === '/tariffs' ||
        path === '/offer' ||
        path === '/requisites' ||
        path === '/developers' ||
        path === '/about' ||
        path === '/landing-test' ||
        path === '/landing-v1' ||
        path === '/marshruty' ||
        path.startsWith('/register');
      if (!isPublic) return;
      const target = isHashLearn ? withBase(path) : href;
      event.preventDefault();
      window.history.pushState({ from: window.location.href }, '', target);
      window.dispatchEvent(new PopStateEvent('popstate'));
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    const onLocation = () => {
      // Старые ссылки вида #/learn/tsb переводим на реальный путь.
      if (window.location.hash.startsWith('#/learn')) {
        const hash = window.location.hash;
        const slugMatch = hash.match(/^#\/learn\/([^/?#]+)/);
        const typeMatch = hash.match(/[?&]type=(article|term|event|person)/);
        const path = slugMatch
          ? `/learn/${slugMatch[1]}`
          : typeMatch
            ? `/learn?type=${typeMatch[1]}`
            : '/learn';
        window.history.replaceState({}, '', withBase(path));
      }
      try {
        const current = `${window.location.pathname}${window.location.search}`;
        const prev = sessionStorage.getItem('smithrun_learn_current');
        if (
          current.startsWith('/learn') &&
          prev &&
          prev !== current &&
          prev.startsWith('/learn')
        ) {
          sessionStorage.setItem('smithrun_learn_prev', prev);
        }
        if (current.startsWith('/learn')) {
          sessionStorage.setItem('smithrun_learn_current', current);
        }
      } catch {
        /* private mode — история не сохраняется */
      }
      setView(viewFromLocation());
      setFocusRaceId(focusRaceFromHash());
      setTrainingTab(trainingTabFromHash());
      setTrainingRunId(trainingRunFromHash());
      setLearnSlug(learnSlugFromLocation());
      setLearnType(learnTypeFromLocation());
    };
    onLocation();
    window.addEventListener('popstate', onLocation);
    window.addEventListener('hashchange', onLocation);
    return () => {
      window.removeEventListener('popstate', onLocation);
      window.removeEventListener('hashchange', onLocation);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      // Возврат с OAuth-провайдера: одноразовый ticket или код ошибки.
      const query = new URLSearchParams(window.location.search);
      const oauthTicket = query.get('oauth_ticket');
      const oauthError = query.get('oauth_error');
      const oauthLinked = query.get('oauth_linked');
      const oauthLinkSent = query.get('oauth_link_sent');
      if (oauthTicket || oauthError || oauthLinked || oauthLinkSent) {
        query.delete('oauth_ticket');
        query.delete('oauth_error');
        query.delete('oauth_linked');
        query.delete('oauth_link_sent');
        const qs = query.toString();
        window.history.replaceState(
          {},
          '',
          `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`
        );
      }
      if (oauthError) {
        const text = oauthErrorMessage(oauthError);
        if (alive) {
          if (getToken()) setAccountNotice(text);
          else {
            setLoginNotice(text);
            setLoginNoticeTone('error');
            setLoginOpen(true);
          }
        }
      }
      if (oauthLinkSent && alive) {
        const text =
          'Аккаунт с таким email уже есть. Мы отправили письмо для подтверждения привязки — открой ссылку из письма (действует 30 минут).';
        if (getToken()) setAccountNotice(text);
        else {
          setLoginNotice(text);
          setLoginNoticeTone('info');
          setLoginOpen(true);
        }
      }
      if (oauthLinked && alive) {
        setAccountNotice(
          oauthLinked === 'yandex'
            ? 'Яндекс ID привязан к аккаунту'
            : 'Внешний вход привязан к аккаунту'
        );
      }
      if (oauthTicket) {
        try {
          const res = await api.oauthExchange(oauthTicket);
          setToken(res.token);
          if (alive) {
            setUser(res.user);
            setConnectError(false);
            setLoading(false);
          }
          metrikaGoal(res.isNewUser ? 'register' : 'login');
          return;
        } catch (err) {
          if (alive) {
            setLoginNotice(
              oauthErrorMessage(
                (err as { message?: string })?.message ?? 'ticket_invalid'
              )
            );
            setLoginNoticeTone('error');
            setLoginOpen(true);
          }
        }
      }

      // Внутри Telegram ждём загрузку SDK; в обычном браузере не задерживаемся.
      const looksLikeTelegram = isTelegramWebView();
      if (looksLikeTelegram) {
        document.title = 'smthrun';
        await waitForTelegram();
        document.title = 'smthrun';
      }

      const tg = (window as any).Telegram?.WebApp;
      const initData = typeof tg?.initData === 'string' ? tg.initData : '';
      if (looksLikeTelegram && tg) {
        const enterTgFullscreen = () => {
          try {
            if (!tg.requestFullscreen) return;
            if (tg.isFullscreen) {
              document.documentElement.classList.add('tg-fullscreen');
              return;
            }
            if (
              typeof tg.isVersionAtLeast === 'function' &&
              !tg.isVersionAtLeast('8.0')
            ) {
              return;
            }
            tg.requestFullscreen();
          } catch {
            /* старые версии Telegram — не критично */
          }
        };
        try {
          tg.ready?.();
          tg.expand?.();
          // Шапка Mini App в цвет приложения (тёмный фон #12161f).
          tg.setHeaderColor?.('#12161f');
          tg.setBackgroundColor?.('#12161f');
          tg.setBottomBarColor?.('#12161f');
          tg.onEvent?.('fullscreenChanged', () => {
            document.documentElement.classList.toggle(
              'tg-fullscreen',
              Boolean(tg.isFullscreen)
            );
          });
          tg.onEvent?.('fullscreenFailed', () => {
            document.documentElement.classList.remove('tg-fullscreen');
          });
          if (tg.isFullscreen) {
            document.documentElement.classList.add('tg-fullscreen');
          }
          // Полноэкранный режим (Telegram 8.0+): нативный заголовок
          // становится прозрачным, управление остаётся плавающим.
          // Запрашиваем сразу и повторяем после инициализации/первого тапа,
          // если клиент проигнорировал первый запрос.
          enterTgFullscreen();
          window.setTimeout(enterTgFullscreen, 400);
          window.setTimeout(enterTgFullscreen, 1500);
          tg.onEvent?.('activated', enterTgFullscreen);
          window.addEventListener('pointerdown', enterTgFullscreen, {
            once: true,
            passive: true,
          });
        } catch {
          /* старые версии Telegram — не критично */
        }
      }

      const vkRawQuery = window.location.search.replace(/^\?/, '');
      const hasVk = /(?:^|&)vk_user_id=/.test(vkRawQuery) && /(?:^|&)sign=/.test(vkRawQuery);

      if (hasVk) {
        if (!getToken()) {
          try {
            const res = await api.vkLogin(vkRawQuery);
            setToken(res.token);
            if (alive) {
              setUser(res.user);
              setConnectError(false);
            }
            try {
              if (hasLocalVkConsent()) {
                await api
                  .acceptConsents(['terms', 'privacy'])
                  .catch(() => undefined);
              } else {
                const consents = await api.accountConsents();
                if (consents.allAccepted) {
                  rememberLocalVkConsent();
                  if (alive) setVkConsent(true);
                }
              }
            } catch {
              /* согласие можно подтвердить на экране */
            }
            if (alive) setLoading(false);
            return;
          } catch (err) {
            const code = (err as { message?: string })?.message ?? '';
            if (alive && code === 'invite_required') {
              setEarlyAccess({
                platform: 'vk',
                proof: vkRawQuery,
                displayName: null,
              });
            } else if (alive && code === 'invite_invalid') {
              setEarlyAccess({
                platform: 'vk',
                proof: vkRawQuery,
                displayName: null,
              });
            } else if (
              alive &&
              (code === 'auth_method_disabled' ||
                code === 'invalid_vk_signature' ||
                code === 'vk_not_configured')
            ) {
              setLoginNotice(
                code === 'invalid_vk_signature'
                  ? 'Не удалось подтвердить вход через VK. Открой приложение заново или войди по email.'
                  : oauthErrorMessage(code)
              );
              setLoginNoticeTone('error');
              setLoginOpen(true);
            }
            /* fallback на обычный вход */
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
            if (alive) {
              setUser(res.user);
              setConnectError(false);
              setLoading(false);
            }
            return;
          } catch (err) {
            const code = (err as { message?: string }).message ?? '';
            if (alive && (code === 'invite_required' || code === 'invite_invalid')) {
              const tgUser = tg?.initDataUnsafe?.user;
              const name = tgUser
                ? [tgUser.first_name, tgUser.last_name]
                    .filter(Boolean)
                    .join(' ')
                : '';
              setEarlyAccess({
                platform: 'telegram',
                proof: initData,
                displayName: name || tgUser?.username || null,
              });
            } else if (alive && code === 'link_token_invalid') {
              setLoginNotice(oauthErrorMessage(code));
              setLoginNoticeTone('error');
              setLoginOpen(true);
            }
            /* fallback на обычный вход */
          }
        } else {
          // Уже есть сессия — привязываем Telegram к этому аккаунту.
          await api.linkTelegram(initData).catch(() => undefined);
        }
      }

      // MAX Mini App: MAX Bridge передаёт initData в WebApp.initData,
      // но в WebView данные могут быть только в hash/sessionStorage —
      // читаем их сразу, не дожидаясь загрузки скрипта MAX Bridge.
      const looksLikeMax = isMaxMiniApp();
      if (looksLikeMax) {
        document.title = 'smthrun';
      }
      const maxInitDataFromUrl = looksLikeMax ? readMaxWebAppData() : '';
      if (looksLikeMax && !maxInitDataFromUrl) {
        await waitForMaxInitData();
      }
      const maxApp = (window as any).WebApp;
      if (looksLikeMax) {
        try {
          maxApp?.ready?.();
        } catch {
          /* не критично */
        }
        document.documentElement.classList.add('max-miniapp');
        void Promise.resolve(maxApp?.getViewportSize?.())
          .then((size: { width?: unknown; height?: unknown } | null) => {
            const height = Number(size?.height);
            if (Number.isFinite(height) && height > 0) {
              document.documentElement.style.setProperty(
                '--max-viewport-height',
                `${Math.round(height)}px`
              );
            }
          })
          .catch(() => undefined);
      }
      const maxInitData =
        maxInitDataFromUrl ||
        (typeof maxApp?.initData === 'string' ? maxApp.initData : '');
      const maxStartParam =
        maxApp?.initDataUnsafe?.start_param ||
        initDataParam(maxInitData, 'start_param');
      const startParamAny =
        maxStartParam ||
        initDataParam(initData, 'start_param') ||
        (typeof tg?.initDataUnsafe?.start_param === 'string'
          ? tg.initDataUnsafe.start_param
          : '');
      const learnStart = /^learn_([a-z0-9-]+)$/i.exec(String(startParamAny));
      if (learnStart) {
        const slug = learnStart[1];
        const target = withBase(`/learn/${slug}`);
        if (`${window.location.pathname}${window.location.search}` !== target) {
          window.history.replaceState(null, '', target);
        }
        setLearnSlug(slug);
        setLearnType(null);
        setView('learn');
      }
      const maxPayReturn = maxStartParam === 'pay_return';
      const openMaxPayReturn = () => {
        if (!maxPayReturn) return;
        const target = `${withBase('/')}#/account?billing=return`;
        if (window.location.href !== target) {
          window.history.replaceState(null, '', target);
        }
        setView('account');
      };
      if (maxInitData) {
        if (!getToken()) {
          try {
            const res = await api.maxLogin(maxInitData);
            setToken(res.token);
            if (alive) {
              setUser(res.user);
              setConnectError(false);
              setLoading(false);
              openMaxPayReturn();
            }
            return;
          } catch (err) {
            const code = (err as { message?: string }).message ?? '';
            if (alive && (code === 'invite_required' || code === 'invite_invalid')) {
              const maxUser = maxApp?.initDataUnsafe?.user;
              const name = maxUser
                ? [maxUser.first_name, maxUser.last_name]
                    .filter(Boolean)
                    .join(' ')
                : '';
              setEarlyAccess({
                platform: 'max',
                proof: maxInitData,
                displayName: name || maxUser?.username || null,
              });
            } else if (
              alive &&
              (code === 'link_token_invalid' ||
                code === 'auth_method_disabled' ||
                code === 'max_linked_elsewhere' ||
                code === 'invalid_init_data' ||
                code === 'max_not_configured')
            ) {
              setLoginNotice(
                code === 'invalid_init_data'
                  ? 'Не удалось подтвердить вход через MAX. Открой приложение заново или войди по email.'
                  : oauthErrorMessage(code)
              );
              setLoginNoticeTone('error');
              setLoginOpen(true);
            }
            /* fallback на обычный вход */
          }
        } else {
          // Уже есть сессия — привязываем MAX к этому аккаунту.
          await api.linkMax(maxInitData).catch(() => undefined);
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
          openMaxPayReturn();
        }
        if (vkMini) {
          try {
            if (hasLocalVkConsent()) {
              void api
                .acceptConsents(['terms', 'privacy'])
                .catch(() => undefined);
            } else {
              const consents = await api.accountConsents();
              if (consents.allAccepted) {
                rememberLocalVkConsent();
                if (alive) setVkConsent(true);
              }
            }
          } catch {
            /* экран согласия покажется, если сервер недоступен */
          }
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

  const navigate = (next: View, raceId?: string, year?: number) => {
    if (next !== 'prepare') setPrepareAutoCreate(false);
    if (next !== 'account') setAccountFocusImport(false);
    if (next !== 'training') {
      setFocusTrainingCurrentWeek(false);
      setTrainingTab(null);
    }
    if (next === 'register') {
      pushPath('/register');
      setView('register');
      setFocusRaceId(null);
      return;
    }
    if (next === 'learn') {
      pushPath('/learn');
      setView('learn');
      setFocusRaceId(null);
      return;
    }
    if (next === 'races') {
      pushPath('/races');
      setView('races');
      setFocusRaceId(null);
      setLearnSlug(null);
      setLearnType(null);
      return;
    }
    const hash =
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
                      : next === 'year'
                        ? `#/year/${year ?? new Date().getFullYear()}`
                        : '';
    // Путь сбрасываем на корень: иначе /learn/... перебивает хеш-маршрут
    // и приложение застревает на странице знаний.
    window.history.pushState({ from: window.location.href }, '', `${withBase('/')}${hash}`);
    setFocusRaceId(next === 'prepare' ? raceId ?? null : null);
    if (next === 'training') {
      setTrainingTab(null);
      setTrainingRunId(null);
    }
    setLearnSlug(null);
    setLearnType(null);
    setView(next);
  };

  const openTrainingTab = (tab: TrainingTab) => {
    const hash = `#/training?tab=${tab}`;
    window.history.pushState(
      { from: window.location.href },
      '',
      `${withBase('/')}${hash}`
    );
    setFocusRaceId(null);
    setTrainingTab(tab);
    setTrainingRunId(null);
    setLearnSlug(null);
    setLearnType(null);
    setView('training');
  };

  const openTrainingRun = (trackId: string) => {
    const hash = `#/training?tab=runs&run=${encodeURIComponent(trackId)}`;
    window.history.pushState(
      { from: window.location.href },
      '',
      `${withBase('/')}${hash}`
    );
    setFocusRaceId(null);
    setTrainingTab('runs');
    setTrainingRunId(trackId);
    setLearnSlug(null);
    setLearnType(null);
    setView('training');
  };

  if (loading && !(hasSeed && view === 'learn')) {
    // Статический экран из index.html уже закрывает страницу.
    return null;
  }

  if (vkMini && !vkConsent) {
    return (
      <VkConsentScreen
        brand={brand}
        busy={vkConsentBusy}
        error={vkConsentError}
        onAccept={() => void acceptVkConsent()}
      />
    );
  }

  if (view === 'oauth-link') {
    return (
      <OAuthLinkPage
        brand={brand}
        onCancel={() => navigate('timeline')}
        onDone={({ token, user: nextUser, provider }) => {
          setToken(token);
          setUser(nextUser);
          setAccountNotice(
            provider === 'yandex'
              ? 'Яндекс ID привязан к аккаунту — вы вошли'
              : 'Внешний вход привязан к аккаунту — вы вошли'
          );
          metrikaGoal('login');
          navigate('account');
        }}
      />
    );
  }

  if (view === 'reset') {
    return <ResetPage brand={brand} onDone={() => navigate('timeline')} />;
  }

  if (view === 'public-profile') {
    const profileSlug = publicProfileSlugFromLocation();
    if (profileSlug) return <PublicProfilePage slug={profileSlug} />;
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
              metrikaGoal('register');
            }}
          />
        ) : view === 'privacy' ? (
          <PrivacyPage brand={brand} />
        ) : view === 'about' ? (
          <AboutPage
            brand={brand}
            onLogin={() => setLoginOpen(true)}
            onBack={() => setLoginOpen(true)}
          />
        ) : view === 'tariffs' ? (
          <TariffsPage
            telegramLandingEnabled={telegramLandingEnabled}
            proPlansEnabled={proPlansEnabled}
            aboutEnabled={aboutPageEnabled}
          />
        ) : view === 'offer' ? (
          <OfferPage aboutEnabled={aboutPageEnabled} />
        ) : view === 'terms' ? (
          <TermsPage aboutEnabled={aboutPageEnabled} />
        ) : view === 'requisites' ? (
          <RequisitesPage aboutEnabled={aboutPageEnabled} />
        ) : view === 'developers' ? (
          <DevelopersPage aboutEnabled={aboutPageEnabled} />
        ) : view === 'races' ? (
          <RaceCalendarPage
            brand={brand}
            authenticated={false}
            onLogin={() => setLoginOpen(true)}
            onBack={() => setLoginOpen(true)}
          />
        ) : view === 'forecast-calc' ? (
          <ForecastCalculatorPage
            brand={brand}
            authenticated={false}
            onLogin={() => setLoginOpen(true)}
            onRegister={() => navigate('register')}
            onBack={() => setLoginOpen(true)}
          />
        ) : view === 'hr-zones-calc' ? (
          <HrZonesCalculatorPage
            brand={brand}
            authenticated={false}
            onLogin={() => setLoginOpen(true)}
            onRegister={() => navigate('register')}
            onBack={() => setLoginOpen(true)}
          />
        ) : view === 'vdot' ? (
          <VdotCalculatorPage
            brand={brand}
            authenticated={false}
            onLogin={() => setLoginOpen(true)}
            onRegister={() => navigate('register')}
            onBack={() => setLoginOpen(true)}
          />
        ) : view === 'calculator' ? (
          <PaceCalculatorPage
            brand={brand}
            authenticated={false}
            onLogin={() => setLoginOpen(true)}
            onRegister={() => navigate('register')}
            onBack={() => setLoginOpen(true)}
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
        ) : view === 'marshruty' ? (
          <RoutesPage
            brand={brand}
            testAccessOpen={testAccessOpen}
            onLogin={() => setLoginOpen(true)}
            onRegister={() => navigate('register')}
          />
        ) : view === 'landing-v1' ? (
          <LandingPage
            brand={brand}
            testAccessOpen={testAccessOpen}
            telegramLandingEnabled={telegramLandingEnabled}
            aboutEnabled={aboutPageEnabled}
            noindex
            onLogin={() => setLoginOpen(true)}
            onRegister={() => navigate('register')}
          />
        ) : (
          <LandingTestPage
            brand={brand}
            testAccessOpen={testAccessOpen}
            aboutEnabled={aboutPageEnabled}
            telegramLandingEnabled={telegramLandingEnabled}
            onLogin={() => setLoginOpen(true)}
            onRegister={() => navigate('register')}
          />
        )}
        <LoginDialog
          visible={loginOpen}
          brand={brand}
          notice={loginNotice}
          noticeTone={loginNoticeTone}
          onHide={() => {
            setLoginOpen(false);
            setLoginNotice(null);
            setLoginNoticeTone('error');
          }}
          onLogin={(next) => {
            setUser(next);
            setLoginOpen(false);
            setLoginNotice(null);
            setLoginNoticeTone('error');
            metrikaGoal('login');
          }}
        />
        {earlyAccess && (
          <MiniAppEarlyAccessDialog
            key={`${earlyAccess.platform}:${earlyAccess.proof.slice(0, 24)}`}
            visible
            brand={brand}
            platform={earlyAccess.platform}
            proof={earlyAccess.proof}
            displayName={earlyAccess.displayName}
            onHide={() => setEarlyAccess(null)}
            onLogin={() => {
              setEarlyAccess(null);
              setLoginOpen(true);
            }}
          />
        )}
      </>
    );
  }

  const logout = async () => {
    await api.logout().catch(() => undefined);
    setToken(null);
    setUser(null);
  };


  if (view === 'landing-test') {
    return (
      <LandingTestPage
        brand={brand}
        authenticated
        aboutEnabled={aboutPageEnabled}
        telegramLandingEnabled={telegramLandingEnabled}
        onLogin={() => undefined}
        onRegister={() => undefined}
        onHome={() => navigate('timeline')}
      />
    );
  }

  if (view === 'landing-v1') {
    return (
      <LandingPage
        brand={brand}
        testAccessOpen={testAccessOpen}
        telegramLandingEnabled={telegramLandingEnabled}
        aboutEnabled={aboutPageEnabled}
        noindex
        onLogin={() => undefined}
        onRegister={() => undefined}
      />
    );
  }

  if (view === 'marshruty') {
    return (
      <RoutesPage
        brand={brand}
        authenticated
        onLogin={() => undefined}
        onRegister={() => undefined}
        onOpenYear={() => navigate('timeline')}
      />
    );
  }

  if (view === 'privacy') {
    return <PrivacyPage brand={brand} authenticated />;
  }

  if (view === 'about') {
    return (
      <AboutPage
        brand={brand}
        authenticated
        isOwner={user?.role === 'owner'}
        onLogin={() => undefined}
        onBack={() => navigate('timeline')}
      />
    );
  }

  if (view === 'tariffs') {
    return (
      <TariffsPage
        authenticated
        telegramLandingEnabled={telegramLandingEnabled}
        proPlansEnabled={proPlansEnabled}
        aboutEnabled={aboutPageEnabled}
      />
    );
  }

  if (view === 'offer') {
    return <OfferPage authenticated aboutEnabled={aboutPageEnabled} />;
  }

  if (view === 'terms') {
    return <TermsPage authenticated aboutEnabled={aboutPageEnabled} />;
  }

  if (view === 'requisites') {
    return <RequisitesPage authenticated aboutEnabled={aboutPageEnabled} />;
  }

  if (view === 'developers') {
    return <DevelopersPage authenticated aboutEnabled={aboutPageEnabled} />;
  }

  if (view === 'races') {
    return (
      <RaceCalendarPage
        brand={brand}
        authenticated={true}
        onLogin={() => undefined}
        onBack={() => navigate('timeline')}
      />
    );
  }

  if (view === 'forecast-calc') {
    return (
      <ForecastCalculatorPage
        brand={brand}
        authenticated={true}
        onLogin={() => undefined}
        onBack={() => navigate('timeline')}
      />
    );
  }

  if (view === 'hr-zones-calc') {
    return (
      <HrZonesCalculatorPage
        brand={brand}
        authenticated={true}
        onLogin={() => undefined}
        onBack={() => navigate('timeline')}
      />
    );
  }

  if (view === 'vdot') {
    return (
      <VdotCalculatorPage
        brand={brand}
        authenticated={true}
        onLogin={() => undefined}
        onBack={() => navigate('timeline')}
      />
    );
  }

  if (view === 'calculator') {
    return (
      <PaceCalculatorPage
        brand={brand}
        authenticated={true}
        onLogin={() => undefined}
        onBack={() => navigate('timeline')}
      />
    );
  }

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

  if (view === 'report') {
    if (user?.role !== 'owner' && !hasProAccess) {
      return (
        <div className="app-center">
          <div className="dash-card dash-empty">
            <span>PDF-отчёт доступен в «СмитРан Про».</span>
            <Button size="small" onClick={() => navigate('account')}>
              Открыть Аккаунт
            </Button>
          </div>
        </div>
      );
    }
    return (
      <ReportPage
        brand={brand}
        isOwner={user?.role === 'owner' || hasProAccess}
        onBack={() => navigate('training')}
      />
    );
  }

  if (view === 'planner') {
    if (user?.role !== 'owner' && !hasProAccess) {
      return (
        <div className="app-center">
          <div className="dash-card dash-empty">
            <span>Беговой дневник доступен в «СмитРан Про».</span>
            <Button size="small" onClick={() => navigate('account')}>
              Открыть Аккаунт
            </Button>
          </div>
        </div>
      );
    }
    return (
      <PlannerPage
        brand={brand}
        onBack={() => navigate('training')}
      />
    );
  }

  if (view === 'race-v1') {
    return <RacePage onBack={() => navigate('timeline')} noindex />;
  }

  if (view === 'race') {
    return <RacePage onBack={() => navigate('timeline')} testMode />;
  }

  if (view === 'year') {
    return (
      <YearRecapPage
        year={yearFromHash()}
        isOwner={user?.role === 'owner'}
        allowHideLogo={
          !proPlansEnabled ||
          hasProAccess ||
          user?.role === 'owner' ||
          user?.role === 'admin'
        }
        onBack={() => navigate('timeline')}
        onHome={() => navigate('timeline')}
      />
    );
  }

  if (view === 'plan') {
    return (
      <GlobalPlanPage
        isOwner={user?.role === 'owner'}
        proAccess={hasProAccess}
        onBack={() => navigate('timeline')}
        onOpenPrepare={() => navigate('prepare')}
        onOpenRace={(raceId) => navigate('prepare', raceId)}
        onHome={() => navigate('timeline')}
      />
    );
  }

  if (view === 'training-v1') {
    return (
      <TrainingPage
        isOwner={user?.role === 'owner'}
        proAccess={hasProAccess}
        proPlansEnabled={proPlansEnabled}
        noindex
        onBack={() => navigate('timeline')}
        onOpenAccount={() => navigate('account')}
        onOpenImport={() => {
          setAccountFocusImport(true);
          navigate('account');
        }}
        onOpenPrepare={() => navigate('prepare')}
        onOpenRace={(raceId) => navigate('prepare', raceId)}
        onHome={() => navigate('timeline')}
      />
    );
  }

  if (view === 'training') {
    return (
      <TrainingTestPage
        isOwner={user?.role === 'owner'}
        proAccess={hasProAccess}
        proPlansEnabled={proPlansEnabled}
        focusCurrentWeek={focusTrainingCurrentWeek}
        onFocusCurrentWeekHandled={() => setFocusTrainingCurrentWeek(false)}
        initialRunTrackId={trainingRunId}
        onBack={() => navigate('timeline')}
        onOpenAccount={() => navigate('account')}
        onOpenImport={() => {
          setAccountFocusImport(true);
          navigate('account');
        }}
        onOpenPrepare={() => navigate('prepare')}
        onOpenRace={(raceId) => navigate('prepare', raceId)}
        onHome={() => navigate('timeline')}
      />
    );
  }

  if (view === 'notes-v1') {
    return (
      <NotesPage
        noindex
        onBack={() => navigate('timeline')}
        onLogout={logout}
        onHome={() => navigate('timeline')}
      />
    );
  }

  if (view === 'notes') {
    return (
      <NotesTestPage
        onBack={() => navigate('timeline')}
        onLogout={logout}
        onHome={() => navigate('timeline')}
      />
    );
  }

  if (view === 'prepare-v1') {
    return (
      <PreparePage
        brand={brand}
        ultraProfilesEnabled={ultraProfilesEnabled}
        proPlansEnabled={proPlansEnabled}
        noindex
        onBack={() => navigate('timeline')}
        onOpenAccount={() => navigate('account')}
        onOpenTraining={() => navigate('training')}
        onHome={() => navigate('timeline')}
      />
    );
  }

  if (view === 'prepare') {
    return (
      <RacesTestPage
        brand={brand}
        ultraProfilesEnabled={ultraProfilesEnabled}
        proPlansEnabled={proPlansEnabled}
        focusRaceId={focusRaceId}
        autoCreate={prepareAutoCreate}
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
      <AccountTestPage
        user={user}
        onBack={() => navigate('timeline')}
        onOpenOwner={() => navigate('owner')}
        onLogout={logout}
        onHome={() => navigate('timeline')}
        onOpenPrepare={() => {
          setPrepareAutoCreate(true);
          navigate('prepare');
        }}
        onOpenTraining={() => navigate('training')}
        onOpenYear={() => navigate('year')}
        proPlansEnabled={proPlansEnabled}
        telegramBonusEnabled={telegramLandingEnabled}
        focusImport={accountFocusImport}
        initialNotice={accountNotice}
      />
    );
  }

  if (view === 'account-v1') {
    return (
      <AccountPage
        user={user}
        onBack={() => navigate('timeline')}
        onOpenOwner={() => navigate('owner')}
        onLogout={logout}
        onHome={() => navigate('timeline')}
        onOpenPrepare={() => {
          setPrepareAutoCreate(true);
          navigate('prepare');
        }}
        onOpenTraining={() => navigate('training')}
        onOpenYear={() => navigate('year')}
        proPlansEnabled={proPlansEnabled}
        telegramBonusEnabled={telegramLandingEnabled}
        focusImport={accountFocusImport}
        initialNotice={accountNotice}
        noindex
      />
    );
  }

  if (view === 'home-v1') {
    return (
      <TimelinePage
        user={user}
        brand={brand}
        telegramBonusEnabled={telegramLandingEnabled}
        noindex
        onOpenAccount={() => navigate('account')}
        onOpenRace={() => navigate('race')}
        onOpenPrepare={(raceId) => navigate('prepare', raceId)}
        onOpenTraining={() => navigate('training')}
        onOpenFitness={
          !proPlansEnabled ||
          hasProAccess ||
          user.role === 'owner' ||
          user.role === 'admin'
            ? () => openTrainingTab('fitness')
            : undefined
        }
        onOpenTotals={
          !proPlansEnabled ||
          hasProAccess ||
          user.role === 'owner' ||
          user.role === 'admin'
            ? () => openTrainingTab('totals')
            : undefined
        }
        onOpenPlan={() => {
          setFocusTrainingCurrentWeek(true);
          navigate('training');
        }}
        onOpenNotes={() => navigate('notes')}
        onOpenYear={(year) => navigate('year', undefined, year)}
      />
    );
  }

  return (
    <HomeTestPage
      user={user}
      brand={brand}
      onOpenAccount={() => navigate('account')}
      onOpenRace={() => navigate('race')}
      onOpenPrepare={(raceId) => navigate('prepare', raceId)}
      onOpenTraining={() => navigate('training')}
      onOpenRuns={() => openTrainingTab('runs')}
      onOpenRun={openTrainingRun}
      onOpenPlan={() => {
        setFocusTrainingCurrentWeek(true);
        navigate('training');
      }}
      onOpenNotes={() => navigate('notes')}
      onOpenFitness={
        !proPlansEnabled ||
        hasProAccess ||
        user.role === 'owner' ||
        user.role === 'admin'
          ? () => openTrainingTab('fitness')
          : undefined
      }
      onOpenTotals={
        !proPlansEnabled ||
        hasProAccess ||
        user.role === 'owner' ||
        user.role === 'admin'
          ? () => openTrainingTab('totals')
          : undefined
      }
    />
  );
}
