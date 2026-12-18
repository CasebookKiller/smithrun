// src/components/ApiAccessCard.tsx
//
// «API и MCP» в аккаунте: персональные токены (read-only), адреса API v1
// и MCP-сервера, ссылка для подписки на .ics-календарь плана.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';

import {
  api,
  type ApiAuditEntry,
  type BillingState,
  type PersonalToken,
} from '../api';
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
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtAuditAction(action: string): string {
  if (action.startsWith('mcp:tools/call:')) {
    return `MCP · ${action.slice('mcp:tools/call:'.length)}`;
  }
  if (action.startsWith('mcp:resources/read:')) {
    return `MCP ресурс · ${action.slice('mcp:resources/read:'.length)}`;
  }
  if (action.startsWith('mcp:prompts/get:')) {
    return `MCP промпт · ${action.slice('mcp:prompts/get:'.length)}`;
  }
  if (action.startsWith('mcp:')) {
    return `MCP · ${action.slice('mcp:'.length)}`;
  }
  return action;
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
  const [expiresInDays, setExpiresInDays] = useState('90');
  const [accessMode, setAccessMode] = useState<'read' | 'read_write'>('read');
  const [audit, setAudit] = useState<ApiAuditEntry[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [billing, list, activity] = await Promise.all([
        api.billingMe().catch(() => null),
        api.accountTokens().catch(() => null),
        api.accountAgentActivity(30).catch(() => null),
      ]);
      setMe(billing);
      setTokens(list?.items ?? []);
      setAudit(activity?.items ?? []);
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
      const scopes =
        accessMode === 'read_write'
          ? [
              'read:profile',
              'read:activities',
              'read:wellness',
              'read:fitness',
              'read:plan',
              'read:races',
              'write:activities',
              'write:wellness',
              'write:plan',
              'write:profile',
            ]
          : [
              'read:profile',
              'read:activities',
              'read:wellness',
              'read:fitness',
              'read:plan',
              'read:races',
            ];
      const res = await api.createAccountToken(
        name.trim() || 'API-токен',
        scopes,
        Number(expiresInDays)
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
  const openCodeConfig = JSON.stringify(
    {
      $schema: 'https://opencode.ai/config.json',
      mcp: {
        servers: {
          smithrun: {
            type: 'remote',
            url: `${API_BASE}/mcp`,
            oauth: false,
            protocol: 'legacy',
            headers: {
              Authorization: `Bearer ${newToken ?? 'smr_pat_…'}`,
            },
          },
        },
      },
    },
    null,
    2
  );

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
          Личный токен открывает доступ к вашим данным СмитРан через
          собственный REST API v1 и MCP-сервер — для OpenCode, Claude Code,
          Cursor и других CLI/агентных клиентов. Срок действия и права
          (чтение/запись) задаются при создании токена.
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

            <div className="api-opencode">
              <div className="api-opencode-head">
                <span className="account-subtitle">
                  Подключение в OpenCode
                </span>
                <Button
                  size="small"
                  text
                  onClick={() =>
                    void copy(
                      openCodeConfig,
                      'Конфиг OpenCode скопирован.'
                    )
                  }
                >
                  <AppIcon name="content_copy" size={16} />
                  <span>Скопировать</span>
                </Button>
              </div>
              <pre className="dev-code api-opencode-code">
                <code>{openCodeConfig}</code>
              </pre>
              <div className="account-hint">
                Замените <code>smr_pat_…</code> на полный токен: он
                показывается один раз при создании. Если потеряли — создайте
                новый.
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

            <div className="api-token-form">
              <label className="api-token-field api-token-field--name">
                <span>Название токена</span>
                <InputText
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Например, OpenCode"
                  maxLength={80}
                  className="api-token-name"
                />
              </label>
              <label className="api-token-field">
                <span>Срок действия</span>
                <select
                  aria-label="Срок действия токена"
                  value={expiresInDays}
                  onChange={(event) => setExpiresInDays(event.target.value)}
                >
                  <option value="30">30 дней</option>
                  <option value="90">90 дней</option>
                  <option value="365">365 дней</option>
                  <option value="0">Бессрочно</option>
                </select>
              </label>
              <label className="api-token-field">
                <span>Права доступа</span>
                <select
                  aria-label="Права доступа токена"
                  value={accessMode}
                  onChange={(event) =>
                    setAccessMode(
                      event.target.value as 'read' | 'read_write'
                    )
                  }
                >
                  <option value="read">Только чтение</option>
                  <option value="read_write">Чтение и запись</option>
                </select>
              </label>
              <Button
                size="small"
                className="api-token-submit"
                disabled={creating}
                onClick={() => void createToken()}
              >
                <AppIcon name="key" size={16} />
                <span>{creating ? 'Создаём…' : 'Создать токен'}</span>
              </Button>
            </div>
            <div className="account-hint">
              Токены со сроком автоматически перестают работать в указанную
              дату. Write-скоупы позволяют агенту менять RPE/заметки и
              кроссовки у пробежек, записывать wellness и редактировать только
              будущие тренировки плана.
            </div>

            {activeTokens.length > 0 ? (
              <div className="api-token-list">
                {activeTokens.map((token) => {
                  const expired = Boolean(
                    token.expiresAt &&
                      new Date(token.expiresAt).getTime() < Date.now()
                  );
                  const canWrite = token.scopes.some((scope) =>
                    scope.startsWith('write:')
                  );
                  return (
                    <div
                      className={`api-token-row${expired ? ' is-expired' : ''}`}
                      key={token.id}
                    >
                      <div className="api-token-info">
                        <b>{token.name}</b>
                        <code>{token.prefix}…</code>
                        <span className="api-token-meta">
                          {canWrite ? 'чтение и запись' : 'только чтение'}
                          {' · '}
                          {token.expiresAt
                            ? `${expired ? 'истёк' : 'действует до'} ${fmtDateTime(
                                token.expiresAt
                              )}`
                            : 'бессрочный'}
                        </span>
                        <span className="account-hint">
                          создан {fmtDateTime(token.createdAt)}
                          {token.lastUsedAt
                            ? ` · использован ${fmtDateTime(token.lastUsedAt)}`
                            : ' · ещё не использовался'}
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
                  );
                })}
              </div>
            ) : (
              <div className="account-hint">Токенов пока нет.</div>
            )}

            <div className="api-audit">
              <div className="account-subtitle">
                Журнал обращений агентов
              </div>
              {audit.length > 0 ? (
                <div className="api-audit-list">
                  {audit.slice(0, 20).map((entry) => (
                    <div className="api-audit-row" key={entry.id}>
                      <span className="api-audit-time">
                        {fmtDateTime(entry.createdAt)}
                      </span>
                      <span className="api-audit-agent">
                        {entry.tokenName
                          ? `${entry.tokenName} (${entry.tokenPrefix ?? ''}…)`
                          : 'Веб-сессия'}
                      </span>
                      <code className="api-audit-action">
                        {fmtAuditAction(entry.action)}
                      </code>
                      <span
                        className={`api-audit-status${
                          entry.status >= 400 ? ' is-error' : ''
                        }`}
                      >
                        {entry.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="account-hint">
                  Пока нет обращений через API или MCP.
                </div>
              )}
            </div>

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
