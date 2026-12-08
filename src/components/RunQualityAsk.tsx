// src/components/RunQualityAsk.tsx
//
// Уточнение типа качественной тренировки по найденной структуре.
// Автодетект предлагает интервалы/темповую/фартлек, но последнее слово
// за пользователем: подтверждение влияет на план и прогноз.

import { useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { InputNumber } from 'primereact/inputnumber';

import { api, type QualityCandidate, type QualityPatterns } from '../api';
import AppIcon from './AppIcon';

type ConfirmKind = QualityCandidate['kind'] | 'other';

const KIND_LABELS: Record<ConfirmKind, string> = {
  intervals: 'Интервалы',
  tempo: 'Темповая',
  fartlek: 'Фартлек',
  progression: 'Прогрессивная',
  hills: 'Горки',
  other: 'Другое',
};



function paceLabel(secPerKm: number): string {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0) return '—';
  return `${Math.floor(secPerKm / 60)}:${String(
    secPerKm % 60
  ).padStart(2, '0')}/км`;
}

function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '—';
  return meters >= 1000
    ? `${(meters / 1000).toFixed(1).replace('.0', '')} км`
    : `${Math.round(meters)} м`;
}

export default function RunQualityAsk({
  trackId,
  effort,
  patterns,
  qualityKind,
  qualityParams,
  qualityConfirmedAt,
  onConfirmed,
}: {
  trackId: string;
  effort?: string | null;
  patterns?: QualityPatterns | null;
  qualityKind?: ConfirmKind | null;
  qualityParams?: Record<string, unknown> | null;
  qualityConfirmedAt?: string | null;
  onConfirmed: (kind: ConfirmKind | null) => void;
}) {
  const candidates = patterns?.candidates ?? [];
  const best = candidates[0] ?? null;
  const autoQuality = effort === 'intervals' || effort === 'tempo';
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState<ConfirmKind>(
    (qualityKind ??
      best?.kind ??
      (effort === 'intervals' ? 'intervals' : 'tempo')) as ConfirmKind
  );
  const [count, setCount] = useState<number | null>(
    Number(qualityParams?.count ?? best?.count ?? 1)
  );
  const [distanceM, setDistanceM] = useState<number | null>(
    Number(qualityParams?.distanceM ?? best?.effortDistanceM ?? 1000)
  );
  const [pace, setPace] = useState<number>(
    Number(qualityParams?.paceSecPerKm ?? best?.effortPaceSecPerKm ?? 0)
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const paramsText = useMemo(() => {
    if (!best) return null;
    const parts = [
      `${best.count}×${formatDistance(best.effortDistanceM)}`,
      paceLabel(best.effortPaceSecPerKm),
    ];
    if (best.recoverySec != null) {
      parts.push(`пауза ~${best.recoverySec} с`);
    }
    return parts.join(' · ');
  }, [best]);

  const save = async (value: ConfirmKind | 'none') => {
    setBusy(true);
    setError(null);
    try {
      await api.confirmRunQuality(trackId, value, {
        count: count ?? undefined,
        distanceM: distanceM ?? undefined,
        paceSecPerKm: pace || undefined,
      });
      onConfirmed(value === 'none' ? null : value);
      setEditing(false);
    } catch {
      setError('Не удалось сохранить. Попробуй ещё раз.');
    } finally {
      setBusy(false);
    }
  };

  // Режим редактирования важнее отметки.
  if (editing) {
    return (
      <div className="run-quality run-quality--edit">
        <div className="run-quality-head">
          <AppIcon name="edit" size={16} />
          <b>Параметры тренировки</b>
        </div>
        <div className="run-quality-form">
          <label>
            <span>Тип</span>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as ConfirmKind)}
            >
              <option value="intervals">Интервалы</option>
              <option value="tempo">Темповая</option>
              <option value="fartlek">Фартлек</option>
              <option value="progression">Прогрессивная</option>
              <option value="hills">Горки</option>
              <option value="other">Другое</option>
            </select>
          </label>
          <label>
            <span>Повторов</span>
            <InputNumber
              value={count}
              onValueChange={(e) => setCount(e.value ?? null)}
              min={1}
              max={50}
              showButtons={false}
              inputClassName="run-quality-number"
            />
          </label>
          <label>
            <span>Отрезок, м</span>
            <InputNumber
              value={distanceM}
              onValueChange={(e) => setDistanceM(e.value ?? null)}
              min={50}
              max={20000}
              step={50}
              showButtons={false}
              inputClassName="run-quality-number"
            />
          </label>
          <span className="run-quality-pace">темп {paceLabel(pace)}</span>
        </div>
        {error && <div className="prep-error">{error}</div>}
        <div className="run-quality-actions">
          <Button
            size="small"
            disabled={busy}
            onClick={() => void save(kind)}
          >
            Сохранить
          </Button>
          <Button
            size="small"
            text
            disabled={busy}
            onClick={() => void save('none')}
          >
            Обычная пробежка
          </Button>
          <Button
            size="small"
            text
            disabled={busy}
            onClick={() => setEditing(false)}
          >
            Отмена
          </Button>
        </div>
      </div>
    );
  }

  // Уже подтверждено — показываем отметку.
  if (qualityConfirmedAt && qualityKind) {
    return (
      <div className="run-quality run-quality--confirmed">
        <AppIcon name="check_circle" size={16} />
        <b>{KIND_LABELS[qualityKind]}</b>
        <span>
          {qualityParams?.count != null &&
            qualityParams?.distanceM != null &&
            `${qualityParams.count}×${formatDistance(
              Number(qualityParams.distanceM)
            )}`}
          {qualityParams?.paceSecPerKm != null &&
            ` · ${paceLabel(Number(qualityParams.paceSecPerKm))}`}
        </span>
        <button
          type="button"
          className="run-quality-edit"
          onClick={() => setEditing(true)}
        >
          изменить
        </button>
      </div>
    );
  }

  // Автоматически размеченная качественная тренировка: даём возможность
  // исправить тип, если классификатор ошибся.
  if (autoQuality) {
    return (
      <div className="run-quality run-quality--auto">
        <AppIcon name="tune" size={16} />
        <b>Ярлык: {effort === 'intervals' ? 'интервалы' : 'темповая'}</b>
        <span>определено автоматически</span>
        <button
          type="button"
          className="run-quality-edit"
          onClick={() => setEditing(true)}
        >
          исправить
        </button>
      </div>
    );
  }

  // Структура не найдена — подсказывать нечего.
  if (!best) return null;

  if (!editing) {
    return (
      <div className="run-quality">
        <div className="run-quality-head">
          <AppIcon name="help" size={16} />
          <b>Похоже на качественную тренировку</b>
        </div>
        <div className="run-quality-hint">
          {paramsText}
          {patterns?.baselinePaceSecPerKm
            ? ` · обычный темп ${paceLabel(
                patterns.baselinePaceSecPerKm
              )}`
            : ''}
          . Уточни, что это было — от этого зависит план и прогноз.
        </div>
        <div className="run-quality-actions">
          {(
            [
              'intervals',
              'tempo',
              'fartlek',
              'progression',
              'hills',
            ] as const
          ).map((value) => {
            const candidate = candidates.find((c) => c.kind === value);
            return (
              <button
                key={value}
                type="button"
                className={`run-quality-option${
                  kind === value && editing ? ' is-on' : ''
                }`}
                onClick={() => {
                  setKind(value);
                  const source = candidate ?? best;
                  setCount(source.count);
                  setDistanceM(source.effortDistanceM);
                  setPace(source.effortPaceSecPerKm);
                  setEditing(true);
                }}
              >
                {KIND_LABELS[value]}
                {candidate ? (
                  <span>{Math.round(candidate.confidence * 100)}%</span>
                ) : null}
              </button>
            );
          })}
          <button
            type="button"
            className={`run-quality-option${
              kind === 'other' && editing ? ' is-on' : ''
            }`}
            onClick={() => {
              setKind('other');
              setCount(1);
              setDistanceM(
                patterns?.blocks[patterns.blocks.length - 1]?.endMarkM ?? 1000
              );
              setPace(0);
              setEditing(true);
            }}
          >
            Другое
          </button>
          <button
            type="button"
            className="run-quality-option run-quality-option--none"
            disabled={busy}
            onClick={() => void save('none')}
          >
            Обычная пробежка
          </button>
        </div>
      </div>
    );
  }

}
