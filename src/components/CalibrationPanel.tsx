// src/components/CalibrationPanel.tsx
//
// Owner-only: достаточно ли данных для калибровки и ручные коэффициенты
// проекции. По умолчанию коэффициенты выключены.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputNumber } from 'primereact/inputnumber';
import { InputSwitch } from 'primereact/inputswitch';

import { api, type CalibrationData, type CalibrationSettings } from '../api';
import AppIcon from './AppIcon';

const DEFAULTS: CalibrationSettings = {
  enabled: false,
  volumeWeight: 0.12,
  qualityWeight: 0.015,
  longWeight: 0.02,
  cap: 0.1,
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

  const update = (patch: Partial<CalibrationSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    setNotice(null);
  };

  const save = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await api.saveCalibration(settings);
      setSettings(res.settings);
      setNotice('Сохранено. Пересоберите план, чтобы применить коэффициенты.');
    } catch {
      setNotice('Не удалось сохранить коэффициенты.');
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
        <div className="account-hint">
          {error ?? 'Загружаем данные…'}
        </div>
      </section>
    );
  }

  const req = data.requirements;
  const enough = data.enough;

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
              ? 'Но коэффициенты всё равно нужно проверять на новых стартах.'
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
          <b>{data.counts.activeUsers}</b>
          <span>активных пользователей</span>
        </div>
        <div>
          <b>{data.counts.runs}</b>
          <span>пробежек в базе</span>
        </div>
      </div>

      <div className="calibration-note">
        Один пользователь — не эталон. Для общей модели нужны разные уровни,
        объёмы и старты; персональная поправка должна ужиматься к общей.
      </div>

      <div className="account-row">
        <span className="account-label">Ручные коэффициенты</span>
        <InputSwitch
          checked={settings.enabled}
          onChange={(event) => update({ enabled: event.value })}
        />
      </div>

      {settings.enabled ? (
        <>
          <div className="calibration-grid">
            <label>
              <span>Объём, %</span>
              <InputNumber
                value={Math.round(settings.volumeWeight * 1000) / 10}
                onValueChange={(event) =>
                  update({ volumeWeight: (event.value ?? 12) / 100 })
                }
                min={0}
                max={20}
                step={0.5}
                suffix=" %"
              />
            </label>
            <label>
              <span>Качество, %</span>
              <InputNumber
                value={Math.round(settings.qualityWeight * 1000) / 10}
                onValueChange={(event) =>
                  update({ qualityWeight: (event.value ?? 1.5) / 100 })
                }
                min={0}
                max={10}
                step={0.5}
                suffix=" %"
              />
            </label>
            <label>
              <span>Длинные, %</span>
              <InputNumber
                value={Math.round(settings.longWeight * 1000) / 10}
                onValueChange={(event) =>
                  update({ longWeight: (event.value ?? 2) / 100 })
                }
                min={0}
                max={10}
                step={0.5}
                suffix=" %"
              />
            </label>
            <label>
              <span>Потолок, %</span>
              <InputNumber
                value={Math.round(settings.cap * 1000) / 10}
                onValueChange={(event) =>
                  update({ cap: (event.value ?? 10) / 100 })
                }
                min={1}
                max={20}
                step={0.5}
                suffix=" %"
              />
            </label>
          </div>
          <div className="account-hint">
            Включается только для ваших планов. Остальные пользователи
            остаются на v2. После сохранения пересоберите план и обновите
            readiness.
          </div>
        </>
      ) : (
        <div className="account-hint">
          Выключено: план считается по фиксированной проекции v2. Включение
          экспериментальных коэффициентов — только по вашему желанию.
        </div>
      )}

      <div className="calibration-actions">
        <Button
          size="small"
          onClick={() => void save()}
          disabled={busy}
        >
          <AppIcon name="save" size={16} />
          {busy ? 'Сохраняем…' : 'Сохранить'}
        </Button>
        <Button size="small" text onClick={() => void load()}>
          Обновить
        </Button>
      </div>

      {notice && (
        <div className="account-hint">{notice}</div>
      )}
      {error && <div className="timeline-error">{error}</div>}
    </section>
  );
}
