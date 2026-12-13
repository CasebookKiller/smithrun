// src/components/CalibrationPanel.tsx
//
// Owner-only: достаточно ли данных для общей модели и персональной
// поправки. Ручных коэффициентов нет.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputSwitch } from 'primereact/inputswitch';

import { api, type CalibrationData, type CalibrationSettings } from '../api';
import AppIcon from './AppIcon';

const DEFAULTS: CalibrationSettings = {
  personalEnabled: false,
};

export default function CalibrationPanel() {
  const [data, setData] = useState<CalibrationData | null>(null);
  const [settings, setSettings] = useState<CalibrationSettings>(DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.calibration();
      setData(res);
      setSettings(res.settings);
      setError(null);
    } catch {
      setError('Не удалось загрузить данные калибровки.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await api.saveCalibration(settings);
      setSettings(res.settings);
      setNotice(
        settings.personalEnabled
          ? 'Персональная поправка включена. Она начнёт применяться автоматически, когда данных хватит.'
          : 'Персональная поправка выключена.'
      );
    } catch {
      setNotice('Не удалось сохранить настройку.');
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return (
      <section className="account-card calibration">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="science" size={20} /> Калибровка проекции
          </span>
        </div>
        <div className="account-hint">{error ?? 'Загружаем данные…'}</div>
      </section>
    );
  }

  const req = data.requirements;
  const enough = data.enough;
  const correctionAvailable = data.correction.available;

  return (
    <section className="account-card calibration">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="science" size={20} /> Калибровка проекции
        </span>
        <span className={`calibration-badge${enough ? ' is-ok' : ''}`}>
          {enough ? 'данных достаточно' : 'мало данных'}
        </span>
      </div>

      <div className={`calibration-indicator${enough ? ' is-ok' : ''}`}>
        <AppIcon name={enough ? 'verified' : 'info'} size={20} />
        <div>
          <b>
            {enough
              ? 'Можно начинать общую калибровку'
              : 'Для общей калибровки данных недостаточно'}
          </b>
          <span>
            {enough
              ? 'Коэффициенты всё равно нужно проверять на новых стартах.'
              : 'Пока используется фиксированная проекция v2, не подогнанная под одного человека.'}
          </span>
        </div>
      </div>

      <div className="calibration-counts">
        <div>
          <b>{data.counts.usersWithRaces} / {req.usersWithRaces}</b>
          <span>пользователей с забегами</span>
        </div>
        <div>
          <b>{data.counts.raceResults} / {req.raceResults}</b>
          <span>результатов стартов</span>
        </div>
        <div>
          <b>{data.counts.personalRaces}</b>
          <span>ваших стартов</span>
        </div>
        <div>
          <b>{data.counts.personalRuns}</b>
          <span>ваших пробежек</span>
        </div>
      </div>

      <div className="calibration-note">
        Один пользователь — не эталон. Персональная поправка должна
        ужиматься к общей модели; пока общей модели нет, она равна 0.
      </div>

      <div className="account-row">
        <span className="account-label">Персональная поправка</span>
        <InputSwitch
          checked={settings.personalEnabled}
          onChange={(event) => {
            setSettings({ personalEnabled: event.value });
            setNotice(null);
          }}
        />
      </div>

      <div className="calibration-note">
        {correctionAvailable
          ? `Поправка доступна: ${data.correction.percent}%. Будет применяться к вашим планам.`
          : `Сейчас поправка 0%. ${data.correction.reason}`}
        <br />
        Переключатель можно включить заранее — поправка начнёт работать
        автоматически, когда данных станет достаточно.
      </div>

      <div className="calibration-actions">
        <Button size="small" onClick={() => void save()} disabled={busy}>
          <AppIcon name="save" size={16} />
          {busy ? 'Сохраняем…' : 'Сохранить'}
        </Button>
        <Button size="small" text onClick={() => void load()}>
          Обновить
        </Button>
      </div>

      {notice && <div className="account-hint">{notice}</div>}
      {error && <div className="timeline-error">{error}</div>}
    </section>
  );
}
