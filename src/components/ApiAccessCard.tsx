// src/components/ApiAccessCard.tsx
//
// «API и MCP» в аккаунте: персональные токены (read-only), адреса API v1
// и MCP-сервера, ссылка для подписки на .ics-календарь плана.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';

import { api, type BillingState, type PersonalToken } from '../api';
import { API_BASE } from '../config';
import { withBase } from '../lib/router';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

function fmtDateTime(value: string | null): string {
  if (!value) return '—';
  const normalized = value.includes('T')
    ? value
    : value.replace(' ', 'T');
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ApiAccessCard({
  proPlansEnabled = false,
}: {
  proPlansEnabled?: boolean;
}) {
  const [me, setMe] = useState<BillingState | null>(null);
  const [tokens, setTokens] = useState<PersonalToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [calendarUrl, setCalendarUrl] = useState<string | null>(null);
  const [calendarBusy, setCalendarBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [billing, list] = await Promise.all([
        api.billingMe().catch(() => null),
        api.accountTokens().catch(() => null),
      ]);
      setMe(billing);
      setTokens(list?.items ?? []);
    } catch {
      setError('Не удалось загрузить токены');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const locked = Boolean(
    proPlansEnabled &&
      me &&
      !(me.hasProAccess ?? me.isPro)
  );

  const copy = async (value: string, message: string) => {
    setNotice(null);
    setError(null);
    try {
      await navigator.clipboard.writeText(value);
      setNotice(message);
    } catch {
      setError('Не удалось скопировать — выделите текст вручную');
    }
  };

  const createToken = async () => {
    if (creating) return;
    setCreating(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.createAccountToken(
        name.trim() || 'API-токен'
      );
      setNewToken(res.token);
      setName('');
      setTokens((prev) => [res.item, ...prev]);
      setNotice('Токен создан. Скопируйте его — он показывается один раз.');
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'pro_required'
          ? 'API и MCP доступны в «СмитРан Про».'
          : 'Не удалось создать токен'
      );
    } finally {
      setCreating(false);
    }
  };

  const revokeToken = async (id: string) => {
    setError(null);
    setNotice(null);
    try {
      await api.revokeAccountToken(id);
      setTokens((prev) => prev.filter((item) => item.id !== id));
      setNotice('Токен отозван.');
    } catch {
      setError('Не удалось отозвать токен');
    }
  };

  const createCalendarLink = async () => {
    if (calendarBusy) return;
    setCalendarBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.accountCalendarLink();
      setCalendarUrl(res.url);
      setTokens((prev) => [res.item, ...prev]);
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'pro_required'
          ? 'Календарь плана доступен в «СмитРан Про».'
          : 'Не удалось создать ссылку календаря'
      );
    } finally {
      setCalendarBusy(false);
    }
  };

  const activeTokens = tokens.filter((token) => !token.revokedAt);

  return (
    <details className="account-card account-fold api-card">
      <summary className="account-card-head">
        <span className="account-title">
          <AppIcon name="hub" size={20} /> API и MCP для агентов
        </span>
        <AppIcon
          name="expand_more"
          size={18}
          className="account-fold-chevron"
        />
      </summary>
      <div className="account-fold-body">
        <div className="account-hint">
          Личный токен открывает read-only доступ к вашим данным СмитРан:
          активность, форма, wellness, план и прогноз — через собственный REST
          API v1 и MCP-сервер для Claude, ChatGPT, Cursor и других агентов.
        </div>

        {loading && !me && !tokens.length ? (
          <div className="api-loading">
            <LogoSpinner variant="dots" label="Загрузка токенов" />
          </div>
        ) : locked ? (
          <div className="account-hint">
            API и MCP доступны в тарифе «СмитРан Про».
          </div>
        ) : (
          <>
            {(error || notice) && (
              <div className={error ? 'account-error' : 'account-hint'}>
                {error ?? notice}
              </div>
            )}

            <div className="api-endpoints">
              <div className="api-endpoint">
                <span>MCP-сервер</span>
                <code>{API_BASE}/mcp</code>
              </div>
              <div className="api-endpoint">
                <span>REST API v1</span>
                <code>{API_BASE}/api/v1</code>
              </div>
            </div>

            {newToken && (
              <div className="api-token-reveal">
                <div className="api-token-reveal-head">
                  <b>Новый токен</b>
                  <Button
                    size="small"
                    text
                    onClick={() =>
                      void copy(newToken, 'Токен скопирован.')
                    }
                  >
                    <AppIcon name="content_copy" size={16} />
                    <span>Скопировать</span>
                  </Button>
                </div>
                <code className="api-token-value">{newToken}</code>
                <div className="account-hint">
                  Он показывается один раз. Передавайте в заголовке
                  Authorization: Bearer &lt;токен&gt;.
                </div>
              </div>
            )}

            <div className="api-token-create">
              <InputText
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Название токена, например Claude"
                maxLength={80}
                className="api-token-name"
              />
              <Button
                size="small"
                disabled={creating}
                onClick={() => void createToken()}
              >
                <AppIcon name="key" size={16} />
                <span>{creating ? 'Создаём…' : 'Создать токен'}</span>
              </Button>
            </div>

            {activeTokens.length > 0 ? (
              <div className="api-token-list">
                {activeTokens.map((token) => (
                  <div className="api-token-row" key={token.id}>
                    <div className="api-token-info">
                      <b>{token.name}</b>
                      <code>{token.prefix}…</code>
                      <span className="account-hint">
                        {fmtDateTime(token.createdAt)}
                        {token.lastUsedAt
                          ? ` · использован ${fmtDateTime(token.lastUsedAt)}`
                          : ''}
                      </span>
                    </div>
                    <Button
                      size="small"
                      text
                      severity="danger"
                      onClick={() => void revokeToken(token.id)}
                    >
                      Отозвать
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="account-hint">Токенов пока нет.</div>
            )}

            <div className="api-calendar">
              <div className="account-subtitle">
                Календарь тренировок (.ics)
              </div>
              <div className="account-hint">
                Подписка для Google Календаря, Apple Календаря или Outlook:
                тренировки плана и старты будут обновляться автоматически.
              </div>
              <div className="api-token-create">
                <Button
                  size="small"
                  outlined
                  disabled={calendarBusy}
                  onClick={() => void createCalendarLink()}
                >
                  <AppIcon name="calendar_month" size={16} />
                  <span>
                    {calendarBusy
                      ? 'Создаём ссылку…'
                      : 'Получить ссылку для календаря'}
                  </span>
                </Button>
              </div>
              {calendarUrl && (
                <div className="api-token-reveal">
                  <div className="api-token-reveal-head">
                    <b>Ссылка для подписки</b>
                    <Button
                      size="small"
                      text
                      onClick={() =>
                        void copy(
                          calendarUrl,
                          'Ссылка для календаря скопирована.'
                        )
                      }
                    >
                      <AppIcon name="content_copy" size={16} />
                      <span>Скопировать</span>
                    </Button>
                  </div>
                  <code className="api-token-value api-token-value--url">
                    {calendarUrl}
                  </code>
                  <div className="account-hint">
                    Добавьте её в календарь как подписку. Повторное нажатие
                    создаёт новую ссылку.
                  </div>
                </div>
              )}
            </div>

            <a className="api-docs-link" href={withBase('/developers')}>
              <AppIcon name="menu_book" size={16} />
              <span>
                Документация для разработчиков и LLM-агентов
              </span>
              <AppIcon name="chevron_right" size={16} />
            </a>
          </>
        )}
      </div>
    </details>
  );
}
