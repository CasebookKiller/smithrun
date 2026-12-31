// src/components/OwnerPanel.tsx
//
// Настройки владельца: бренд, диагностика сервера, расходы Cloud.ru,
// роли пользователей и расход токенов ИИ (с деньгами по периодам).

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { Password } from 'primereact/password';
import QRCode from 'qrcode';

import {
  api,
  type AdminCloud,
  type AdminReferrals,
  type AdminSystem,
  type AdminUser,
  type AiUsageRow,
  type InviteView,
  type Role,
} from '../api';
import AppIcon from './AppIcon';
import BrandLogo from './BrandLogo';
import FormV2Card from './FormV2Card';
import PlanScenario from './PlanScenario';
import CalibrationPanel from './CalibrationPanel';
import PublicationsPanel from './PublicationsPanel';
import CalendarPanel from './CalendarPanel';
import CommentsPanel from './CommentsPanel';
import KnowledgeEditor from './KnowledgeEditor';
import RaceCatalogPanel from './RaceCatalogPanel';
import WaitlistPanel from './WaitlistPanel';
import SurveyAdminCard from './SurveyAdminCard';
import TestAccessCard from './TestAccessCard';
import GarminAccessCard from './GarminAccessCard';
import WeeklySummaryCard from './WeeklySummaryCard';
import FullscreenCard from './FullscreenCard';
import MethodologyVersionsPanel from './MethodologyVersionsPanel';
import ExperimentsCard from './ExperimentsCard';
import AuthMethodsCard from './AuthMethodsCard';
import TestingPeriodCard from './TestingPeriodCard';
import BillingReceiptsCard from './BillingReceiptsCard';
import BillingRefundsCard from './BillingRefundsCard';
import ServiceAlertsPanel from './ServiceAlertsPanel';
import OwnerPresentationPanel from './OwnerPresentationPanel';
import AboutOwnerPanel from './AboutOwnerPanel';
import SocialDiscoveryPanel from './SocialDiscoveryPanel';
import VideoRenderPanel from './VideoRenderPanel';
import OwnerVideoStudioPanel from './OwnerVideoStudioPanel';
import OwnerYearSlidesPanel from './OwnerYearSlidesPanel';
import OwnerDiskWidget from './OwnerDiskWidget';
import ActivationCodesPanel from './ActivationCodesPanel';
import FunnelAnalyticsPanel from './FunnelAnalyticsPanel';
import PromotionPanel from './PromotionPanel';
import CoachContourPanel from './CoachContourPanel';
import { useBodyScrollLock } from '../lib/useBodyScrollLock';
import LogoSpinner from './LogoSpinner';

interface Props {
  onConfigChanged: () => void;
  onOpenMethodology: () => void;
}

type OwnerTab =
  | 'overview'
  | 'app'
  | 'form'
  | 'scenario'
  | 'calibration'
  | 'versions'
  | 'server'
  | 'alerts'
  | 'people'
  | 'ai'
  | 'sync'
  | 'invites'
  | 'waitlist'
  | 'publish'
  | 'calendar'
  | 'comments'
  | 'content'
  | 'races'
  | 'presentation'
  | 'about'
  | 'social'
  | 'studio'
  | 'yearstudio'
  | 'videos'
  | 'codes'
  | 'funnel'
  | 'promotion'
  | 'coaches';

type OwnerGroupKey =
  | 'overview'
  | 'people'
  | 'app'
  | 'content'
  | 'method'
  | 'system';

const TAB_META: Record<OwnerTab, { label: string; icon: string }> = {
  overview: { label: 'Обзор', icon: 'dashboard' },
  app: { label: 'Приложение', icon: 'tune' },
  form: { label: 'Форма', icon: 'monitoring' },
  scenario: { label: 'Сценарий', icon: 'science' },
  calibration: { label: 'Калибровка', icon: 'biotech' },
  versions: { label: 'Версии', icon: 'edit_note' },
  server: { label: 'Сервер', icon: 'monitor_heart' },
  alerts: { label: 'Алерты', icon: 'notifications' },
  people: { label: 'Люди', icon: 'group' },
  ai: { label: 'ИИ', icon: 'bolt' },
  sync: { label: 'Связь', icon: 'sync' },
  invites: { label: 'Приглашения', icon: 'qr_code_2' },
  waitlist: { label: 'Подписчики', icon: 'mark_email_unread' },
  publish: { label: 'Публикации', icon: 'campaign' },
  calendar: { label: 'Календарь', icon: 'calendar_month' },
  comments: { label: 'Комментарии', icon: 'forum' },
  content: { label: 'Контент', icon: 'menu_book' },
  races: { label: 'Забеги', icon: 'event' },
  presentation: { label: 'Презентация', icon: 'auto_awesome' },
  about: { label: 'Обо мне', icon: 'person' },
  social: { label: 'Соцсети', icon: 'group_add' },
  studio: { label: 'Студия роликов', icon: 'mic' },
  yearstudio: { label: 'Итоги года', icon: 'auto_awesome' },
  videos: { label: 'Видео', icon: 'movie' },
  codes: { label: 'Коды', icon: 'key' },
  funnel: { label: 'Воронка', icon: 'query_stats' },
  promotion: { label: 'Продвижение', icon: 'travel_explore' },
  coaches: { label: 'Тренеры', icon: 'group' },
};

const TAB_GROUPS: Array<{
  key: OwnerGroupKey;
  label: string;
  icon: string;
  tabs: OwnerTab[];
}> = [
  { key: 'overview', label: 'Обзор', icon: 'dashboard', tabs: ['overview'] },
  {
    key: 'people',
    label: 'Люди',
    icon: 'group',
    tabs: ['people', 'coaches', 'invites', 'waitlist', 'codes', 'funnel'],
  },
  {
    key: 'app',
    label: 'Приложение',
    icon: 'tune',
    tabs: ['app'],
  },
  {
    key: 'content',
    label: 'Контент',
    icon: 'campaign',
    tabs: [
      'publish',
      'calendar',
      'promotion',
      'comments',
      'content',
      'races',
      'presentation',
      'about',
      'social',
      'studio',
      'yearstudio',
      'videos',
    ],
  },
  {
    key: 'method',
    label: 'Методика',
    icon: 'science',
    tabs: ['form', 'scenario', 'calibration', 'versions'],
  },
  {
    key: 'system',
    label: 'Система',
    icon: 'monitor_heart',
    tabs: ['server', 'alerts', 'ai', 'sync'],
  },
];

function tabFromUrl(): OwnerTab | null {
  const match = window.location.hash.match(/[?&]tab=([a-z]+)/);
  const value = match?.[1];
  return value && value in TAB_META ? (value as OwnerTab) : null;
}

