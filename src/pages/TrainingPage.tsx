// src/pages/TrainingPage.tsx
//
// «Тренировки»: параметры атлета, общий план подготовки и последние
// пробежки из Zepp. Забеги (старты, готовность) живут на экране «Забеги».

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';

import { api, type TrainingRun } from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import { GlobalPlanView } from './GlobalPlanPage';
import TrainingParams from '../components/TrainingParams';
import { getSummaryDays } from '../lib/prefs';
import { fmtShort, km } from '../lib/format';
import { haptic } from '../lib/haptics';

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
  // Оценки и заметки по trackId записи Zepp.
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  const loadRecent = useCallback(async () => {
    setRecentError(null);
    try {
      const [summary, feedback] = await Promise.all([
        api.trainingSummary(getSummaryDays()),
        api.trainingFeedback().catch(() => null),
      ]);
      setRecent(summary.recent);
      if (feedback) {
        const nextRatings: Record<string, number> = {};
        const nextNotes: Record<string, string> = {};
        for (const item of feedback.items) {
          if (item.rating != null) nextRatings[item.externalId] = item.rating;
          if (item.note) nextNotes[item.externalId] = item.note;
        }
        setRatings(nextRatings);
        setNotes(nextNotes);
      }
    } catch {
      setRecentError('Нет данных из Zepp.');
    }
  }, []);

  const rateRun = async (run: TrainingRun, value: number) => {
    const current = ratings[run.trackId] ?? 0;
    const next = current === value ? 0 : value;
    const snapshot = ratings;
    setRatings((prev) => {
      const copy = { ...prev };
      if (next > 0) copy[run.trackId] = next;
      else delete copy[run.trackId];
      return copy;
    });
    haptic(6);
    try {
      await api.saveRunFeedback(run.trackId, {
        rating: next > 0 ? next : null,
        runDate: run.date,
        note: notes[run.trackId] ?? null,
      });
    } catch {
      setRatings(snapshot);
      setRecentError('Не удалось сохранить оценку');
    }
  };

  useEffect(() => {
    void loadRecent();
  }, [loadRecent]);

  const openNote = (run: TrainingRun) => {
    setNoteFor(run.trackId);
    setNoteDraft(notes[run.trackId] ?? '');
  };

  const saveNote = async (run: TrainingRun) => {
    const text = noteDraft.trim();
    const prevNotes = notes;
    setNotes((prev) => {
      const copy = { ...prev };
      if (text) copy[run.trackId] = text;
      else delete copy[run.trackId];
      return copy;
    });
    setNoteFor(null);
    setNoteBusy(true);
    try {
      await api.saveRunFeedback(run.trackId, {
        rating: ratings[run.trackId] ?? null,
        runDate: run.date,
        note: text || null,
      });
    } catch {
      setNotes(prevNotes);
      setRecentError('Не удалось сохранить заметку');
    } finally {
      setNoteBusy(false);
    }
  };

  return (
    <div className="timeline">
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="sprint" label="Тренировки" onClick={onHome} />
        <div className="header-spacer" />
        <Button rounded text aria-label="Забеги" onClick={onOpenPrepare}>
          <AppIcon name="emoji_events" size={20} />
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
              recent.map((run) => {
                const rating = ratings[run.trackId] ?? 0;
                return (
                  <div className="prep-run-block" key={run.trackId}>
                    <div className="prep-run">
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
                    <div
                      className="prep-run-rating"
                      role="group"
                      aria-label="Оценка тренировки"
                    >
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          className={`prep-run-star${
                            value <= rating ? ' is-on' : ''
                          }`}
                          aria-label={`Оценить на ${value}`}
                          aria-pressed={value <= rating}
                          onClick={() => void rateRun(run, value)}
                        >
                          <AppIcon
                            name="star"
                            size={16}
                            filled={value <= rating}
                          />
                        </button>
                      ))}
                    </div>

                    <div className="prep-run-note">
                      {noteFor === run.trackId ? (
                        <div className="prep-run-note-edit">
                          <InputText
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            placeholder="Как прошла тренировка"
                            maxLength={500}
                            className="w-full"
                          />
                          <div className="prep-run-note-actions">
                            <Button
                              size="small"
                              disabled={noteBusy}
                              onClick={() => void saveNote(run)}
                            >
                              Сохранить
                            </Button>
                            <Button
                              size="small"
                              text
                              onClick={() => setNoteFor(null)}
                            >
                              Отмена
                            </Button>
                          </div>
                        </div>
                      ) : notes[run.trackId] ? (
                        <div className="prep-run-note-view">
                          <span>{notes[run.trackId]}</span>
                          <button
                            type="button"
                            className="prep-run-note-btn"
                            aria-label="Изменить заметку"
                            onClick={() => openNote(run)}
                          >
                            <AppIcon name="edit_note" size={15} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="prep-run-note-btn"
                          onClick={() => openNote(run)}
                        >
                          <AppIcon name="add_comment" size={15} />
                          Заметка
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </details>
      </main>
    </div>
  );
}
