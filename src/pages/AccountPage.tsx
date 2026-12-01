// src/pages/AccountPage.tsx

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { Dialog } from 'primereact/dialog';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';
import { Password } from 'primereact/password';

import {
  api,
  type AdminUser,
  type AiUsageRow,
  type AthleteProfile,
  type Device,
  type Identity,
  type Role,
  type User,
} from '../api';
import AppIcon from '../components/AppIcon';
import SlideToConfirm from '../components/SlideToConfirm';

interface Props {
  user: User;
  onBack: () => void;
  onConfigChanged: () => void;
  onLogout: () => void | Promise<void>;
}

const ZEPP = 'zepp-direct';

const ROLE_LABELS: Record<Role, string> = {
  owner: 'Владелец',
  admin: 'Администратор',
  user: 'Пользователь',
};

const ROLE_OPTIONS = (Object.keys(ROLE_LABELS) as Role[]).map((r) => ({
  label: ROLE_LABELS[r],
  value: r,
}));

const SOCIALS = [
  { provider: 'telegram', label: 'Telegram', icon: 'send' },
  { provider: 'vk', label: 'VK', icon: 'groups' },
  { provider: 'max', label: 'MAX', icon: 'chat' },
];

export default function AccountPage({
  user,
  onBack,
  onConfigChanged,
  onLogout,
}: Props) {
  const isOwner = user.role === 'owner';

  const [devices, setDevices] = useState<Device[]>([]);
  const [identities, setIdentities] = useState<Identity[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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

  // Пароль
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPass2, setNewPass2] = useState('');
  const [passBusy, setPassBusy] = useState(false);

  // Owner: настройки и пользователи
  const [prodBrand, setProdBrand] = useState('');
  const [devBrand, setDevBrand] = useState('');
  const [env, setEnv] = useState<'production' | 'development'>('development');
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [loggingOut, setLoggingOut] = useState(false);
  const [profile, setProfile] = useState<AthleteProfile>({
    sex: null,
    age: null,
    weightKg: null,
  });
  const [profileBusy, setProfileBusy] = useState(false);
  const [aiUsage, setAiUsage] = useState<AiUsageRow[]>([]);

  const zepp = devices.find((d) => d.provider === ZEPP) ?? null;

  const load = useCallback(async () => {
    setError(null);
    try {
      const [acc, ids, prof] = await Promise.all([
        api.account(),
        api.identities(),
        api.profile(),
      ]);
      setDevices(acc.devices);
      setIdentities(ids.items);
      setProfile(prof.profile);
    } catch {
      setError('Не удалось загрузить аккаунт');
    }
  }, []);

  const loadAdmin = useCallback(async () => {
    if (!isOwner) return;
    try {
      const [s, u, usage] = await Promise.all([
        api.adminSettings(),
        api.adminUsers(),
        api.adminAiUsage(),
      ]);
      setProdBrand(s.brands.production);
      setDevBrand(s.brands.development);
      setEnv(s.activeEnv);
      setAdminUsers(u.items);
      setAiUsage(usage.items);
    } catch {
      setError('Не удалось загрузить настройки владельца');
    }
  }, [isOwner]);

  useEffect(() => {
    void load();
    void loadAdmin();
  }, [load, loadAdmin]);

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

  const saveProfile = async () => {
    setProfileBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.saveProfile(profile);
      setProfile(res.profile);
      setNotice('Профиль сохранён');
    } catch {
      setError('Не удалось сохранить профиль');
    } finally {
      setProfileBusy(false);
    }
  };

  return (
    <div className="timeline">
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <div className="brand">
          <AppIcon name="manage_accounts" size={22} />
          <span>Аккаунт</span>
        </div>
        <div className="header-spacer" />
      </header>

      <main className="timeline-main">
        {(error || notice) && (
          <div className={error ? 'timeline-error' : 'account-notice'}>
            {error ?? notice}
          </div>
        )}

        <section className="account-card">
          <div className="account-row">
            <span className="account-label">Пользователь</span>
            <b>{user.displayName ?? user.username ?? user.email}</b>
          </div>
          {user.email && (
            <div className="account-row">
              <span className="account-label">Email</span>
              <span>{user.email}</span>
            </div>
          )}
          <div className="account-row">
            <span className="account-label">Роль</span>
            <b>{ROLE_LABELS[user.role]}</b>
          </div>
        </section>

        {/* Вход и безопасность */}
        <section className="account-card">
          <div className="account-card-head">
            <span className="account-title">
              <AppIcon name="shield" size={20} /> Вход и безопасность
            </span>
          </div>

          <div className="account-subtitle">Пароль</div>
          <Password
            value={curPass}
            onChange={(e) => setCurPass(e.target.value)}
            placeholder="Текущий пароль"
            feedback={false}
            toggleMask
            className="w-full"
            inputClassName="w-full"
          />
          <Password
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            placeholder="Новый пароль"
            feedback={false}
            toggleMask
            className="w-full"
            inputClassName="w-full"
          />
          <Password
            value={newPass2}
            onChange={(e) => setNewPass2(e.target.value)}
            placeholder="Новый пароль ещё раз"
            feedback={false}
            toggleMask
            className="w-full"
            inputClassName="w-full"
          />
          <Button
            onClick={() => void changePassword()}
            disabled={passBusy || !curPass || !newPass}
          >
            <AppIcon name="lock_reset" size={18} />
            <span>{passBusy ? 'Меняем…' : 'Сменить пароль'}</span>
          </Button>

          <div className="account-subtitle">Соцсети</div>
          {SOCIALS.map((s) => {
            const linked = identities.find((i) => i.provider === s.provider);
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
                ) : (
                  <Button text disabled>
                    Скоро
                  </Button>
                )}
              </div>
            );
          })}
        </section>

        {/* Устройства */}
        <section className="account-card">
          <div className="account-card-head">
            <span className="account-title">
              <AppIcon name="watch" size={20} /> Устройства
            </span>
          </div>

          {zepp ? (
            <>
              <div className="account-row">
                <span className="account-label">Zepp</span>
                <b>{zepp.label ?? 'без названия'}</b>
              </div>
              <div className="account-row">
                <span className="account-label">Токен</span>
                <span className="account-mono">{zepp.hint}</span>
              </div>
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
            <div className="account-empty">
              <AppIcon name="watch_off" size={32} />
              <div>Zepp не привязан</div>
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
          )}

          {formOpen && isOwner && (
            <div className="account-form">
              <Password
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
                className="w-full"
              />
              <InputText
                value={zeppUserId}
                onChange={(e) => setZeppUserId(e.target.value)}
                placeholder="User ID Zepp (обязательно)"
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
        </section>

        <details className="account-card account-profile">
          <summary className="account-card-head account-profile-head">
            <span className="account-title">
              <AppIcon name="person" size={20} /> Профиль
            </span>
            <AppIcon
              name="expand_more"
              size={18}
              className="account-profile-chevron"
            />
          </summary>
          <div className="account-hint">
            Пол, возраст и вес передаются в ИИ, если Zepp их не отдаёт.
          </div>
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
              className="account-role"
            />
          </div>
          <div className="account-row account-user-row">
            <span className="account-label">Возраст</span>
            <InputNumber
              value={profile.age}
              onChange={(e) => setProfile({ ...profile, age: e.value ?? null })}
              min={0}
              max={120}
              suffix=" лет"
              locale="ru-RU"
              useGrouping={false}
              inputClassName="prep-number-sm"
            />
          </div>
          <div className="account-row account-user-row">
            <span className="account-label">Вес</span>
            <InputNumber
              value={profile.weightKg}
              onChange={(e) =>
                setProfile({ ...profile, weightKg: e.value ?? null })
              }
              min={0}
              max={300}
              maxFractionDigits={1}
              suffix=" кг"
              locale="ru-RU"
              useGrouping={false}
              inputClassName="prep-number-sm"
            />
          </div>
          <Button size="small" disabled={profileBusy} onClick={() => void saveProfile()}>
            {profileBusy ? 'Сохраняем…' : 'Сохранить профиль'}
          </Button>
        </details>

        {/* Owner: название и пользователи */}
        {isOwner && (
          <section className="account-card">
            <div className="account-card-head">
              <span className="account-title">
                <AppIcon name="admin_panel_settings" size={20} /> Владельцу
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

            <div className="account-subtitle">Пользователи</div>
            {adminUsers.map((u) => (
              <div key={u.id} className="account-row account-user-row">
                <span className="account-label">
                  {u.display_name ?? u.username ?? u.email ?? u.id}
                </span>
                <Dropdown
                  value={u.role}
                  options={ROLE_OPTIONS}
                  onChange={(e) => void changeRole(u, e.value as Role)}
                  className="account-role"
                />
              </div>
            ))}

            <div className="account-subtitle">Расход токенов ИИ</div>
            <div className="account-hint">
              DeepSeek по пользователям: день / 7 дней / 30 дней / всего.
            </div>
            <div className="ai-usage-wrap">
              <div className="ai-usage-row ai-usage-head">
                <span>Пользователь</span>
                <span>День</span>
                <span>7 дней</span>
                <span>30 дней</span>
                <span>Всего</span>
              </div>
              {aiUsage.length === 0 ? (
                <div className="account-hint">Пока нет запросов к ИИ.</div>
              ) : (
                aiUsage.map((row) => (
                  <div className="ai-usage-row" key={row.id}>
                    <span className="ai-usage-name">
                      {row.name ?? row.id}
                    </span>
                    {[
                      [row.tokensDay, row.callsDay],
                      [row.tokensWeek, row.callsWeek],
                      [row.tokensMonth, row.callsMonth],
                      [row.tokensTotal, row.callsTotal],
                    ].map(([tokens, calls], index) => (
                      <span key={index} className="ai-usage-value">
                        {tokens.toLocaleString('ru-RU')}
                        <small>{calls} запр.</small>
                      </span>
                    ))}
                  </div>
                ))
              )}
              {aiUsage.length > 0 && (
                <div className="ai-usage-row ai-usage-total">
                  <span>Итого</span>
                  <span>
                    {aiUsage
                      .reduce((sum, row) => sum + row.tokensDay, 0)
                      .toLocaleString('ru-RU')}
                  </span>
                  <span>
                    {aiUsage
                      .reduce((sum, row) => sum + row.tokensWeek, 0)
                      .toLocaleString('ru-RU')}
                  </span>
                  <span>
                    {aiUsage
                      .reduce((sum, row) => sum + row.tokensMonth, 0)
                      .toLocaleString('ru-RU')}
                  </span>
                  <span>
                    {aiUsage
                      .reduce((sum, row) => sum + row.tokensTotal, 0)
                      .toLocaleString('ru-RU')}
                  </span>
                </div>
              )}
            </div>
          </section>
        )}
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
      </main>

      <Dialog
        visible={zeppLoginOpen}
        onHide={() => setZeppLoginOpen(false)}
        header="Вход в Zepp"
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
            className="w-full"
          />
          <Password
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
    </div>
  );
}
