// src/pages/AccountPage.tsx

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { Dialog } from 'primereact/dialog';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';
import { Password } from 'primereact/password';
import {
  BlobReader,
  BlobWriter,
  Uint8ArrayReader,
  Uint8ArrayWriter,
  ZipReader,
  ZipWriter,
  type FileEntry,
} from '@zip.js/zip.js';

import {
  api,
  ApiError,
  type AthleteProfile,
  type Device,
  type Identity,
  type Role,
  type User,
  type FormSummary,
  type StravaImportJob,
  type ProviderSyncLogItem,
} from '../api';
import AppIcon from '../components/AppIcon';
import AppUsageCard from '../components/AppUsageCard';
import InviteFriendCard from '../components/InviteFriendCard';
import PublicProfileCard from '../components/PublicProfileCard';
import LocalSubscriptionCard from '../components/LocalSubscriptionCard';
import ActivationCodeCard from '../components/ActivationCodeCard';
import TelegramFunnelCard from '../components/TelegramFunnelCard';
import MaxFunnelCard from '../components/MaxFunnelCard';
import ApiAccessCard from '../components/ApiAccessCard';
import ShoesCard from '../components/ShoesCard';
import BrandHome from '../components/BrandHome';
import DateField from '../components/DateField';
import SlideToConfirm from '../components/SlideToConfirm';
import { learnPath, withBase } from '../lib/router';
import { isVkMiniApp } from '../lib/miniApp';
import { fmtTarget, todayIso } from '../lib/format';
import {
  fetchAuthProviders,
  type AuthProviderInfo,
} from '../lib/authProviders';

interface Props {
  user: User;
  onBack: () => void;
  onOpenOwner: () => void;
  onLogout: () => void | Promise<void>;
  onHome: () => void;
  onOpenPrepare: () => void;
  onOpenTraining: () => void;
  onOpenYear: () => void;
  proPlansEnabled?: boolean;
  telegramBonusEnabled?: boolean;
  /** Открыть раздел «Устройства» при переходе из «Данных для прогноза». */
  focusImport?: boolean;
  /** Сообщение после возврата с OAuth-привязки. */
  initialNotice?: string | null;
}

const ZEPP = 'zepp-direct';
const ICU = 'intervals-icu';
const GARMIN = 'garmin';
const COROS = 'coros';
const POLAR = 'polar';
const SUUNTO = 'suunto';

const ROLE_LABELS: Record<Role, string> = {
  owner: 'Владелец',
  admin: 'Администратор',
  user: 'Пользователь',
};


const SOCIALS = [
  { provider: 'yandex', label: 'Яндекс ID', icon: 'login' },
  { provider: 'telegram', label: 'Telegram', icon: 'send' },
  { provider: 'vk', label: 'VK', icon: 'groups' },
  { provider: 'max', label: 'MAX', icon: 'chat' },
];

