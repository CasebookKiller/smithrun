// src/components/MiniAppEarlyAccessDialog.tsx
//
// Анкета раннего доступа внутри Mini App (Telegram / MAX / VK):
// пользователь ещё не зарегистрирован, но платформа уже передала
// проверенный идентификатор. Анкета сохраняется вместе с platform ID.
// Заполняется по шагам — каждый шаг помещается на экран.

import { useState } from 'react';
import { Button } from 'primereact/button';
import { Checkbox } from 'primereact/checkbox';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import { api } from '../api';
import AppIcon from './AppIcon';

export type EarlyAccessPlatform = 'telegram' | 'max' | 'vk';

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
  { value: '21.1', label: 'Полумарафон' },
  { value: '42.2', label: 'Марафон' },
  { value: 'trail', label: 'Трейл' },
  { value: 'none', label: 'Пока не стартовал' },
];

const PLATFORM_LABELS: Record<EarlyAccessPlatform, string> = {
  telegram: 'Telegram',
  max: 'MAX',
  vk: 'VK',
};

const STEPS = [
  { title: 'Контакты', hint: 'Куда прислать приглашение' },
  { title: 'Часы', hint: 'С каких устройств бегаете' },
  { title: 'Опыт и старты', hint: 'Что уже бегали' },
  { title: 'Тренировки', hint: 'Режим и чем можете помочь' },
];

export default function MiniAppEarlyAccessDialog({
  visible,
  brand,
  platform,
  proof,
  displayName,
  onHide,
  onLogin,
}: {
  visible: boolean;
  brand: string;
  platform: EarlyAccessPlatform;
  proof: string;
  displayName?: string | null;
  onHide: () => void;
  onLogin: () => void;
}) {
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState('');
  const [watchBrand, setWatchBrand] = useState('garmin');
  const [watchModel, setWatchModel] = useState('');
  const [experience, setExperience] = useState('1-3');
  const [races, setRaces] = useState<string[]>(['10']);
  const [weekly, setWeekly] = useState('3-4');
  const [helpMessage, setHelpMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const toggleRace = (value: string, checked: boolean) => {
    setRaces((prev) => {
      if (!checked) {
        return prev.filter((item) => item !== value);
      }
      if (value === 'none') return ['none'];
      return [...prev.filter((item) => item !== 'none'), value];
    });
  };

  const emailValid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());

  const next = () => {
    if (step === 0 && !emailValid) {
      setError('Проверьте email.');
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
    const trimmed = email.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) {
      setStep(0);
      setError('Проверьте email.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.miniAppEarlyAccess({
        platform,
        ...(platform === 'vk'
          ? { rawQuery: proof }
          : { initData: proof }),
        email: trimmed,
        watchBrand,
        watchModel: watchModel.trim() || undefined,
        experience,
        raceDistances: races,
        weeklySessions: weekly,
        helpMessage: helpMessage.trim() || undefined,
      });
      setDone(true);
    } catch {
      setError('Не удалось отправить заявку. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      visible={visible}
      onHide={onHide}
      showHeader={false}
      closable={false}
      className="mini-access-dialog"
      style={{ width: '430px', maxWidth: '94vw' }}
      modal
    >
      <div className="mini-access-body">
        <div className="mini-access-head">
          <button
            type="button"
            className="mini-access-later"
            onClick={onHide}
          >
            Позже
          </button>
          <span className="mini-access-kicker">
            <AppIcon name="rocket_launch" size={16} /> Ранний доступ ·{' '}
            {PLATFORM_LABELS[platform]}
          </span>
          <h2>{brand}: заявка на ранний доступ</h2>
          <p>
            {displayName ? `${displayName}, ` : ''}
            короткая анкета в {STEPS.length} шага — пришлём приглашение, когда
            откроется доступ. Логин и пароль не нужны.
          </p>
        </div>

        {done ? (
          <div className="mini-access-done">
            <AppIcon name="check_circle" size={26} />
            <div>
              <b>Заявка получена</b>
              <p>
                Анкета сохранена. Если вы подходите под текущую волну
                тестирования, мы пришлём приглашение на email.
              </p>
            </div>
            <Button onClick={onHide}>Закрыть</Button>
          </div>
        ) : (
          <>
            <div className="mini-access-progress">
              <div className="mini-access-progress-top">
                <b>
                  Шаг {step + 1} из {STEPS.length} · {STEPS[step].title}
                </b>
                <span>{STEPS[step].hint}</span>
              </div>
              <div className="mini-access-progress-bar" aria-hidden="true">
                <span
                  style={{
                    width: `${((step + 1) / STEPS.length) * 100}%`,
                  }}
                />
              </div>
            </div>

            {error && (
              <div className="login-error" role="alert">
                {error}
              </div>
            )}

            <div className="mini-access-step">
              {step === 0 && (
                <label className="mini-access-field">
                  <span>Email</span>
                  <InputText
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (error) setError(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') next();
                    }}
                    placeholder="you@example.com"
                    inputMode="email"
                    autoComplete="email"
                    className="w-full"
                  />
                  <small className="mini-access-note">
                    На него пришлём приглашение, когда откроется доступ.
                  </small>
                </label>
              )}

              {step === 1 && (
                <>
                  <label className="mini-access-field">
                    <span>Часы</span>
                    <Dropdown
                      value={watchBrand}
                      options={WATCH_OPTIONS}
                      onChange={(event) => setWatchBrand(event.value)}
                      className="w-full"
                    />
                  </label>
                  <label className="mini-access-field">
                    <span>Модель часов (если знаете)</span>
                    <InputText
                      value={watchModel}
                      onChange={(event) => setWatchModel(event.target.value)}
                      placeholder="Например, Forerunner 265"
                      className="w-full"
                    />
                  </label>
                </>
              )}

              {step === 2 && (
                <>
                  <label className="mini-access-field">
                    <span>Опыт в беге</span>
                    <Dropdown
                      value={experience}
                      options={EXPERIENCE_OPTIONS}
                      onChange={(event) => setExperience(event.value)}
                      className="w-full"
                    />
                  </label>
                  <div className="mini-access-field">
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
                </>
              )}

              {step === 3 && (
                <>
                  <label className="mini-access-field">
                    <span>Тренировок в неделю</span>
                    <Dropdown
                      value={weekly}
                      options={WEEKLY_OPTIONS}
                      onChange={(event) => setWeekly(event.value)}
                      className="w-full"
                    />
                  </label>
                  <label className="mini-access-field">
                    <span>Чем можете помочь проекту</span>
                    <InputTextarea
                      value={helpMessage}
                      onChange={(event) => setHelpMessage(event.target.value)}
                      rows={3}
                      autoResize
                      placeholder="Например: готов тестировать импорт с Polar, писать разборы, звать клуб"
                      className="w-full"
                    />
                  </label>
                </>
              )}
            </div>

            <div className="mini-access-nav">
              {step > 0 ? (
                <Button
                  text
                  disabled={busy}
                  onClick={back}
                >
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
              ) : (
                <Button disabled={busy} onClick={() => void submit()}>
                  <AppIcon name="send" size={16} />
                  <span>{busy ? 'Отправляем…' : 'Отправить заявку'}</span>
                </Button>
              )}
            </div>

            {step === STEPS.length - 1 && (
              <Button
                text
                disabled={busy}
                className="mini-access-login"
                onClick={onLogin}
              >
                <span>У меня уже есть аккаунт — войти</span>
              </Button>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
