// src/components/SurveyAdminCard.tsx
//
// Анкета тестировщика: включение показа и ответы.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

const WATCH_LABELS: Record<string, string> = {
  garmin: 'Garmin',
  polar: 'Polar',
  coros: 'COROS',
  huami: 'Amazfit (Huami) / Zepp',
  huawei: 'Huawei',
  apple: 'Apple Watch',
  zepp: 'Zepp (старое)',
  phone: 'Телефон',
  other: 'Другие',
};

const EXPERIENCE_LABELS: Record<string, string> = {
  lt1: 'меньше года',
  '1-3': '1–3 года',
  '3plus': '3+ года',
};

const WEEKLY_LABELS: Record<string, string> = {
  '1-2': '1–2',
  '3-4': '3–4',
  '5plus': '5+',
};

interface Item {
  email: string;
  display_name: string | null;
  watch_brand: string | null;
  watch_model: string | null;
  experience: string | null;
  race_distances: string[] | null;
  weekly_sessions: string | null;
  goal: string | null;
  skipped: boolean;
  updated_at: string;
}

export default function SurveyAdminCard() {
  const [enabled, setEnabled] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminTesterSurvey();
      setEnabled(res.enabled);
      setItems(res.items);
    } catch {
      setError('Не удалось загрузить анкеты.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.adminSetTesterSurvey(!enabled);
      setEnabled(res.enabled);
    } catch {
      setError('Не удалось переключить анкету.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="assignment" size={20} /> Анкета участника раннего доступа
        </span>
        <span className={`survey-state${enabled ? ' is-on' : ''}`}>
          {enabled ? 'показывается' : 'выключена'}
        </span>
      </div>
      <div className="account-hint">
        Показывается новому пользователю при первом входе. Если он уже
        оставлял анкету на лендинге, ответы подставятся по email. Можно
        пропустить.
      </div>
      <div className="account-actions">
        <Button
          size="small"
          disabled={busy}
          onClick={() => void toggle()}
        >
          <AppIcon name={enabled ? 'visibility_off' : 'visibility'} size={16} />
          <span>{enabled ? 'Выключить' : 'Включить'}</span>
        </Button>
        <Button size="small" text disabled={busy} onClick={() => void load()}>
          <AppIcon name="refresh" size={16} />
          <span>Обновить</span>
        </Button>
      </div>

      {loading ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем ответы…
        </div>
      ) : items.length === 0 ? (
        <div className="account-hint">Ответов пока нет.</div>
      ) : (
        <div className="survey-list">
          {items.map((item) => (
            <div className="survey-row" key={item.email}>
              <span className="survey-row-email">
                {item.email}
              </span>
              <span className="survey-row-answer">
                {item.skipped
                  ? 'пропустил'
                  : [
                      WATCH_LABELS[item.watch_brand ?? ''] ??
                        item.watch_brand,
                      item.watch_model,
                      EXPERIENCE_LABELS[item.experience ?? ''] ??
                        item.experience,
                      item.race_distances?.length
                        ? `старты: ${item.race_distances.join(', ')}`
                        : null,
                      item.weekly_sessions
                        ? `тренировок: ${
                            WEEKLY_LABELS[item.weekly_sessions] ??
                            item.weekly_sessions
                          }`
                        : null,
                      item.goal,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
              </span>
            </div>
          ))}
        </div>
      )}
      {error && <div className="account-error">{error}</div>}
    </section>
  );
}
