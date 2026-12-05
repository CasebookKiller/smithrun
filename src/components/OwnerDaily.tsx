// src/components/OwnerDaily.tsx
//
// Дневник владельца: вода, калории и отметки калистеники.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';

import { api, type DailyTracking } from '../api';
import AppIcon from './AppIcon';

export default function OwnerDaily() {
  const [daily, setDaily] = useState<DailyTracking | null>(null);
  const [busy, setBusy] = useState(false);
  const [caloriesDraft, setCaloriesDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.dailyTracking();
      setDaily(res.today);
      setCaloriesDraft(
        res.today.caloriesKcal == null
          ? ''
          : String(res.today.caloriesKcal)
      );
    } catch {
      setError('Не удалось загрузить дневник.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const update = async (patch: {
    waterDelta?: number;
    caloriesKcal?: number | null;
    calisthenics?: Record<string, boolean>;
  }) => {
    setBusy(true);
    try {
      const res = await api.updateDaily(patch);
      setDaily(res.today);
      if (patch.caloriesKcal !== undefined) {
        setCaloriesDraft(
          res.today.caloriesKcal == null
            ? ''
            : String(res.today.caloriesKcal)
        );
      }
    } finally {
      setBusy(false);
    }
  };

  if (!daily) {
    return (
      <section className="prep-panel">
        <div className="prep-panel-head">
          <AppIcon name="water_drop" size={18} />
          <span>Дневник</span>
        </div>
        <div className="prep-panel-body">
          <div className="prep-hint">{error ?? 'Загружаем…'}</div>
        </div>
      </section>
    );
  }

  return (
    <section className="prep-panel owner-daily">
      <div className="prep-panel-head">
        <AppIcon name="water_drop" size={18} />
        <span>Дневник</span>
        <span className="stability-owner">владелец · позже Pro</span>
      </div>
      <div className="prep-panel-body">
        <div className="owner-daily-row">
          <b>Вода</b>
          <span>{daily.waterMl} мл</span>
          <div className="owner-daily-actions">
            <button
              type="button"
              disabled={busy}
              onClick={() => void update({ waterDelta: 250 })}
            >
              +250
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void update({ waterDelta: 500 })}
            >
              +500
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void update({ waterDelta: -250 })}
            >
              −250
            </button>
          </div>
        </div>

        <div className="owner-daily-row">
          <b>Калории</b>
          <InputText
            value={caloriesDraft}
            inputMode="numeric"
            placeholder="например 2400"
            onChange={(event) => setCaloriesDraft(event.target.value)}
          />
          <Button
            size="small"
            text
            disabled={busy}
            onClick={() =>
              void update({
                caloriesKcal: caloriesDraft.trim()
                  ? Number(caloriesDraft.replace(',', '.'))
                  : null,
              })
            }
          >
            Сохранить
          </Button>
        </div>

        <div className="owner-calisthenics">
          <b>Калистеника</b>
          <div>
            {[
              ['ofp', 'ОФП'],
              ['sbu', 'СБУ'],
              ['feet', 'Стопы'],
              ['ankle', 'Голеностоп'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={daily.calisthenics[key] ? 'is-on' : undefined}
                disabled={busy}
                onClick={() =>
                  void update({
                    calisthenics: { [key]: !daily.calisthenics[key] },
                  })
                }
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
