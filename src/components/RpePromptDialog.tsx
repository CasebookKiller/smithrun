// src/components/RpePromptDialog.tsx
//
// При запуске приложения проверяем свежие пробежки без RPE и предлагаем
// оценить усилие. Оценка нужна модели формы и плану; сама пробежка уже
// синхронизирована с устройством.

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';

import { api, type PendingRpeRun } from '../api';
import AppIcon from './AppIcon';

const SNOOZE_KEY = 'smithrun_rpe_snoozed';
const SNOOZE_MS = 12 * 60 * 60 * 1000;

function readSnoozed(): Record<string, number> {
  try {
    const raw = localStorage.getItem(SNOOZE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const fresh: Record<string, number> = {};
    for (const [id, until] of Object.entries(parsed)) {
      if (typeof until === 'number' && until > now) fresh[id] = until;
    }
    return fresh;
  } catch {
    return {};
  }
}

function snoozeItems(items: PendingRpeRun[]): void {
  try {
    const current = readSnoozed();
    const until = Date.now() + SNOOZE_MS;
    for (const item of items) current[item.trackId] = until;
    localStorage.setItem(SNOOZE_KEY, JSON.stringify(current));
  } catch {
    /* localStorage может быть недоступен */
  }
}

function fmtPace(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return '—';
  const total = Math.round(sec);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function fmtDuration(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return '';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

function fmtDate(date: string): string {
  const parsed = new Date(`${date.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
  });
}

export default function RpePromptDialog({
  userId,
  onOpenTraining,
}: {
  userId: string;
  onOpenTraining?: () => void;
}) {
  const [items, setItems] = useState<PendingRpeRun[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setItems([]);
    setError(null);
    api
      .trainingRpePending()
      .then((res) => {
        if (!alive) return;
        const snoozed = readSnoozed();
        setItems(
          res.items.filter((item) => !snoozed[item.trackId]).slice(0, 5)
        );
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [userId]);

  const run = items[0] ?? null;
  if (!run) return null;

  const rate = async (value: number) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.saveRunFeedback(run.trackId, {
        rating: value,
        runDate: run.date,
      });
      setItems((prev) => prev.slice(1));
    } catch {
      setError('Не удалось сохранить оценку. Попробуй ещё раз.');
    } finally {
      setBusy(false);
    }
  };

  const snooze = () => {
    snoozeItems(items);
    setItems([]);
  };

  const meta = [
    fmtDate(run.date),
    run.name,
    run.distanceKm != null
      ? `${run.distanceKm.toLocaleString('ru-RU', {
          maximumFractionDigits: 1,
        })} км`
      : null,
    run.paceSecPerKm != null ? `${fmtPace(run.paceSecPerKm)}/км` : null,
    run.durationSec != null ? fmtDuration(run.durationSec) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Dialog
      visible
      onHide={snooze}
      header="Проставить RPE?"
      className="rpe-dialog mobile-compact-dialog"
      style={{ width: '380px', maxWidth: '92vw' }}
      modal
      closable={!busy}
    >
      <div className="rpe-dialog-body">
        <div className="rpe-prompt-run">
          <AppIcon name="sprint" size={18} />
          <div>
            <b>{run.name || 'Новая пробежка'}</b>
            <span>{meta}</span>
          </div>
        </div>
        <div className="rpe-dialog-hint">
          Насколько тяжело было? Шкала 1–10. RPE помогает модели формы
          различать лёгкий бег и работу на пределе.
        </div>
        {items.length > 1 && (
          <div className="rpe-dialog-hint">
            Ещё без оценки: {items.length - 1}{' '}
            {items.length - 1 === 1 ? 'пробежка' : 'пробежки'}.
          </div>
        )}
        <div className="rpe-dialog-scale">
          <div className="rpe-row">
            <span className="rpe-stars">1–2</span>
            <span>очень легко — восстановление</span>
          </div>
          <div className="rpe-row">
            <span className="rpe-stars">3–4</span>
            <span>легко — разговорный темп</span>
          </div>
          <div className="rpe-row">
            <span className="rpe-stars">5–6</span>
            <span>умеренно — темповая, короткие фразы</span>
          </div>
          <div className="rpe-row">
            <span className="rpe-stars">7–8</span>
            <span>тяжело — порог и интервалы</span>
          </div>
          <div className="rpe-row">
            <span className="rpe-stars">9–10</span>
            <span>максимум — забег</span>
          </div>
        </div>
        {error && <div className="prep-error">{error}</div>}
        <div className="rpe-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => (
            <button
              key={value}
              type="button"
              className="rpe-choice"
              disabled={busy}
              onClick={() => void rate(value)}
            >
              {value}
            </button>
          ))}
        </div>
        <div className="rpe-dialog-actions">
          {onOpenTraining && (
            <Button
              size="small"
              text
              disabled={busy}
              onClick={() => {
                setItems([]);
                onOpenTraining();
              }}
            >
              Открыть пробежки
            </Button>
          )}
          <Button size="small" text disabled={busy} onClick={snooze}>
            Позже
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
