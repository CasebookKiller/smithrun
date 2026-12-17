// src/components/ExperimentsCard.tsx
//
// Свитчеры экспериментальных функций в кабинете владельца.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputSwitch } from 'primereact/inputswitch';

import { api } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

export default function ExperimentsCard() {
  const [ultraEnabled, setUltraEnabled] = useState(false);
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
