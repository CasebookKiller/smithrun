// src/pages/ForecastCalculatorPage.tsx
//
// Публичный калькулятор прогноза времени: известный результат + целевая
// дистанция → ориентир по VDOT и Riegel с честным диапазоном.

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
    q: 'Как калькулятор прогнозирует время на другой дистанции?',
    a: 'Он сравнивает два ориентира: пересчёт по VDOT Дэниелса и формулу Ригеля T₂ = T₁ × (D₂/D₁)^1,06. Затем показывает диапазон с запасом на рельеф, погоду и подготовку.',
  },
  {
    q: 'Почему прогноз — диапазон, а не одна цифра?',
    a: 'Один результат не знает вашего объёма, длинных, восстановления и условий на трассе. Чем длиннее целевая дистанция, тем шире может быть разброс.',
  },
  {
    q: 'Чем это отличается от прогноза в приложении СмитРан?',
    a: 'Калькулятор даёт общий ориентир по одному результату. Приложение строит персональный прогноз по вашим пробежкам: GAP, пульс, свежесть, качество усилий, погодные поправки и бэктест, с интервалом и объяснением изменений.',
  },
  {
    q: 'Подходит ли калькулятор для марафона?',
    a: 'Как грубый ориентир — да. Но для марафона важны объём и длинные: смотрите также Marathon Shape и реальную подготовку, а не только пересчёт с 5 или 10 км.',
  },
];

function parseTime(h: string, m: string, s: string): number {
  return Math.max(0, Math.round((Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(s) || 0)));
}

function vdotFromResult(distanceKm: number, timeSec: number): number | null {
  if (!(distanceKm > 0) || !(timeSec > 0)) return null;
  const minutes = timeSec / 60;
  const v = (distanceKm * 1000) / minutes;
  const vo2 = -4.6 + 0.182258 * v + 0.000104 * v * v;
  const pct =
    0.8 +
    0.1894393 * Math.exp(-0.012778 * minutes) +
    0.2989558 * Math.exp(-0.1932605 * minutes);
  if (!(pct > 0)) return null;
  return vo2 / pct;
}

