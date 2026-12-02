// src/components/OwnerPanel.tsx
//
// Настройки владельца: бренд, диагностика сервера, расходы Cloud.ru,
// роли пользователей и расход токенов ИИ (с деньгами по периодам).

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';

import {
  api,
  type AdminCloud,
  type AdminSystem,
  type AdminUser,
  type AiUsageRow,
  type Role,
} from '../api';
import AppIcon from './AppIcon';
import FullscreenCard from './FullscreenCard';

interface Props {
  onConfigChanged: () => void;
  onOpenMethodology: () => void;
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
  const [env, setEnv] = useState<'production' | 'development'>('development');
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [aiUsage, setAiUsage] = useState<AiUsageRow[]>([]);
  const [system, setSystem] = useState<AdminSystem | null>(null);
  const [cloud, setCloud] = useState<AdminCloud | null>(null);
  const [systemBusy, setSystemBusy] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [syncToken, setSyncToken] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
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
      });
      setNotice('Названия сохранены');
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

  const changeRole = async (target: AdminUser, role: Role) => {
    setError(null);
    try {
      await api.adminSetRole(target.id, role);
      await loadAdmin();
    } catch (err) {
      setError(
        (err as Error).message === 'last_owner'
          ? 'Нельзя оставить систему без владельца'
          : 'Не удалось изменить роль'
      );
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

  return (
    <>
      {(error || notice) && (
        <div className={error ? 'timeline-error' : 'account-notice'}>
          {error ?? notice}
        </div>
      )}

      <section className="account-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="admin_panel_settings" size={20} /> Владелец
          </span>
        </div>

        <div className="account-subtitle">Название приложения</div>
        <div className="account-row">
          <span className="account-label">Показывать сейчас</span>
          <b>{env === 'production' ? prodBrand : devBrand}</b>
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
        <Button onClick={() => void saveSettings()}>
          <AppIcon name="save" size={18} />
          <span>Сохранить</span>
        </Button>
      </section>

      <FullscreenCard />

      <section className="account-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="sync" size={20} /> Prana-Bindu
          </span>
        </div>
        <div className="account-hint">
          Токен для синхронизации: Prana-Bindu забирает прошедшие забеги,
          оценки и заметки из «Бегового журнала». Токен показывается один раз.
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
        <Button onClick={onOpenMethodology}>
          <AppIcon name="open_in_new" size={17} />
          <span>Открыть методику</span>
        </Button>
      </section>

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
                {system.load1.toFixed(2).replace('.', ',')} из {system.cpuCount}{' '}
                ядер
              </b>
            </div>
            <div className="account-row">
              <span className="account-label">Память</span>
              <b className={memPct >= 85 ? 'account-warn' : undefined}>
                {memPct}% · {gb(system.memTotalBytes - system.memFreeBytes)} из{' '}
                {gb(system.memTotalBytes)} ГБ
              </b>
            </div>
            <div className="account-row">
              <span className="account-label">Диск</span>
              <b className={diskPct >= 85 ? 'account-warn' : undefined}>
                {diskPct}% · {gb(system.diskTotalBytes - system.diskFreeBytes)} из{' '}
                {gb(system.diskTotalBytes)} ГБ
              </b>
            </div>
            <div className="account-row">
              <span className="account-label">API</span>
              <b>
                {duration(system.api.uptimeSec)} · {mb(system.api.rssBytes)} МБ
              </b>
            </div>
            <div className="account-row">
              <span className="account-label">База</span>
              <b>
                {mb(system.db.sizeBytes)} МБ · {system.db.connections} соед.
              </b>
            </div>
            <div className="account-row">
              <span className="account-label">Данные</span>
              <b>
                {system.counts.users} польз. · {system.counts.entries} записей ·{' '}
                {system.counts.aiCalls} запросов ИИ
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
          <div className="account-hint">Загружаем расход…</div>
        ) : !cloud.configured ? (
          <div className="account-hint">
            Не подключено. Нужен ключ сервисного аккаунта Cloud.ru с ролью
            администратора проекта: добавь в <code>.env</code> на сервере
            <code> CLOUDRU_KEY_ID</code>, <code>CLOUDRU_SECRET</code>,{' '}
            <code>CLOUDRU_PROJECT_ID</code> (и <code>CLOUDRU_AGREEMENT_ID</code>{' '}
            для баланса) и перезапусти API.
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
                <b className={cloud.agreementActive === false ? 'account-warn' : undefined}>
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
              <div className="account-hint">Расхода за месяц пока нет.</div>
            )}
          </>
        )}
      </section>

      <section className="account-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="group" size={20} /> Пользователи
          </span>
        </div>
        {adminUsers.map((user) => (
          <div key={user.id} className="account-row account-user-row">
            <span className="account-label">
              {user.display_name ?? user.username ?? user.email ?? user.id}
            </span>
            <Dropdown
              value={user.role}
              options={ROLE_OPTIONS}
              onChange={(e) => void changeRole(user, e.value as Role)}
              className="account-role"
            />
          </div>
        ))}
      </section>

      <section className="account-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="bolt" size={20} /> Токены ИИ
          </span>
          <span className="account-hint">
            сегодня {usd(totalToday)}
          </span>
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
                  <AppIcon name="expand_more" size={18} className="prep-chevron" />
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
    </>
  );
}
