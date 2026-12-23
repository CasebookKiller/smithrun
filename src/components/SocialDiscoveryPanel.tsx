// src/components/SocialDiscoveryPanel.tsx
//
// Поиск аккаунтов бегунов, клубов и организаторов забегов в соцсетях.
// Кандидаты собираются из публичных страниц ПроБЕГ и ссылок забегов,
// скорингятся и ставятся в очередь на подписку.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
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
  skipped: 'Пропущен',
};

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
        query: typeof parsed.query === 'string' ? parsed.query : '',
      };
    } catch {
      return { status: 'candidate', platform: 'all', gender: 'all', query: '' };
    }
  })();
  const [status, setStatus] = useState(savedFilters.status);
  const [platform, setPlatform] = useState(savedFilters.platform);
  const [gender, setGender] = useState(savedFilters.gender);
  const [query, setQuery] = useState(savedFilters.query);
  const [vkQuery, setVkQuery] = useState('беговой клуб');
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
        q: query,
      });
      setItems(res.items);
      apply(res.stats);
    } catch {
      setError('Не удалось загрузить очередь аккаунтов.');
    } finally {
      setLoading(false);
    }
  }, [status, platform, gender, query, apply]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'smithrun_social_filters',
        JSON.stringify({ status, platform, gender, query })
      );
    } catch {
      /* localStorage может быть недоступен */
    }
  }, [status, platform, gender, query]);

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
      if (item.platform === 'vk' && vkApiReady) {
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
        `Друзья: обработано ${r.accountsProcessed}, взаимных ${r.mutual}, связей найдено ${r.edgesFound}, новых ${r.candidatesAdded}${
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

  return (
    <div className="social-panel">
      <section className="account-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="group_add" size={20} /> Аккаунты бегунов в соцсетях
          </span>
          <span className={`survey-state${vkReady && !vkLimited ? ' is-on' : ''}`}>
            {vkLimited
              ? 'токен без доступа к API'
              : vkReady
                ? 'VK API готов'
                : 'VK без user-токена'}
          </span>
        </div>
        <div className="account-hint">
          Алгоритм собирает публичные аккаунты клубов и организаторов из
          ПроБЕГ и ссылок забегов, убирает дубли и сортирует по релевантности.
          Для поиска людей и автоподписки в VK нужен <code>VK_USER_TOKEN</code>{' '}
          с правами <code>friends, groups</code>. Для Instagram и Telegram
          автоподписка недоступна через официальный API — такие аккаунты
          ставятся в очередь и отмечаются вручную.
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

        <div className="social-vk-box social-autopost">
          <div className="social-vk-head">
            <b>Автопубликация пробежек в VK</b>
            <span
              className={`social-status${
                autopostSettings?.enabled ? ' is-approved' : ''
              }`}
            >
              {autopostSettings?.enabled ? 'включена' : 'выключена'}
            </span>
          </div>
          <div className="account-hint">
            После загрузки фото к пробежке: пост 4:5 — «Цифры», «График»,
            «Трек»; история 9:16 — «Цифры» с минимумом цифр и фото. В субботу
            выходит хитмэп недели, в конце месяца (после последней пробежки
            месяца по плану) — хитмэп недели и месяца.
          </div>
          {autopostSettings && (
            <>
              <div className="social-autopost-grid">
                <label>
                  <input
                    type="checkbox"
                    checked={autopostSettings.enabled}
                    onChange={(e) =>
                      void updateAutopost({ enabled: e.target.checked })
                    }
                  />
                  Автопубликация включена
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={autopostSettings.runCards}
                    onChange={(e) =>
                      void updateAutopost({ runCards: e.target.checked })
                    }
                  />
                  Карточки пробежек
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={autopostSettings.wall}
                    onChange={(e) =>
                      void updateAutopost({ wall: e.target.checked })
                    }
                  />
                  Пост на стену 4:5
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={autopostSettings.story}
                    onChange={(e) =>
                      void updateAutopost({ story: e.target.checked })
                    }
                  />
                  История 9:16
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={autopostSettings.weekly}
                    onChange={(e) =>
                      void updateAutopost({ weekly: e.target.checked })
                    }
                  />
                  Хитмэп недели (суббота)
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={autopostSettings.monthly}
                    onChange={(e) =>
                      void updateAutopost({ monthly: e.target.checked })
                    }
                  />
                  Хитмэп месяца
                </label>
                <label>
                  <span>Задержка</span>
                  <select
                    value={autopostSettings.delayMinutes}
                    onChange={(e) =>
                      void updateAutopost({
                        delayMinutes: Number(e.target.value),
                      })
                    }
                  >
                    <option value={0}>сразу</option>
                    <option value={5}>5 мин</option>
                    <option value={15}>15 мин</option>
                    <option value={30}>30 мин</option>
                    <option value={60}>1 час</option>
                  </select>
                </label>
                <label>
                  <span>Итоги периода (МСК)</span>
                  <select
                    value={autopostSettings.publishHour}
                    onChange={(e) =>
                      void updateAutopost({
                        publishHour: Number(e.target.value),
                      })
                    }
                  >
                    {[12, 15, 18, 19, 20, 21, 22].map((hour) => (
                      <option key={hour} value={hour}>
                        {String(hour).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </label>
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
                      : 'Итоги недели'}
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
                      : 'Итоги месяца'}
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
                  <div key={item.id}>
                    Пробежка {item.date}: <b>{item.status}</b>
                    {item.wallError || item.storyError
                      ? ` — ${(item.wallError || item.storyError || '').slice(0, 120)}`
                      : ''}
                  </div>
                ))}
                {autopost.recentPeriods.slice(0, 3).map((item) => (
                  <div key={item.id}>
                    {item.label}: <b>{item.status}</b>
                    {item.wallError || item.storyError
                      ? ` — ${(item.wallError || item.storyError || '').slice(0, 120)}`
                      : ''}
                  </div>
                ))}
              </div>
            )}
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
                ? 'Обходим друзей…'
                : 'Обойти друзей подписанных'}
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
          <div className="social-vk-search">
            <InputText
              value={vkQuery}
              onChange={(e) => setVkQuery(e.target.value)}
              placeholder="Запрос для VK: бег Москва"
            />
          </div>
        )}

        <div className="social-manual">
          <InputTextarea
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            rows={3}
            placeholder="Ссылки вручную: https://vk.com/…, https://instagram.com/…, https://t.me/…"
          />
          <Button
            size="small"
            text
            disabled={busy != null || !manualText.trim()}
            onClick={() => void discover('manual')}
          >
            <AppIcon name="add_link" size={16} />
            <span>Добавить ссылки</span>
          </Button>
        </div>

        {notice && <div className="account-notice">{notice}</div>}
        {error && <div className="account-error">{error}</div>}
      </section>

      <section className="account-card">
        <div className="social-stats">
          <span>
            Всего: <b>{stats?.all ?? 0}</b>
          </span>
          <span>
            К подписке:{' '}
            <b>
              {(stats?.byStatus.candidate ?? 0) +
                (stats?.byStatus.approved ?? 0) +
                (stats?.byStatus.skipped ?? 0)}
            </b>
          </span>
          <span>
            Подписаны: <b>{stats?.byStatus.followed ?? 0}</b>
          </span>
          <span>
            Не подписываться:{' '}
            <b>{stats?.byStatus.rejected ?? 0}</b>
          </span>
          <span>
            Связи друзей: <b>{stats?.friendsEdges ?? 0}</b>
          </span>
          <span>
            VK: <b>{stats?.byPlatform.vk ?? 0}</b>
          </span>
          <span>
            Instagram: <b>{stats?.byPlatform.instagram ?? 0}</b>
          </span>
        </div>

        <div className="social-filters">
          <label>
            <span>Статус</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="candidate">К подписке</option>
              <option value="followed">Подписанные</option>
              <option value="rejected">Не подписываться</option>
              <option value="all">Все</option>
            </select>
          </label>
          <label>
            <span>Площадка</span>
            <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
              <option value="all">Все</option>
              <option value="vk">VK</option>
              <option value="instagram">Instagram</option>
              <option value="telegram">Telegram</option>
              <option value="facebook">Facebook</option>
            </select>
          </label>
          <label>
            <span>Пол</span>
            <select value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="all">Любой</option>
              <option value="female">Женщины</option>
              <option value="male">Мужчины</option>
            </select>
          </label>
          <label className="social-filter-q">
            <span>Поиск</span>
            <InputText
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Название, город, ник"
            />
          </label>
        </div>

        {loading ? (
          <div className="account-hint">
            <LogoSpinner /> Загружаем…
          </div>
        ) : items.length === 0 ? (
          <div className="account-hint">В этой выборке пока пусто.</div>
        ) : (
          <div className="social-list">
            {items.map((item) => (
              <article className="social-item" key={item.id}>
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
                        {item.platform === 'vk' && vkApiReady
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
                  {(item.status === 'followed' || item.status === 'follow_back') && (
                    <Button
                      size="small"
                      text
                      disabled={busy === item.id}
                      onClick={() => void changeStatus(item, 'candidate')}
                    >
                      Вернуть в очередь
                    </Button>
                  )}
                  {item.status === 'rejected' && (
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
