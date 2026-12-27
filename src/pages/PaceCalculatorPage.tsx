// src/pages/PaceCalculatorPage.tsx
//
// Публичный калькулятор темпа и времени бега: дистанция + время ↔ темп.
// Без регистрации; ведёт в знания и приложение.

import { useEffect, useMemo, useState } from 'react';
import { InputText } from 'primereact/inputtext';

import { useSeo } from '../lib/seo';
import { learnPath, withBase } from '../lib/router';
import AppIcon from '../components/AppIcon';
import BrandLogo from '../components/BrandLogo';
import { fmtSec } from '../lib/format';
import { metrikaGoal } from '../lib/metrica';

const PRESETS = [
  { km: 5, label: '5' },
  { km: 10, label: '10' },
  { km: 21.1, label: '21.1' },
  { km: 42.2, label: '42.2' },
];

const FAQ = [
  {
    q: 'Как перевести темп в время на дистанции?',
    a: 'Умножьте темп на километр в секундах на дистанцию в километрах. Например, темп 5:30/км (330 секунд) на 10 км даёт 3300 секунд, то есть 55:00.',
  },
  {
    q: 'Как перевести время на дистанции в темп?',
    a: 'Разделите общее время в секундах на дистанцию в километрах. Например, 42,2 км за 3:52:00 (13920 секунд) — это примерно 5:30 на километр.',
  },
  {
    q: 'Почему реальный темп на трассе отличается от расчётного?',
    a: 'На результат влияют рельеф, погода, питание, старт с толпой и самочувствие. Для горных трасс смотрите GAP, а для личного прогноза с учётом ваших тренировок — раздел «Знания» и приложение СмитРан.',
  },
  {
    q: 'Можно ли использовать калькулятор для полумарафона и марафона?',
    a: 'Да. Выберите пресет дистанции или введите свою — калькулятор покажет темп, скорость и сплиты по километрам.',
  },
];

function parseTimeToSec(h: string, m: string, s: string): number {
  const hh = Number(h) || 0;
  const mm = Number(m) || 0;
  const ss = Number(s) || 0;
  return Math.max(0, Math.round(hh * 3600 + mm * 60 + ss));
}

function parsePaceToSec(min: string, sec: string): number {
  const mm = Number(min) || 0;
  const ss = Number(sec) || 0;
  return Math.max(0, Math.round(mm * 60 + ss));
}

function paceText(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '—';
  return fmtSec(Math.round(totalSeconds));
}

