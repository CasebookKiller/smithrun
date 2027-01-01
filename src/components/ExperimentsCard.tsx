// src/components/ExperimentsCard.tsx
//
// Свитчеры экспериментальных функций в кабинете владельца.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputSwitch } from 'primereact/inputswitch';

import { api } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

export default function ExperimentsCard({
  onChanged,
}: {
  onChanged?: () => void;
}) {
  const [ultraEnabled, setUltraEnabled] = useState(false);
  const [proPlansEnabled, setProPlansEnabled] = useState(false);
  const [trialEnabled, setTrialEnabled] = useState(false);
  const [telegramLandingEnabled, setTelegramLandingEnabled] = useState(false);
  const [coachContourEnabled, setCoachContourEnabled] = useState(false);
  const [manualEditorEnabled, setManualEditorEnabled] = useState(false);
  const [manualEditorRoles, setManualEditorRoles] = useState<Array<'start' | 'pro' | 'trainer'>>(['pro', 'trainer']);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminExperiments();
      setUltraEnabled(res.ultraProfilesEnabled === true);
      setProPlansEnabled(res.proPlansEnabled === true);
      setTrialEnabled(res.trialEnabled === true);
      setTelegramLandingEnabled(res.telegramLandingEnabled === true);
      setCoachContourEnabled(res.coachContourEnabled === true);
      setManualEditorEnabled(res.manualEditorEnabled === true);
      setManualEditorRoles(res.manualEditorRoles ?? []);
      setManualEditorEnabled(res.manualEditorEnabled === true);
      setManualEditorRoles(res.manualEditorRoles ?? []);
    } catch {
      setError('Не удалось загрузить настройки экспериментов');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleUltra = async (next: boolean) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSaveExperiments({
        ultraProfilesEnabled: next,
      });
      setUltraEnabled(res.ultraProfilesEnabled === true);
      setProPlansEnabled(res.proPlansEnabled === true);
      setTrialEnabled(res.trialEnabled === true);
      setTelegramLandingEnabled(res.telegramLandingEnabled === true);
      setCoachContourEnabled(res.coachContourEnabled === true);
      setManualEditorEnabled(res.manualEditorEnabled === true);
      setManualEditorRoles(res.manualEditorRoles ?? []);
      onChanged?.();
      setNotice(
        next
          ? 'Ультра-профили включены — они появятся в выборе дистанции.'
          : 'Ультра-профили выключены.'
      );
    } catch {
      setError('Не удалось сохранить настройку');
    } finally {
      setBusy(false);
    }
  };

  const toggleProPlans = async (next: boolean) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSaveExperiments({ proPlansEnabled: next });
      setUltraEnabled(res.ultraProfilesEnabled === true);
      setProPlansEnabled(res.proPlansEnabled === true);
      setTrialEnabled(res.trialEnabled === true);
      setTelegramLandingEnabled(res.telegramLandingEnabled === true);
      setCoachContourEnabled(res.coachContourEnabled === true);
      setManualEditorEnabled(res.manualEditorEnabled === true);
      setManualEditorRoles(res.manualEditorRoles ?? []);
      onChanged?.();
      setNotice(
        next
          ? 'Разделение «Старт / СмитРан Про» включено — лимиты и оплата появятся в аккаунте.'
          : 'Разделение «Старт / СмитРан Про» выключено — у всех полный доступ.'
      );
    } catch {
      setError('Не удалось сохранить настройку');
    } finally {
      setBusy(false);
    }
  };

  const toggleTrial = async (next: boolean) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSaveExperiments({ trialEnabled: next });
      setUltraEnabled(res.ultraProfilesEnabled === true);
      setProPlansEnabled(res.proPlansEnabled === true);
      setTrialEnabled(res.trialEnabled === true);
      setTelegramLandingEnabled(res.telegramLandingEnabled === true);
      setCoachContourEnabled(res.coachContourEnabled === true);
      setManualEditorEnabled(res.manualEditorEnabled === true);
      setManualEditorRoles(res.manualEditorRoles ?? []);
      onChanged?.();
      setNotice(
        next
          ? 'Пробный период 30 дней включён.'
          : 'Пробный период 30 дней выключен — блок «бесплатно» не показывается.'
      );
    } catch {
      setError('Не удалось сохранить настройку');
    } finally {
      setBusy(false);
    }
  };

  const toggleTelegramLanding = async (next: boolean) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSaveExperiments({
        telegramLandingEnabled: next,
      });
      setUltraEnabled(res.ultraProfilesEnabled === true);
      setProPlansEnabled(res.proPlansEnabled === true);
      setTrialEnabled(res.trialEnabled === true);
      setTelegramLandingEnabled(res.telegramLandingEnabled === true);
      setCoachContourEnabled(res.coachContourEnabled === true);
      setManualEditorEnabled(res.manualEditorEnabled === true);
      setManualEditorRoles(res.manualEditorRoles ?? []);
      onChanged?.();
      setNotice(
        next
          ? 'Telegram-акция включена: блок на лендинге, правила в тарифах и начисление бонуса.'
          : 'Telegram-акция выключена: публичные упоминания скрыты, новые бонусы не начисляются.'
      );
    } catch {
      setError('Не удалось сохранить настройку');
    } finally {
      setBusy(false);
    }
  };

  const toggleCoachContour = async (next: boolean) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSaveExperiments({
        coachContourEnabled: next,
      });
      setUltraEnabled(res.ultraProfilesEnabled === true);
      setProPlansEnabled(res.proPlansEnabled === true);
      setTrialEnabled(res.trialEnabled === true);
      setTelegramLandingEnabled(res.telegramLandingEnabled === true);
      setCoachContourEnabled(res.coachContourEnabled === true);
      setManualEditorEnabled(res.manualEditorEnabled === true);
      setManualEditorRoles(res.manualEditorRoles ?? []);
      onChanged?.();
      setNotice(
        next
          ? 'Тренерский контур включён — в ЛК владельца появится вкладка «Тренеры».'
          : 'Тренерский контур выключен — разделы тренеров скрыты.'
      );
    } catch {
      setError('Не удалось сохранить настройку');
    } finally {
      setBusy(false);
    }
  };

  const saveManualEditor = async (
    nextEnabled: boolean,
    nextRoles: Array<'start' | 'pro' | 'trainer'>
  ) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSaveExperiments({
        manualEditorEnabled: nextEnabled,
        manualEditorRoles: nextRoles,
      });
      setManualEditorEnabled(res.manualEditorEnabled === true);
      setManualEditorRoles(res.manualEditorRoles ?? []);
      onChanged?.();
      setNotice(
        nextEnabled
          ? 'Ручной редактор включён для выбранных ролей.'
          : 'Ручной редактор выключен для пользователей (владелец сохраняет доступ).'
      );
    } catch {
      setError('Не удалось сохранить настройку ручного редактора');
    } finally {
      setBusy(false);
    }
  };

  const toggleManualEditor = (next: boolean) => {
    void saveManualEditor(next, manualEditorRoles);
  };

  const toggleManualRole = (role: 'start' | 'pro' | 'trainer') => {
    const next = manualEditorRoles.includes(role)
      ? manualEditorRoles.filter((item) => item !== role)
      : [...manualEditorRoles, role];
    setManualEditorRoles(next);
    void saveManualEditor(manualEditorEnabled, next);
  };

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="science" size={20} /> Эксперименты
        </span>
        <span className={`survey-state${ultraEnabled ? ' is-on' : ''}`}>
          {ultraEnabled ? 'включены' : 'выключены'}
        </span>
      </div>
      <div className="account-hint">
        Экспериментальные функции для тестирования. Включаются и выключаются
        сразу для всего приложения; можно вернуть как было в любой момент.
      </div>

      {loading ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем…
        </div>
      ) : (
        <>
          <div className="account-row">
            <div className="owner-user-main" style={{ alignItems: 'flex-start' }}>
              <div className="owner-user-text">
                <span className="owner-user-name">Разделение «Старт / СмитРан Про»</span>
                <span className="owner-user-meta">
                  Включает лимиты бесплатных планов, подписку «СмитРан Про» и
                  оплату через ЮKassa. Пока выключено — у всех пользователей
                  полный доступ, как раньше.
                </span>
              </div>
            </div>
            <InputSwitch
              checked={proPlansEnabled}
              disabled={busy}
              onChange={(e) => void toggleProPlans(Boolean(e.value))}
              aria-label="Включить разделение Старт и СмитРан Про"
            />
          </div>

          <div className="account-row">
            <div className="owner-user-main" style={{ alignItems: 'flex-start' }}>
              <div className="owner-user-text">
                <span className="owner-user-name">Пробный период 30 дней</span>
                <span className="owner-user-meta">
                  Пока выключен: блок «30 дней бесплатно» скрыт, а создание
                  пробного платежа возвращает trial_disabled. Действует для
                  всех, включая владельца.
                </span>
              </div>
            </div>
            <InputSwitch
              checked={trialEnabled}
              disabled={busy}
              onChange={(e) => void toggleTrial(Boolean(e.value))}
              aria-label="Включить пробный период 30 дней"
            />
          </div>

          <div className="account-row">
            <div className="owner-user-main" style={{ alignItems: 'flex-start' }}>
              <div className="owner-user-text">
                <span className="owner-user-name">Ультра-профили</span>
                <span className="owner-user-meta">
                  Отдельные профили для 50 км (42,5–75 км) и 100 км (больше
                  75 км): свои потолки объёма, длинные и тейпер. Пока это
                  эксперимент — план и прогноз могут меняться.
                </span>
              </div>
            </div>
            <InputSwitch
              checked={ultraEnabled}
              disabled={busy}
              onChange={(e) => void toggleUltra(Boolean(e.value))}
              aria-label="Включить ультра-профили"
            />
          </div>

          <div className="account-row">
            <div className="owner-user-main" style={{ alignItems: 'flex-start' }}>
              <div className="owner-user-text">
                <span className="owner-user-name">Тренерский контур</span>
                <span className="owner-user-meta">
                  Доступ тренеров к бегунам по приглашению/токену: просмотр
                  аналитики и плана, затем правка плана. Пока выключено —
                  разделы тренеров скрыты для всех, заготовка в ЛК владельца
                  не показывается.
                </span>
              </div>
            </div>
            <InputSwitch
              checked={coachContourEnabled}
              disabled={busy}
              onChange={(e) => void toggleCoachContour(Boolean(e.value))}
              aria-label="Включить тренерский контур"
            />
          </div>

          <div className="account-row" style={{ alignItems: 'flex-start' }}>
            <div className="owner-user-main" style={{ alignItems: 'flex-start' }}>
              <div className="owner-user-text">
                <span className="owner-user-name">Ручной редактор плана</span>
                <span className="owner-user-meta">
                  Сценарий к старту в «Тренировки → План»: правка недель,
                  «что если», цепочка расчёта и версии плана. Владелец имеет
                  доступ всегда; остальным — по выбранным ролям.
                </span>
                <div className="param-chips" style={{ marginTop: '0.4rem' }}>
                  {(
                    [
                      ['start', 'Старт'],
                      ['pro', 'Про'],
                      ['trainer', 'Тренер'],
                    ] as const
                  ).map(([role, label]) => (
                    <button
                      key={role}
                      type="button"
                      className={`prep-chip${manualEditorRoles.includes(role) ? ' is-active' : ''}`}
                      disabled={busy}
                      onClick={() => toggleManualRole(role)}
                      aria-pressed={manualEditorRoles.includes(role)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <InputSwitch
              checked={manualEditorEnabled}
              disabled={busy}
              onChange={(e) => toggleManualEditor(Boolean(e.value))}
              aria-label="Включить ручной редактор плана"
            />
          </div>

          <div className="account-row">
            <div className="owner-user-main" style={{ alignItems: 'flex-start' }}>
              <div className="owner-user-text">
                <span className="owner-user-name">
                  Telegram-акция: бонус +30 дней «Про»
                </span>
                <span className="owner-user-meta">
                  Включает блок на лендинге, правила акции в «Тарифах» и
                  начисление бонуса +30 дней «СмитРан Про» за подписку на
                  канал @smthrun и запуск бота @smthrun_bot. Пока выключено —
                  публичные упоминания скрыты, новые бонусы не начисляются.
                </span>
              </div>
            </div>
            <InputSwitch
              checked={telegramLandingEnabled}
              disabled={busy}
              onChange={(e) => void toggleTelegramLanding(Boolean(e.value))}
              aria-label="Включить Telegram-блок на лендинге"
            />
          </div>
        </>
      )}

      <div className="account-actions">
        <Button size="small" text disabled={loading || busy} onClick={() => void load()}>
          <AppIcon name="refresh" size={16} />
          <span>Обновить</span>
        </Button>
      </div>
      {notice && <div className="account-notice">{notice}</div>}
      {error && <div className="account-error">{error}</div>}
    </section>
  );
}
