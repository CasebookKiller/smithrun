// src/components/SocialDiscoveryPanel.tsx
//
// Поиск аккаунтов бегунов, клубов и организаторов забегов в соцсетях.
// Кандидаты собираются из публичных страниц ПроБЕГ и ссылок забегов,
// скорингятся и ставятся в очередь на подписку.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputSwitch } from 'primereact/inputswitch';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import {
  api,
  type SocialAccount,
  type SocialDiscoveryStats,
  type VkAutopostOverview,
  type VkAutopostSettings,
} from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';
import { isVkMiniApp } from '../lib/miniApp';

const SOURCE_LABELS: Record<string, string> = {
  probeg_clubs: 'клубы ПроБЕГ',
  vk_search: 'поиск VK',
  vk_friends: 'друзья подписанных',
  vk_club_members: 'участники подписанных клубов',
  manual: 'вручную',
};

const PLATFORM_LABELS: Record<string, string> = {
  vk: 'VK',
  instagram: 'Instagram',
  telegram: 'Telegram',
  facebook: 'Facebook',
};

const STATUS_LABELS: Record<string, string> = {
  candidate: 'Кандидат',
  approved: 'Одобрен',
  rejected: 'Отклонён',
  followed: 'Подписан',
  follow_back: 'Взаимный',
  no_follow_back: 'Не подписался',
  unfollowed: 'Отписан',
  skipped: 'Пропущен',
};