function timeForVdot(vdot: number, distanceKm: number): number | null {
  if (!(vdot > 0) || !(distanceKm > 0)) return null;
  let lo = 30;
  let hi = 36000;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    const value = vdotFromResult(distanceKm, mid);
    if (value == null) return null;
    if (value > vdot) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function riegelTime(timeSec: number, fromKm: number, toKm: number): number | null {
  if (!(timeSec > 0) || !(fromKm > 0) || !(toKm > 0)) return null;
  return timeSec * (toKm / fromKm) ** 1.06;
}

function clockText(totalSeconds: number): string {
  const total = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

export default function ForecastCalculatorPage({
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
    metrikaGoal('calc_forecast_open');
  }, []);

  const [fromDistance, setFromDistance] = useState('10');
  const [hours, setHours] = useState('0');
  const [minutes, setMinutes] = useState('45');
  const [seconds, setSeconds] = useState('0');
  const [toDistance, setToDistance] = useState('21.1');

  const fromKm = Math.max(0, Number(fromDistance.replace(',', '.')) || 0);
  const toKm = Math.max(0, Number(toDistance.replace(',', '.')) || 0);
  const timeSec = parseTime(hours, minutes, seconds);

  const forecast = useMemo(() => {
    const vdot = vdotFromResult(fromKm, timeSec);
    if (vdot == null || !(toKm > 0)) return null;
    const vdotTime = timeForVdot(vdot, toKm);
    const riegel = riegelTime(timeSec, fromKm, toKm);
    if (vdotTime == null || riegel == null) return null;
    const low = Math.min(vdotTime, riegel) * 0.97;
    const high = Math.max(vdotTime, riegel) * 1.03;
    const central = (vdotTime + riegel) / 2;
    return { vdot, vdotTime, riegel, low, high, central };
  }, [fromKm, toKm, timeSec]);

  const seoJsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Главная', item: 'https://smthrun.ru/' },
          { '@type': 'ListItem', position: 2, name: 'Калькуляторы', item: 'https://smthrun.ru/calculators/forecast' },
          { '@type': 'ListItem', position: 3, name: 'Калькулятор прогноза времени', item: 'https://smthrun.ru/calculators/forecast' },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Калькулятор прогноза времени бега',
        url: 'https://smthrun.ru/calculators/forecast',
        applicationCategory: 'SportsApplication',
        operatingSystem: 'Any',
        inLanguage: 'ru',
        description: 'Ориентировочный прогноз времени на 5, 10, 21.1 и 42.2 км по известному результату — VDOT и Riegel с диапазоном.',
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
    title: `Калькулятор прогноза времени бега — ${brand}`,
    description:
      'Узнайте ориентировочное время на 5, 10, 21.1 или 42.2 км по известному результату. Расчёт по VDOT и Riegel с честным диапазоном и оговорками.',
    path: '/calculators/forecast',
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
        <h1>Калькулятор прогноза времени бега</h1>
        <p className="calc-lead">
          Введите известный результат и выберите целевую дистанцию —
          калькулятор покажет ориентировочное время и диапазон. Это общая
          оценка по формулам, а не персональный прогноз по вашим тренировкам.
        </p>

        <div className="calc-card">
          <div className="calc-presets" role="group" aria-label="Известная дистанция">
            <span className="calc-label" style={{ width: '100%' }}>Известный результат на дистанции</span>
            {PRESETS.map((p) => (
              <button
                key={p.km}
                type="button"
                className={`prep-chip${Math.abs(fromKm - p.km) < 0.01 ? ' is-active' : ''}`}
                onClick={() => setFromDistance(String(p.km))}
              >
                {p.label}
              </button>
            ))}
            <label className="calc-distance-field">
              <span>Дистанция, км</span>
              <InputText
                value={fromDistance}
                onChange={(e) => setFromDistance(e.target.value)}
                inputMode="decimal"
                aria-label="Известная дистанция в километрах"
              />
            </label>
          </div>

          <div className="calc-field">
            <span className="calc-label">Время на этой дистанции</span>
            <div className="calc-time-row">
              <InputText value={hours} onChange={(e) => setHours(e.target.value)} inputMode="numeric" aria-label="Часы" />
              <span>:</span>
              <InputText value={minutes} onChange={(e) => setMinutes(e.target.value)} inputMode="numeric" aria-label="Минуты" />
              <span>:</span>
              <InputText value={seconds} onChange={(e) => setSeconds(e.target.value)} inputMode="numeric" aria-label="Секунды" />
            </div>
          </div>

          <div className="calc-presets" style={{ marginTop: '1rem' }} role="group" aria-label="Целевая дистанция">
            <span className="calc-label" style={{ width: '100%' }}>Целевая дистанция</span>
            {PRESETS.map((p) => (
              <button
                key={p.km}
                type="button"
                className={`prep-chip${Math.abs(toKm - p.km) < 0.01 ? ' is-active' : ''}`}
                onClick={() => setToDistance(String(p.km))}
              >
                {p.label}
              </button>
            ))}
            <label className="calc-distance-field">
              <span>Дистанция, км</span>
              <InputText
                value={toDistance}
                onChange={(e) => setToDistance(e.target.value)}
                inputMode="decimal"
                aria-label="Целевая дистанция в километрах"
              />
            </label>
          </div>

          <div className="calc-result" aria-live="polite">
            <div>
              <span>Прогноз на цель</span>
              <b>{forecast ? clockText(forecast.central) : '—'}</b>
            </div>
            <div>
              <span>Диапазон</span>
              <b>
                {forecast
                  ? `${clockText(forecast.low)}–${clockText(forecast.high)}`
                  : '—'}
              </b>
            </div>
            <div>
              <span>VDOT</span>
              <b>{forecast ? forecast.vdot.toFixed(1).replace('.', ',') : '—'}</b>
            </div>
          </div>

          {forecast && (
            <div className="calc-splits">
              <div className="calc-splits-title">Как получился прогноз</div>
              <div className="calc-splits-table" role="region" aria-label="Методы прогноза" tabIndex={0}>
                <div className="calc-split-row calc-split-head calc-proj-row">
                  <span>Метод</span>
                  <span>Время</span>
                </div>
                <div className="calc-split-row calc-proj-row">
                  <span>По VDOT</span>
                  <b>{clockText(forecast.vdotTime)}</b>
                </div>
                <div className="calc-split-row calc-proj-row">
                  <span>По Riegel (1,06)</span>
                  <b>{clockText(forecast.riegel)}</b>
                </div>
              </div>
              <div className="calc-note">
                Прогноз — ориентир: {toKm >= 42 ? 'для марафона особенно важны объём и длинные, а не только пересчёт с короткой дистанции.' : 'на результат влияют рельеф, погода, восстановление и подготовка.'}
              </div>
            </div>
          )}
        </div>

        <div className="calc-note">
          Это не персональный прогноз. В{' '}
          <a href={withBase('/tariffs')}>СмитРане</a> прогноз строится по вашим
          пробежкам — с GAP, пульсом, свежестью и интервалом; почитайте{' '}
          <a href={learnPath('kak-stroitsya-prognoz')}>как он устроен</a>.
        </div>

        <section className="calc-app" aria-labelledby="calc-app-title">
          <div className="landing-kicker">Приложение</div>
          <h2 id="calc-app-title">Общий ориентир — калькулятор. Персональный прогноз — в СмитРане</h2>
          <p className="calc-app-lead">
            СмитРан подключает часы и приложения, учитывает ваши реальные
            пробежки, рельеф, пульс и восстановление, показывает интервал
            прогноза и объясняет, почему он изменился.
          </p>
          <div className="calc-app-grid">
            <div><b>Часы и приложения</b><span>Garmin, COROS, Polar, Suunto, Zepp, Intervals.icu; Apple Watch — через HealthFit.</span></div>
            <div><b>Форма и прогноз</b><span>CTL 42 дня, ATL 7 дней, TSB, Marathon Shape и персональный прогноз.</span></div>
            <div><b>План к старту</b><span>Недели подготовки, длинные, темповые и адаптация под жизнь.</span></div>
            <div><b>Разбор пробежек</b><span>GAP, пульс, сплиты, эффективность и дрейф пульса.</span></div>
          </div>
          <div className="calc-app-actions">
            {authenticated ? (
              <button type="button" className="calc-app-primary" onClick={() => { metrikaGoal('calc_cta_open_app'); onBack(); }}>Открыть приложение</button>
            ) : (
              <>
                <button type="button" className="calc-app-primary" onClick={() => { metrikaGoal('calc_cta_register'); (onRegister ?? onLogin)(); }}>Начать бесплатно</button>
                <button type="button" className="calc-app-secondary" onClick={() => { metrikaGoal('calc_cta_login'); onLogin(); }}>Войти</button>
              </>
            )}
            <a href={withBase('/tariffs')}>Тарифы</a>
          </div>
        </section>

        <section className="landing-faq" aria-labelledby="forecast-faq-title">
          <div className="landing-kicker">Вопросы</div>
          <h2 id="forecast-faq-title">Частые вопросы о прогнозе</h2>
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
          <a href={withBase('/calculators/pace')}>Калькулятор темпа и времени</a> ·{' '}
          <a href={withBase('/calculators/vdot')}>VDOT-калькулятор</a> ·{' '}
          <a href={learnPath('kak-stroitsya-prognoz')}>Как строится прогноз</a> ·{' '}
          <a href={learnPath('gap-i-relef')}>GAP и рельеф</a>
        </p>
      </main>

      <footer className="landing-footer">
        <span>{brand} · беговой журнал</span>
        <a href={withBase('/tariffs')}>Тарифы</a>
        <a href={learnPath(null, 'article')}>Статьи</a>
        <a href={learnPath(null, 'term')}>Энциклопедия</a>
        <a href={withBase('/calculators/pace')}>Калькулятор темпа</a>
        <a href={withBase('/calculators/vdot')}>VDOT-калькулятор</a>
      </footer>
    </div>
  );
}