function ageFromBirthDate(value: string | null): number | null {
  if (!value) return null;
  const birth = new Date(`${value}T12:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const month = now.getMonth() - birth.getMonth();
  if (month < 0 || (month === 0 && now.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 120 ? age : null;
}

const COROS_REGION_LABELS: Record<string, string> = {
  eu: 'Европа',
  us: 'США',
  cn: 'Китай',
};

function corosErrorText(code: string): string {
  const map: Record<string, string> = {
    coros_not_available: 'Подключение COROS пока недоступно для вашего аккаунта.',
    coros_oauth_failed: 'Не удалось подключить COROS. Попробуйте ещё раз.',
    coros_reauth_required: 'Доступ COROS истёк — переподключите аккаунт.',
    coros_rate_limited: 'COROS временно ограничил запросы. Попробуйте позже.',
    coros_unreachable: 'COROS не отвечает. Попробуйте позже.',
    coros_mcp_error: 'COROS вернул ошибку при обмене данными.',
    coros_fallback_disabled: 'Запасной вход COROS сейчас выключен.',
    coros_fallback_mfa_unsupported: 'COROS требует подтверждение входа — используйте OAuth-подключение.',
  };
  return map[code] ?? 'Не удалось подключить COROS.';
}

function providerErrorText(provider: string, code: string): string {
  const label = provider === 'polar' ? 'Polar' : provider === 'suunto' ? 'Suunto' : provider;
  const map: Record<string, string> = {
    [`${provider}_not_available`]: `Подключение ${label} пока недоступно для вашего аккаунта.`,
    [`${provider}_not_configured`]: `Подключение ${label} не настроено на сервере (нужны ключи ${provider.toUpperCase()} в .env).`,
    [`${provider}_reauth_required`]: `Доступ ${label} истёк — переподключите аккаунт.`,
    [`${provider}_rate_limited`]: `${label} временно ограничил запросы. Попробуйте позже.`,
    [`${provider}_unreachable`]: `${label} не отвечает. Попробуйте позже.`,
    [`${provider}_oauth_failed`]: `Не удалось подключить ${label}. Попробуйте ещё раз.`,
  };
  return map[code] ?? `Не удалось подключить ${label}.`;
}

export default function AccountPage({
  user,
  onBack,
  onOpenOwner,
  onLogout,
  onHome,
  onOpenPrepare,
  onOpenTraining,
  onOpenYear,
  proPlansEnabled = false,
  telegramBonusEnabled = true,
  focusImport = false,
  initialNotice = null,
}: Props) {
  const isOwner = user.role === 'owner';

  const [devices, setDevices] = useState<Device[]>([]);
  const [identities, setIdentities] = useState<Identity[]>([]);
  const [authProviders, setAuthProviders] = useState<AuthProviderInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(initialNotice);

  // Zepp
  const [formOpen, setFormOpen] = useState(false);

  // Вход в Zepp по email/паролю (основной способ для всех).
  const [zeppLoginOpen, setZeppLoginOpen] = useState(false);
  const [zeppEmail, setZeppEmail] = useState('');
  const [zeppPassword, setZeppPassword] = useState('');
  const [zeppBusy, setZeppBusy] = useState(false);
  const [zeppError, setZeppError] = useState<string | null>(null);
  const [token, setToken] = useState('');
  const [label, setLabel] = useState('Zepp');
  const [zeppUserId, setZeppUserId] = useState('');
  const [busy, setBusy] = useState(false);

  // Intervals.icu
  const [icuOpen, setIcuOpen] = useState(false);
  const [icuKey, setIcuKey] = useState('');
  const [icuAthlete, setIcuAthlete] = useState('');
  const [icuBusy, setIcuBusy] = useState(false);
  const [icuError, setIcuError] = useState<string | null>(null);
  const [icuNotice, setIcuNotice] = useState<string | null>(null);

  // Garmin Connect по email/паролю (только для открытых владельцем).
  const [garminAvailable, setGarminAvailable] = useState(false);
  const [garminOpen, setGarminOpen] = useState(false);
  const [garminEmail, setGarminEmail] = useState('');
  const [garminPassword, setGarminPassword] = useState('');
  const [garminCode, setGarminCode] = useState('');
  const [garminMfaMethod, setGarminMfaMethod] = useState<string | null>(null);
  const [garminBusy, setGarminBusy] = useState(false);
  const [garminError, setGarminError] = useState<string | null>(null);
  const [garminNotice, setGarminNotice] = useState<string | null>(null);
  // COROS: официальный OAuth 2.0 через COROS MCP (только для открытых).
  const [corosAvailable, setCorosAvailable] = useState(false);
  const [corosRegion, setCorosRegion] = useState<'eu' | 'us' | 'cn'>('eu');
  const [corosBusy, setCorosBusy] = useState(false);
  const [corosError, setCorosError] = useState<string | null>(null);
  // Polar AccessLink и Suunto API (официальный OAuth, только открытым).
  const [polarAvailable, setPolarAvailable] = useState(false);
  const [polarConfigured, setPolarConfigured] = useState(false);
  const [polarBusy, setPolarBusy] = useState(false);
  const [polarError, setPolarError] = useState<string | null>(null);
  const [suuntoAvailable, setSuuntoAvailable] = useState(false);
  const [suuntoConfigured, setSuuntoConfigured] = useState(false);
  const [suuntoBusy, setSuuntoBusy] = useState(false);
  const [suuntoError, setSuuntoError] = useState<string | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<FormSummary | null>(null);
  const [importDialog, setImportDialog] = useState(false);
  const [importResult, setImportResult] = useState<{
    distanceKm: number;
    durationSec: number;
    date: string;
  } | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [stravaBusy, setStravaBusy] = useState(false);
  const [stravaPhase, setStravaPhase] = useState<string | null>(null);
  const [stravaError, setStravaError] = useState<string | null>(null);
  const [syncHistory, setSyncHistory] = useState<ProviderSyncLogItem[]>([]);
  const [stravaJob, setStravaJob] = useState<StravaImportJob | null>(null);
  const stravaInputRef = useRef<HTMLInputElement | null>(null);

  // Пароль
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPass2, setNewPass2] = useState('');
  const [passBusy, setPassBusy] = useState(false);

  const [loggingOut, setLoggingOut] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [profile, setProfile] = useState<AthleteProfile>({
    sex: null,
    age: null,
    birthDate: null,
    weightKg: null,
    maxHr: null,
    restingHr: null,
    lthr: null,
    hrZones: null,
    medicalAck: {
      version: '',
      ackVersion: null,
      ackAt: null,
      acknowledged: false,
    },
  });
  const [profileBusy, setProfileBusy] = useState(false);
  const [zoneDrafts, setZoneDrafts] = useState<Array<number | null>>(() =>
    Array(7).fill(null)
  );

  const zepp = devices.find((d) => d.provider === ZEPP) ?? null;
  const icu = devices.find((d) => d.provider === ICU) ?? null;
  const garmin = devices.find((d) => d.provider === GARMIN) ?? null;
  const coros = devices.find((d) => d.provider === COROS) ?? null;
  const polar = devices.find((d) => d.provider === POLAR) ?? null;
  const suunto = devices.find((d) => d.provider === SUUNTO) ?? null;

  const load = useCallback(async () => {
    setError(null);
    const [acc, ids, prof, syncLog] = await Promise.allSettled([
      api.account(),
      api.identities(),
      api.profile(),
      api.trainingSyncHistory(),
    ]);
    if (acc.status === 'fulfilled') {
      setDevices(acc.value.devices);
      setGarminAvailable(acc.value.garminAvailable === true);
      setCorosAvailable(acc.value.corosAvailable === true);
      setPolarAvailable(acc.value.polarAvailable === true);
      setPolarConfigured(acc.value.polarConfigured === true);
      setSuuntoAvailable(acc.value.suuntoAvailable === true);
      setSuuntoConfigured(acc.value.suuntoConfigured === true);
    }
    if (ids.status === 'fulfilled') setIdentities(ids.value.items);
    if (prof.status === 'fulfilled') {
      setProfile(prof.value.profile);
      setZoneDrafts(
        Array.from({ length: 7 }, (_, i) => prof.value.profile.hrZones?.[i] ?? null)
      );
    }
    if (syncLog.status === 'fulfilled') {
      setSyncHistory(syncLog.value.items);
    }
    if (
      acc.status === 'rejected' &&
      ids.status === 'rejected' &&
      prof.status === 'rejected'
    ) {
      setError('Не удалось загрузить аккаунт');
    }
  }, []);

  // Данные аккаунта (устройства, соцсети, профиль) нужны сразу при открытии.
  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let alive = true;
    void fetchAuthProviders().then((items) => {
      if (alive) setAuthProviders(items);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (initialNotice) {
      setNotice(initialNotice);
      setError(null);
    }
  }, [initialNotice]);

  // Переход из «Данных для прогноза»: сразу раскрываем «Устройства».
  useEffect(() => {
    if (!focusImport) return;
    const timer = window.setTimeout(() => {
      const fold = document.querySelector<HTMLDetailsElement>(
        'details.account-fold[data-fold="devices"]'
      );
      if (fold) {
        fold.open = true;
        fold.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [focusImport]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pairs: Array<[string, string, string]> = [
      ['coros', 'COROS', ''],
      ['polar', 'Polar', 'polar'],
      ['suunto', 'Suunto', 'suunto'],
    ];
    let changed = false;
    for (const [key, label, errorPrefix] of pairs) {
      const result = params.get(key);
      const errorCode = params.get(errorPrefix ? `${errorPrefix}_error` : `${key}_error`);
      if (result === 'connected') {
        setNotice(`${label} подключён — тренировки синхронизируются в фоне`);
        changed = true;
      } else if (errorCode) {
        setError(
          key === 'coros'
            ? corosErrorText(errorCode)
            : providerErrorText(key, errorCode)
        );
        changed = true;
      }
      if (result || errorCode) {
        params.delete(key);
        params.delete(errorPrefix ? `${errorPrefix}_error` : `${key}_error`);
      }
    }
    if (changed) {
      const qs = params.toString();
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openForm = () => {
    setToken('');
    setLabel(zepp?.label ?? 'Zepp');
    setFormOpen(true);
  };

  const loginZepp = async () => {
    if (!zeppEmail.trim() || !zeppPassword) return;
    setZeppBusy(true);
    setZeppError(null);
    try {
      await api.zeppLogin(zeppEmail.trim(), zeppPassword);
      setZeppPassword('');
      setZeppLoginOpen(false);
      await load();
      setNotice('Zepp подключён');
    } catch (err) {
      const payload = (err as { payload?: { message?: string } }).payload;
      setZeppError(payload?.message ?? 'Не удалось войти в Zepp');
    } finally {
      setZeppBusy(false);
    }
  };

  const saveDevice = async () => {
    if (token.trim().length < 8) {
      setError('Токен слишком короткий');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.linkDevice(ZEPP, token.trim(), label.trim() || undefined, {
        userId: zeppUserId.trim() || null,
      });
      setFormOpen(false);
      setToken('');
      await load();
      setNotice('Токен Zepp сохранён');
    } catch {
      setError('Не удалось сохранить токен');
    } finally {
      setBusy(false);
    }
  };

  const unlinkDevice = async () => {
    if (!window.confirm('Отвязать Zepp?')) return;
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

  const connectIntervals = async () => {
    if (icuKey.trim().length < 8) {
      setIcuError('Ключ слишком короткий');
      return;
    }
    setIcuBusy(true);
    setIcuError(null);
    setIcuNotice(null);
    try {
      const res = await api.intervalsConnect(
        icuKey.trim(),
        icuAthlete.trim()
      );
      const athlete =
        typeof res.device.meta?.athleteName === 'string'
          ? res.device.meta.athleteName
          : null;
      setIcuKey('');
      setIcuOpen(false);
      await load();
      setIcuNotice(
        athlete ? `Intervals.icu подключён: ${athlete}` : 'Intervals.icu подключён'
      );
    } catch (err) {
      const payload = (
        err as {
          message?: string;
          payload?: {
            error?: string;
            keyAthleteId?: string | null;
            keyAthleteName?: string | null;
          };
        }
      ).payload;
      const code = payload?.error ?? (err as { message?: string }).message ?? '';
      if (code === 'athlete_mismatch') {
        const who = payload?.keyAthleteName
          ? `${payload.keyAthleteId} (${payload.keyAthleteName})`
          : payload?.keyAthleteId;
        setIcuError(
          `Ключ принадлежит атлету ${who}. Оставьте athlete id пустым или укажите его.`
        );
        return;
      }
      const map: Record<string, string> = {
        invalid_api_key: 'Ключ не подошёл. Проверьте его в Intervals.',
        no_athlete_access: 'Нет доступа к этому athlete id. Оставьте поле пустым.',
        rate_limited: 'Слишком много запросов, попробуйте позже.',
        intervals_unreachable: 'Intervals.icu не отвечает. Попробуйте позже.',
        bad_api_key: 'Ключ слишком короткий или содержит запрещённые символы.',
        bad_athlete_id: 'Athlete id — вида i123456 или 123456.',
      };
      setIcuError(map[code] ?? 'Не удалось подключить Intervals.icu');
    } finally {
      setIcuBusy(false);
    }
  };

  const importFile = async (file: File) => {
    setImportBusy(true);
    setImportNotice(null);
    setImportError(null);
    setImportSummary(null);
    try {
      if (file.size > 6 * 1024 * 1024) {
        setImportError('Файл больше 6 МБ.');
        return;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('read_failed'));
        reader.readAsDataURL(file);
      });
      const contentBase64 = dataUrl.split(',')[1] ?? '';
      const res = await api.importRunFile({
        filename: file.name,
        contentBase64,
      });
      if (res.skipped) {
        setImportNotice(
          res.reason === 'duplicate'
            ? 'Такая пробежка уже есть в дневнике.'
            : 'Этот файл уже импортирован.'
        );
      } else {
        setImportNotice(
          res.run
            ? `Импортировано: ${res.run.distanceKm} км, ${Math.round(
                res.run.durationSec / 60
              )} мин.`
            : 'Файл импортирован.'
        );
        setImportResult(
          res.run
            ? {
                distanceKm: res.run.distanceKm,
                durationSec: res.run.durationSec,
                date: res.run.date,
              }
            : null
        );
        const summary = await api.trainingFormSummary().catch(() => null);
        if (summary) {
          setImportSummary(summary);
          setImportDialog(true);
        }
      }
    } catch (err) {
      const code = (err as { code?: string }).code;
      setImportError(
        code === 'parse_failed'
          ? 'Не удалось разобрать файл. Проверьте, что это FIT, GPX или TCX.'
          : 'Не удалось импортировать файл.'
      );
    } finally {
      setImportBusy(false);
    }
  };

  const importStravaArchive = async (file: File) => {
    if (stravaBusy) return;
    setStravaBusy(true);
    setStravaError(null);
    setStravaJob(null);
    setStravaPhase('Открываем архив Strava…');
    try {
      const reader = new ZipReader(new BlobReader(file));
      const entries = await reader.getEntries();
      const wanted = entries.filter((entry): entry is FileEntry => {
        if (entry.directory) return false;
        const name = entry.filename.replace(/\\/g, '/');
        return (
          /(^|\/)activities\.csv$/i.test(name) ||
          /(^|\/)activities\/[^/]+\.(fit|gpx|tcx)(\.gz)?$/i.test(name)
        );
      });
      const activityCount = wanted.filter(
        (entry) => !/(^|\/)activities\.csv$/i.test(entry.filename)
      ).length;
      if (activityCount === 0) {
        await reader.close();
        throw new Error(
          'В архиве не найдено activities/*.fit|gpx|tcx — это точно экспорт Strava?'
        );
      }
      setStravaPhase(
        `Найдено ${activityCount} файлов тренировок, готовим slim-архив…`
      );
      const writer = new ZipWriter(new BlobWriter('application/zip'));
      let done = 0;
      for (const entry of wanted) {
        const data = await entry.getData(new Uint8ArrayWriter());
        await writer.add(entry.filename, new Uint8ArrayReader(data), {
          level: 0,
        });
        done += 1;
        if (done % 20 === 0 || done === wanted.length) {
          setStravaPhase(`Готовим slim-архив: ${done} / ${wanted.length}`);
        }
      }
      const slim = await writer.close();
      await reader.close();
      const originalMb = Math.max(1, Math.round(file.size / 1048576));
      const slimMb = Math.max(1, Math.round(slim.size / 1048576));
      setStravaPhase(
        `Загружаем slim-архив: ${slimMb} МБ вместо ${originalMb} МБ…`
      );
      const started = await api.importStravaArchive(slim, (percent) => {
        setStravaPhase(`Загрузка архива: ${percent}%`);
      });
      const poll = async (): Promise<void> => {
        const latest = await api.stravaImportStatus(started.job.id);
        setStravaJob(latest.job);
        if (latest.job.status === 'failed') {
          throw new Error(latest.job.message || 'Импорт не удался');
        }
        setStravaPhase(
          `Обработано ${latest.job.processed} из ${latest.job.total}: ` +
            `импортировано ${latest.job.imported}` +
            ` (GPS ${latest.job.importedWithGps}, пульс ${latest.job.importedWithHr})` +
            `, дублей ${latest.job.duplicates}` +
            (latest.job.racesLinked
              ? `, привязано к стартам: ${latest.job.racesLinked}`
              : '') +
            (latest.job.skippedNotRun
              ? `, пропущено не-бег: ${latest.job.skippedNotRun}`
              : '') +
            (latest.job.skippedByPlan
              ? `, вне бесплатного периода: ${latest.job.skippedByPlan}`
              : '') +
            (latest.job.errorsCount
              ? `, ошибок: ${latest.job.errorsCount}`
              : '')
        );
        if (latest.job.status === 'done') return;
        await new Promise((resolve) => setTimeout(resolve, 900));
        return poll();
      };
      await poll();
      await load().catch(() => undefined);
    } catch (err) {
      setStravaError(
        err instanceof Error ? err.message : 'Не удалось импортировать архив'
      );
    } finally {
      setStravaBusy(false);
      setStravaPhase(null);
    }
  };

  const unlinkIntervals = async () => {
    if (!window.confirm('Отвязать Intervals.icu?')) return;
    setIcuBusy(true);
    setIcuError(null);
    setIcuNotice(null);
    try {
      await api.unlinkDevice(ICU);
      await load();
      setIcuNotice('Intervals.icu отвязан');
    } catch {
      setIcuError('Не удалось отвязать Intervals.icu');
    } finally {
      setIcuBusy(false);
    }
  };

  const garminErrorMessage = (err: unknown): string => {
    const raw = err as {
      message?: string;
      payload?: { error?: string };
    };
    const code = raw.payload?.error ?? raw.message ?? '';
    const map: Record<string, string> = {
      garmin_not_available: 'Garmin-подключение пока недоступно для вашего аккаунта.',
      garmin_login_failed:
        'Не удалось войти в Garmin Connect. Проверьте email и пароль.',
      garmin_mfa_invalid: 'Неверный код подтверждения.',
      garmin_mfa_expired: 'Время на код истекло — попробуйте подключить заново.',
      garmin_rate_limited:
        'Garmin временно ограничил вход. Попробуйте немного позже.',
      garmin_unreachable: 'Garmin Connect не отвечает. Попробуйте позже.',
      email_and_password_required: 'Укажите email и пароль Garmin Connect.',
      code_required: 'Введите код подтверждения.',
    };
    return map[code] ?? 'Не удалось подключить Garmin Connect.';
  };

  const openGarmin = () => {
    setGarminError(null);
    setGarminCode('');
    setGarminMfaMethod(null);
    if (garmin && typeof garmin.meta?.email === 'string') {
      setGarminEmail(garmin.meta.email);
    }
    setGarminOpen(true);
  };

  const closeGarmin = () => {
    setGarminOpen(false);
    setGarminPassword('');
    setGarminCode('');
    setGarminMfaMethod(null);
    setGarminError(null);
  };

  const connectGarmin = async () => {
    if (!garminEmail.trim() || !garminPassword) return;
    setGarminBusy(true);
    setGarminError(null);
    try {
      const res = await api.garminLogin(
        garminEmail.trim(),
        garminPassword
      );
      if (res.mfaRequired) {
        setGarminMfaMethod(res.method ?? 'email');
        setGarminNotice('Garmin запросил код подтверждения');
        return;
      }
      setGarminPassword('');
      setGarminCode('');
      setGarminMfaMethod(null);
      setGarminOpen(false);
      setGarminNotice(null);
      await load();
      setNotice('Garmin подключён — тренировки синхронизируются в фоне');
    } catch (err) {
      setGarminError(garminErrorMessage(err));
    } finally {
      setGarminBusy(false);
    }
  };

  const confirmGarminMfa = async () => {
    if (!garminCode.trim()) return;
    setGarminBusy(true);
    setGarminError(null);
    try {
      await api.garminMfa(garminCode.trim());
      setGarminPassword('');
      setGarminCode('');
      setGarminMfaMethod(null);
      setGarminOpen(false);
      await load();
      setNotice('Garmin подключён — тренировки синхронизируются в фоне');
    } catch (err) {
      setGarminError(garminErrorMessage(err));
    } finally {
      setGarminBusy(false);
    }
  };

  const unlinkGarmin = async () => {
    if (!window.confirm('Отвязать Garmin Connect?')) return;
    setGarminBusy(true);
    setGarminError(null);
    setGarminNotice(null);
    try {
      await api.unlinkDevice(GARMIN);
      await load();
      setNotice('Garmin отвязан');
    } catch {
      setGarminError('Не удалось отвязать Garmin');
    } finally {
      setGarminBusy(false);
    }
  };

  const corosErrorMessage = (err: unknown): string => {
    const raw = err as { message?: string; payload?: { error?: string } };
    return corosErrorText(raw.payload?.error ?? raw.message ?? '');
  };

  const connectCoros = async () => {
    setCorosBusy(true);
    setCorosError(null);
    try {
      const res = await api.corosConnectStart(corosRegion);
      window.location.assign(res.authorizeUrl);
    } catch (err) {
      setCorosError(corosErrorMessage(err));
      setCorosBusy(false);
    }
  };

  const unlinkCoros = async () => {
    if (!window.confirm('Отвязать COROS?')) return;
    setCorosBusy(true);
    setCorosError(null);
    try {
      await api.unlinkDevice(COROS);
      await load();
      setNotice('COROS отвязан');
    } catch {
      setCorosError('Не удалось отвязать COROS');
    } finally {
      setCorosBusy(false);
    }
  };

  const connectOAuthProvider = async (
    kind: 'polar' | 'suunto'
  ) => {
    const setBusy = kind === 'polar' ? setPolarBusy : setSuuntoBusy;
    const setErr = kind === 'polar' ? setPolarError : setSuuntoError;
    setBusy(true);
    setErr(null);
    try {
      const res =
        kind === 'polar'
          ? await api.polarConnectStart()
          : await api.suuntoConnectStart();
      window.location.assign(res.authorizeUrl);
    } catch (err) {
      const raw = err as { message?: string; payload?: { error?: string } };
      setErr(providerErrorText(kind, raw.payload?.error ?? raw.message ?? ''));
      setBusy(false);
    }
  };

  const unlinkOAuthProvider = async (kind: 'polar' | 'suunto') => {
    const label = kind === 'polar' ? 'Polar' : 'Suunto';
    const setBusy = kind === 'polar' ? setPolarBusy : setSuuntoBusy;
    const setErr = kind === 'polar' ? setPolarError : setSuuntoError;
    if (!window.confirm(`Отвязать ${label}?`)) return;
    setBusy(true);
    setErr(null);
    try {
      await api.unlinkDevice(kind);
      await load();
      setNotice(`${label} отвязан`);
    } catch {
      setErr(`Не удалось отвязать ${label}`);
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async () => {
    setError(null);
    setNotice(null);
    if (newPass.length < 10) {
      setError('Новый пароль короче 10 символов');
      return;
    }
    if (newPass !== newPass2) {
      setError('Пароли не совпадают');
      return;
    }
    setPassBusy(true);
    try {
      await api.changePassword(curPass, newPass);
      setCurPass('');
      setNewPass('');
      setNewPass2('');
      setNotice('Пароль обновлён, остальные сессии отозваны');
    } catch (err) {
      setError(
        (err as Error).message === 'invalid_credentials'
          ? 'Текущий пароль неверен'
          : 'Не удалось сменить пароль'
      );
    } finally {
      setPassBusy(false);
    }
  };

  const saveProfile = async () => {
    setError(null);
    setNotice(null);
    if (
      profile.maxHr != null &&
      profile.lthr != null &&
      profile.lthr >= profile.maxHr
    ) {
      setError('LTHR должен быть ниже максимального пульса');
      return;
    }
    if (
      profile.restingHr != null &&
      profile.lthr != null &&
      profile.lthr <= profile.restingHr
    ) {
      setError('LTHR должен быть выше пульса покоя');
      return;
    }
    const filledZones = zoneDrafts.filter(
      (value): value is number => value != null
    );
    if (filledZones.length > 0 && filledZones.length < 7) {
      setError('Заполните все 7 границ рабочих зон или оставьте их пустыми');
      return;
    }
    if (filledZones.length === 7) {
      const strictlyIncreasing = filledZones.every(
        (value, index) => index === 0 || value > filledZones[index - 1]
      );
      if (!strictlyIncreasing) {
        setError('Границы рабочих зон должны идти строго по возрастанию');
        return;
      }
      if (profile.maxHr != null && filledZones[6] > profile.maxHr) {
        setError('Верхняя граница 7-й зоны не может быть выше макс. пульса');
        return;
      }
    }
    setProfileBusy(true);
    try {
      const payload: AthleteProfile = {
        ...profile,
        hrZones: filledZones.length === 7 ? filledZones : null,
      };
      const res = await api.saveProfile(payload);
      setProfile(res.profile);
      setZoneDrafts(
        Array.from({ length: 7 }, (_, i) => res.profile.hrZones?.[i] ?? null)
      );
      setNotice('Профиль сохранён');
    } catch (err) {
      if (err instanceof ApiError && err.message === 'bad_lthr') {
        setError('Проверьте LTHR: он должен быть между пульсом покоя и макс. пульсом');
      } else if (err instanceof ApiError && err.message === 'bad_hr_zones') {
        setError('Проверьте рабочие зоны: 7 возрастающих границ, не выше макс. пульса');
      } else {
        setError('Не удалось сохранить профиль');
      }
    } finally {
      setProfileBusy(false);
    }
  };

  const connectedDeviceNames = [
    zepp ? 'Zepp' : null,
    icu ? 'Intervals.icu' : null,
    garmin ? 'Garmin' : null,
    coros ? 'COROS' : null,
    polar ? 'Polar' : null,
    suunto ? 'Suunto' : null,
  ].filter(Boolean) as string[];

  const initials =
    (user.displayName ?? user.username ?? user.email ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'С';
  const linkedSocialLabels = SOCIALS.filter((s) =>
    identities.some((i) => i.provider === s.provider)
  ).map((s) => s.label);
  const profileSummary =
    profile.maxHr || profile.lthr
      ? `Макс. ${profile.maxHr ?? '—'} · LTHR ${profile.lthr ?? '—'}`
      : 'Не заполнено';
  const scrollToGroup = (id: string) => {
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="timeline account-test">
      <h1 className="sr-only">Аккаунт</h1>
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="manage_accounts" label="Аккаунт" onClick={onHome} />
        <div className="header-spacer" />
      </header>

      <main className="timeline-main">
        {(error || notice) && (
          <div className={error ? 'timeline-error' : 'account-notice'}>
            {error ?? notice}
          </div>
        )}

        <section className="account-card account-test-hero">
          <div className="account-test-identity">
            <div className="account-test-avatar" aria-hidden="true">
              {initials}
            </div>
            <div className="account-test-identity-text">
              <b>{user.displayName ?? user.username ?? user.email}</b>
              {user.email && <span>{user.email}</span>}
              <span className="account-test-role">
                {ROLE_LABELS[user.role]}
              </span>
            </div>
          </div>
          {isOwner && (
            <Button size="small" onClick={onOpenOwner}>
              <AppIcon name="admin_panel_settings" size={17} />
              <span>Кабинет владельца</span>
            </Button>
          )}
        </section>

        <nav className="account-test-nav" aria-label="Разделы аккаунта">
          {[
            ['group-data', 'Профиль и устройства'],
            ['group-security', 'Безопасность'],
            ['group-subscription', 'Подписка'],
            ['group-bonus', 'Бонусы и боты'],
            ['group-service', 'Сервис'],
            ['group-danger', 'Выход и удаление'],
          ].map(([id, label]) => (
            <button key={id} type="button" onClick={() => scrollToGroup(id)}>
              {label}
            </button>
          ))}
        </nav>

        <section className="account-test-group" id="group-data">
          <h2 className="account-test-group-title">Профиль и устройства</h2>
        <details className="account-card account-profile">
          <summary className="account-card-head account-profile-head">
            <span className="account-title">
              <AppIcon name="person" size={20} /> Профиль
            </span>
            <span className="account-fold-summary">
              <span className="account-fold-hint">{profileSummary}</span>
              <AppIcon
                name="expand_more"
                size={18}
                className="account-profile-chevron"
              />
            </span>
          </summary>
          <div className="account-hint">
            Пол, возраст, вес и пульс передаются в ИИ, если Zepp их не
            отдаёт. Пустые поля считаются автоматически по пробежкам —
            ручные значения имеют приоритет.
          </div>
          <details className="account-test-help">
            <summary>Как считаются пороги и зоны</summary>
            <p>
              Макс. пульс — по лучшим отрезкам 15–30 с, пульс покоя — по
              замерам, LTHR — по лучшим 20 минутам × 0,95, рабочие зоны —
              7 зон от LTHR. Указывайте ручные значения, только если уверены
              (лабораторный тест или точный замер): наугад введённые пороги
              исказят HRSS, нагрузку и анализ.
            </p>
          </details>
          <div className="account-row account-user-row">
            <span className="account-label">Пол</span>
            <Dropdown
              value={profile.sex}
              options={[
                { label: 'Мужской', value: 'male' },
                { label: 'Женский', value: 'female' },
                { label: 'Другой', value: 'other' },
              ]}
              onChange={(e) => setProfile({ ...profile, sex: e.value ?? null })}
              showClear
              placeholder="Не указан"
              ariaLabel="Пол"
              aria-label="Пол"
              pt={{ select: { 'aria-label': 'Пол' } }}
              className="account-role"
            />
          </div>
          <div className="account-row account-user-row">
            <span className="account-label">Дата рождения</span>
            <DateField
              value={profile.birthDate ?? ''}
              min="1900-01-01"
              max={todayIso()}
              ariaLabel="Дата рождения"
              onChange={(birthDate) =>
                setProfile({
                  ...profile,
                  birthDate: birthDate || null,
                })
              }
            />
          </div>
          <div className="account-row account-user-row">
            <span className="account-label">Возраст</span>
            {profile.birthDate ? (
              <b className="account-age-readonly">
                {ageFromBirthDate(profile.birthDate) ?? '—'} лет
                <span className="account-hint">
                  считается из даты рождения
                </span>
              </b>
            ) : (
              <InputNumber
                value={profile.age}
                aria-label="Возраст"
                onValueChange={(e) =>
                  setProfile({ ...profile, age: e.value ?? null })
                }
                allowEmpty
                min={0}
                max={120}
                suffix=" лет"
                locale="ru-RU"
                useGrouping={false}
                inputClassName="prep-number-sm"
              />
            )}
          </div>
          <div className="account-row account-user-row">
            <span className="account-label">Вес</span>
            <InputNumber
              value={profile.weightKg}
              aria-label="Вес"
              onValueChange={(e) =>
                setProfile({ ...profile, weightKg: e.value ?? null })
              }
              allowEmpty
              min={0}
              max={300}
              maxFractionDigits={1}
              suffix=" кг"
              locale="ru-RU"
              useGrouping={false}
              inputClassName="prep-number-sm"
            />
          </div>
          <div className="account-row account-user-row">
            <span className="account-label">Макс. пульс</span>
            <InputNumber
              value={profile.maxHr}
              aria-label="Максимальный пульс"
              onValueChange={(e) =>
                setProfile({ ...profile, maxHr: e.value ?? null })
              }
              allowEmpty
              min={100}
              max={230}
              suffix=" уд/мин"
              locale="ru-RU"
              useGrouping={false}
              inputClassName="prep-number-sm"
            />
          </div>
          <div className="account-row account-user-row">
            <span className="account-label">Пульс покоя</span>
            <InputNumber
              value={profile.restingHr}
              aria-label="Пульс покоя"
              onValueChange={(e) =>
                setProfile({ ...profile, restingHr: e.value ?? null })
              }
              allowEmpty
              min={30}
              max={120}
              suffix=" уд/мин"
              locale="ru-RU"
              useGrouping={false}
              inputClassName="prep-number-sm"
            />
          </div>
          <div className="account-row account-user-row">
            <span className="account-label">LTHR</span>
            <InputNumber
              value={profile.lthr}
              aria-label="Лактатный порог (LTHR)"
              onValueChange={(e) =>
                setProfile({ ...profile, lthr: e.value ?? null })
              }
              allowEmpty
              min={100}
              max={230}
              suffix=" уд/мин"
              locale="ru-RU"
              useGrouping={false}
              inputClassName="prep-number-sm"
            />
          </div>
          <div className="account-zones">
            <div className="account-zones-head">
              <span className="account-label">Рабочие зоны пульса</span>
            </div>
            <div className="account-zones-grid">
              {zoneDrafts.map((value, index) => (
                <label key={index} className="account-zone-field">
                  <span>Зона {index + 1}</span>
                  <InputNumber
                    value={value}
                    aria-label={`Верхняя граница зоны ${index + 1}`}
                    onValueChange={(e) => {
                      const next = [...zoneDrafts];
                      next[index] = e.value ?? null;
                      setZoneDrafts(next);
                    }}
                    allowEmpty
                    min={60}
                    max={230}
                    locale="ru-RU"
                    useGrouping={false}
                    inputClassName="prep-number-sm"
                  />
                </label>
              ))}
            </div>
            <div className="account-hint">
              7 верхних границ по возрастанию (уд/мин), 7-я обычно равна
              макс. пульсу. Оставьте все поля пустыми — зоны построятся
              автоматически от LTHR.
            </div>
          </div>
          <Button size="small" disabled={profileBusy} onClick={() => void saveProfile()}>
            {profileBusy ? 'Сохраняем…' : 'Сохранить профиль'}
          </Button>
        </details>

        {/* Устройства */}
        <details className="account-card account-fold" data-fold="devices">
          <summary className="account-card-head">
            <span className="account-title">
              <AppIcon name="watch" size={20} /> Устройства и синхронизация
            </span>
            <span className="account-fold-summary">
              <span className="account-fold-hint">
                {connectedDeviceNames.length > 0
                  ? connectedDeviceNames.join(', ')
                  : 'Не подключено'}
              </span>
              <AppIcon
                name="expand_more"
                size={18}
                className="account-fold-chevron"
              />
            </span>
          </summary>
          <div className="account-fold-body">

          {zepp ? (
            <>
              <div className="account-row">
                <span className="account-label">Zepp</span>
                <b>Zepp</b>
              </div>
              {isOwner && (
                <div className="account-row">
                  <span className="account-label">Токен</span>
                  <span className="account-mono">{zepp.hint}</span>
                </div>
              )}
              <div className="account-row">
                <span className="account-label">Привязан</span>
                <span>{new Date(zepp.createdAt).toLocaleString('ru-RU')}</span>
              </div>
              <div className="account-actions">
                <Button
                  onClick={() => {
                    setZeppError(null);
                    setZeppLoginOpen(true);
                  }}
                >
                  <AppIcon name="login" size={18} />
                  <span>Переподключить Zepp</span>
                </Button>
                {isOwner && (
                  <Button severity="secondary" outlined onClick={openForm}>
                    <AppIcon name="key" size={18} />
                    <span>Вставить токен</span>
                  </Button>
                )}
                <Button
                  severity="danger"
                  outlined
                  onClick={() => void unlinkDevice()}
                  disabled={busy}
                >
                  <AppIcon name="link_off" size={18} />
                  <span>Отвязать</span>
                </Button>
              </div>
            </>
          ) : (
            <div className="account-device">
              <div className="account-card-head account-device-head">
                <span className="account-title">
                  <AppIcon name="watch_off" size={20} /> Zepp не привязан
                </span>
              </div>
              <p className="account-text">
                Войдите в аккаунт Zepp — тренировки подтянутся автоматически.
                Или подключите Intervals.icu или загрузите файл FIT / GPX /
                TCX ниже.
              </p>
              <div className="account-actions">
                <Button
                  onClick={() => {
                    setZeppError(null);
                    setZeppLoginOpen(true);
                  }}
                >
                  <AppIcon name="login" size={18} />
                  <span>Войти в Zepp</span>
                </Button>
                {isOwner && (
                  <Button severity="secondary" text onClick={openForm}>
                    <AppIcon name="key" size={18} />
                    <span>Вставить токен вручную</span>
                  </Button>
                )}
              </div>
            </div>
          )}

          {formOpen && isOwner && (
            <div className="account-form">
              <label className="sr-only" htmlFor="account-zepp-token">
                Токен Zepp
              </label>
              <Password
                inputId="account-zepp-token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Токен Zepp"
                feedback={false}
                toggleMask
                className="w-full"
                inputClassName="w-full"
              />
              <InputText
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Название устройства"
                aria-label="Название устройства"
                className="w-full"
              />
              <InputText
                value={zeppUserId}
                onChange={(e) => setZeppUserId(e.target.value)}
                placeholder="User ID Zepp (обязательно)"
                aria-label="User ID Zepp"
                className="w-full"
              />
              <div className="account-form-actions">
                <Button onClick={() => void saveDevice()} disabled={busy}>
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
          <div className="account-divider" />

          {icu ? (
            <div className="account-device">
              <div className="account-row">
                <span className="account-label">Intervals.icu</span>
                <b>
                  {typeof icu.meta?.athleteName === 'string'
                    ? icu.meta.athleteName
                    : 'подключён'}
                </b>
              </div>
              {typeof icu.meta?.athleteId === 'string' && (
                <div className="account-row">
                  <span className="account-label">Athlete id</span>
                  <span className="account-mono">{icu.meta.athleteId}</span>
                </div>
              )}
              <div className="account-row">
                <span className="account-label">Ключ</span>
                <span className="account-mono">{icu.hint}</span>
              </div>
              <div className="account-row">
                <span className="account-label">Привязан</span>
                <span>{new Date(icu.createdAt).toLocaleString('ru-RU')}</span>
              </div>
              {icuNotice && <div className="account-hint">{icuNotice}</div>}
              {icuError && <div className="account-error">{icuError}</div>}
              <div className="account-actions">
                <Button
                  severity="secondary"
                  outlined
                  onClick={() => {
                    setIcuError(null);
                    setIcuNotice(null);
                    setIcuOpen(true);
                  }}
                  disabled={icuBusy}
                >
                  <AppIcon name="key" size={18} />
                  <span>Обновить ключ</span>
                </Button>
                <Button
                  severity="danger"
                  outlined
                  onClick={() => void unlinkIntervals()}
                  disabled={icuBusy}
                >
                  <AppIcon name="link_off" size={18} />
                  <span>Отвязать</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="account-device">
              <div className="account-card-head account-device-head">
                <span className="account-title">
                  <AppIcon name="sync" size={20} /> Прямого подключения пока нет?
                </span>
              </div>
              <p className="account-text">
                Intervals.icu принимает данные с разных часов и сервисов, но API
                отдаёт не всё: данные Strava через API недоступны, по Garmin
                условия меняются. Подключите Intervals.icu — покажем, что
                реально видно, и объясним, как получить API-ключ и athlete id.
              </p>
              <div className="account-actions">
                <Button
                  onClick={() => {
                    setIcuError(null);
                    setIcuNotice(null);
                    setIcuOpen(true);
                  }}
                >
                  <AppIcon name="link" size={18} />
                  <span>Подключить через Intervals.icu</span>
                </Button>
                <a
                  className="account-link"
                  href={learnPath('intervals-icu-api-key')}
                >
                  Как получить ключ
                </a>
              </div>
              {icuNotice && <div className="account-hint">{icuNotice}</div>}
              {icuError && <div className="account-error">{icuError}</div>}
            </div>
          )}

          {icuOpen && (
            <div className="account-form">
              <label className="sr-only" htmlFor="account-icu-key">
                API-ключ Intervals.icu
              </label>
              <Password
                inputId="account-icu-key"
                value={icuKey}
                onChange={(e) => setIcuKey(e.target.value)}
                placeholder="API-ключ Intervals.icu"
                feedback={false}
                toggleMask
                className="w-full"
                inputClassName="w-full"
              />
              <InputText
                value={icuAthlete}
                onChange={(e) => setIcuAthlete(e.target.value)}
                placeholder="Athlete id, например i123456 (можно пусто)"
                aria-label="Athlete id Intervals.icu"
                className="w-full"
              />
              {icuError && <div className="account-error">{icuError}</div>}
              <div className="account-form-actions">
                <Button onClick={() => void connectIntervals()} disabled={icuBusy}>
                  <AppIcon name="check" size={18} />
                  <span>{icuBusy ? 'Проверяем…' : 'Подключить'}</span>
                </Button>
                <Button
                  severity="secondary"
                  text
                  onClick={() => setIcuOpen(false)}
                  disabled={icuBusy}
                >
                  Отмена
                </Button>
              </div>
            </div>
          )}

          {(garminAvailable || garmin) && (
            <>
              <div className="account-divider" />
              {garmin ? (
                <div className="account-device">
                  <div className="account-row">
                    <span className="account-label">Garmin Connect</span>
                    <b>
                      {typeof garmin.meta?.email === 'string' &&
                      garmin.meta.email
                        ? garmin.meta.email
                        : 'подключён'}
                    </b>
                  </div>
                  <div className="account-row">
                    <span className="account-label">Привязан</span>
                    <span>
                      {new Date(garmin.createdAt).toLocaleString('ru-RU')}
                    </span>
                  </div>
                  <p className="account-text">
                    Неофициальное подключение по email и паролю. Пароль не
                    хранится, синхронизация идёт по токенам Garmin.
                  </p>
                  {garminNotice && (
                    <div className="account-hint">{garminNotice}</div>
                  )}
                  {garminError && (
                    <div className="account-error">{garminError}</div>
                  )}
                  <div className="account-actions">
                    {garminAvailable && (
                      <Button
                        severity="secondary"
                        outlined
                        onClick={openGarmin}
                        disabled={garminBusy}
                      >
                        <AppIcon name="login" size={18} />
                        <span>Переподключить Garmin</span>
                      </Button>
                    )}
                    <Button
                      severity="danger"
                      outlined
                      onClick={() => void unlinkGarmin()}
                      disabled={garminBusy}
                    >
                      <AppIcon name="link_off" size={18} />
                      <span>Отвязать</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="account-device">
                  <div className="account-card-head account-device-head">
                    <span className="account-title">
                      <AppIcon name="watch" size={20} /> Garmin Connect
                    </span>
                  </div>
                  <p className="account-text">
                    Подключение по email и паролю Garmin Connect. Сервис
                    входит сам и дальше синхронизирует тренировки по токенам;
                    пароль не сохраняется. Функция пока доступна тестовым
                    пользователям.
                  </p>
                  {garminError && (
                    <div className="account-error">{garminError}</div>
                  )}
                  <div className="account-actions">
                    <Button onClick={openGarmin} disabled={garminBusy}>
                      <AppIcon name="link" size={18} />
                      <span>Подключить Garmin</span>
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}

          {(corosAvailable || coros) && (
            <>
              <div className="account-divider" />
              {coros ? (
                <div className="account-device">
                  <div className="account-row">
                    <span className="account-label">COROS</span>
                    <b>
                      {COROS_REGION_LABELS[
                        typeof coros.meta?.region === 'string'
                          ? coros.meta.region
                          : 'eu'
                      ] ?? 'подключён'}
                    </b>
                  </div>
                  <div className="account-row">
                    <span className="account-label">Привязан</span>
                    <span>
                      {new Date(coros.createdAt).toLocaleString('ru-RU')}
                    </span>
                  </div>
                  <p className="account-text">
                    Официальное подключение через COROS OAuth 2.0 (доступ через
                    COROS MCP). Пароль COROS нам не передаётся.
                  </p>
                  {corosError && (
                    <div className="account-error">{corosError}</div>
                  )}
                  <div className="account-actions">
                    {corosAvailable && (
                      <Button
                        severity="secondary"
                        outlined
                        onClick={() => {
                          setCorosError(null);
                          void connectCoros();
                        }}
                        disabled={corosBusy}
                      >
                        <AppIcon name="login" size={18} />
                        <span>Переподключить COROS</span>
                      </Button>
                    )}
                    <Button
                      severity="danger"
                      outlined
                      onClick={() => void unlinkCoros()}
                      disabled={corosBusy}
                    >
                      <AppIcon name="link_off" size={18} />
                      <span>Отвязать</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="account-device">
                  <div className="account-card-head account-device-head">
                    <span className="account-title">
                      <AppIcon name="watch" size={20} /> COROS
                    </span>
                  </div>
                  <p className="account-text">
                    Официальное подключение через COROS OAuth 2.0 (COROS MCP):
                    вы войдёте на сайте COROS и разрешите доступ к тренировкам
                    и здоровью. Пароль COROS в «СмитРан» не передаётся.
                    Функция пока доступна тестовым пользователям.
                  </p>
                  {corosError && (
                    <div className="account-error">{corosError}</div>
                  )}
                  <div className="account-actions">
                    <Dropdown
                      value={corosRegion}
                      options={[
                        { label: 'Регион: Европа', value: 'eu' },
                        { label: 'Регион: США', value: 'us' },
                        { label: 'Регион: Китай', value: 'cn' },
                      ]}
                      onChange={(e) =>
                        setCorosRegion(e.value as 'eu' | 'us' | 'cn')
                      }
                      className="prep-number-sm"
                    />
                    <Button
                      onClick={() => void connectCoros()}
                      disabled={corosBusy}
                    >
                      <AppIcon name="link" size={18} />
                      <span>{corosBusy ? 'Переходим…' : 'Подключить COROS'}</span>
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}

          {[
            {
              key: 'polar' as const,
              label: 'Polar',
              description:
                'Официальное подключение через Polar AccessLink (OAuth 2.0): упражнения, сон и Nightly Recharge. Пароль Polar нам не передаётся.',
              configuredHint:
                'Подключение Polar не настроено на сервере: нужны POLAR_CLIENT_ID и POLAR_CLIENT_SECRET.',
              available: polarAvailable,
              configured: polarConfigured,
              device: polar,
              busy: polarBusy,
              error: polarError,
            },
            {
              key: 'suunto' as const,
              label: 'Suunto',
              description:
                'Официальное подключение через Suunto API (OAuth 2.0): беговые тренировки, сон и recovery. Пароль Suunto нам не передаётся.',
              configuredHint:
                'Подключение Suunto не настроено на сервере: нужны SUUNTO_CLIENT_ID, SUUNTO_CLIENT_SECRET и SUUNTO_SUBSCRIPTION_KEY.',
              available: suuntoAvailable,
              configured: suuntoConfigured,
              device: suunto,
              busy: suuntoBusy,
              error: suuntoError,
            },
          ]
            .filter((item) => item.available || item.device)
            .map((item) => (
              <div key={item.key}>
                <div className="account-divider" />
                {item.device ? (
                  <div className="account-device">
                    <div className="account-row">
                      <span className="account-label">{item.label}</span>
                      <b>подключён</b>
                    </div>
                    <div className="account-row">
                      <span className="account-label">Привязан</span>
                      <span>
                        {new Date(item.device.createdAt).toLocaleString('ru-RU')}
                      </span>
                    </div>
                    <p className="account-text">{item.description}</p>
                    {item.error && (
                      <div className="account-error">{item.error}</div>
                    )}
                    <div className="account-actions">
                      {item.available && item.configured && (
                        <Button
                          severity="secondary"
                          outlined
                          onClick={() => void connectOAuthProvider(item.key)}
                          disabled={item.busy}
                        >
                          <AppIcon name="login" size={18} />
                          <span>Переподключить {item.label}</span>
                        </Button>
                      )}
                      <Button
                        severity="danger"
                        outlined
                        onClick={() => void unlinkOAuthProvider(item.key)}
                        disabled={item.busy}
                      >
                        <AppIcon name="link_off" size={18} />
                        <span>Отвязать</span>
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="account-device">
                    <div className="account-card-head account-device-head">
                      <span className="account-title">
                        <AppIcon name="watch" size={20} /> {item.label}
                      </span>
                    </div>
                    <p className="account-text">{item.description}</p>
                    {!item.configured && (
                      <div className="account-hint">{item.configuredHint}</div>
                    )}
                    {item.error && (
                      <div className="account-error">{item.error}</div>
                    )}
                    <div className="account-actions">
                      <Button
                        onClick={() => void connectOAuthProvider(item.key)}
                        disabled={item.busy || !item.configured}
                      >
                        <AppIcon name="link" size={18} />
                        <span>
                          {item.busy
                            ? 'Переходим…'
                            : `Подключить ${item.label}`}
                        </span>
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}

          <div className="account-divider" />
          <div className="account-device">
            <div className="account-card-head account-device-head">
              <span className="account-title">
                <AppIcon name="upload_file" size={20} /> Импорт файла
              </span>
            </div>
            <p className="account-text">
              Файл тренировки FIT, GPX или TCX из приложения часов — Garmin
              Connect, Polar Flow, COROS, Strava. Подключаться к ним не нужно.
            </p>
            <div className="account-actions">
              <label className={`p-button p-component${importBusy ? ' p-disabled' : ''}`}>
                <AppIcon name="attach_file" size={18} />
                <span>{importBusy ? 'Импортируем…' : 'Выбрать FIT / GPX / TCX'}</span>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".fit,.gpx,.tcx"
                  className="sr-only"
                  disabled={importBusy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void importFile(file);
                  }}
                />
              </label>
            </div>
            {importNotice && <div className="account-hint">{importNotice}</div>}
            {importError && <div className="account-error">{importError}</div>}

            <div className="account-divider" />
            <div className="account-card-head account-device-head">
              <span className="account-title">
                <AppIcon name="history" size={20} /> Перенос истории из Strava
              </span>
            </div>
            <p className="account-text">
              Загрузите ZIP из экспорта Strava — браузер сам отберёт только
              тренировки (без фото и медиа) и отправит их на сервер. Импортируются
              пробежки и упрощённые GPS-маршруты для карты и ролика года.
              На «Старте» — последние 12 месяцев, на «СмитРан Про» — вся история.
            </p>
            <div className="account-actions">
              <label
                className={`p-button p-component${stravaBusy ? ' p-disabled' : ''}`}
              >
                <AppIcon name="upload_file" size={18} />
                <span>
                  {stravaBusy ? 'Обрабатываем…' : 'Выбрать архив Strava ZIP'}
                </span>
                <input
                  ref={stravaInputRef}
                  type="file"
                  accept=".zip,application/zip"
                  className="sr-only"
                  disabled={stravaBusy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void importStravaArchive(file);
                  }}
                />
              </label>
            </div>
            {stravaPhase && <div className="account-hint">{stravaPhase}</div>}
            {stravaError && <div className="account-error">{stravaError}</div>}
            {stravaJob && stravaJob.status === 'done' && (
              <div className="account-hint">
                Готово: импортировано {stravaJob.imported} из {stravaJob.total}
                {' '}(с GPS {stravaJob.importedWithGps}, с пульсом{' '}
                {stravaJob.importedWithHr}, без GPS {stravaJob.importedWithoutGps},
                без пульса {stravaJob.importedWithoutHr}), дублей{' '}
                {stravaJob.duplicates}, пропущено не-бег{' '}
                {stravaJob.skippedNotRun}
                {stravaJob.skippedByPlan
                  ? `, вне бесплатного периода ${stravaJob.skippedByPlan}`
                  : ''}
                {stravaJob.missingFiles
                  ? `, не найдено файлов ${stravaJob.missingFiles}`
                  : ''}
                {stravaJob.importedFromCsvFallback
                  ? `, из CSV ${stravaJob.importedFromCsvFallback}`
                  : ''}
                {stravaJob.racesLinked
                  ? `, привязано к стартам ${stravaJob.racesLinked}`
                  : ''}
                {stravaJob.errorsCount
                  ? `, ошибок ${stravaJob.errorsCount}`
                  : ''}.
                {Object.keys(stravaJob.errorsByReason || {}).length > 0 && (
                  <div>
                    Ошибки:{' '}
                    {Object.entries(stravaJob.errorsByReason)
                      .map(([reason, count]) => `${reason}: ${count}`)
                      .join('; ')}
                  </div>
                )}
                {stravaJob.errors.length > 0 && (
                  <div>
                    {stravaJob.errors
                      .slice(0, 3)
                      .map((item) => `${item.file}: ${item.error}`)
                      .join('; ')}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="account-divider" />
          <div className="account-card-head account-device-head">
            <span className="account-title">
              <AppIcon name="sync" size={20} /> История синхронизации
            </span>
          </div>
          <p className="account-text">
            Последние запуски синхронизации по подключённым источникам.
          </p>
          {syncHistory.length === 0 ? (
            <div className="account-hint">
              Синхронизаций пока не было — обновите данные в «Тренировках» или
              подключите источник.
            </div>
          ) : (
            <div className="invite-list">
              {syncHistory.slice(0, 10).map((item) => (
                <div className="invite-row" key={item.id}>
                  <div className="invite-row-main">
                    <b>
                      {(
                        {
                          zepp: 'Zepp',
                          intervals: 'Intervals.icu',
                          garmin: 'Garmin',
                          coros: 'COROS',
                          polar: 'Polar',
                          suunto: 'Suunto',
                        } as Record<string, string>
                      )[item.provider] ?? item.provider}
                      {' · '}
                      {new Date(item.created_at).toLocaleString('ru-RU', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </b>
                    <span>
                      {item.status === 'ok'
                        ? `новых пробежек: ${item.synced}${
                            item.duration_ms != null
                              ? ` · ${item.duration_ms} мс`
                              : ''
                          }`
                        : `ошибка: ${item.error ?? 'синхронизация не удалась'}`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div></details>

        <ShoesCard />


        </section>

        <section className="account-test-group" id="group-security">
          <h2 className="account-test-group-title">Вход и безопасность</h2>
        {/* Вход и безопасность */}
        <details className="account-card account-fold">
          <summary className="account-card-head">
            <span className="account-title">
              <AppIcon name="shield" size={20} /> Вход и безопасность
            </span>
            <span className="account-fold-summary">
              <span className="account-fold-hint">
                {linkedSocialLabels.length > 0
                  ? `Соцсети: ${linkedSocialLabels.join(', ')}`
                  : 'Пароль и соцсети'}
              </span>
              <AppIcon
                name="expand_more"
                size={18}
                className="account-fold-chevron"
              />
            </span>
          </summary>
          <div className="account-fold-body">

          <div className="account-subtitle">Пароль</div>
          <div className="account-test-field">
            <label htmlFor="account-current-password">Текущий пароль</label>
            <Password
              inputId="account-current-password"
              value={curPass}
              onChange={(e) => setCurPass(e.target.value)}
              placeholder="Введите текущий пароль"
              feedback={false}
              toggleMask
              className="w-full"
              inputClassName="w-full"
            />
          </div>
          <div className="account-test-field">
            <label htmlFor="account-new-password">Новый пароль</label>
            <Password
              inputId="account-new-password"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Не короче 10 символов"
              feedback={false}
              toggleMask
              className="w-full"
              inputClassName="w-full"
            />
          </div>
          <div className="account-test-field">
            <label htmlFor="account-new-password-2">
              Новый пароль ещё раз
            </label>
            <Password
              inputId="account-new-password-2"
              value={newPass2}
              onChange={(e) => setNewPass2(e.target.value)}
              placeholder="Повторите новый пароль"
              feedback={false}
              toggleMask
              className="w-full"
              inputClassName="w-full"
            />
          </div>
          <Button
            onClick={() => void changePassword()}
            disabled={passBusy || !curPass || !newPass}
          >
            <AppIcon name="lock_reset" size={18} />
            <span>{passBusy ? 'Меняем…' : 'Сменить пароль'}</span>
          </Button>

          <div className="account-subtitle">Соцсети</div>
          {SOCIALS.filter((s) => !isVkMiniApp() || (s.provider !== 'telegram' && s.provider !== 'max')).map((s) => {
            const linked = identities.find((i) => i.provider === s.provider);
            const available = authProviders.some((p) => p.id === s.provider);
            const isTelegram = s.provider === 'telegram';
            const isMax = s.provider === 'max';
            return (
              <div key={s.provider} className="account-row">
                <span className="account-label account-social">
                  <AppIcon name={s.icon} size={18} />
                  {s.label}
                </span>
                {linked ? (
                  <Button
                    text
                    severity="danger"
                    onClick={async () => {
                      await api.unlinkIdentity(s.provider).catch(() => undefined);
                      await load();
                    }}
                  >
                    Отвязать
                  </Button>
                ) : available || isTelegram || isMax ? (
                  <Button
                    text
                    onClick={async () => {
                      try {
                        if (isTelegram) {
                          const res = await api.telegramLinkStart();
                          window.location.href = res.url;
                          return;
                        }
                        if (isMax) {
                          const res = await api.maxLinkStart();
                          window.location.href = res.url;
                          return;
                        }
                        const res = await api.oauthLinkStart(
                          s.provider,
                          '/#/account'
                        );
                        window.location.href = res.url;
                      } catch (err) {
                        const code = (err as { message?: string }).message ?? '';
                        setError(
                          code === 'telegram_not_configured'
                            ? 'Telegram-бот пока не настроен.'
                            : code === 'max_not_configured'
                              ? 'MAX-бот пока не настроен.'
                              : code === 'auth_method_disabled'
                                ? 'Этот способ входа сейчас отключён.'
                                : 'Не удалось начать привязку. Попробуй ещё раз.'
                        );
                      }
                    }}
                  >
                    Привязать
                  </Button>
                ) : (
                  <Button text disabled>
                    Скоро
                  </Button>
                )}
              </div>
            );
          })}
        </div></details>


        </section>

        <section className="account-test-group" id="group-subscription">
          <h2 className="account-test-group-title">Подписка</h2>
        <LocalSubscriptionCard proPlansEnabled={proPlansEnabled} />

        <ActivationCodeCard />


        </section>

        <section className="account-test-group" id="group-bonus">
          <h2 className="account-test-group-title">Приглашения и мессенджеры</h2>
        <PublicProfileCard />

        <InviteFriendCard />

        {!isVkMiniApp() && (
          <>
            <TelegramFunnelCard bonusEnabled={telegramBonusEnabled} collapsible />
            <MaxFunnelCard collapsible />
          </>
        )}


        </section>

        <section className="account-test-group" id="group-service">
          <h2 className="account-test-group-title">Сервис</h2>
        <section className="account-card">
          <div className="account-card-head">
            <span className="account-title">
              <AppIcon name="emoji_events" size={20} /> Итоги года
            </span>
            <Button size="small" text onClick={onOpenYear}>
              <span>Открыть</span>
              <AppIcon name="chevron_right" size={18} />
            </Button>
          </div>
          <div className="account-hint">
            Свайп-слайды года: километры, рекорды, старты и тип года. Слайды
            можно сохранить в PNG.
          </div>
        </section>

        <ApiAccessCard proPlansEnabled={proPlansEnabled} />

        <AppUsageCard />


        </section>

        <section className="account-test-group" id="group-danger">
          <h2 className="account-test-group-title">Выход и удаление</h2>
        <section className="account-card account-logout">
          <div className="account-card-head">
            <span className="account-title">
              <AppIcon name="logout" size={20} /> Выход
            </span>
          </div>
          <div className="account-hint">
            Сдвинь ползунок до конца, чтобы выйти из аккаунта.
          </div>
          <SlideToConfirm
            label="Сдвинь, чтобы выйти"
            busyLabel="Выходим…"
            busy={loggingOut}
            color="#6c7cff"
            onConfirm={async () => {
              setLoggingOut(true);
              await onLogout();
            }}
          />
        </section>
        <details className="account-card account-fold account-danger">
          <summary className="account-card-head">
            <span className="account-title">
              <AppIcon name="delete" size={20} /> Удаление аккаунта
            </span>
            <AppIcon
              name="expand_more"
              size={18}
              className="account-fold-chevron"
            />
          </summary>
          <div className="account-fold-body">
            <div className="account-hint">
              Удаляются профиль, тренировки, питание, устройства и
              приглашения. Восстановить данные нельзя. Подробнее —{' '}
              <a href={withBase('/privacy')}>политика конфиденциальности</a>.
            </div>
            <Button
              size="small"
              severity="danger"
              outlined
              onClick={() => {
                setDeleteError(null);
                setDeletePassword('');
                setDeleteOpen(true);
              }}
            >
              <AppIcon name="delete_forever" size={17} />
              <span>Удалить аккаунт и данные</span>
            </Button>
          </div>
        </details>


        </section>

      </main>

      <Dialog
        visible={importDialog}
        onHide={() => setImportDialog(false)}
        header="Файл импортирован"
        className="import-dialog mobile-compact-dialog"
        style={{ width: '480px', maxWidth: '94vw' }}
        modal
      >
        <div className="import-onboarding">
          {importResult && (
            <div className="import-result">
              <AppIcon name="directions_run" size={20} />
              <div>
                <b>
                  {importResult.distanceKm} км ·{' '}
                  {Math.round(importResult.durationSec / 60)} мин.
                </b>
                <span>
                  {new Date(importResult.date + 'T00:00:00').toLocaleDateString(
                    'ru-RU',
                    { day: 'numeric', month: 'long' }
                  )}
                </span>
              </div>
            </div>
          )}

          {importSummary && importSummary.predictions.length > 0 ? (
            <>
              <div className="import-onboarding-head">
                <AppIcon name="insights" size={20} />
                <b>Текущая форма</b>
              </div>
              <div className="import-forecast-grid">
                {importSummary.predictions
                  .filter((item) => [5, 10, 21.1, 42.2].includes(item.target))
                  .map((item) => (
                    <div key={item.target}>
                      <span>{item.target} км</span>
                      <b>{fmtTarget(item.seconds)}</b>
                      {item.intervalPct != null && (
                        <em>±{Math.round(item.intervalPct)}%</em>
                      )}
                    </div>
                  ))}
              </div>
              <div className="account-hint">
                {importSummary.dataQuality === 'insufficient'
                  ? 'Данных пока мало — прогноз будет уточняться по новым пробежкам.'
                  : 'Прогноз по загруженным пробежкам. Интервал показывает разброс.'}
              </div>
              {importSummary.checks?.some((check) => !check.ok) && (
                <details className="data-needs-fold">
                  <summary>Что улучшит прогноз</summary>
                  <ul className="data-needs">
                    {importSummary.checks
                      .filter((check) => !check.ok)
                      .slice(0, 4)
                      .map((check) => (
                        <li key={check.key}>
                          <span className="data-needs-title">
                            {check.label}: {check.have} из {check.need}
                          </span>
                          <span className="data-needs-hint">{check.hint}</span>
                        </li>
                      ))}
                  </ul>
                </details>
              )}
              <div className="account-actions account-actions--stack">
                <Button onClick={() => { setImportDialog(false); onOpenPrepare(); }}>
                  <AppIcon name="flag" size={18} />
                  <span>Построить план к старту</span>
                </Button>
                <div className="import-secondary">
                  <Button text onClick={() => { setImportDialog(false); importInputRef.current?.click(); }}>
                    <AppIcon name="add" size={18} />
                    <span>Загрузить ещё файл</span>
                  </Button>
                  <Button text onClick={() => { setImportDialog(false); onOpenTraining(); }}>
                    <span>Тренировки</span>
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="import-onboarding-head">
                <AppIcon name="insights" size={20} />
                <b>Пока мало данных</b>
              </div>
              <div className="account-hint">
                Для прогноза нужна история пробежек — обычно 5–10 тренировок.
                Загрузите ещё файлы, и форма появится.
              </div>
              {importSummary?.checks?.some((check) => !check.ok) && (
                <ul className="data-needs">
                  {(importSummary.checks ?? [])
                    .filter((check) => !check.ok)
                    .slice(0, 4)
                    .map((check) => (
                      <li key={check.key}>
                        <span className="data-needs-title">
                          {check.label}: {check.have} из {check.need}
                        </span>
                        <span className="data-needs-hint">{check.hint}</span>
                      </li>
                    ))}
                </ul>
              )}
              <div className="account-actions account-actions--stack">
                <Button onClick={() => { setImportDialog(false); importInputRef.current?.click(); }}>
                  <AppIcon name="add" size={18} />
                  <span>Загрузить ещё файл</span>
                </Button>
                <Button text onClick={() => { setImportDialog(false); onOpenTraining(); }}>
                  <span>Открыть тренировки</span>
                </Button>
              </div>
            </>
          )}
        </div>
      </Dialog>

      <Dialog
        visible={deleteOpen}
        onHide={() => setDeleteOpen(false)}
        header="Удалить аккаунт?"
        className="delete-account-dialog mobile-compact-dialog"
        style={{ width: '480px', maxWidth: '96vw' }}
        modal
      >
        <div className="account-form">
          <div className="account-hint">
            Будут удалены профиль, история тренировок, дневник питания,
            устройства и приглашения. Это действие необратимо.
          </div>
          {deleteError && (
            <div className="timeline-error">{deleteError}</div>
          )}
          <label className="pub-field">
            <span>Пароль для подтверждения</span>
            <Password
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              feedback={false}
              toggleMask
              inputStyle={{ width: '100%' }}
              aria-label="Пароль"
            />
          </label>
          <SlideToConfirm
            label="Сдвинь, чтобы удалить"
            busyLabel="Удаляем…"
            busy={deleteBusy}
            color="#e05a5a"
            onConfirm={async () => {
              setDeleteBusy(true);
              setDeleteError(null);
              try {
                await api.deleteAccount(deletePassword);
                await onLogout();
              } catch (err) {
                const code = (err as Error).message;
                setDeleteError(
                  code === 'bad_password'
                    ? 'Неверный пароль'
                    : code === 'last_owner'
                      ? 'Нельзя удалить единственного владельца'
                      : 'Не удалось удалить аккаунт'
                );
              } finally {
                setDeleteBusy(false);
              }
            }}
          />
        </div>
      </Dialog>

      <Dialog
        visible={zeppLoginOpen}
        onHide={() => setZeppLoginOpen(false)}
        header="Вход в Zepp"
        className="zepp-login-dialog mobile-compact-dialog"
        style={{ width: '420px', maxWidth: '96vw' }}
        modal
      >
        <div className="account-form">
          <div className="account-hint">
            Войди в облако Zepp — токен сохранится в аккаунте автоматически.
          </div>
          <InputText
            value={zeppEmail}
            onChange={(e) => setZeppEmail(e.target.value)}
            placeholder="Email Zepp"
            aria-label="Email Zepp"
            className="w-full"
          />
          <label className="sr-only" htmlFor="account-zepp-password">
            Пароль Zepp
          </label>
          <Password
            inputId="account-zepp-password"
            value={zeppPassword}
            onChange={(e) => setZeppPassword(e.target.value)}
            placeholder="Пароль Zepp"
            feedback={false}
            toggleMask
            className="w-full"
            inputClassName="w-full"
          />
          {zeppError && (
            <div className="timeline-error" style={{ fontSize: '0.78rem' }}>
              {zeppError}
            </div>
          )}
          <div className="account-form-actions">
            <Button
              onClick={() => void loginZepp()}
              disabled={zeppBusy || !zeppEmail.trim() || !zeppPassword}
            >
              <AppIcon name="login" size={18} />
              <span>{zeppBusy ? 'Входим…' : 'Войти и привязать'}</span>
            </Button>
            <Button
              severity="secondary"
              text
              onClick={() => setZeppLoginOpen(false)}
              disabled={zeppBusy}
            >
              Отмена
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        visible={garminOpen}
        onHide={closeGarmin}
        header="Подключение Garmin"
        className="garmin-login-dialog mobile-compact-dialog"
        style={{ width: '440px', maxWidth: '96vw' }}
        modal
      >
        <div className="account-form">
          {garminMfaMethod ? (
            <>
              <div className="account-hint">
                Garmin попросил подтвердить вход. Введите код, который пришёл
                ({garminMfaMethod === 'email' ? 'на почту' : 'в SMS или приложение'}).
              </div>
              {garminNotice && (
                <div className="account-hint">{garminNotice}</div>
              )}
              <InputText
                value={garminCode}
                onChange={(e) => setGarminCode(e.target.value)}
                placeholder="Код подтверждения"
                aria-label="Код подтверждения Garmin"
                autoComplete="one-time-code"
                className="w-full"
              />
              {garminError && (
                <div className="timeline-error" style={{ fontSize: '0.78rem' }}>
                  {garminError}
                </div>
              )}
              <div className="account-form-actions">
                <Button
                  onClick={() => void confirmGarminMfa()}
                  disabled={garminBusy || !garminCode.trim()}
                >
                  <AppIcon name="check" size={18} />
                  <span>{garminBusy ? 'Проверяем…' : 'Подтвердить'}</span>
                </Button>
                <Button
                  severity="secondary"
                  text
                  onClick={() => {
                    setGarminMfaMethod(null);
                    setGarminCode('');
                    setGarminError(null);
                  }}
                  disabled={garminBusy}
                >
                  Назад
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="account-hint">
                Чтобы синхронизировать тренировки Garmin, введите email и пароль
                от аккаунта Garmin Connect. Мы войдём сами, дальше доступ
                работает по токенам Garmin. Пароль не сохраняем и не передаём
                третьим лицам. Отключить можно в любой момент — сохранённый
                доступ сразу удаляется.
              </div>
              <InputText
                value={garminEmail}
                onChange={(e) => setGarminEmail(e.target.value)}
                placeholder="Email Garmin Connect"
                aria-label="Email Garmin Connect"
                autoComplete="username"
                className="w-full"
              />
              <label className="sr-only" htmlFor="account-garmin-password">
                Пароль Garmin Connect
              </label>
              <Password
                inputId="account-garmin-password"
                value={garminPassword}
                onChange={(e) => setGarminPassword(e.target.value)}
                placeholder="Пароль Garmin Connect"
                feedback={false}
                toggleMask
                autoComplete="current-password"
                className="w-full"
                inputClassName="w-full"
              />
              {garminError && (
                <div className="timeline-error" style={{ fontSize: '0.78rem' }}>
                  {garminError}
                </div>
              )}
              <div className="account-form-actions">
                <Button
                  onClick={() => void connectGarmin()}
                  disabled={
                    garminBusy ||
                    !garminEmail.trim() ||
                    !garminPassword
                  }
                >
                  <AppIcon name="login" size={18} />
                  <span>{garminBusy ? 'Входим…' : 'Подключить Garmin'}</span>
                </Button>
                <Button
                  severity="secondary"
                  text
                  onClick={closeGarmin}
                  disabled={garminBusy}
                >
                  Отмена
                </Button>
              </div>
            </>
          )}
        </div>
      </Dialog>
    </div>
  );
}
