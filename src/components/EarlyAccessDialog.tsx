// src/components/EarlyAccessDialog.tsx
//
// Заявка в ранний доступ / подписка на запуск. Логика и API те же,
// что на основной главной; используется на тестовой главной.

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Checkbox } from 'primereact/checkbox';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import { api } from '../api';
import AppIcon from './AppIcon';
import { withBase } from '../lib/router';

export const REQUEST_COOKIE = 'smithrun_test_requested';
export const REQUEST_EMAIL_COOKIE = 'smithrun_test_email';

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
const WAITLIST_STEPS = [
  { title: 'Контакты', hint: 'Куда прислать приглашение' },
  { title: 'Часы', hint: 'С каких устройств бегаете' },
  { title: 'Опыт и старты', hint: 'Что уже бегали' },
  { title: 'Тренировки', hint: 'Режим и чем можете помочь' },
];

export function readCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${name}=([^;]*)`)
  );
  return match?.[1] ? decodeURIComponent(match[1]) : '';
}

function writeCookie(name: string, value: string, days: number) {
  document.cookie = `${name}=${encodeURIComponent(
    value
  )}; max-age=${days * 86400}; path=/; samesite=lax`;
}

export function hasEarlyAccessRequest(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    readCookie(REQUEST_COOKIE) === '1' ||
    window.localStorage.getItem(REQUEST_COOKIE) === '1'
  );
}

export default function EarlyAccessDialog({
  visible,
  onHide,
  testAccessOpen,
  brand,
  onSent,
}: {
  visible: boolean;
  onHide: () => void;
  testAccessOpen: boolean;
  brand: string;
  onSent?: (email: string) => void;
}) {
  const [waitlistStep, setWaitlistStep] = useState(0);
  const [email, setEmail] = useState('');
  const [wantsTest, setWantsTest] = useState(true);
  const [wantsLaunch, setWantsLaunch] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<{
    id: string;
    question: string;
  } | null>(null);
  const [challengeAnswer, setChallengeAnswer] = useState('');
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [watchBrand, setWatchBrand] = useState('garmin');
  const [watchModel, setWatchModel] = useState('');
  const [experience, setExperience] = useState('1-3');
  const [races, setRaces] = useState<string[]>([]);
  const [weekly, setWeekly] = useState('3-4');
  const [helpMessage, setHelpMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [sentEmail, setSentEmail] = useState('');

  const readSent = () => {
    if (typeof window === 'undefined') return { sent: false, email: '' };
    const storedEmail =
      readCookie(REQUEST_EMAIL_COOKIE) ||
      window.localStorage.getItem(REQUEST_EMAIL_COOKIE) ||
      '';
    return {
      sent:
        readCookie(REQUEST_COOKIE) === '1' ||
        window.localStorage.getItem(REQUEST_COOKIE) === '1',
      email: storedEmail,
    };
  };

  const loadChallenge = async () => {
    setChallengeLoading(true);
    setChallenge(null);
    setChallengeAnswer('');
    try {
      const res = await api.waitlistChallenge();
      setChallenge({ id: res.id, question: res.question });
    } catch {
      setError('Не удалось загрузить проверку. Обновите диалог.');
    } finally {
      setChallengeLoading(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    const state = readSent();
    setSent(state.sent);
    setSentEmail(state.email);
    setWaitlistStep(0);
    setNotice(null);
    setError(null);
    if (testAccessOpen && state.sent) return;
    if (!challenge) void loadChallenge();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, testAccessOpen]);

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

  const nextStep = () => {
    if (
      waitlistStep === 0 &&
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())
    ) {
      setError('Проверьте email.');
      return;
    }
    setError(null);
    setWaitlistStep((value) => Math.min(WAITLIST_STEPS.length - 1, value + 1));
  };

  const subscribe = async () => {
    const cleanEmail = email.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setWaitlistStep(0);
      setError('Проверьте email.');
      return;
    }
    if (!testAccessOpen && !wantsTest && !wantsLaunch) {
      setError('Выберите хотя бы одно уведомление.');
      return;
    }
    if (!challenge || !challengeAnswer.trim()) {
      setError('Ответьте на проверку «не робот».');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (testAccessOpen) {
        const res = await api.testAccessRequest({
          email: cleanEmail,
          watchBrand,
          watchModel: watchModel.trim() || undefined,
          experience,
          raceDistances: races,
          weeklySessions: weekly,
          helpMessage: helpMessage.trim() || undefined,
          challengeId: challenge.id,
          answer: challengeAnswer,
        });
        writeCookie(REQUEST_COOKIE, '1', 30);
        writeCookie(REQUEST_EMAIL_COOKIE, cleanEmail, 30);
        try {
          window.localStorage.setItem(REQUEST_COOKIE, '1');
          window.localStorage.setItem(REQUEST_EMAIL_COOKIE, cleanEmail);
        } catch {
          /* localStorage недоступен */
        }
        setSent(true);
        setSentEmail(cleanEmail);
        setNotice(
          res.alreadyRequested
            ? 'Анкета уже была отправлена ранее. Мы напишем на этот email.'
            : 'Анкета отправлена. Если подходите под текущую волну — пришлём приглашение.'
        );
        onSent?.(cleanEmail);
      } else {
        await api.waitlistSubscribe({
          email: cleanEmail,
          wantsTest,
          wantsLaunch,
          challengeId: challenge.id,
          answer: challengeAnswer,
        });
        setNotice('Готово. Напишем на этот email.');
      }
      setEmail('');
      setChallenge(null);
      setChallengeAnswer('');
    } catch (err) {
      const code = (err as { message?: string }).message;
      setError(
        code === 'too_many_requests'
          ? 'Слишком много попыток. Попробуйте позже.'
          : code === 'captcha_failed' || code === 'captcha_required'
            ? 'Неверный ответ. Попробуйте ещё раз.'
            : code === 'test_closed'
              ? 'Ранний доступ сейчас закрыт. Подпишитесь на уведомления.'
              : 'Не удалось отправить. Попробуйте ещё раз.'
      );
      if (code === 'captcha_failed' || code === 'captcha_required') {
        void loadChallenge();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      visible={visible}
      onHide={onHide}
      header={
        <div className="waitlist-dialog-head">
          <span>{testAccessOpen ? 'Ранний доступ' : 'Уведомления'}</span>
          <img
            src={withBase('/logo-smithrun.svg')}
            alt={brand}
            className="waitlist-dialog-logo"
          />
        </div>
      }
      className={
        testAccessOpen
          ? 'waitlist-dialog'
          : 'waitlist-dialog waitlist-dialog--compact'
      }
      style={{ width: '440px', maxWidth: '94vw' }}
      modal
    >
      {testAccessOpen && sent ? (
        <div className="landing-waitlist">
          <p>
            {notice ??
              `Вы уже отправляли анкету${
                sentEmail ? ` на ${sentEmail}` : ''
              }. Мы напишем, если подходите под текущую волну тестирования.`}
          </p>
          <div className="landing-waitlist-actions">
            <Button text onClick={onHide}>
              Закрыть
            </Button>
          </div>
        </div>
      ) : (
        <div className="landing-waitlist">
          {testAccessOpen ? (
            <>
              <div className="landing-waitlist-progress">
                <div className="landing-waitlist-progress-top">
                  <b>
                    Шаг {waitlistStep + 1} из {WAITLIST_STEPS.length} ·{' '}
                    {WAITLIST_STEPS[waitlistStep].title}
                  </b>
                  <span>{WAITLIST_STEPS[waitlistStep].hint}</span>
                </div>
                <div
                  className="landing-waitlist-progress-bar"
                  aria-hidden="true"
                >
                  <span
                    style={{
                      width: `${
                        ((waitlistStep + 1) / WAITLIST_STEPS.length) * 100
                      }%`,
                    }}
                  />
                </div>
              </div>

              {waitlistStep === 0 && (
                <label className="landing-waitlist-field">
                  <span>Email</span>
                  <InputText
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (error) setError(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') nextStep();
                    }}
                    placeholder="you@example.com"
                    inputMode="email"
                    autoComplete="email"
                  />
                  <small className="landing-waitlist-note">
                    На него пришлём приглашение, когда откроется доступ.
                  </small>
                </label>
              )}
              {waitlistStep === 1 && (
                <>
                  <label className="landing-waitlist-field">
                    <span>Часы</span>
                    <Dropdown
                      value={watchBrand}
                      options={WATCH_OPTIONS}
                      onChange={(event) => setWatchBrand(event.value)}
                    />
                  </label>
                  <label className="landing-waitlist-field">
                    <span>Модель (если знаете)</span>
                    <InputText
                      value={watchModel}
                      onChange={(event) => setWatchModel(event.target.value)}
                      placeholder="Например, Forerunner 265"
                    />
                  </label>
                </>
              )}
              {waitlistStep === 2 && (
                <>
                  <label className="landing-waitlist-field">
                    <span>Опыт в беге</span>
                    <Dropdown
                      value={experience}
                      options={EXPERIENCE_OPTIONS}
                      onChange={(event) => setExperience(event.value)}
                    />
                  </label>
                  <div className="landing-waitlist-field">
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
              {waitlistStep === 3 && (
                <>
                  <label className="landing-waitlist-field">
                    <span>Тренировок в неделю</span>
                    <Dropdown
                      value={weekly}
                      options={WEEKLY_OPTIONS}
                      onChange={(event) => setWeekly(event.value)}
                    />
                  </label>
                  <label className="landing-waitlist-field">
                    <span>Чем можете помочь проекту</span>
                    <InputTextarea
                      value={helpMessage}
                      onChange={(event) => setHelpMessage(event.target.value)}
                      rows={3}
                      autoResize
                      placeholder="Например: готов тестировать импорт с Polar, писать разборы, звать клуб"
                    />
                  </label>
                  <div className="waitlist-captcha">
                    <span className="waitlist-captcha-label">
                      <AppIcon name="verified_user" size={16} />
                      Проверка «не робот»
                    </span>
                    {challengeLoading ? (
                      <span className="waitlist-captcha-question">
                        Загружаем…
                      </span>
                    ) : challenge ? (
                      <div className="waitlist-captcha-row">
                        <span className="waitlist-captcha-question">
                          Сколько будет {challenge.question}?
                        </span>
                        <InputText
                          value={challengeAnswer}
                          onChange={(event) =>
                            setChallengeAnswer(
                              event.target.value.replace(/[^0-9-]/g, '')
                            )
                          }
                          inputMode="numeric"
                          aria-label="Ответ на проверку"
                          className="waitlist-captcha-input"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="waitlist-captcha-retry"
                        onClick={() => void loadChallenge()}
                      >
                        Загрузить проверку заново
                      </button>
                    )}
                  </div>
                  <p className="landing-waitlist-privacy">
                    Email нужен для ответа по анкете. Данные видит только
                    команда «СмитРан».
                  </p>
                </>
              )}
              {notice && <div className="landing-waitlist-ok">{notice}</div>}
              {error && <div className="landing-waitlist-error">{error}</div>}
              <div className="landing-waitlist-actions">
                {waitlistStep > 0 ? (
                  <Button
                    text
                    onClick={() => {
                      setError(null);
                      setWaitlistStep((v) => Math.max(0, v - 1));
                    }}
                    disabled={busy}
                  >
                    <AppIcon name="chevron_left" size={16} />
                    <span>Назад</span>
                  </Button>
                ) : null}
                {waitlistStep < WAITLIST_STEPS.length - 1 ? (
                  <Button onClick={nextStep}>
                    <span>Далее</span>
                    <AppIcon name="chevron_right" size={16} />
                  </Button>
                ) : (
                  <Button onClick={() => void subscribe()} disabled={busy}>
                    {busy ? 'Отправляем…' : 'Отправить анкету'}
                  </Button>
                )}
                <Button text disabled={busy} onClick={onHide}>
                  Закрыть
                </Button>
              </div>
            </>
          ) : (
            <>
              <p>
                Напишем, когда откроем ранний доступ и когда приложение
                запустится. Без спама.
              </p>
              <label className="landing-waitlist-field">
                <span>Email</span>
                <InputText
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  inputMode="email"
                  autoComplete="email"
                />
              </label>
              <label className="landing-waitlist-check">
                <Checkbox
                  checked={wantsTest}
                  onChange={(event) => setWantsTest(Boolean(event.checked))}
                />
                <span>Сообщить об открытии раннего доступа</span>
              </label>
              <label className="landing-waitlist-check">
                <Checkbox
                  checked={wantsLaunch}
                  onChange={(event) => setWantsLaunch(Boolean(event.checked))}
                />
                <span>Сообщить о запуске приложения</span>
              </label>
              <div className="waitlist-captcha">
                <span className="waitlist-captcha-label">
                  <AppIcon name="verified_user" size={16} />
                  Проверка «не робот»
                </span>
                {challengeLoading ? (
                  <span className="waitlist-captcha-question">Загружаем…</span>
                ) : challenge ? (
                  <div className="waitlist-captcha-row">
                    <span className="waitlist-captcha-question">
                      Сколько будет {challenge.question}?
                    </span>
                    <InputText
                      value={challengeAnswer}
                      onChange={(event) =>
                        setChallengeAnswer(
                          event.target.value.replace(/[^0-9-]/g, '')
                        )
                      }
                      inputMode="numeric"
                      aria-label="Ответ на проверку"
                      className="waitlist-captcha-input"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    className="waitlist-captcha-retry"
                    onClick={() => void loadChallenge()}
                  >
                    Загрузить проверку заново
                  </button>
                )}
              </div>
              <p className="landing-waitlist-privacy">
                Email нужен только для этих писем. Отписаться можно в любом
                письме.
              </p>
              {notice && <div className="landing-waitlist-ok">{notice}</div>}
              {error && <div className="landing-waitlist-error">{error}</div>}
              <div className="landing-waitlist-actions">
                <Button onClick={() => void subscribe()} disabled={busy}>
                  {busy ? 'Отправляем…' : 'Подписаться'}
                </Button>
                <Button text onClick={onHide}>
                  Закрыть
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Dialog>
  );
}
