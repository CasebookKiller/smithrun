// src/components/RunsLoadSummary.tsx
//
// Компактный блок «Форма и нагрузка» во вкладке «Пробежки»: только
// текущие цифры и переход к графику в «Анализ → Нагрузка». Сам график
// живёт в FitnessPanel (Анализ) и на главной.

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type TrainingLoad } from '../api';

function num(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

function signed(value: number): string {
  const text = num(Math.abs(value));
  if (Math.abs(value) < 0.05) return '0';
  return `${value > 0 ? '+' : '−'}${text}`;
}

export default function RunsLoadSummary({
  refreshKey = 0,
  onOpenLoad,
}: {
  refreshKey?: number;
  onOpenLoad: () => void;
}) {
  const [load, setLoad] = useState<TrainingLoad | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .trainingLoad(90)
      .then((res) => {
        if (!alive) return;
        setLoad(res);
        setFailed(false);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  const current = load?.current ?? null;

  return (
    <section className="prep-panel prep-panel-static runs-load-summary">
      <div className="prep-panel-body">
        <div className="fitness-head">
          <div>
            <h2 className="fitness-title">Форма и нагрузка</h2>
            <p className="fitness-sub">
              График CTL/ATL, ramp rate, пороги и зоны пульса — в разделе
              «Анализ → Нагрузка».
            </p>
          </div>
          {current && (
            <span className={`load-status is-${current.status.key}`}>
              {current.status.label}
            </span>
          )}
        </div>

        {current ? (
          <div className="dash-load-stats runs-load-stats">
            <div>
              <b>{num(current.ctl)}</b>
              <span>Форма (CTL) · 42 дн</span>
            </div>
            <div>
              <b>{num(current.atl)}</b>
              <span>Усталость (ATL) · 7 дн</span>
            </div>
            <div>
              <b>{signed(current.tsb)}</b>
              <span>Баланс (TSB)</span>
            </div>
          </div>
        ) : (
          <div className="fitness-muted">
            {failed
              ? 'Не удалось загрузить нагрузку — подробности в анализе.'
              : 'Загружаем нагрузку…'}
          </div>
        )}

        <div className="runs-load-footer">
          <span className="fitness-muted">
            Динамика за 90 дней, ramp rate и зоны — в анализе
          </span>
          <Button size="small" outlined onClick={onOpenLoad}>
            Открыть в Анализе → Нагрузка
          </Button>
        </div>
      </div>
    </section>
  );
}
