// src/components/TesterSurveyDialog.tsx
//
// Анкета участника раннего доступа: часы, опыт, старты, тренировки, цель.
// Показывается по шагам — на каждом экране один смысловой блок,
// который помещается на мобильный экран. Пропустить анкету нельзя.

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

const STEPS = [
  { id: 'watch', title: 'Часы', hint: 'С каких устройств бегаете' },
  { id: 'experience', title: 'Опыт', hint: 'Сколько лет уже бегаете' },
  { id: 'races', title: 'Старты', hint: 'Какие дистанции проходили' },
  { id: 'weekly', title: 'Тренировки', hint: 'Сколько раз в неделю бегаете' },
  { id: 'goal', title: 'Цель', hint: 'Что хотите успеть в сезоне' },
] as const;

export default function TesterSurveyDialog({
  open,
  onClose,
  preview = false,
  prefill = null,
}: Props) {
  const [step, setStep] = useState(0);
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
    if (!open) return;
    setStep(0);
    setError(null);
    if (preview) return;
    setWatchBrand(prefill?.watch_brand || 'garmin');
    setWatchModel(prefill?.watch_model ?? '');
    setExperience(prefill?.experience || '1-3');
    setRaces(prefill?.race_distances ?? []);
    setWeekly(prefill?.weekly_sessions || '3-4');
    setGoal('');
  }, [open, preview, prefill]);

  const toggleRace = (value: string, checked: boolean) => {
    if (error) setError(null);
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

  const next = () => {
    if (STEPS[step].id === 'races' && races.length === 0) {
      setError(
        'Отметьте хотя бы один вариант — если стартов ещё не было, выберите «Пока не бегал».'
      );
      return;
    }
    setError(null);
    setStep((value) => Math.min(STEPS.length - 1, value + 1));
  };

  const back = () => {
    setError(null);
    setStep((value) => Math.max(0, value - 1));
  };

  const submit = async () => {
    if (races.length === 0) {
      setStep(2);
      setError(
        'Отметьте хотя бы один вариант — если стартов ещё не было, выберите «Пока не бегал».'
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.saveTesterSurvey({
        watchBrand,
        watchModel: watchModel.trim() || undefined,
        experience,
        raceDistances: races,
        weeklySessions: weekly,
        goal: goal.trim() || undefined,
      });
      onClose();
    } catch {
      setError('Не удалось сохранить анкету. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  };

  const current = STEPS[step];

  return (
    <Dialog
      visible={open}
      onHide={preview ? onClose : () => undefined}
      closable={preview}
      closeOnEscape={preview}
      header={
        <div className="survey-head">
          <AppIcon name="assignment" size={20} />
          <span>Анкета участника</span>
        </div>
      }
      className="survey-dialog"
      style={{ width: '440px', maxWidth: '94vw' }}
      modal
    >
      <div className="survey">
        <div className="survey-progress">
          <div className="survey-progress-top">
            <b>
              Шаг {step + 1} из {STEPS.length} · {current.title}
            </b>
            <span>{current.hint}</span>
          </div>
          <div className="survey-progress-bar" aria-hidden="true">
            <span
              style={{
                width: `${((step + 1) / STEPS.length) * 100}%`,
              }}
            />
          </div>
        </div>

        {step === 0 && (
          <div className="survey-why">
            <b>Зачем эти данные.</b> Ранний доступ — тестовая волна: нам
            важно понять, с какими часами вы бегаете, проверить импорт
            тренировок и подобрать план под ваш опыт. Ответы видит только
            команда «СмитРан», они не используются для рекламы. Анкета
            займёт меньше минуты.
          </div>
        )}
        {hasPrefill && step === 0 && (
          <div className="survey-prefill-note">
            <b>Данные из анкеты уже подставлены.</b> Проверьте их и
            поправьте, если что-то изменилось.
          </div>
        )}

        {error && (
          <div className="survey-error" role="alert">
            {error}
          </div>
        )}

        <div className="survey-step">
          {current.id === 'watch' && (
            <>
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
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') next();
                  }}
                  placeholder="Например, Forerunner 265"
                />
              </label>
            </>
          )}

          {current.id === 'experience' && (
            <label className="survey-field">
              <span>Опыт в беге</span>
              <Dropdown
                value={experience}
                options={EXPERIENCE_OPTIONS}
                onChange={(event) => setExperience(event.value)}
              />
            </label>
          )}

          {current.id === 'races' && (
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
          )}

          {current.id === 'weekly' && (
            <label className="survey-field">
              <span>Тренировок в неделю</span>
              <Dropdown
                value={weekly}
                options={WEEKLY_OPTIONS}
                onChange={(event) => setWeekly(event.value)}
              />
            </label>
          )}

          {current.id === 'goal' && (
            <label className="survey-field">
              <span>Цель на сезон (необязательно)</span>
              <InputText
                value={goal}
                onChange={(event) => setGoal(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !busy && !preview) {
                    void submit();
                  }
                }}
                placeholder="Например, марафон осенью"
              />
            </label>
          )}
        </div>

        <div className="survey-actions survey-nav">
          {step > 0 ? (
            <Button text disabled={busy} onClick={back}>
              <AppIcon name="chevron_left" size={16} />
              <span>Назад</span>
            </Button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            <Button onClick={next}>
              <span>Далее</span>
              <AppIcon name="chevron_right" size={16} />
            </Button>
          ) : preview ? (
            <Button text onClick={onClose}>
              <span>Закрыть</span>
            </Button>
          ) : (
            <Button disabled={busy} onClick={() => void submit()}>
              <AppIcon name="check" size={17} />
              <span>{busy ? 'Сохраняем…' : 'Отправить анкету'}</span>
            </Button>
          )}
        </div>

        {preview && step === STEPS.length - 1 && (
          <span className="survey-preview-note">
            Так анкету увидят пользователи при первом входе.
          </span>
        )}
      </div>
    </Dialog>
  );
}
