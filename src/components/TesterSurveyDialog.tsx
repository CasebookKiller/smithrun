// src/components/TesterSurveyDialog.tsx
//
// Короткая анкета тестировщика: часы, опыт, старты, частота тренировок.
// Можно пропустить; сохраняется в профиль.

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Checkbox } from 'primereact/checkbox';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';

import { api } from '../api';
import AppIcon from './AppIcon';

interface Props {
  open: boolean;
  onClose: () => void;
  preview?: boolean;
  prefill?: {
    watch_brand?: string | null;
    watch_model?: string | null;
    experience?: string | null;
    race_distances?: string[] | null;
    weekly_sessions?: string | null;
  } | null;
}

const WATCH_OPTIONS = [
  { value: 'garmin', label: 'Garmin' },
  { value: 'polar', label: 'Polar' },
  { value: 'coros', label: 'COROS' },
  { value: 'huami', label: 'Amazfit (Huami), приложение Zepp' },
  { value: 'huawei', label: 'Huawei' },
  { value: 'apple', label: 'Apple Watch' },
  { value: 'phone', label: 'Только телефон' },
  { value: 'other', label: 'Другие часы' },
];

const EXPERIENCE_OPTIONS = [
  { value: 'lt1', label: 'Меньше года' },
  { value: '1-3', label: '1–3 года' },
  { value: '3plus', label: 'Больше 3 лет' },
];

const WEEKLY_OPTIONS = [
  { value: '1-2', label: '1–2 тренировки' },
  { value: '3-4', label: '3–4 тренировки' },
  { value: '5plus', label: '5 и больше' },
];

const RACE_OPTIONS = [
  { value: '5', label: '5 км' },
  { value: '10', label: '10 км' },
  { value: '21.1', label: '21,1 км' },
  { value: '42.2', label: '42,2 км' },
  { value: 'trail', label: 'Трейлы' },
  { value: 'none', label: 'Пока не бегал' },
];

export default function TesterSurveyDialog({
  open,
  onClose,
  preview = false,
  prefill = null,
}: Props) {
  const [watchBrand, setWatchBrand] = useState('garmin');
  const [watchModel, setWatchModel] = useState('');
  const [experience, setExperience] = useState('1-3');
  const [races, setRaces] = useState<string[]>([]);
  const [weekly, setWeekly] = useState('3-4');
  const [goal, setGoal] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasPrefill = Boolean(
    !preview &&
      prefill &&
      (prefill.watch_brand ||
        prefill.experience ||
        prefill.weekly_sessions)
  );

  useEffect(() => {
    if (!open || preview) return;
    setWatchBrand(prefill?.watch_brand || 'garmin');
    setWatchModel(prefill?.watch_model ?? '');
    setExperience(prefill?.experience || '1-3');
    setRaces(prefill?.race_distances ?? []);
    setWeekly(prefill?.weekly_sessions || '3-4');
    setError(null);
  }, [open, preview, prefill]);

  const toggleRace = (value: string, checked: boolean) => {
    if (value === 'none') {
      setRaces(checked ? ['none'] : []);
      return;
    }
    setRaces((prev) => {
      const next = prev.filter((item) => item !== 'none');
      return checked
        ? [...next.filter((item) => item !== value), value]
        : next.filter((item) => item !== value);
    });
  };

  const save = async (skipped: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await api.saveTesterSurvey({
        skipped,
        watchBrand: skipped ? undefined : watchBrand,
        watchModel: skipped ? undefined : watchModel.trim() || undefined,
        experience: skipped ? undefined : experience,
        raceDistances: skipped ? [] : races,
        weeklySessions: skipped ? undefined : weekly,
        goal: skipped ? undefined : goal.trim() || undefined,
      });
      onClose();
    } catch {
      setError('Не удалось сохранить анкету. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      visible={open}
      onHide={onClose}
      header={
        <div className="survey-head">
          <AppIcon name="assignment" size={20} />
          <span>Анкета участника</span>
        </div>
      }
      style={{ width: '520px', maxWidth: '94vw' }}
      modal
    >
      <div className="survey">
        <div className="survey-why">
          <b>Зачем эти данные.</b> Ранний доступ — тестовая волна: нам
          важно понять, с какими часами вы бегаете, проверить импорт
          тренировок и подобрать план под ваш опыт. Ответы видит только
          команда «Смитран», они не используются для рекламы. Можно
          пропустить.
        </div>
        {hasPrefill && (
          <div className="survey-prefill-note">
            <b>Данные из анкеты уже подставлены.</b> Проверьте их и
            поправьте, если что-то изменилось.
          </div>
        )}

        <label className="survey-field">
          <span>Часы</span>
          <Dropdown
            value={watchBrand}
            options={WATCH_OPTIONS}
            onChange={(event) => setWatchBrand(event.value)}
          />
        </label>

        <label className="survey-field">
          <span>Модель (если знаете)</span>
          <InputText
            value={watchModel}
            onChange={(event) => setWatchModel(event.target.value)}
            placeholder="Например, Forerunner 265"
          />
        </label>

        <label className="survey-field">
          <span>Опыт в беге</span>
          <Dropdown
            value={experience}
            options={EXPERIENCE_OPTIONS}
            onChange={(event) => setExperience(event.value)}
          />
        </label>

        <div className="survey-field">
          <span>Старты</span>
          <div className="survey-checks">
            {RACE_OPTIONS.map((option) => (
              <label key={option.value} className="survey-check">
                <Checkbox
                  checked={races.includes(option.value)}
                  onChange={(event) =>
                    toggleRace(option.value, Boolean(event.checked))
                  }
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </div>

        <label className="survey-field">
          <span>Тренировок в неделю</span>
          <Dropdown
            value={weekly}
            options={WEEKLY_OPTIONS}
            onChange={(event) => setWeekly(event.value)}
          />
        </label>

        <label className="survey-field">
          <span>Цель на сезон (необязательно)</span>
          <InputText
            value={goal}
            onChange={(event) => setGoal(event.target.value)}
            placeholder="Например, марафон осенью"
          />
        </label>

        {error && <div className="survey-error">{error}</div>}

        <div className="survey-actions">
          {preview ? (
            <>
              <span className="survey-preview-note">
                Так анкету увидят пользователи при первом входе.
              </span>
              <Button text onClick={onClose}>
                Закрыть
              </Button>
            </>
          ) : (
            <>
              <Button disabled={busy} onClick={() => void save(false)}>
                <AppIcon name="check" size={17} />
                <span>{busy ? 'Сохраняем…' : 'Сохранить'}</span>
              </Button>
              <Button text disabled={busy} onClick={() => void save(true)}>
                Пропустить
              </Button>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}
