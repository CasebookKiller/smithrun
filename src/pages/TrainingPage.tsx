// src/pages/TrainingPage.tsx
//
// «Тренировки»: параметры атлета, общий план подготовки и последние
// пробежки из Zepp. Забеги (старты, готовность) живут на экране «Забеги».

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type TrainingRun } from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import { GlobalPlanView } from './GlobalPlanPage';
import TrainingParams from '../components/TrainingParams';
import { getSummaryDays } from '../lib/prefs';
import { fmtShort, km } from '../lib/format';

interface Props {
  onBack: () => void;
  onOpenAccount: () => void;
  onOpenPrepare: () => void;
  onHome: () => void;
}

function fmt(sec: number | null): string {
  if (sec == null) return '—';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

export default function TrainingPage({
  onBack,
  onOpenAccount,
  onOpenPrepare,
  onHome,
}: Props) {
  const [recent, setRecent] = useState<TrainingRun[]>([]);
  const [recentError, setRecentError] = useState<string | null>(null);

  const loadRecent = useCallback(async () => {
    setRecentError(null);
    try {
      const res = await api.trainingSummary(getSummaryDays());
      setRecent(res.recent);
    } catch {
      setRecentError('Нет данных из Zepp.');
    }
  }, []);

  useEffect(() => {
    void loadRecent();
  }, [loadRecent]);

  return (
    <div className="timeline">
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="fitness_center" label="Тренировки" onClick={onHome} />
        <div className="header-spacer" />
        <Button rounded text aria-label="Забеги" onClick={onOpenPrepare}>
          <AppIcon name="flag" size={20} />
        </Button>
        <Button rounded text aria-label="Аккаунт" onClick={onOpenAccount}>
          <AppIcon name="manage_accounts" size={20} />
        </Button>
      </header>

      <main className="timeline-main prep-main">
        <TrainingParams />

        <GlobalPlanView onOpenPrepare={onOpenPrepare} />

        <details className="prep-panel">
          <summary className="prep-panel-head">
            <AppIcon name="directions_run" size={18} />
            <span>Последние тренировки</span>
            <span className="prep-panel-count">{recent.length}</span>
            <AppIcon name="expand_more" size={18} className="prep-chevron" />
          </summary>
          <div className="prep-panel-body">
            {recentError ? (
              <div className="prep-hint">{recentError}</div>
            ) : recent.length === 0 ? (
              <div className="prep-hint">Нет данных из Zepp.</div>
            ) : (
              recent.map((run) => (
                <div className="prep-run" key={run.startTime}>
                  <span className="prep-run-date">{fmtShort(run.date)}</span>
                  <span className="prep-run-km">{km(run.distanceKm)}</span>
                  <span>
                    {run.paceSecPerKm != null
                      ? `${fmt(run.paceSecPerKm)}/км`
                      : '—'}
                  </span>
                  <span className="prep-run-hr">
                    {run.avgHr != null ? `${run.avgHr} ♥` : '—'}
                  </span>
                </div>
              ))
            )}
          </div>
        </details>
      </main>
    </div>
  );
}
