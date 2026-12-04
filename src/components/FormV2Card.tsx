// src/components/FormV2Card.tsx
//
// Экспериментальная оценка формы v2: что уже посчитано и чего не хватает.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type FormModelData } from '../api';
import { fmtSec, fmtTarget } from '../lib/format';
import AppIcon from './AppIcon';

const SOURCE_LABELS: Record<FormModelData['hrMaxSource'], string> = {
  profile: 'из профиля',
  observed: 'наблюдённый',
  tanaka: 'по Танаке',
  default: 'по умолчанию',
};

const LEVEL_LABELS: Record<FormModelData['dataQuality']['level'], string> = {
  ok: 'данных достаточно',
  partial: 'частично',
  insufficient: 'мало данных',
};

export default function FormV2Card() {
  const [model, setModel] = useState<FormModelData | null>(null);
  const [error, setError] = useState(false);
  const [healthBusy, setHealthBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.trainingFormModel();
      setModel(res.model);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const setIllness = async (active: boolean) => {
    setHealthBusy(true);
    try {
      await api.setIllness(active);
      await load();
    } finally {
      setHealthBusy(false);
    }
  };

  const missing = model?.dataQuality.checks.filter((check) => !check.ok) ?? [];
  const level = model?.dataQuality.level ?? 'partial';

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="monitoring" size={20} /> Форма v2
        </span>
        {model && (
          <span className={`form-level form-level--${level}`}>
            {LEVEL_LABELS[level]}
          </span>
        )}
      </div>

      {model && (
        <div className="form-health">
          <div className="form-health-text">
            <b>
              {model.illnessActive
                ? `Болезнь до ${model.illnessUntil}`
                : model.daysSinceRun != null && model.daysSinceRun > 14
                  ? `Без бега ${model.daysSinceRun} дн.`
                  : 'Состояние: норма'}
            </b>
            <span>
              {model.penaltyPct > 0
                ? `прогноз снижен на ${model.penaltyPct}%`
                : 'detraining и болезнь не влияют'}
            </span>
          </div>
          <Button
            size="small"
            text
            disabled={healthBusy}
            onClick={() => void setIllness(!model.illnessActive)}
          >
            {model.illnessActive ? 'Выздоровел' : 'Болею 7 дней'}
          </Button>
        </div>
      )}

      {!model && !error && <div className="account-hint">Считаем…</div>}
      {error && (
        <div className="account-hint">Не удалось получить расчёт формы.</div>
      )}

      {model && (
        <>
          {missing.length > 0 ? (
            <>
              <div className="account-hint">
                Чтобы оценка и прогноз ожили, не хватает:
              </div>
              <ul className="form-checks">
                {missing.map((check) => (
                  <li key={check.key}>
                    <div className="form-check-head">
                      <b>{check.label}</b>
                      <span>
                        {check.have} / {check.need}
                      </span>
                    </div>
                    <span className="form-check-hint">{check.hint}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="account-hint">
              Данных достаточно — прогноз откалиброван.
            </div>
          )}

          {model.targets.some((target) => target.status === 'none') && (
            <div className="form-unavailable">
              <div className="account-hint">Пока не считаем:</div>
              <ul>
                {model.targets
                  .filter((target) => target.status === 'none')
                  .map((target) => (
                    <li key={target.target}>
                      <b>{target.target} км</b> — {target.reason}
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {model.composite.length > 0 && (
            <div className="form-predictions">
              {model.composite.map((prediction) => (
                <div className="form-prediction" key={prediction.target}>
                  <span className="form-prediction-target">
                    {prediction.target} км
                  </span>
                  <b>{fmtSec(prediction.paceSecPerKm)}/км</b>
                  <span className="form-prediction-total">
                    {fmtTarget(prediction.seconds)}
                  </span>
                  <span
                    className={`form-badge${
                      prediction.calibrated ? ' is-ok' : ''
                    }`}
                  >
                    {prediction.calibrated ? 'откалибровано' : 'приор'}
                  </span>
                  {prediction.intervalPct != null && (
                    <span className="form-interval">
                      ±{Math.round(prediction.intervalPct)}%
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="account-hint">
            HRmax {model.hrMax} ({SOURCE_LABELS[model.hrMaxSource]}) · выборка{' '}
            {model.samples} усилий
          </div>
          {model.durability && (
            <div className="account-hint">
              CS {model.durability.csMps.toFixed(2)} м/с · D′{' '}
              {model.durability.dPrimeM} м · durability{' '}
              {model.durability.value.toFixed(2)} ({model.durability.longRuns}{' '}
              длинных)
            </div>
          )}
          <div className="account-hint">
            Зоны: лёгкая до {Math.round(model.zones.easyMax * 100)}% · темп до{' '}
            {Math.round(model.zones.tempoMax * 100)}% (
            {model.zones.source === 'rpe'
              ? `по RPE, ${model.zones.ratings} оценок`
              : model.zones.source === 'karvonen'
                ? 'по пульсу покоя (Karvonen)'
                : 'универсальные'}
            )
          </div>
        </>
      )}
    </section>
  );
}