function initialOwnerTab(): OwnerTab {
  const fromUrl = tabFromUrl();
  if (fromUrl) return fromUrl;
  try {
    const stored = localStorage.getItem('smithrun_owner_tab');
    if (stored && stored in TAB_META) return stored as OwnerTab;
  } catch {
    // localStorage может быть недоступен — не критично.
  }
  return 'overview';
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function fmtDay(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function Fold({
  icon,
  title,
  hint,
  children,
}: {
  icon: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <details className="account-card owner-fold">
      <summary className="owner-fold-head">
        <span className="account-title">
          <AppIcon name={icon} size={20} /> {title}
        </span>
        <AppIcon
          name="expand_more"
          size={20}
          className="account-fold-chevron"
        />
      </summary>
      {hint && <div className="account-hint">{hint}</div>}
      <div className="owner-fold-body">{children}</div>
    </details>
  );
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

const GB = 1024 * 1024 * 1024;

function gb(bytes: number): string {
  return (bytes / GB).toFixed(1).replace('.', ',');
}

function mb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(0);
}

function usedPct(free: number, total: number): number {
  if (!total) return 0;
  return Math.round(((total - free) / total) * 100);
}

function duration(sec: number): string {
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  if (days > 0) return `${days} дн. ${hours} ч.`;
  if (hours > 0) return `${hours} ч. ${minutes} мин.`;
  return `${minutes} мин.`;
}

function tokens(value: number): string {
  return value.toLocaleString('ru-RU');
}

function usd(value: number): string {
  if (!value) return '$0';
  if (value < 0.01) return `$${value.toFixed(4).replace('.', ',')}`;
  if (value < 1) return `$${value.toFixed(3).replace('.', ',')}`;
  return `$${value.toFixed(2).replace('.', ',')}`;
}

function rub(value: number | null | undefined): string {
  if (value == null) return '—';
  return `${value.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ₽`;
}

function monthLabel(iso: string | undefined): string {
  if (!iso) return 'текущий месяц';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'текущий месяц';
  return date.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
}

interface PeriodRow {
  label: string;
  tokens: number;
  calls: number;
  cost: number;
}

function periods(row: AiUsageRow): PeriodRow[] {
  return [
    { label: 'Сегодня', tokens: row.tokensDay, calls: row.callsDay, cost: row.costDay },
    { label: '7 дней', tokens: row.tokensWeek, calls: row.callsWeek, cost: row.costWeek },
    { label: '30 дней', tokens: row.tokensMonth, calls: row.callsMonth, cost: row.costMonth },
    { label: 'Всё время', tokens: row.tokensTotal, calls: row.callsTotal, cost: row.costTotal },
  ];
}

export default function OwnerPanel({
  onConfigChanged,
  onOpenMethodology,
}: Props) {
  const [prodBrand, setProdBrand] = useState('');
  const [devBrand, setDevBrand] = useState('');
  const [publicAppUrl, setPublicAppUrl] = useState('');
  const [env, setEnv] = useState<'production' | 'development'>('development');
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [userQuery, setUserQuery] = useState('');
  const [aiUsage, setAiUsage] = useState<AiUsageRow[]>([]);
  const [system, setSystem] = useState<AdminSystem | null>(null);
  const [cloud, setCloud] = useState<AdminCloud | null>(null);
  const [systemBusy, setSystemBusy] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [syncToken, setSyncToken] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [invites, setInvites] = useState<InviteView[]>([]);
  const [invitesOpen, setInvitesOpen] = useState(false);
  const [invitesBusy, setInvitesBusy] = useState(false);
  const [referrals, setReferrals] = useState<AdminReferrals | null>(null);
  const [referralsBusy, setReferralsBusy] = useState(false);
  const [referralsError, setReferralsError] = useState<string | null>(null);
  const [inviteMaxUses, setInviteMaxUses] = useState('1');
  const [inviteDays, setInviteDays] = useState('30');
  const [inviteEvent, setInviteEvent] = useState('');
  const [invitePlace, setInvitePlace] = useState('');
  const [personalLogin, setPersonalLogin] = useState('');
  const [personalEmail, setPersonalEmail] = useState('');
  const [createdInvite, setCreatedInvite] = useState<InviteView | null>(null);
  const [inviteQr, setInviteQr] = useState<string | null>(null);
  const [emailInvite, setEmailInvite] = useState<InviteView | null>(null);
  const [emailTo, setEmailTo] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [roleTarget, setRoleTarget] = useState<{
    user: AdminUser;
    role: Role;
  } | null>(null);
  const [roleBusy, setRoleBusy] = useState(false);
  const [grantBusyId, setGrantBusyId] = useState<string | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferUser, setTransferUser] = useState<string | null>(null);
  const [transferPassword, setTransferPassword] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  useBodyScrollLock(transferOpen || roleTarget != null);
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
      setPublicAppUrl(settings.publicAppUrl ?? '');
      setEnv(settings.activeEnv);
      setAdminUsers(users.items);
      setAiUsage(usage.items);
    } catch {
      setError('Не удалось загрузить настройки владельца');
    }
  }, []);

  const loadSystem = useCallback(async () => {
    setSystemBusy(true);
    try {
      const res = await api.adminSystem();
      setSystem(res.system);
    } catch {
      setSystem(null);
    } finally {
      setSystemBusy(false);
    }
  }, []);

  const loadCloud = useCallback(async () => {
    setCloudBusy(true);
    try {
      const res = await api.adminCloud();
      setCloud(res);
    } catch {
      setCloud({ configured: true, error: 'Нет связи с Cloud.ru' });
    } finally {
      setCloudBusy(false);
    }
  }, []);

  useEffect(() => {
    void loadAdmin();
    void loadSystem();
    void loadCloud();
  }, [loadAdmin, loadSystem, loadCloud]);

  const saveSettings = async () => {
    setError(null);
    setNotice(null);
    try {
      await api.adminSaveSettings({
        activeEnv: env,
        brands: { production: prodBrand, development: devBrand },
        publicAppUrl,
      });
      setNotice('Настройки приложения сохранены');
      onConfigChanged();
      await loadAdmin();
    } catch {
      setError('Не удалось сохранить настройки');
    }
  };

  const createSyncToken = async () => {
    setSyncBusy(true);
    setError(null);
    try {
      const res = await api.createSyncToken();
      setSyncToken(res.token);
    } catch {
      setError('Не удалось создать токен синхронизации');
    } finally {
      setSyncBusy(false);
    }
  };

  const revokeSyncToken = async () => {
    setSyncBusy(true);
    try {
      await api.revokeSyncToken();
      setSyncToken(null);
      setNotice('Токен синхронизации отозван');
    } catch {
      setError('Не удалось отозвать токен');
    } finally {
      setSyncBusy(false);
    }
  };

  const transferOptions = adminUsers
    .filter((user) => user.role !== 'owner')
    .map((user) => ({
      label:
        user.display_name ?? user.username ?? user.email ?? user.id,
      value: user.id,
    }));

  const transferOwner = async () => {
    if (!transferUser || !transferPassword) return;
    setTransferBusy(true);
    setTransferError(null);
    try {
      await api.transferOwner(transferUser, transferPassword);
      window.location.reload();
    } catch (err) {
      const code = (err as Error).message;
      setTransferError(
        code === 'invalid_password'
          ? 'Неверный пароль'
          : code === 'owner_exists'
            ? 'У пользователя уже есть роль владельца'
            : 'Не удалось передать владение'
      );
    } finally {
      setTransferBusy(false);
    }
  };

  const applyRole = async () => {
    if (!roleTarget) return;
    setRoleBusy(true);
    setError(null);
    try {
      await api.adminSetRole(roleTarget.user.id, roleTarget.role);
      setRoleTarget(null);
      await loadAdmin();
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'owner_exists'
          ? 'В системе уже есть владелец — второго назначить нельзя'
          : code === 'last_owner'
            ? 'Нельзя оставить систему без владельца'
            : 'Не удалось изменить роль'
      );
    } finally {
      setRoleBusy(false);
    }
  };

  const busyUsers = aiUsage.filter((row) => row.tokensTotal > 0);
  const totalTokens = busyUsers.reduce((sum, row) => sum + row.tokensTotal, 0);
  const totalCost = busyUsers.reduce((sum, row) => sum + row.costTotal, 0);
  const totalToday = busyUsers.reduce((sum, row) => sum + row.costDay, 0);

  const memPct = system ? usedPct(system.memFreeBytes, system.memTotalBytes) : 0;
  const diskPct = system
    ? usedPct(system.diskFreeBytes, system.diskTotalBytes)
    : 0;

  const [tab, setTab] = useState<OwnerTab>(initialOwnerTab);
  const [coachContourEnabled, setCoachContourEnabled] = useState(false);
  const [coachFlagLoaded, setCoachFlagLoaded] = useState(false);
  const refreshCoachContour = useCallback(async () => {
    try {
      const res = await api.adminExperiments();
      setCoachContourEnabled(res.coachContourEnabled === true);
    } catch {
      // флаг не критичен для остального ЛК
    } finally {
      setCoachFlagLoaded(true);
    }
  }, []);
  useEffect(() => {
    void refreshCoachContour();
  }, [refreshCoachContour]);
  const tabGroups = TAB_GROUPS.map((group) => ({
    ...group,
    tabs: group.tabs.filter(
      (key) => coachContourEnabled || key !== 'coaches'
    ),
  })).filter((group) => group.tabs.length > 0);
  const lastByGroup = useRef<Partial<Record<OwnerGroupKey, OwnerTab>>>({});
  const groupForTab = (key: OwnerTab) =>
    tabGroups.find((group) => group.tabs.includes(key)) ?? tabGroups[0];
  const activeGroup = groupForTab(tab);
  const commitTab = (next: OwnerTab, scrollTop = true) => {
    lastByGroup.current[groupForTab(next).key] = next;
    setTab(next);
    try {
      localStorage.setItem('smithrun_owner_tab', next);
    } catch {
      // localStorage может быть недоступен — не критично.
    }
    if (window.location.hash.startsWith('#/owner')) {
      const base = window.location.href.split('#')[0];
      window.history.replaceState(null, '', `${base}#/owner?tab=${next}`);
    }
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const selectTab = (next: OwnerTab) => commitTab(next);
  const selectGroup = (group: (typeof TAB_GROUPS)[number]) => {
    const next = lastByGroup.current[group.key] ?? group.tabs[0];
    commitTab(next);
  };

  useEffect(() => {
    if (!coachFlagLoaded) return;
    if (!coachContourEnabled && tab === 'coaches') commitTab('people');
  }, [coachFlagLoaded, coachContourEnabled, tab]);

  useEffect(() => {
    // Активная вкладка не должна уезжать за край прокрутки.
    const el = document.querySelector('.owner-subtabs .owner-tab.is-active');
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [tab]);

  useEffect(() => {
    const onHashChange = () => {
      if (!window.location.hash.startsWith('#/owner')) return;
      const next = tabFromUrl();
      if (next) setTab(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const filteredUsers = (() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return adminUsers;
    return adminUsers.filter((user) =>
      [user.display_name, user.username, user.email].some((value) =>
        value?.toLowerCase().includes(q)
      )
    );
  })();

  const totalCallsToday = busyUsers.reduce(
    (sum, row) => sum + row.callsDay,
    0
  );
  const attention: string[] = [];
  if (memPct >= 85) attention.push('память сервера заполнена на ' + memPct + '%');
  if (diskPct >= 85) attention.push('диск заполнен на ' + diskPct + '%');
  if (cloud?.configured && cloud.error) attention.push(cloud.error);
  if (cloud && !cloud.configured) attention.push('Cloud.ru не подключён');

  // Ссылка всегда строится от публичного адреса из настроек: при переезде
  // на свой домен старые закладки GitHub Pages не должны попадать в QR.
  const appBase = (
    publicAppUrl || `${window.location.origin}${window.location.pathname}`
  ).replace(/\/+$/, '');

  const sendInviteEmail = async () => {
    if (!emailInvite || !emailTo.trim()) return;
    setEmailBusy(true);
    try {
      await api.adminEmailInvite(emailInvite.id, emailTo.trim());
      setEmailSent(true);
    } catch {
      setError('Не удалось отправить приглашение');
    } finally {
      setEmailBusy(false);
    }
  };

  const inviteLink = (token: string) =>
    `${appBase}/#/register?invite=${token}`;

  const loadInvites = useCallback(async () => {
    setInvitesBusy(true);
    try {
      const res = await api.adminInvites();
      setInvites(res.items);
      setInvitesOpen(res.registrationOpen);
    } catch {
      setError('Не удалось загрузить приглашения');
    } finally {
      setInvitesBusy(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'invites') void loadInvites();
  }, [tab, loadInvites]);

  const loadReferrals = useCallback(async () => {
    setReferralsBusy(true);
    setReferralsError(null);
    try {
      const res = await api.adminReferrals();
      setReferrals(res);
    } catch {
      setReferralsError('Не удалось загрузить реферальные коды');
    } finally {
      setReferralsBusy(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'people') void loadReferrals();
  }, [tab, loadReferrals]);

  useEffect(() => {
    if (!createdInvite?.token) {
      setInviteQr(null);
      return;
    }
    let alive = true;
    QRCode.toDataURL(inviteLink(createdInvite.token), {
      margin: 1,
      width: 240,
      color: { dark: '#0f131b', light: '#ffffff' },
    })
      .then((url) => {
        if (alive) setInviteQr(url);
      })
      .catch(() => {
        if (alive) setInviteQr(null);
      });
    return () => {
      alive = false;
    };
  }, [createdInvite]);

  const issueInvite = async () => {
    setInvitesBusy(true);
    setError(null);
    try {
      const maxUsesRaw = inviteMaxUses.trim();
      const daysRaw = inviteDays.trim();
      const res = await api.adminCreateInvite({
        maxUses: maxUsesRaw ? Number(maxUsesRaw) : null,
        expiresInDays: daysRaw ? Number(daysRaw) : null,
        eventName: inviteEvent.trim() || null,
        place: invitePlace.trim() || null,
        rank: 'basic',
      });
      setCreatedInvite(res.invite);
      setNotice('Приглашение создано');
      await loadInvites();
    } catch {
      setError('Не удалось создать приглашение');
    } finally {
      setInvitesBusy(false);
    }
  };

  const issuePersonalInvite = async () => {
    const login = personalLogin.trim();
    const email = personalEmail.trim().toLowerCase();
    if (!login || !email) {
      setError('Укажите логин и email для персонального приглашения');
      return;
    }
    setInvitesBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminCreateInvite({
        maxUses: 1,
        expiresInDays: 14,
        login,
        email,
        note: `Персональное приглашение для ${login}`,
      });
      setCreatedInvite(res.invite);
      setNotice('Персональное приглашение создано');
      await loadInvites();
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'user_exists'
          ? 'Пользователь с таким логином или email уже существует'
          : code === 'bad_login'
            ? 'Логин: 3–32 символа, латиница, цифры, точка, дефис или подчёркивание'
            : code === 'bad_email'
              ? 'Проверьте email'
              : 'Не удалось создать персональное приглашение'
      );
    } finally {
      setInvitesBusy(false);
    }
  };

  const revokeInvite = async (id: string) => {
    setInvitesBusy(true);
    setError(null);
    try {
      await api.adminRevokeInvite(id);
      if (createdInvite?.id === id) setCreatedInvite(null);
      await loadInvites();
      setNotice('Приглашение отозвано');
    } catch {
      setError('Не удалось отозвать приглашение');
    } finally {
      setInvitesBusy(false);
    }
  };

  const toggleRegistration = async () => {
    setInvitesBusy(true);
    setError(null);
    try {
      await api.adminSaveSettings({ registrationOpen: !invitesOpen });
      setInvitesOpen(!invitesOpen);
      setNotice(
        invitesOpen
          ? 'Регистрация снова только по приглашению'
          : 'Регистрация открыта для всех'
      );
    } catch {
      setError('Не удалось изменить режим регистрации');
    } finally {
      setInvitesBusy(false);
    }
  };

  return (
    <>
      {(error || notice) && (
        <div className={error ? 'timeline-error' : 'account-notice'}>
          {error ?? notice}
        </div>
      )}

      <section className="owner-hero">
        <div className="owner-hero-icon">
          <AppIcon name="admin_panel_settings" size={26} />
        </div>
        <div>
          <div className="owner-hero-title">Кабинет владельца</div>
          <div className="owner-hero-hint">
            Приложение, сервер, расходы и доступы — по разделам ниже.
          </div>
        </div>
      </section>

      <nav className="owner-groups" aria-label="Группы разделов кабинета">
        {tabGroups.map((group) => (
          <button
            key={group.key}
            type="button"
            className={`owner-group-tab${
              activeGroup.key === group.key ? ' is-active' : ''
            }`}
            onClick={() => selectGroup(group)}
          >
            <AppIcon name={group.icon} size={18} />
            <span>{group.label}</span>
          </button>
        ))}
      </nav>

      {(activeGroup.tabs.length > 1 || activeGroup.key === 'method') && (
        <nav
          className="owner-tabs owner-subtabs"
          aria-label={`Разделы: ${activeGroup.label}`}
        >
          {activeGroup.tabs.map((key) => {
            const meta = TAB_META[key];
            return (
              <button
                key={key}
                type="button"
                className={`owner-tab${tab === key ? ' is-active' : ''}`}
                onClick={() => selectTab(key)}
              >
                <AppIcon name={meta.icon} size={16} />
                <span>{meta.label}</span>
              </button>
            );
          })}
          {activeGroup.key === 'method' && (
            <button
              type="button"
              className="owner-tab owner-tab-external"
              onClick={onOpenMethodology}
            >
              <AppIcon name="open_in_new" size={16} />
              <span>Открыть методику</span>
            </button>
          )}
        </nav>
      )}

      {tab === 'overview' && (
        <>
          <div className="owner-grid">
            <button
              type="button"
              className="owner-tile"
              onClick={() => selectTab('server')}
            >
              <span className="owner-tile-title">
                <AppIcon name="monitor_heart" size={18} /> Сервер
              </span>
              <b>{system ? `${memPct}% память` : 'нет данных'}</b>
              <small>
                {system
                  ? `диск ${diskPct}% · аптайм ${duration(system.uptimeSec)}`
                  : 'открой раздел и обнови'}
              </small>
            </button>
            <button
              type="button"
              className="owner-tile"
              onClick={() => selectTab('server')}
            >
              <span className="owner-tile-title">
                <AppIcon name="cloud" size={18} /> Облако
              </span>
              <b>{cloud?.configured ? rub(cloud.totalWithVat) : '—'}</b>
              <small>
                {cloud?.configured
                  ? monthLabel(cloud.periodStart)
                  : 'не подключено'}
              </small>
            </button>
            <button
              type="button"
              className="owner-tile"
              onClick={() => selectTab('ai')}
            >
              <span className="owner-tile-title">
                <AppIcon name="bolt" size={18} /> ИИ сегодня
              </span>
              <b>{usd(totalToday)}</b>
              <small>{totalCallsToday} запросов</small>
            </button>
            <button
              type="button"
              className="owner-tile"
              onClick={() => selectTab('people')}
            >
              <span className="owner-tile-title">
                <AppIcon name="group" size={18} /> Люди и данные
              </span>
              <b>{adminUsers.length} польз.</b>
              <small>{system ? `${system.counts.entries} записей` : 'нет данных'}</small>
            </button>
          </div>

          <OwnerDiskWidget
            system={system}
            busy={systemBusy}
            onRefresh={() => void loadSystem()}
          />

          <section className="account-card">
            <div className="account-subtitle">Что требует внимания</div>
            {attention.length === 0 ? (
              <div className="account-hint">
                Всё в порядке: сервер и облако без предупреждений.
              </div>
            ) : (
              <ul className="owner-attention">
                {attention.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>

          <section className="account-card">
            <div className="account-subtitle">Быстрые действия</div>
            <div className="owner-actions">
              <Button text onClick={() => selectTab('app')}>
                <AppIcon name="tune" size={17} />
                <span>Название и установка</span>
              </Button>
              <Button text onClick={onOpenMethodology}>
                <AppIcon name="menu_book" size={17} />
                <span>Методика</span>
              </Button>
              <Button text onClick={() => selectTab('sync')}>
                <AppIcon name="sync" size={17} />
                <span>Токен Prana-Bindu</span>
              </Button>
            </div>
          </section>
        </>
      )}

      {tab === 'app' && (
        <>
          <section className="account-card">
            <div className="account-card-head">
              <span className="account-title">
                <AppIcon name="badge" size={20} /> Название приложения
              </span>
            </div>
            <div className="account-subtitle">Показывать сейчас</div>
            <div className="account-row">
              <span className="account-label">Активная среда</span>
              <b>{env === 'production' ? 'Продакшен' : 'Разработка'}</b>
            </div>
            <div className="account-row">
              <span className="account-label">Текущее название</span>
              <b>{env === 'production' ? prodBrand : devBrand}</b>
            </div>
            <div className="account-subtitle">Логотип</div>
            <div className="owner-logo-row">
              <BrandLogo
                label={env === 'production' ? prodBrand : devBrand}
              />
              <div className="owner-logo-meta">
                <b>logo-smithrun.svg</b>
                <span>
                  Используется в шапке, на загрузке и в письмах
                  (email-logo.png). Название и логотип меняются отдельно.
                </span>
              </div>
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
            <div className="account-subtitle">Публичный адрес</div>
            <div className="account-hint">
              Домен, который попадёт в ссылки-приглашения и QR. Пусто —
              берётся адрес текущей страницы. Например,
              https://beg.run
            </div>
            <InputText
              value={publicAppUrl}
              onChange={(e) => setPublicAppUrl(e.target.value)}
              placeholder="https://…"
              aria-label="Публичный адрес приложения"
              inputMode="url"
              className="w-full"
            />
            <Button onClick={() => void saveSettings()}>
              <AppIcon name="save" size={18} />
              <span>Сохранить</span>
            </Button>
          </section>

          <Fold
            icon="videocam"
            title="Экран и установка"
            hint="Полный экран для записи видео и установка приложения (PWA)."
          >
            <FullscreenCard />
          </Fold>

          <Fold
            icon="key"
            title="Ранний доступ"
            hint="Свитчер раннего доступа на лендинге."
          >
            <TestAccessCard />
          </Fold>

          <Fold
            icon="assignment"
            title="Анкета участника"
            hint="Показ анкеты при первом входе и ответы тестировщиков."
          >
            <SurveyAdminCard />
          </Fold>

          <Fold
            icon="mark_email_unread"
            title="Недельная сводка"
            hint="Предпросмотр и тестовая отправка письма на ваш email."
          >
            <WeeklySummaryCard />
          </Fold>

          <TestingPeriodCard />

          <BillingReceiptsCard />

          <BillingRefundsCard />

          <AuthMethodsCard onChanged={onConfigChanged} />

          <ExperimentsCard
            onChanged={() => {
              onConfigChanged();
              void refreshCoachContour();
            }}
          />

          <section className="account-card">
            <div className="account-card-head">
              <span className="account-title">
                <AppIcon name="menu_book" size={20} /> Методика
              </span>
            </div>
            <div className="account-hint">
              Как считаются сводка, динамика, прогноз, готовность и план
              подготовки.
            </div>
            <Button text onClick={onOpenMethodology}>
              <AppIcon name="open_in_new" size={17} />
              <span>Открыть методику</span>
            </Button>
          </section>
        </>
      )}

      {tab === 'server' && (
        <>
          <section className="account-card">
            <div className="account-card-head">
              <span className="account-title">
                <AppIcon name="monitor_heart" size={20} /> Сервер
              </span>
              <Button
                size="small"
                text
                disabled={systemBusy}
                onClick={() => void loadSystem()}
              >
                <AppIcon name="refresh" size={17} />
                <span>{systemBusy ? 'Проверяем…' : 'Обновить'}</span>
              </Button>
            </div>

            {!system ? (
              <div className="account-hint">
                Нет данных о сервере — обнови или проверь API.
              </div>
            ) : (
              <>
                <div className="account-row">
                  <span className="account-label">Хост</span>
                  <b>{system.host}</b>
                </div>
                <div className="account-row">
                  <span className="account-label">Аптайм сервера</span>
                  <b>{duration(system.uptimeSec)}</b>
                </div>
                <div className="account-row">
                  <span className="account-label">Нагрузка (1 мин)</span>
                  <b>
                    {system.load1.toFixed(2).replace('.', ',')} из{' '}
                    {system.cpuCount} ядер
                  </b>
                </div>
                <div className="account-row">
                  <span className="account-label">Память</span>
                  <b className={memPct >= 85 ? 'account-warn' : undefined}>
                    {memPct}% · {gb(system.memTotalBytes - system.memFreeBytes)}{' '}
                    из {gb(system.memTotalBytes)} ГБ
                  </b>
                </div>
                <div className="account-row">
                  <span className="account-label">Диск</span>
                  <b className={diskPct >= 85 ? 'account-warn' : undefined}>
                    {diskPct}% ·{' '}
                    {gb(
                      system.diskUsedBytes ??
                        system.diskTotalBytes - system.diskFreeBytes
                    )}{' '}
                    из {gb(system.diskTotalBytes)} ГБ
                  </b>
                </div>
                <div className="account-row">
                  <span className="account-label">API</span>
                  <b>
                    {duration(system.api.uptimeSec)} ·{' '}
                    {mb(system.api.rssBytes)} МБ
                  </b>
                </div>
                <div className="account-row">
                  <span className="account-label">База</span>
                  <b>
                    {mb(system.db.sizeBytes)} МБ · {system.db.connections}{' '}
                    соед.
                  </b>
                </div>
                {system.routesWorker && (
                  <div className="account-row">
                    <span className="account-label">Routes worker</span>
                    <b
                      className={
                        system.routesWorker.ok ? undefined : 'account-warn'
                      }
                    >
                      {system.routesWorker.lastSeenAt
                        ? `${
                            system.routesWorker.ok ? 'онлайн' : 'нет связи'
                          } · ${system.routesWorker.ageSec ?? 0} с назад`
                        : 'нет данных'}
                    </b>
                  </div>
                )}
                {system.telegramGateway && (
                  <div className="account-row">
                    <span className="account-label">Telegram-шлюз</span>
                    <b
                      className={
                        system.telegramGateway.ok === false
                          ? 'account-warn'
                          : undefined
                      }
                    >
                      {!system.telegramGateway.configured
                        ? 'не настроен'
                        : system.telegramGateway.ok
                          ? `ок · ${system.telegramGateway.latencyMs ?? 0} мс${
                              system.telegramGateway.mode === 'gateway'
                                ? ' · шлюз'
                                : ' · напрямую'
                            }`
                          : `недоступен${
                              system.telegramGateway.error
                                ? ` · ${system.telegramGateway.error}`
                                : ''
                            }`}
                    </b>
                  </div>
                )}
                <div className="account-row">
                  <span className="account-label">Данные</span>
                  <b>
                    {system.counts.users} польз. · {system.counts.entries}{' '}
                    записей · {system.counts.aiCalls} запросов ИИ
                  </b>
                </div>
              </>
            )}
          </section>

          <section className="account-card">
            <div className="account-card-head">
              <span className="account-title">
                <AppIcon name="cloud" size={20} /> Расходы Cloud.ru
              </span>
              {cloud?.configured && (
                <Button
                  size="small"
                  text
                  disabled={cloudBusy}
                  onClick={() => void loadCloud()}
                >
                  <AppIcon name="refresh" size={17} />
                  <span>{cloudBusy ? 'Считаем…' : 'Обновить'}</span>
                </Button>
              )}
            </div>

            {!cloud ? (
              <div className="account-hint"><LogoSpinner />Загружаем расход…</div>
            ) : !cloud.configured ? (
              <div className="account-hint">
                Не подключено. Нужен ключ сервисного аккаунта Cloud.ru с ролью
                администратора проекта: добавь в <code>.env</code> на сервере{' '}
                <code>CLOUDRU_KEY_ID</code>, <code>CLOUDRU_SECRET</code>,{' '}
                <code>CLOUDRU_PROJECT_ID</code> (и{' '}
                <code>CLOUDRU_AGREEMENT_ID</code> для баланса) и перезапусти
                API.
              </div>
            ) : cloud.error ? (
              <div className="account-hint">{cloud.error}</div>
            ) : (
              <>
                <div className="account-row">
                  <span className="account-label">
                    {monthLabel(cloud.periodStart)}
                  </span>
                  <b>{rub(cloud.totalWithVat)}</b>
                </div>
                <div className="account-row">
                  <span className="account-label">Без НДС</span>
                  <b>{rub(cloud.total)}</b>
                </div>
                {cloud.balance != null && (
                  <div className="account-row">
                    <span className="account-label">Баланс договора</span>
                    <b
                      className={
                        cloud.agreementActive === false
                          ? 'account-warn'
                          : undefined
                      }
                    >
                      {rub(cloud.balance)}
                      {cloud.agreementActive === false ? ' · неактивен' : ''}
                    </b>
                  </div>
                )}
                {cloud.balance == null && cloud.balanceError && (
                  <div className="account-hint">{cloud.balanceError}</div>
                )}
                {cloud.byService && cloud.byService.length > 0 ? (
                  <div className="cloud-services">
                    {cloud.byService.map((item) => (
                      <div className="cloud-service-row" key={item.service}>
                        <span>{item.service}</span>
                        <b>{rub(item.costWithVat)}</b>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="account-hint">
                    Расхода за месяц пока нет.
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}

      {tab === 'alerts' && <ServiceAlertsPanel />}

      {tab === 'presentation' && <OwnerPresentationPanel />}

      {tab === 'about' && <AboutOwnerPanel onChanged={onConfigChanged} />}

      {tab === 'social' && <SocialDiscoveryPanel />}
      {tab === 'studio' && (
        <OwnerVideoStudioPanel onOpenVideos={() => selectTab('videos')} />
      )}
      {tab === 'yearstudio' && (
        <OwnerYearSlidesPanel onOpenVideos={() => selectTab('videos')} />
      )}
      {tab === 'videos' && <VideoRenderPanel />}

      {tab === 'form' && <FormV2Card />}
      {tab === 'scenario' && <PlanScenario />}
      {tab === 'calibration' && <CalibrationPanel />}
      {tab === 'versions' && <MethodologyVersionsPanel />}
      {tab === 'invites' && (
        <section className="account-card">
          <div className="account-card-head">
            <span className="account-title">
              <AppIcon name="qr_code_2" size={20} /> Приглашения
            </span>
            <span
              className={`invite-status${invitesOpen ? ' is-open' : ''}`}
            >
              {invitesOpen ? 'регистрация открыта' : 'только по приглашению'}
            </span>
          </div>
          <div className="account-hint">
            Пока регистрация закрыта, новый человек попадает в приложение
            только по ссылке-приглашению. Ссылку можно скопировать или
            показать QR-кодом.
          </div>
          <div className="account-actions">
            <Button
              size="small"
              text
              disabled={invitesBusy}
              onClick={() => void toggleRegistration()}
            >
              <AppIcon name={invitesOpen ? 'lock' : 'lock_open'} size={16} />
              <span>
                {invitesOpen ? 'Закрыть регистрацию' : 'Открыть для всех'}
              </span>
            </Button>
            <Button
              size="small"
              text
              disabled={invitesBusy}
              onClick={() => void loadInvites()}
            >
              <AppIcon name="refresh" size={16} />
              <span>Обновить</span>
            </Button>
          </div>

          <div className="account-subtitle" style={{ marginTop: '0.5rem' }}>
            Персональное приглашение
          </div>
          <div className="account-hint">
            Укажите логин и email — создадим одноразовую ссылку и QR на 14
            дней. При регистрации логин и email должны совпасть с указанными.
          </div>
          <div className="invite-form">
            <label className="invite-field">
              <span>Логин</span>
              <InputText
                value={personalLogin}
                onChange={(e) => setPersonalLogin(e.target.value)}
                placeholder="например, alex_runner"
                aria-label="Логин для приглашения"
                autoCapitalize="none"
              />
            </label>
            <label className="invite-field">
              <span>Email</span>
              <InputText
                value={personalEmail}
                onChange={(e) => setPersonalEmail(e.target.value)}
                placeholder="you@example.com"
                inputMode="email"
                aria-label="Email для приглашения"
              />
            </label>
            <Button
              disabled={invitesBusy}
              onClick={() => void issuePersonalInvite()}
            >
              <AppIcon name="person_add" size={17} />
              <span>
                {invitesBusy ? 'Создаём…' : 'Создать приглашение'}
              </span>
            </Button>
          </div>

          <div className="account-subtitle" style={{ marginTop: '0.75rem' }}>
            Обычное приглашение
          </div>
          <div className="invite-form">
            <label className="invite-field">
              <span>Использований</span>
              <InputText
                value={inviteMaxUses}
                onChange={(e) => setInviteMaxUses(e.target.value)}
                placeholder="пусто — без лимита"
                inputMode="numeric"
                aria-label="Сколько раз можно использовать"
              />
            </label>
            <label className="invite-field">
              <span>Действует, дней</span>
              <InputText
                value={inviteDays}
                onChange={(e) => setInviteDays(e.target.value)}
                placeholder="пусто — бессрочно"
                inputMode="numeric"
                aria-label="Срок действия в днях"
              />
            </label>
            <label className="invite-field">
              <span>Событие</span>
              <InputText
                value={inviteEvent}
                onChange={(e) => setInviteEvent(e.target.value)}
                placeholder="например, забег в парке"
                aria-label="Событие"
              />
            </label>
            <label className="invite-field">
              <span>Место</span>
              <InputText
                value={invitePlace}
                onChange={(e) => setInvitePlace(e.target.value)}
                placeholder="город или площадка"
                aria-label="Место"
              />
            </label>
            <Button
              disabled={invitesBusy}
              onClick={() => void issueInvite()}
            >
              <AppIcon name="add_link" size={17} />
              <span>{invitesBusy ? 'Выпускаем…' : 'Выпустить приглашение'}</span>
            </Button>
          </div>

          {createdInvite && (
            <div className="invite-created">
              <div className="invite-created-head">
                Приглашение готово — покажи ссылку или QR
              </div>
              {createdInvite.token ? (
                <>
                  <div className="sync-token">
                    <code>{inviteLink(createdInvite.token)}</code>
                    <Button
                      size="small"
                      text
                      onClick={() => {
                        void navigator.clipboard
                          .writeText(inviteLink(createdInvite.token ?? ''))
                          .then(() => setNotice('Ссылка скопирована'))
                          .catch(() => setError('Не удалось скопировать'));
                      }}
                    >
                      <AppIcon name="content_copy" size={16} />
                      <span>Скопировать</span>
                    </Button>
                  </div>
                  {inviteQr && (
                    <img
                      className="invite-qr"
                      src={inviteQr}
                      alt="QR-код приглашения"
                      width={180}
                      height={180}
                    />
                  )}
                </>
              ) : (
                <div className="invite-badge">
                  ссылка недоступна — выпусти новое приглашение
                </div>
              )}
            </div>
          )}

          <div className="invite-list">
            {invites.length === 0 && !invitesBusy && (
              <div className="account-hint">Приглашений пока нет.</div>
            )}
            {invites.map((invite) => (
              <div className="invite-row" key={invite.id}>
                <div className="invite-row-main">
                  <b>…{invite.hint}</b>
                  <span>
                    {invite.login || invite.email
                      ? [invite.login ? `@${invite.login}` : null, invite.email]
                          .filter(Boolean)
                          .join(' · ')
                      : [invite.eventName, invite.place]
                          .filter(Boolean)
                          .join(' · ') || 'без привязки'}
                  </span>
                  <span>
                    использовано {invite.usedCount}
                    {invite.maxUses == null
                      ? ' · без лимита'
                      : ` из ${invite.maxUses}`}
                    {invite.expiresAt
                      ? ` · до ${new Date(
                          invite.expiresAt
                        ).toLocaleDateString('ru-RU')}`
                      : ''}
                  </span>
                </div>
                <div className="invite-row-actions">
                  {invite.usable && invite.token && (
                    <Button
                      size="small"
                      text
                      disabled={invitesBusy}
                      onClick={() => {
                        setEmailInvite(invite);
                        setEmailTo('');
                        setEmailSent(false);
                      }}
                    >
                      <AppIcon name="mail" size={16} />
                      <span>Email</span>
                    </Button>
                  )}
                  {invite.token && (
                    <Button
                      size="small"
                      text
                      onClick={() => {
                        void navigator.clipboard
                          .writeText(inviteLink(invite.token ?? ''))
                          .then(() => setNotice('Ссылка скопирована'))
                          .catch(() => setError('Не удалось скопировать'));
                      }}
                    >
                      <AppIcon name="link" size={16} />
                      <span>Ссылка</span>
                    </Button>
                  )}
                  {invite.usable ? (
                    <Button
                      size="small"
                      severity="danger"
                      outlined
                      disabled={invitesBusy}
                      onClick={() => void revokeInvite(invite.id)}
                    >
                      <AppIcon name="link_off" size={16} />
                      <span>Отозвать</span>
                    </Button>
                  ) : (
                    <span className="invite-badge">
                      {invite.revokedAt ? 'отозвано' : 'не действует'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Dialog
            visible={!!emailInvite}
            onHide={() => {
              setEmailInvite(null);
              setEmailTo('');
              setEmailSent(false);
            }}
            header="Отправить приглашение"
            className="invite-email-dialog mobile-compact-dialog"
            style={{ width: '380px', maxWidth: '94vw' }}
            modal
          >
            {emailSent ? (
              <div className="account-hint">
                Письмо отправлено на {emailTo}. Ссылка внутри действует по
                правилам приглашения.
              </div>
            ) : (
              <div className="invite-email-form">
                <InputText
                  value={emailTo}
                  onChange={(event) => setEmailTo(event.target.value)}
                  placeholder="email получателя"
                  inputMode="email"
                  className="w-full"
                />
                <Button
                  disabled={emailBusy || !emailTo.trim()}
                  onClick={() => void sendInviteEmail()}
                >
                  <AppIcon name="send" size={16} />
                  <span>{emailBusy ? 'Отправляем…' : 'Отправить'}</span>
                </Button>
              </div>
            )}
          </Dialog>
        </section>
      )}

      {tab === 'waitlist' && <WaitlistPanel />}
      {tab === 'codes' && <ActivationCodesPanel />}
      {tab === 'funnel' && <FunnelAnalyticsPanel />}
      {tab === 'promotion' && <PromotionPanel />}
      {tab === 'coaches' && coachContourEnabled && <CoachContourPanel />}
      {tab === 'publish' && <PublicationsPanel />}
      {tab === 'calendar' && <CalendarPanel />}
      {tab === 'comments' && <CommentsPanel />}

      {tab === 'content' && <KnowledgeEditor />}
      {tab === 'races' && <RaceCatalogPanel />}

      {tab === 'people' && (
        <>
        <section className="account-card">
          <div className="account-card-head">
            <span className="account-title">
              <AppIcon name="group" size={20} /> Пользователи
            </span>
          </div>
          <div className="account-hint">
            Владелец в системе один: его роль заблокирована, второго назначить
            нельзя. Остальные роли меняются после подтверждения.
          </div>
          {adminUsers.length > 1 && (
            <div className="owner-search">
              <AppIcon name="search" size={17} />
              <InputText
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Поиск: имя, логин или email"
                aria-label="Поиск пользователей"
                className="w-full"
              />
            </div>
          )}
          {filteredUsers.map((user) => {
            const isOwner = user.role === 'owner';
            const options = isOwner
              ? [{ label: 'Владелец', value: 'owner' as Role }]
              : ROLE_OPTIONS.filter((option) => option.value !== 'owner');
            const label =
              user.display_name ?? user.username ?? user.email ?? user.id;
            const subLabel =
              user.subscription_plan === 'founder' &&
              user.subscription_status === 'active'
                ? 'Основатель'
                : user.subscription_plan === 'pro' &&
                    user.subscription_status === 'active'
                  ? `Про${
                      user.subscription_until
                        ? ` до ${fmtDay(user.subscription_until)}`
                        : ''
                    }${
                      user.subscription_source === 'tester'
                        ? ' · тест'
                        : user.subscription_source === 'gift'
                          ? ' · подарок'
                          : user.subscription_source === 'trial'
                            ? ' · триал'
                            : ''
                    }`
                  : null;
            const meta = [
              user.email && user.email !== label ? user.email : null,
              user.username &&
              user.username !== label &&
              `@${user.username}` !== label
                ? `@${user.username}`
                : null,
              user.created_at ? `с ${fmtDay(user.created_at)}` : null,
              user.last_login_at
                ? `вход ${fmtDay(user.last_login_at)}`
                : 'ещё не входил',
              subLabel,
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <div key={user.id} className="owner-user-row">
                <div className="owner-user-main">
                  <span className="owner-user-avatar" aria-hidden="true">
                    {initials(label)}
                  </span>
                  <div className="owner-user-text">
                    <span className="owner-user-name">{label}</span>
                    {meta && <span className="owner-user-meta">{meta}</span>}
                  </div>
                </div>
                <div className="owner-user-actions">
                  <Button
                    size="small"
                    text
                    disabled={isOwner || grantBusyId === user.id}
                    onClick={() => {
                      setGrantBusyId(user.id);
                      setError(null);
                      setNotice(null);
                      void api
                        .adminGrantUserPro(user.id, 30)
                        .then((res) => {
                          setNotice(
                            `${label}: Про продлён/выдан${
                              res.endsAt ? ` до ${fmtDay(res.endsAt)}` : ''
                            }.`
                          );
                          return loadAdmin();
                        })
                        .catch(() => setError('Не удалось выдать/продлить Про'))
                        .finally(() => setGrantBusyId(null));
                    }}
                  >
                    <AppIcon name="workspace_premium" size={16} />
                    <span>
                      {grantBusyId === user.id ? 'Выдаём…' : '+30 дней Про'}
                    </span>
                  </Button>
                  <Dropdown
                    value={user.role}
                    options={options}
                    disabled={isOwner}
                    onChange={(e) => {
                      const role = e.value as Role;
                      if (role === user.role) return;
                      setRoleTarget({ user, role });
                    }}
                    className="account-role"
                  />
                </div>
              </div>
            );
          })}
          {filteredUsers.length === 0 && (
            <div className="account-hint">Никого не найдено по запросу.</div>
          )}

          {adminUsers.length > 1 && (
            <div className="owner-transfer">
              <div className="account-subtitle">Передача владения</div>
              <div className="account-hint">
                Владелец станет администратором, выбранный пользователь —
                владельцем. Для подтверждения нужен ваш пароль.
              </div>
              <Button
                severity="danger"
                outlined
                onClick={() => {
                  setTransferUser(null);
                  setTransferPassword('');
                  setTransferError(null);
                  setTransferOpen(true);
                }}
              >
                <AppIcon name="swap_horiz" size={17} />
                <span>Передать владение</span>
              </Button>
            </div>
          )}
        </section>
        <section className="account-card">
          <div className="account-card-head">
            <span className="account-title">
              <AppIcon name="qr_code_2" size={20} /> Реферальные коды
            </span>
          </div>
          <div className="account-hint">
            Персональные коды из отчёта и дневника. Человек регистрируется по
            ссылке или коду и привязывается к автору.
          </div>
          {referrals && (
            <>
              <div className="account-row">
                <span className="account-label">Пользователей всего</span>
                <b>{referrals.totals.users}</b>
              </div>
              <div className="account-row">
                <span className="account-label">
                  Пришло по реферальным кодам
                </span>
                <b>{referrals.totals.referred}</b>
              </div>
              <div className="account-row">
                <span className="account-label">
                  Приглашено по кодам всего
                </span>
                <b>{referrals.totals.invited}</b>
              </div>
            </>
          )}
          <div className="account-actions">
            <Button
              size="small"
              text
              disabled={referralsBusy}
              onClick={() => void loadReferrals()}
            >
              <AppIcon name="refresh" size={16} />
              <span>{referralsBusy ? 'Обновляем…' : 'Обновить'}</span>
            </Button>
          </div>
          {referralsError && (
            <div className="account-error">{referralsError}</div>
          )}
          {referrals &&
            (() => {
              const rows = referrals.items.filter(
                (item) => item.referral || item.referredBy
              );
              if (rows.length === 0) {
                return (
                  <div className="account-hint">
                    Пока никто не получил реферальный код.
                  </div>
                );
              }
              return (
                <div className="invite-list">
                  {rows.map((item) => {
                    const ref = item.referral;
                    const label =
                      item.displayName ??
                      item.username ??
                      item.email ??
                      item.id;
                    const expired =
                      ref?.expiresAt != null &&
                      new Date(ref.expiresAt).getTime() <= Date.now();
                    return (
                      <div className="invite-row" key={item.id}>
                        <div className="invite-row-main">
                          <b>{label}</b>
                          <span>
                            {[
                              item.username ? `@${item.username}` : null,
                              item.email,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                          {ref && (
                            <span>
                              код: <b>{ref.code ?? `…${ref.hint}`}</b> ·
                              использовано {ref.usedCount}
                              {ref.maxUses == null
                                ? ' (без лимита)'
                                : ` из ${ref.maxUses}`}{' '}
                              · приглашено {ref.invitedCount}
                              {!ref.usable
                                ? ref.revokedAt
                                  ? ' · отозван'
                                  : expired
                                    ? ' · истёк'
                                    : ' · не действует'
                                : ''}
                            </span>
                          )}
                          {item.referredBy && (
                            <span>
                              пришёл по коду:{' '}
                              {item.referredBy.displayName ??
                                item.referredBy.username ??
                                item.referredBy.email ??
                                '—'}
                            </span>
                          )}
                        </div>
                        <div className="invite-row-actions">
                          {ref?.code && (
                            <Button
                              size="small"
                              text
                              onClick={() => {
                                const link = `${appBase}/#/register?invite=${encodeURIComponent(
                                  ref.code ?? ''
                                )}`;
                                void navigator.clipboard
                                  .writeText(link)
                                  .then(() =>
                                    setNotice('Ссылка скопирована')
                                  )
                                  .catch(() =>
                                    setError('Не удалось скопировать')
                                  );
                              }}
                            >
                              <AppIcon name="link" size={16} />
                              <span>Ссылка</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
        </section>
        </>
      )}

      {tab === 'ai' && (
        <section className="account-card">
          <div className="account-card-head">
            <span className="account-title">
              <AppIcon name="bolt" size={20} /> Токены ИИ
            </span>
            <span className="account-hint">сегодня {usd(totalToday)}</span>
          </div>

          {busyUsers.length === 0 ? (
            <div className="account-hint">Пока нет запросов к ИИ.</div>
          ) : (
            <div className="ai-usage-list">
              {busyUsers.map((row) => (
                <details className="ai-user" key={row.id}>
                  <summary className="ai-user-head">
                    <span className="ai-user-name">{row.name ?? row.id}</span>
                    <span className="ai-user-sum">
                      {tokens(row.tokensTotal)} ток. · {usd(row.costTotal)}
                    </span>
                    <AppIcon
                      name="expand_more"
                      size={18}
                      className="prep-chevron"
                    />
                  </summary>
                  <div className="ai-user-body">
                    {periods(row).map((period) => (
                      <div className="ai-period-row" key={period.label}>
                        <span>{period.label}</span>
                        <span>{tokens(period.tokens)} ток.</span>
                        <span>{period.calls} запр.</span>
                        <b>{usd(period.cost)}</b>
                      </div>
                    ))}
                  </div>
                </details>
              ))}
              <div className="ai-grand-total">
                <span>Итого за всё время</span>
                <b>
                  {tokens(totalTokens)} ток. · {usd(totalCost)}
                </b>
              </div>
              <div className="account-hint">
                Оценка по ценам deepseek-flash: вход — по цене промаха кэша,
                пиковые часы DeepSeek учтены по времени запроса.
              </div>
            </div>
          )}
        </section>
      )}

      <Dialog
        visible={transferOpen}
        onHide={() => setTransferOpen(false)}
        header="Передать владение"
        style={{ width: '480px', maxWidth: '96vw' }}
        modal
        footer={
          <div className="account-actions">
            <Button
              text
              disabled={transferBusy}
              onClick={() => setTransferOpen(false)}
            >
              Отмена
            </Button>
            <Button
              severity="danger"
              disabled={transferBusy || !transferUser || !transferPassword}
              onClick={() => void transferOwner()}
            >
              {transferBusy ? 'Передаём…' : 'Передать владение'}
            </Button>
          </div>
        }
      >
        <div className="account-hint">
          Вы перестанете быть владельцем и станете администратором. Новый
          владелец получит полный доступ к кабинету.
        </div>
        <Dropdown
          value={transferUser}
          options={transferOptions}
          onChange={(e) => setTransferUser(e.value)}
          placeholder="Кому передать"
          className="w-full"
        />
        <Password
          value={transferPassword}
          onChange={(e) => setTransferPassword(e.target.value)}
          placeholder="Ваш пароль для подтверждения"
          feedback={false}
          toggleMask
          className="w-full"
          inputClassName="w-full"
        />
        {transferError && (
          <div className="timeline-error" style={{ fontSize: '0.78rem' }}>
            {transferError}
          </div>
        )}
      </Dialog>

      <Dialog
        visible={roleTarget != null}
        onHide={() => setRoleTarget(null)}
        header="Смена роли"
        style={{ width: '440px', maxWidth: '96vw' }}
        modal
        footer={
          <div className="account-actions">
            <Button
              text
              disabled={roleBusy}
              onClick={() => setRoleTarget(null)}
            >
              Отмена
            </Button>
            <Button disabled={roleBusy} onClick={() => void applyRole()}>
              {roleBusy ? 'Меняем…' : 'Изменить роль'}
            </Button>
          </div>
        }
      >
        {roleTarget && (
          <div className="account-hint">
            Пользователь:{' '}
            <b>
              {roleTarget.user.display_name ??
                roleTarget.user.username ??
                roleTarget.user.email ??
                roleTarget.user.id}
            </b>
            <br />
            Роль: <b>{ROLE_LABELS[roleTarget.user.role]}</b> →{' '}
            <b>{ROLE_LABELS[roleTarget.role]}</b>
          </div>
        )}
      </Dialog>

      {tab === 'sync' && (
        <>
          <section className="account-card">
            <div className="account-card-head">
              <span className="account-title">
                <AppIcon name="sync" size={20} /> Prana-Bindu
              </span>
            </div>
            <div className="account-hint">
              Токен для синхронизации: Prana-Bindu забирает прошедшие забеги,
              оценки и заметки из «СмитРан». Токен показывается один
              раз.
            </div>
            {syncToken && (
              <div className="sync-token">
                <code>{syncToken}</code>
                <Button
                  size="small"
                  text
                  onClick={() => void navigator.clipboard.writeText(syncToken)}
                >
                  <AppIcon name="content_copy" size={16} />
                  <span>Копировать</span>
                </Button>
              </div>
            )}
            <div className="account-actions">
              <Button disabled={syncBusy} onClick={() => void createSyncToken()}>
                <AppIcon name="key" size={17} />
                <span>{syncBusy ? 'Создаём…' : 'Создать токен'}</span>
              </Button>
              <Button
                severity="danger"
                outlined
                disabled={syncBusy}
                onClick={() => void revokeSyncToken()}
              >
                <AppIcon name="link_off" size={17} />
                <span>Отозвать все</span>
              </Button>
            </div>
          </section>
          <div className="account-subtitle owner-subtitle">
            Прямое подключение провайдеров
          </div>
          <GarminAccessCard users={adminUsers} />
          <GarminAccessCard provider="coros" users={adminUsers} />
          <GarminAccessCard provider="polar" users={adminUsers} />
          <GarminAccessCard provider="suunto" users={adminUsers} />
        </>
      )}
    </>
  );
}