function fmtDateTimeRu(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtIsoDateRu(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso.slice(0, 10);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

const KIND_LABELS: Record<string, string> = {
  club: 'клуб',
  race: 'забег',
  person: 'человек',
  unknown: 'аккаунт',
};

export default function SocialDiscoveryPanel() {
  const [items, setItems] = useState<SocialAccount[]>([]);
  const [stats, setStats] = useState<SocialDiscoveryStats | null>(null);
  const savedFilters = (() => {
    try {
      const raw = localStorage.getItem('smithrun_social_filters');
      const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      return {
        status: typeof parsed.status === 'string' ? parsed.status : 'candidate',
        platform: typeof parsed.platform === 'string' ? parsed.platform : 'all',
        gender: typeof parsed.gender === 'string' ? parsed.gender : 'all',
        activeOnly: parsed.activeOnly === true,
        query: typeof parsed.query === 'string' ? parsed.query : '',
      };
    } catch {
      return {
        status: 'candidate',
        platform: 'all',
        gender: 'all',
        activeOnly: false,
        query: '',
      };
    }
  })();
  const [status, setStatus] = useState(savedFilters.status);
  const [platform, setPlatform] = useState(savedFilters.platform);
  const [gender, setGender] = useState(savedFilters.gender);
  const [activeOnly, setActiveOnly] = useState(savedFilters.activeOnly);
  const [query, setQuery] = useState(savedFilters.query);
  const [vkQuery, setVkQuery] = useState('беговой клуб');
  const [vkOnlyNew, setVkOnlyNew] = useState(() => {
    try {
      return localStorage.getItem('smithrun_vk_only_new') !== '0';
    } catch {
      return true;
    }
  });
  const [manualText, setManualText] = useState('');
  const [vkToken, setVkToken] = useState('');
  const [vkOauthUrl, setVkOauthUrl] = useState<string | null>(null);
  const [vkStatus, setVkStatus] = useState<{
    configured: boolean;
    meta: {
      userId?: string | null;
      name?: string | null;
      screenName?: string | null;
      source?: string | null;
    } | null;
    apiAccess?: boolean | null;
    apiError?: string | null;
    redirectUri: string;
    appConfigured: boolean;
  } | null>(null);
  const vkMini = isVkMiniApp();
  const [autopost, setAutopost] = useState<VkAutopostOverview | null>(null);
  const [autopostSettings, setAutopostSettings] =
    useState<VkAutopostSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const apply = useCallback(
    (nextStats?: SocialDiscoveryStats) => {
      if (nextStats) setStats(nextStats);
    },
    []
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminSocial({
        status,
        platform,
        gender,
        activeOnly,
        q: query,
      });
      setItems(res.items);
      apply(res.stats);
    } catch {
      setError('Не удалось загрузить очередь аккаунтов.');
    } finally {
      setLoading(false);
    }
  }, [status, platform, gender, activeOnly, query, apply]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'smithrun_social_filters',
        JSON.stringify({ status, platform, gender, activeOnly, query })
      );
    } catch {
      /* localStorage может быть недоступен */
    }
  }, [status, platform, gender, activeOnly, query]);

  useEffect(() => {
    try {
      localStorage.setItem('smithrun_vk_only_new', vkOnlyNew ? '1' : '0');
    } catch {
      /* localStorage может быть недоступен */
    }
  }, [vkOnlyNew]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    api
      .adminSocialVkStatus()
      .then((res) => setVkStatus(res))
      .catch(() => undefined);
    api
      .adminSocialVkAutopost()
      .then((res) => {
        setAutopost(res);
        setAutopostSettings(res.settings);
      })
      .catch(() => undefined);
    const hash = window.location.hash;
    if (hash.includes('vk_token=ok')) {
      setNotice('VK_USER_TOKEN получен и сохранён.');
    } else if (hash.includes('vk_token=error')) {
      const params = new URLSearchParams(hash.split('?')[1] ?? '');
      setError(
        `Не удалось получить VK-токен${
          params.get('vk_reason') ? `: ${params.get('vk_reason')}` : ''
        }.`
      );
    }
  }, []);

  const discover = async (
    source: 'probeg_clubs' | 'manual' | 'vk_search'
  ) => {
    setBusy(source);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSocialDiscover({
        source,
        query: source === 'vk_search' ? vkQuery : undefined,
        onlyNew: source === 'vk_search' ? vkOnlyNew : undefined,
        text: source === 'manual' ? manualText : undefined,
      });
      apply(res.stats);
      const r = res.result;
      const parts = [
        Object.prototype.hasOwnProperty.call(r, 'found') ? `найдено ${r.found}` : null,
        Object.prototype.hasOwnProperty.call(r, 'added') ? `новых ${r.added}` : null,
        Object.prototype.hasOwnProperty.call(r, 'updated') ? `обновлено ${r.updated}` : null,
        Object.prototype.hasOwnProperty.call(r, 'skipped') ? `пропущено ${r.skipped}` : null,
      ].filter(Boolean);
      setNotice(parts.join(' · ') || 'Готово');
      if (source === 'manual') setManualText('');
      await load();
    } catch (err) {
      const code = (err as { message?: string }).message ?? '';
      setError(
        code === 'vk_user_token_required'
          ? 'Для поиска в VK нужен VK_USER_TOKEN в окружении API.'
          : code === 'query_required'
            ? 'Введите поисковый запрос.'
            : 'Не удалось выполнить поиск.'
      );
    } finally {
      setBusy(null);
    }
  };

  const changeStatus = async (
    item: SocialAccount,
    next: SocialAccount['status']
  ) => {
    setBusy(item.id);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSocialUpdate(item.id, { status: next });
      apply(res.stats);
      setItems((prev) =>
        next === status
          ? prev.map((row) => (row.id === item.id ? res.item : row))
          : prev.filter((row) => row.id !== item.id)
      );
    } catch {
      setError('Не удалось изменить статус аккаунта.');
    } finally {
      setBusy(null);
    }
  };

  const followOne = async (item: SocialAccount) => {
    setBusy(item.id);
    setError(null);
    setNotice(null);
    try {
      if (item.platform === 'vk' && vkApiReady && item.kind === 'club') {
        const res = await api.adminSocialFollow(item.id);
        apply(res.stats);
        setNotice(`Подписка отправлена: ${item.title ?? item.handle}`);
        setItems((prev) =>
          prev.map((row) => (row.id === item.id ? res.item : row))
        );
      } else {
        const res = await api.adminSocialUpdate(item.id, { status: 'followed' });
        apply(res.stats);
        setNotice(`Подписка отмечена: ${item.title ?? item.handle}.`);
        setItems((prev) =>
          prev.map((row) => (row.id === item.id ? res.item : row))
        );
      }
    } catch (err) {
      const code = (err as { message?: string }).message ?? '';
      setError(
        code === 'vk_user_token_required'
          ? 'Для автоподписки в VK нужен VK_USER_TOKEN.'
          : code === 'daily_follow_limit_reached'
            ? 'Дневной лимит подписок исчерпан (50).'
            : code === 'follow_manual_only'
              ? 'Для этой площадки автоподписка недоступна — открой профиль вручную.'
              : code === 'vk_friends_add_unavailable'
                ? 'VK больше не позволяет добавлять друзей через API — открой профиль, подпишись вручную и нажми «Подписался».'
                : 'Не удалось подписаться. Проверь токен и попробуй ещё раз.'
      );
    } finally {
      setBusy(null);
    }
  };

  const followApproved = async () => {
    setBusy('follow-approved');
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSocialFollowApproved(10);
      apply(res.stats);
      setNotice(
        `Обработано ${res.result.processed}, подписок ${res.result.followed}${
          res.result.errors.length
            ? `, ошибок ${res.result.errors.length}`
            : ''
        }`
      );
      await load();
    } catch (err) {
      const code = (err as { message?: string }).message ?? '';
      setError(
        code === 'vk_user_token_required'
          ? 'Для автоподписки в VK нужен VK_USER_TOKEN.'
          : 'Не удалось выполнить пакетную подписку.'
      );
    } finally {
      setBusy(null);
    }
  };

  const refreshAfterVk = async (nextStats?: SocialDiscoveryStats) => {
    if (nextStats) apply(nextStats);
    const res = await api.adminSocialVkStatus().catch(() => null);
    if (res) setVkStatus(res);
  };

  const startVkOAuth = async () => {
    setBusy('vk-oauth');
    setError(null);
    setNotice(null);
    setVkOauthUrl(null);
    // Открываем окно сразу по жесту пользователя, чтобы браузер не заблокировал
    // переход после асинхронного запроса. Если всплывающее окно запрещено —
    // покажем прямую ссылку в панели.
    const preOpened = window.open('', '_blank');
    try {
      const res = await api.adminSocialVkOAuthStart();
      if (res.redirectUri) {
        setVkStatus((prev) =>
          prev ? { ...prev, redirectUri: res.redirectUri } : prev
        );
      }
      setVkOauthUrl(res.url);
      if (preOpened) {
        preOpened.location.href = res.url;
      } else {
        setNotice(
          'Браузер не открыл новую вкладку — нажми «Открыть страницу VK ID» ниже.'
        );
      }
    } catch (err) {
      try {
        preOpened?.close();
      } catch {
        /* ignore */
      }
      const code = (err as { message?: string }).message ?? '';
      setError(
        code === 'vk_oauth_not_configured'
          ? 'VK OAuth не настроен: проверь VK_APP_ID и VK_APP_SECRET на сервере.'
          : 'Не удалось начать авторизацию VK.'
      );
    } finally {
      setBusy(null);
    }
  };

  const getVkMiniToken = async () => {
    setBusy('vk-mini');
    setError(null);
    setNotice(null);
    try {
      const mod = await import('@vkontakte/vk-bridge');
      const bridge = mod.default;
      const appIdRaw =
        new URLSearchParams(window.location.search).get('vk_app_id') ||
        '54981713';
      const appId = Number(appIdRaw) || 54981713;
      const data = (await bridge.send('VKWebAppGetAuthToken', {
        app_id: appId,
        scope: 'friends,groups',
      })) as { access_token?: string };
      const token = String(data?.access_token ?? '').trim();
      if (!token) throw new Error('empty_token');
      const res = await api.adminSocialVkSaveToken(token, 'mini_app');
      apply(res.stats);
      await refreshAfterVk(res.stats);
      setNotice('VK API токен из Mini App сохранён.');
    } catch (err) {
      const message = (err as { message?: string })?.message ?? '';
      setError(
        message === 'empty_token'
          ? 'VK не вернул токен. Попробуй ещё раз и разреши доступ.'
          : 'Не удалось получить токен через VK Mini App. Открой приложение внутри VK и разреши доступ friends/groups.'
      );
    } finally {
      setBusy(null);
    }
  };

  const saveManualVk = async () => {
    const token = vkToken.trim();
    if (!token) return;
    setBusy('vk-token');
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSocialVkSaveToken(token, 'manual');
      setVkToken('');
      apply(res.stats);
      await refreshAfterVk(res.stats);
      setNotice('VK_USER_TOKEN проверен и сохранён.');
    } catch {
      setError('Токен не принят VK. Проверь, что он действует и скопирован целиком.');
    } finally {
      setBusy(null);
    }
  };

  const clearVk = async () => {
    setBusy('vk-token');
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSocialVkClearToken();
      apply(res.stats);
      await refreshAfterVk(res.stats);
      setNotice('VK_USER_TOKEN удалён.');
    } catch {
      setError('Не удалось удалить VK-токен.');
    } finally {
      setBusy(null);
    }
  };

  const syncFriends = async () => {
    setBusy('sync-friends');
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSocialSyncFriends(10, 100);
      apply(res.stats);
      const r = res.result;
      setNotice(
        `Люди: обработано ${r.accountsProcessed}, взаимных ${r.mutual}, связей ${r.edgesFound}; клубы: обработано ${r.clubsProcessed}, участников ${r.clubMembersFound}; новых ${r.candidatesAdded}${
          r.errors.length ? `, ошибок ${r.errors.length}` : ''
        }`
      );
      await load();
    } catch (err) {
      const code = (err as { message?: string }).message ?? '';
      setError(
        code === 'vk_user_token_required'
          ? 'Нужен рабочий VK API токен.'
          : 'Не удалось обойти друзей подписанных.'
      );
    } finally {
      setBusy(null);
    }
  };

  const updateAutopost = async (patch: Partial<VkAutopostSettings>) => {
    if (!autopostSettings) return;
    setAutopostSettings({ ...autopostSettings, ...patch });
    setError(null);
    try {
      const res = await api.saveAdminSocialVkAutopost(patch);
      setAutopostSettings(res.settings);
      setNotice('Настройки автопубликации сохранены.');
    } catch {
      setError('Не удалось сохранить настройки автопубликации.');
    }
  };

  const checkActivity = async () => {
    setBusy('check-activity');
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSocialCheckActivity(25);
      apply(res.stats);
      const r = res.result;
      setNotice(
        `Проверка постов: просмотрено ${r.checked}, с постами за год ${r.withRecentPosts}${
          r.errors ? `, недоступно ${r.errors}` : ''
        }. Следующие пачки проверяются в фоне.`
      );
      await load();
    } catch {
      setError('Не удалось проверить активность в VK.');
    } finally {
      setBusy(null);
    }
  };

  const checkFollows = async () => {
    setBusy('check-follows');
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSocialCheckFollows(30);
      apply(res.stats);
      const r = res.result;
      setNotice(
        `Проверка подписок: проверено ${r.checked}, взаимных ${r.mutual}, не подписались за 30 дней ${r.noFollowBack}.`
      );
      await load();
    } catch {
      setError('Не удалось проверить подписки в VK.');
    } finally {
      setBusy(null);
    }
  };

  const publishPeriod = async (kind: 'week' | 'month') => {
    setBusy(`period-${kind}`);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSocialVkPublishPeriod(kind);
      setNotice(
        `${
          kind === 'week' ? 'Итоги недели' : 'Итоги месяца'
        } поставлены в очередь VK (${res.periodKey}).`
      );
      const overview = await api.adminSocialVkAutopost();
      setAutopost(overview);
      setAutopostSettings(overview.settings);
    } catch {
      setError('Не удалось поставить итоги периода в очередь VK.');
    } finally {
      setBusy(null);
    }
  };

  const exportManual = async () => {
    setBusy('export');
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSocialExport('vk,instagram,telegram');
      const blob = new Blob([res.text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'smithrun-social-links.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice(
        `Список ссылок для ручной подписки: ${res.items.length} аккаунтов (файл smithrun-social-links.txt).`
      );
    } catch {
      setError('Не удалось выгрузить список ссылок.');
    } finally {
      setBusy(null);
    }
  };

  const vkReady = stats?.capabilities.vkUserToken === true;
  const vkLimited = vkReady && vkStatus?.apiAccess === false;
  const vkApiReady = vkReady && vkStatus?.apiAccess === true;
  const vkExpired = Boolean(
    vkLimited &&
      /(?:^|\D)5\D/.test(vkStatus?.apiError ?? '') &&
      /expired/i.test(vkStatus?.apiError ?? '')
  );
  const filtersActive =
    status !== 'candidate' ||
    platform !== 'all' ||
    gender !== 'all' ||
    activeOnly ||
    query.trim() !== '';
  const resetFilters = () => {
    setStatus('candidate');
    setPlatform('all');
    setGender('all');
    setActiveOnly(false);
    setQuery('');
  };

  return (
    <div className="social-panel">
      <div className="social-panel-notices" aria-live="polite">
        {notice && <div className="account-notice">{notice}</div>}
        {error && <div className="account-error">{error}</div>}
      </div>

      <section className="account-card social-setup-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="tune" size={20} /> Подключение и автопубликация
          </span>
          <span
            className={`social-status${
              vkReady && !vkLimited
                ? ' is-approved'
                : vkLimited
                  ? ' is-rejected'
                  : ''
            }`}
          >
            {vkLimited
              ? vkExpired
                ? 'токен истёк'
                : 'нужен доступ к API'
              : vkReady
                ? 'VK API готов'
                : 'VK не подключён'}
          </span>
        </div>
        <div className="account-hint">
          Подключите VK и настройте автопубликацию карточек пробежек и итогов
          периода. Сбор аккаунтов и очередь подписок — ниже.
        </div>

        <details className="social-vk-box social-vk-fold">
          <summary className="social-vk-head">
            <b>VK_USER_TOKEN</b>
            <span
              className={`social-status${
                vkReady && !vkLimited ? ' is-approved' : ''
              }`}
            >
              {vkExpired
                ? 'токен истёк — войти заново'
                : vkLimited
                ? 'токен ограничен'
                : vkReady
                  ? `подключён${
                      stats?.capabilities.vkUserMeta?.name
                        ? ` · ${stats.capabilities.vkUserMeta.name}`
                        : ''
                    }${
                      (vkStatus?.meta ?? stats?.capabilities.vkUserMeta)
                        ?.screenName
                        ? ` (@${
                            (vkStatus?.meta ??
                              stats?.capabilities.vkUserMeta
                            )?.screenName
                          })`
                        : ''
                    }`
                  : 'не подключён'}
            </span>
            <AppIcon
              name="expand_more"
              size={18}
              className="social-vk-fold-chevron"
            />
          </summary>
          <div className="account-fold-body">
          {(vkStatus?.meta?.source || vkStatus?.meta?.userId) && (
            <div className="social-vk-redirect">
              Профиль: {vkStatus?.meta?.name ?? '—'}
              {vkStatus?.meta?.screenName
                ? ` (@${vkStatus.meta.screenName})`
                : ''}
              {vkStatus?.meta?.userId ? ` · id ${vkStatus.meta.userId}` : ''}
              {vkStatus?.meta?.source
                ? ` · источник: ${vkStatus.meta.source}`
                : ''}
            </div>
          )}
          <div className="account-hint">
            Токен хранится в базе в зашифрованном виде. Для поиска людей и
            автоподписки нужен VK API-токен с правами <code>friends</code> и{' '}
            <code>groups</code>.
            {vkLimited
              ? vkExpired
                ? ` Токен истёк (${vkStatus?.apiError ?? 'access_token has expired'}). Нажми «Получить через VK ID» — новый токен будет обновляться автоматически.`
                : ` Сейчас токен ограничен (${vkStatus?.apiError ?? 'ошибка API 1051'}) — нужен токен с расширенными доступами.`
              : vkApiReady
                ? ' Доступ к VK API активен: можно искать людей в беговых сообществах VK и отправлять заявки.'
                : ''}
          </div>
          <div className="social-vk-row">
            {vkMini ? (
              <Button
                size="small"
                disabled={busy != null}
                onClick={() => void getVkMiniToken()}
              >
                <AppIcon name="key" size={16} />
                <span>
                  {busy === 'vk-mini'
                    ? 'Получаем токен…'
                    : 'Получить VK API токен (Mini App)'}
                </span>
              </Button>
            ) : (
              <a
                className="social-vk-open-link"
                href="https://vk.ru/app54981713"
                target="_blank"
                rel="noreferrer"
              >
                Открыть СмитРан в VK Mini App ↗ и получить API-токен там
              </a>
            )}
            {!vkMini && (
              <Button
                size="small"
                disabled={busy != null}
                onClick={() => void startVkOAuth()}
              >
                <AppIcon name="login" size={16} />
                <span>
                  {busy === 'vk-oauth'
                    ? 'Переходим в VK…'
                    : 'Получить через VK ID'}
                </span>
              </Button>
            )}
            {vkReady && (
              <Button
                size="small"
                text
                severity="danger"
                disabled={busy != null}
                onClick={() => void clearVk()}
              >
                Удалить токен
              </Button>
            )}
          </div>
          {vkOauthUrl && (
            <div className="social-vk-redirect">
              <a
                className="social-vk-open-link"
                href={vkOauthUrl}
                target="_blank"
                rel="noreferrer"
              >
                Открыть страницу VK ID ↗
              </a>
            </div>
          )}
          {vkStatus?.redirectUri && (
            <div className="social-vk-redirect">
              Redirect URI для приложения VK:{' '}
              <code>{vkStatus.redirectUri}</code>
            </div>
          )}
          <div className="social-vk-manual">
            <InputText
              type="password"
              value={vkToken}
              onChange={(e) => setVkToken(e.target.value)}
              placeholder="Или вставить готовый VK user token"
            />
            <Button
              size="small"
              outlined
              disabled={busy != null || !vkToken.trim()}
              onClick={() => void saveManualVk()}
            >
              Сохранить токен
            </Button>
          </div>
          </div>
        </details>

        <details className="social-vk-box social-vk-fold social-autopost">
          <summary className="social-vk-head">
            <b>Автопубликация пробежек в VK</b>
            <span
              className={`social-status${
                autopostSettings?.enabled ? ' is-approved' : ''
              }`}
            >
              {autopostSettings?.enabled ? 'включена' : 'выключена'}
            </span>
            <AppIcon
              name="expand_more"
              size={18}
              className="social-vk-fold-chevron"
            />
          </summary>
          <div className="account-fold-body">
          <div className="account-hint">
            Пост 4:5 — «Цифры», «График», «Трек»; истории 9:16 — те же три
            карточки: «Цифры», «График», «Трек». Если фото пробежки
            загружено, оно становится фоном. Если «Только если загружено
            фото» выключено, пробежка публикуется и без фото — на случайном
            фоне из набора карточек. В субботу выходит хитмэп недели, в конце
            месяца (после последней пробежки месяца по плану) — хитмэп
            недели и месяца.
          </div>
          {autopost?.latestRun && (
            <div className="social-actions">
              <Button
                size="small"
                outlined
                onClick={() => {
                  const id = autopost.latestRun?.trackId;
                  if (!id) return;
                  window.location.hash = `#/training?tab=runs&run=${encodeURIComponent(id)}`;
                }}
              >
                <AppIcon name="open_in_new" size={16} />
                <span>Открыть детали последней пробежки</span>
              </Button>
              <span className="prep-hint">
                {fmtIsoDateRu(autopost.latestRun.date)}
                {autopost.latestRun.distanceKm != null
                  ? ` · ${String(autopost.latestRun.distanceKm).replace('.', ',')} км`
                  : ''}
                {autopost.latestRun.hasPhoto
                  ? ' · фото добавлено'
                  : ' · фото ещё не загружено'}
              </span>
            </div>
          )}
          {autopostSettings && (
            <>
              <div className="social-switch-grid">
                {(
                  [
                    ['enabled', 'Автопубликация', 'Главный переключатель'],
                    [
                      'runCards',
                      'Карточки пробежек',
                      'После синхронизации пробежки',
                    ],
                    [
                      'requirePhoto',
                      'Только если загружено фото',
                      'Выключено — публиковать и без фото, на случайном фоне',
                    ],
                    [
                      'wall',
                      'Пост на стену 4:5',
                      'Цифры, график и трек в одном посте',
                    ],
                    ['story', 'История 9:16', 'Минимум цифр и фото'],
                    ['weekly', 'Хитмэп недели', 'В субботу вечером'],
                    [
                      'monthly',
                      'Хитмэп месяца',
                      'После последней пробежки месяца по плану',
                    ],
                  ] as Array<[keyof VkAutopostSettings, string, string]>
                ).map(([key, title, hint]) => (
                  <div className="social-switch-row" key={key}>
                    <div className="social-switch-text">
                      <b>{title}</b>
                      <span>{hint}</span>
                    </div>
                    <InputSwitch
                      checked={Boolean(autopostSettings[key])}
                      onChange={(event) =>
                        void updateAutopost({ [key]: Boolean(event.value) })
                      }
                      aria-label={title}
                    />
                  </div>
                ))}
              </div>
              <div className="social-choice-row">
                <div className="social-choice-group">
                  <span className="social-choice-label">
                    Задержка перед публикацией
                  </span>
                  <div className="prep-chips">
                    {[0, 5, 15, 30, 60].map((minutes) => (
                      <button
                        key={minutes}
                        type="button"
                        className={`prep-chip${
                          autopostSettings.delayMinutes === minutes
                            ? ' is-active'
                            : ''
                        }`}
                        aria-pressed={
                          autopostSettings.delayMinutes === minutes
                        }
                        onClick={() =>
                          void updateAutopost({ delayMinutes: minutes })
                        }
                      >
                        {minutes === 0
                          ? 'сразу'
                          : minutes === 60
                            ? '1 час'
                            : `${minutes} мин`}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="social-choice-group">
                  <span className="social-choice-label">
                    Итоги периода (МСК)
                  </span>
                  <div className="prep-chips">
                    {[12, 15, 18, 19, 20, 21, 22].map((hour) => (
                      <button
                        key={hour}
                        type="button"
                        className={`prep-chip${
                          autopostSettings.publishHour === hour
                            ? ' is-active'
                            : ''
                        }`}
                        aria-pressed={autopostSettings.publishHour === hour}
                        onClick={() =>
                          void updateAutopost({ publishHour: hour })
                        }
                      >
                        {String(hour).padStart(2, '0')}:00
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="social-actions">
                <Button
                  size="small"
                  outlined
                  disabled={busy != null}
                  onClick={() => void publishPeriod('week')}
                >
                  <AppIcon name="event" size={16} />
                  <span>
                    {busy === 'period-week'
                      ? 'Ставим в очередь…'
                      : 'Опубликовать итоги недели'}
                  </span>
                </Button>
                <Button
                  size="small"
                  outlined
                  disabled={busy != null}
                  onClick={() => void publishPeriod('month')}
                >
                  <AppIcon name="calendar_month" size={16} />
                  <span>
                    {busy === 'period-month'
                      ? 'Ставим в очередь…'
                      : 'Опубликовать итоги месяца'}
                  </span>
                </Button>
              </div>
            </>
          )}
          {autopost &&
            (autopost.recentRuns.length > 0 ||
              autopost.recentPeriods.length > 0) && (
              <div className="social-autopost-recent">
                {autopost.recentRuns.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className={`social-publication is-${
                      item.status === 'sent' || item.status === 'partial'
                        ? 'ok'
                        : item.status === 'failed'
                          ? 'fail'
                          : 'pending'
                    }`}
                  >
                    <span>
                      Пробежка {fmtIsoDateRu(item.date)}
                      {item.status === 'queued' && item.scheduledAt
                        ? ` · отправка ${fmtDateTimeRu(item.scheduledAt)}`
                        : item.status === 'sent' && item.sentAt
                          ? ` · отправлено ${fmtDateTimeRu(item.sentAt)}`
                          : ''}
                    </span>
                    <b>
                      {item.status === 'sent'
                        ? 'опубликовано'
                        : item.status === 'partial'
                          ? 'частично'
                          : item.status === 'failed'
                            ? 'ошибка'
                            : item.status === 'sending'
                              ? 'отправляется'
                              : 'в очереди'}
                    </b>
                    {(item.wallError || item.storyError) && (
                      <span className="social-publication-error">
                        {(item.wallError || item.storyError || '').slice(0, 120)}
                      </span>
                    )}
                  </div>
                ))}
                {autopost.recentPeriods.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className={`social-publication is-${
                      item.status === 'sent' || item.status === 'partial'
                        ? 'ok'
                        : item.status === 'failed'
                          ? 'fail'
                          : 'pending'
                    }`}
                  >
                    <span>
                      {item.label}
                      {item.status === 'queued' && item.scheduledAt
                        ? ` · отправка ${fmtDateTimeRu(item.scheduledAt)}`
                        : item.status === 'sent' && item.sentAt
                          ? ` · отправлено ${fmtDateTimeRu(item.sentAt)}`
                          : ''}
                    </span>
                    <b>
                      {item.status === 'sent'
                        ? 'опубликовано'
                        : item.status === 'partial'
                          ? 'частично'
                          : item.status === 'failed'
                            ? 'ошибка'
                            : item.status === 'sending'
                              ? 'отправляется'
                              : 'в очереди'}
                    </b>
                    {(item.wallError || item.storyError) && (
                      <span className="social-publication-error">
                        {(item.wallError || item.storyError || '').slice(0, 120)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </details>

        <details className="social-vk-box social-vk-fold social-collect">
          <summary className="social-vk-head">
            <b>Сбор и импорт аккаунтов</b>
            <span className="social-status">
              клубы, поиск людей, ссылки
            </span>
            <AppIcon
              name="expand_more"
              size={18}
              className="social-vk-fold-chevron"
            />
          </summary>
          <div className="account-fold-body">
            <div className="account-hint">
              «Клубы ПроБЕГ» собирает беговые клубы, «Найти людей в VK»
              обходит участников беговых сообществ, «Обойти друзей и
              участников клубов» добавляет друзей подписанных людей и
              открытых участников подписанных клубов.
            </div>
            <div className="social-actions">
              <Button
                size="small"
                disabled={busy != null}
                onClick={() => void discover('probeg_clubs')}
              >
                <AppIcon name="groups" size={16} />
                <span>
                  {busy === 'probeg_clubs' ? 'Собираем…' : 'Клубы ПроБЕГ'}
                </span>
              </Button>
              <Button
                size="small"
                outlined
                disabled={busy != null || !vkApiReady}
                title={vkApiReady ? undefined : 'Нужен рабочий VK API токен'}
                onClick={() => void discover('vk_search')}
              >
                <AppIcon name="person_search" size={16} />
                <span>
                  {busy === 'vk_search' ? 'Ищем…' : 'Найти людей в VK'}
                </span>
              </Button>
              <Button
                size="small"
                outlined
                disabled={busy != null || !vkApiReady}
                title={vkApiReady ? undefined : 'Нужен рабочий VK API токен'}
                onClick={() => void syncFriends()}
              >
                <AppIcon name="diversity_3" size={16} />
                <span>
                  {busy === 'sync-friends'
                    ? 'Обходим…'
                    : 'Обойти друзей и участников клубов'}
                </span>
              </Button>
              <Button
                size="small"
                outlined
                disabled={busy != null || !vkApiReady}
                title={
                  vkApiReady
                    ? 'Проверить, были ли посты на стене за последний год'
                    : 'Нужен рабочий VK API токен'
                }
                onClick={() => void checkActivity()}
              >
                <AppIcon name="history" size={16} />
                <span>
                  {busy === 'check-activity'
                    ? 'Проверяем посты…'
                    : 'Проверить посты за год'}
                </span>
              </Button>
              <Button
                size="small"
                outlined
                disabled={busy != null || !vkApiReady}
                title={
                  vkApiReady
                    ? 'Проверить, кто из подписанных людей VK не подписался в ответ за 30 дней'
                    : 'Нужен рабочий VK API токен'
                }
                onClick={() => void checkFollows()}
              >
                <AppIcon name="how_to_reg" size={16} />
                <span>
                  {busy === 'check-follows'
                    ? 'Проверяем подписки…'
                    : 'Проверить подписки (30 дней)'}
                </span>
              </Button>
              <Button
                size="small"
                outlined
                disabled={busy != null}
                onClick={() => void exportManual()}
              >
                <AppIcon name="download" size={16} />
                <span>
                  {busy === 'export'
                    ? 'Готовим файл…'
                    : 'Скачать VK + Instagram + Telegram'}
                </span>
              </Button>
            </div>

            {vkReady && (
              <div className="social-field">
                <span className="social-choice-label">
                  Запрос для поиска людей в VK
                </span>
                <InputText
                  value={vkQuery}
                  onChange={(e) => setVkQuery(e.target.value)}
                  placeholder="Например: беговой клуб или бег Москва"
                />
                <div className="social-switch-row social-only-new">
                  <div className="social-switch-text">
                    <b>Только новые</b>
                    <span>
                      Пропускать аккаунты, которые уже есть в базе, — в том
                      числе подписанные и отклонённые
                    </span>
                  </div>
                  <InputSwitch
                    checked={vkOnlyNew}
                    onChange={(event) => setVkOnlyNew(Boolean(event.value))}
                    aria-label="Только новые аккаунты"
                  />
                </div>
              </div>
            )}

            <div className="social-field">
              <span className="social-choice-label">
                Добавить ссылки вручную
              </span>
              <InputTextarea
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                rows={2}
                placeholder="https://vk.com/…, https://instagram.com/…, https://t.me/…"
              />
              <div>
                <Button
                  size="small"
                  outlined
                  disabled={busy != null || !manualText.trim()}
                  onClick={() => void discover('manual')}
                >
                  <AppIcon name="add_link" size={16} />
                  <span>Добавить ссылки</span>
                </Button>
              </div>
            </div>
          </div>
        </details>
      </section>

      <section className="account-card social-queue-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="group_add" size={20} /> Аккаунты бегунов
          </span>
          {stats && (
            <span className="social-count">{stats.all} в базе</span>
          )}
        </div>
        <div className="social-stats">
          <span className="social-stat">
            <span>Всего</span>
            <b>{stats?.all ?? 0}</b>
          </span>
          <span className="social-stat">
            <span>К подписке</span>
            <b>
              {(stats?.byStatus.candidate ?? 0) +
                (stats?.byStatus.approved ?? 0) +
                (stats?.byStatus.skipped ?? 0)}
            </b>
          </span>
          <span className="social-stat">
            <span>Подписаны</span>
            <b>{stats?.byStatus.followed ?? 0}</b>
          </span>
          <span className="social-stat">
            <span>Не подписываться</span>
            <b>{stats?.byStatus.rejected ?? 0}</b>
          </span>
          <span className="social-stat">
            <span>Не подписались</span>
            <b>{stats?.byStatus.no_follow_back ?? 0}</b>
          </span>
          <span className="social-stat">
            <span>Отписаны</span>
            <b>{stats?.byStatus.unfollowed ?? 0}</b>
          </span>
          <span className="social-stat">
            <span>Связи друзей</span>
            <b>{stats?.friendsEdges ?? 0}</b>
          </span>
          <span className="social-stat">
            <span>VK</span>
            <b>{stats?.byPlatform.vk ?? 0}</b>
          </span>
          <span className="social-stat">
            <span>Instagram</span>
            <b>{stats?.byPlatform.instagram ?? 0}</b>
          </span>
        </div>

        <div className="social-filter-bar">
          <div className="social-filter-group">
            <span className="social-choice-label">Статус</span>
            <div className="prep-chips">
              {(
                [
                  ['candidate', 'К подписке'],
                  ['followed', 'Подписанные'],
                  ['no_follow_back', 'Не подписались'],
                  ['unfollowed', 'Отписаны'],
                  ['rejected', 'Не подписываться'],
                  ['all', 'Все'],
                ] as Array<[string, string]>
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`prep-chip${status === value ? ' is-active' : ''}`}
                  aria-pressed={status === value}
                  onClick={() => setStatus(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="social-filter-group">
            <span className="social-choice-label">Площадка</span>
            <div className="prep-chips">
              {[
                ['all', 'Все'],
                ['vk', 'VK'],
                ['instagram', 'Instagram'],
                ['telegram', 'Telegram'],
                ['facebook', 'Facebook'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`prep-chip${platform === value ? ' is-active' : ''}`}
                  aria-pressed={platform === value}
                  onClick={() => setPlatform(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="social-filter-group">
            <span className="social-choice-label">Пол</span>
            <div className="prep-chips">
              {[
                ['all', 'Любой'],
                ['female', 'Женщины'],
                ['male', 'Мужчины'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`prep-chip${gender === value ? ' is-active' : ''}`}
                  aria-pressed={gender === value}
                  onClick={() => setGender(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="social-filter-group">
            <span className="social-choice-label">Активность</span>
            <div className="prep-chips">
              <button
                type="button"
                className={`prep-chip${activeOnly ? ' is-active' : ''}`}
                aria-pressed={activeOnly}
                onClick={() => setActiveOnly((value) => !value)}
              >
                С постами за последний год
              </button>
            </div>
          </div>
          <div className="social-filter-group social-filter-search">
            <span className="social-choice-label">Поиск</span>
            <div className="social-search-row">
              <span className="social-search-input">
                <AppIcon name="search" size={16} />
                <InputText
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Название, город, ник"
                  aria-label="Поиск по аккаунтам"
                />
              </span>
              {filtersActive && (
                <Button
                  size="small"
                  text
                  onClick={resetFilters}
                >
                  Сбросить
                </Button>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="account-hint social-loading">
            <LogoSpinner /> Загружаем очередь аккаунтов…
          </div>
        ) : items.length === 0 ? (
          <div className="social-empty">
            <AppIcon name="person_search" size={26} />
            <b>В этой выборке пока пусто</b>
            <span>
              {filtersActive
                ? 'Попробуйте сбросить фильтры или изменить запрос.'
                : 'Соберите аккаунты в блоке «Сбор и импорт аккаунтов» выше.'}
            </span>
            {filtersActive && (
              <Button size="small" outlined onClick={resetFilters}>
                Сбросить фильтры
              </Button>
            )}
          </div>
        ) : (
          <div className="social-list">
            {items.map((item) => (
              <article className="social-item" key={item.id}>
                <div className="social-item-info">
                <div className="social-item-avatar" aria-hidden="true">
                  {(item.title ?? item.handle ?? '?')
                    .trim()
                    .charAt(0)
                    .toUpperCase() || '?'}
                </div>
                <div className="social-item-main">
                  <div className="social-item-title">
                    <span className={`social-platform is-${item.platform}`}>
                      {PLATFORM_LABELS[item.platform] ?? item.platform}
                    </span>
                    <b>{item.title ?? item.handle ?? 'Без названия'}</b>
                    <span className="social-score" title="Релевантность">
                      {item.score}
                    </span>
                    <span className={`social-status is-${item.status}`}>
                      {STATUS_LABELS[item.status] ?? item.status}
                    </span>
                  </div>
                  <div className="social-item-meta">
                    {item.city && <span>{item.city}</span>}
                    <span>{KIND_LABELS[item.kind] ?? item.kind}</span>
                    <span>{SOURCE_LABELS[item.source] ?? item.source}</span>
                    {item.handle && <span>@{item.handle}</span>}
                    {item.last_post_at ? (
                      <span>пост {fmtIsoDateRu(item.last_post_at)}</span>
                    ) : item.activity_checked_at ? (
                      <span>нет постов за год</span>
                    ) : null}
                  </div>
                </div>
                </div>
                <div className="social-item-actions">
                  {item.status !== 'followed' && item.status !== 'follow_back' && (
                    <a
                      className="social-open-btn"
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Открыть профиль ↗
                    </a>
                  )}
                  {['candidate', 'approved', 'skipped'].includes(item.status) && (
                    <>
                      <Button
                        size="small"
                        disabled={busy === item.id}
                        onClick={() => void followOne(item)}
                      >
                        {item.platform === 'vk' &&
                        vkApiReady &&
                        item.kind === 'club'
                          ? 'Подписаться'
                          : 'Подписался'}
                      </Button>
                      <Button
                        size="small"
                        text
                        severity="danger"
                        disabled={busy === item.id}
                        onClick={() => void changeStatus(item, 'rejected')}
                      >
                        Не подписываться
                      </Button>
                    </>
                  )}
                  {item.status === 'no_follow_back' && (
                    <>
                      <Button
                        size="small"
                        severity="warning"
                        outlined
                        disabled={busy === item.id}
                        onClick={() => changeStatus(item, 'unfollowed')}
                      >
                        Отписался
                      </Button>
                      <Button
                        size="small"
                        text
                        disabled={busy === item.id}
                        onClick={() => void changeStatus(item, 'candidate')}
                      >
                        Вернуть в очередь
                      </Button>
                    </>
                  )}
                  {['followed', 'follow_back', 'rejected', 'unfollowed'].includes(
                    item.status
                  ) && (
                    <Button
                      size="small"
                      text
                      disabled={busy === item.id}
                      onClick={() => void changeStatus(item, 'candidate')}
                    >
                      Вернуть в очередь
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