function clockText(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0:00';
  const total = Math.round(totalSeconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

export default function PaceCalculatorPage({
  brand,
  authenticated,
  onLogin,
  onRegister,
  onBack,
}: {
  brand: string;
  authenticated: boolean;
  onLogin: () => void;
  onRegister?: () => void;
  onBack: () => void;
}) {
  useEffect(() => {
    metrikaGoal('calc_pace_open');
  }, []);

  const [distance, setDistance] = useState('10');
  const [hours, setHours] = useState('0');
  const [minutes, setMinutes] = useState('55');
  const [seconds, setSeconds] = useState('0');
  const [paceMin, setPaceMin] = useState('5');
  const [paceSec, setPaceSec] = useState('30');
  const [lastEdited, setLastEdited] = useState<'time' | 'pace'>('time');

  const km = Math.max(0, Number(distance.replace(',', '.')) || 0);
  const timeSec = parseTimeToSec(hours, minutes, seconds);
  const paceSecValue = parsePaceToSec(paceMin, paceSec);
  const speedKmh = km > 0 && timeSec > 0 ? km / (timeSec / 3600) : null;
  const totalTime = paceSecValue > 0 && km > 0 ? paceSecValue * km : null;
  const totalPace = km > 0 && timeSec > 0 ? timeSec / km : null;

  const projections = useMemo(() => {
    const base = lastEdited === 'time' ? totalPace : paceSecValue > 0 ? paceSecValue : null;
    if (!base) return [];
    return PRESETS.map((p) => ({
      km: p.km,
      label: p.label,
      time: base * p.km,
    }));
  }, [lastEdited, paceSecValue, totalPace]);

  const updateTime = (next: { h?: string; m?: string; s?: string }) => {
    const h = next.h ?? hours;
    const m = next.m ?? minutes;
    const s = next.s ?? seconds;
    setHours(h);
    setMinutes(m);
    setSeconds(s);
    setLastEdited('time');
    const total = parseTimeToSec(h, m, s);
    if (km > 0 && total > 0) {
      const pace = total / km;
      setPaceMin(String(Math.floor(pace / 60)));
      setPaceSec(String(Math.round(pace % 60)).padStart(2, '0'));
    }
  };

  const updatePace = (next: { m?: string; s?: string }) => {
    const m = next.m ?? paceMin;
    const s = next.s ?? paceSec;
    setPaceMin(m);
    setPaceSec(s);
    setLastEdited('pace');
    const pace = parsePaceToSec(m, s);
    if (km > 0 && pace > 0) {
      const total = pace * km;
      setHours(String(Math.floor(total / 3600)));
      setMinutes(String(Math.floor((total % 3600) / 60)));
      setSeconds(String(Math.round(total % 60)).padStart(2, '0'));
    }
  };

  const updateDistance = (next: string) => {
    setDistance(next);
    const nextKm = Math.max(0, Number(next.replace(',', '.')) || 0);
    if (!(nextKm > 0)) return;
    if (lastEdited === 'time') {
      const total = parseTimeToSec(hours, minutes, seconds);
      if (total > 0) {
        const pace = total / nextKm;
        setPaceMin(String(Math.floor(pace / 60)));
        setPaceSec(String(Math.round(pace % 60)).padStart(2, '0'));
      }
    } else {
      const pace = parsePaceToSec(paceMin, paceSec);
      if (pace > 0) {
        const total = pace * nextKm;
        setHours(String(Math.floor(total / 3600)));
        setMinutes(String(Math.floor((total % 3600) / 60)));
        setSeconds(String(Math.round(total % 60)).padStart(2, '0'));
      }
    }
  };

  const seoJsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Главная', item: 'https://smthrun.ru/' },
          { '@type': 'ListItem', position: 2, name: 'Калькуляторы', item: 'https://smthrun.ru/calculators/pace' },
          { '@type': 'ListItem', position: 3, name: 'Калькулятор темпа и времени', item: 'https://smthrun.ru/calculators/pace' },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Калькулятор темпа и времени бега',
        url: 'https://smthrun.ru/calculators/pace',
        applicationCategory: 'SportsApplication',
        operatingSystem: 'Any',
        inLanguage: 'ru',
        description: 'Бесплатный калькулятор темпа, времени и скорости бега для 5 км, 10 км, полумарафона и марафона.',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
    []
  );

  useSeo({
    title: `Калькулятор темпа и времени бега — ${brand}`,
    description:
      'Перевести темп в время и время в темп: калькулятор для 5 км, 10 км, полумарафона и марафона. Темп на километр, скорость и сплиты.',
    path: '/calculators/pace',
    jsonLd: seoJsonLd,
  });

  return (
    <div className="knowledge-page calc-page">
      <header className="landing-header">
        <a className="landing-brand" href={withBase('/')}>
          <BrandLogo label={brand} />
        </a>
        <nav className="landing-nav">
          <a href={withBase('/tariffs')}>Тарифы</a>
          <a href={learnPath(null, 'article')}>Статьи</a>
          <a href={learnPath(null, 'term')}>Энциклопедия</a>
          <a href={withBase('/races')}>Забеги</a>
        </nav>
        {authenticated ? (
          <button type="button" className="landing-login" onClick={onBack}>
            <AppIcon name="arrow_back" size={17} />
            <span>В приложение</span>
          </button>
        ) : (
          <button type="button" className="landing-login" onClick={onLogin}>
            <AppIcon name="login" size={17} />
            <span>Войти</span>
          </button>
        )}
      </header>

      <main className="calc-main">
        <div className="landing-kicker">Калькулятор</div>
        <h1>Калькулятор темпа и времени бега</h1>
        <p className="calc-lead">
          Введите дистанцию и время — получите темп на километр. Или задайте
          темп — калькулятор посчитает финишное время и сплиты по километрам.
        </p>

        <div className="calc-card">
          <div className="calc-presets" role="group" aria-label="Дистанция">
            {PRESETS.map((p) => {
              const active = Math.abs(km - p.km) < 0.01;
              return (
                <button
                  key={p.km}
                  type="button"
                  className={`prep-chip${active ? ' is-active' : ''}`}
                  onClick={() => updateDistance(String(p.km))}
                >
                  {p.label}
                </button>
              );
            })}
            <label className="calc-distance-field">
              <span>Дистанция, км</span>
              <InputText
                value={distance}
                onChange={(e) => updateDistance(e.target.value)}
                inputMode="decimal"
                aria-label="Дистанция в километрах"
              />
            </label>
          </div>

          <div className="calc-grid">
            <div className="calc-field">
              <span className="calc-label">Время на дистанции</span>
              <div className="calc-time-row">
                <InputText
                  value={hours}
                  onChange={(e) => updateTime({ h: e.target.value })}
                  inputMode="numeric"
                  aria-label="Часы"
                />
                <span>:</span>
                <InputText
                  value={minutes}
                  onChange={(e) => updateTime({ m: e.target.value })}
                  inputMode="numeric"
                  aria-label="Минуты"
                />
                <span>:</span>
                <InputText
                  value={seconds}
                  onChange={(e) => updateTime({ s: e.target.value })}
                  inputMode="numeric"
                  aria-label="Секунды"
                />
              </div>
            </div>
            <div className="calc-field">
              <span className="calc-label">Темп, мин/км</span>
              <div className="calc-time-row">
                <InputText
                  value={paceMin}
                  onChange={(e) => updatePace({ m: e.target.value })}
                  inputMode="numeric"
                  aria-label="Минуты на километр"
                />
                <span>:</span>
                <InputText
                  value={paceSec}
                  onChange={(e) => updatePace({ s: e.target.value })}
                  inputMode="numeric"
                  aria-label="Секунды на километр"
                />
              </div>
            </div>
          </div>

          <div className="calc-result" aria-live="polite">
            <div>
              <span>Темп</span>
              <b>{totalPace ? `${paceText(totalPace)} /км` : '—'}</b>
            </div>
            <div>
              <span>Время</span>
              <b>{totalTime ? clockText(totalTime) : '—'}</b>
            </div>
            <div>
              <span>Скорость</span>
              <b>{speedKmh ? `${speedKmh.toFixed(1).replace('.', ',')} км/ч` : '—'}</b>
            </div>
          </div>

          {projections.length > 0 && (
            <div className="calc-splits">
              <div className="calc-splits-title">Время на других дистанциях в этом темпе</div>
              <div className="calc-splits-table" role="region" aria-label="Время на дистанциях" tabIndex={0}>
                <div className="calc-split-row calc-split-head calc-proj-row">
                  <span>Дистанция</span>
                  <span>Время</span>
                </div>
                {projections.map((row) => (
                  <div
                    className={`calc-split-row calc-proj-row${
                      Math.abs(km - row.km) < 0.01 ? ' is-current' : ''
                    }`}
                    key={row.km}
                  >
                    <span>{row.label} км</span>
                    <b>{clockText(row.time)}</b>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="calc-note">
          Расчёт идеальный: без рельефа, ветра, жары и усталости. Для прогноза
          по вашим пробежкам и плана подготовки откройте{' '}
          <a href={withBase('/tariffs')}>СмитРан</a> или почитайте{' '}
          <a href={learnPath('kak-stroitsya-prognoz')}>как строится прогноз</a>.
        </div>

        <section className="calc-app" aria-labelledby="calc-app-title">
          <div className="landing-kicker">Приложение</div>
          <h2 id="calc-app-title">Калькулятор считает темп. СмитРан — вашу форму</h2>
          <p className="calc-app-lead">
            Это не только калькулятор, а беговой сервис для тех, кто
            тренируется по данным: подключает часы, считает нагрузку и
            прогноз, помогает готовиться к старту и разбирает каждую
            пробежку.
          </p>
          <div className="calc-app-grid">
            <div>
              <b>Часы и приложения</b>
              <span>Garmin, COROS, Polar, Suunto, Zepp, Intervals.icu; Apple Watch — через HealthFit.</span>
            </div>
            <div>
              <b>Форма и прогноз</b>
              <span>CTL 42 дня, ATL 7 дней, TSB, Marathon Shape и прогноз времени с интервалом.</span>
            </div>
            <div>
              <b>План к старту</b>
              <span>Недели подготовки, длинные, темповые и автоматическая адаптация под жизнь.</span>
            </div>
            <div>
              <b>Разбор пробежек</b>
              <span>GAP, пульс, сплиты, эффективность, дрейф пульса и понятные объяснения.</span>
            </div>
          </div>
          <div className="calc-app-actions">
            {authenticated ? (
              <button type="button" className="calc-app-primary" onClick={onBack}>
                Открыть приложение
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="calc-app-primary"
                  onClick={() => { metrikaGoal('calc_cta_register'); (onRegister ?? onLogin)(); }}
                >
                  Начать бесплатно
                </button>
                <button type="button" className="calc-app-secondary" onClick={onLogin}>
                  Войти
                </button>
              </>
            )}
            <a href={withBase('/tariffs')}>Тарифы</a>
          </div>
          <p className="calc-app-note">
            Бесплатный тариф «Старт»: дневник, синхронизация с часами и
            базовый прогноз. Подробнее — в{' '}
            <a href={learnPath('kak-stroitsya-prognoz')}>статьях о методике</a>.
          </p>
        </section>

        <section className="landing-faq" aria-labelledby="calc-faq-title">
          <div className="landing-kicker">Вопросы</div>
          <h2 id="calc-faq-title">Частые вопросы о темпе</h2>
          <div className="landing-faq-list">
            {FAQ.map((item) => (
              <details className="landing-faq-item" key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <p className="calc-links">
          <a href={learnPath('temp-i-puls-elity')}>Темп и пульс элиты</a> ·{' '}
          <a href={learnPath('gap-i-relef')}>GAP и рельеф</a> ·{' '}
          <a href={withBase('/calculators/vdot')}>VDOT-калькулятор</a> ·{' '}
          <a href={withBase('/calculators/forecast')}>Прогноз времени</a> ·{' '}
          <a href={withBase('/calculators/hr-zones')}>Пульсовые зоны</a> ·{' '}
          <a href={learnPath('kak-stroitsya-plan-k-startu')}>Как строится план</a>
        </p>
      </main>

      <footer className="landing-footer">
        <span>{brand} · беговой журнал</span>
        <a href={withBase('/tariffs')}>Тарифы</a>
        <a href={learnPath(null, 'article')}>Статьи</a>
        <a href={learnPath(null, 'term')}>Энциклопедия</a>
        <a href={withBase('/races')}>Забеги</a>
        <a href={withBase('/developers')}>Разработчикам</a>
      </footer>
    </div>
  );
}
