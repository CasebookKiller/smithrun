// src/pages/VdotCalculatorPage.tsx
//
// Публичный VDOT-калькулятор: результат на дистанции → VDOT по Дэниелсу,
// эквивалентные результаты и ориентировочные тренировочные темпы.

import { useEffect, useMemo, useState } from 'react';
import { InputText } from 'primereact/inputtext';

import { useSeo } from '../lib/seo';
import { learnPath, withBase } from '../lib/router';
import AppIcon from '../components/AppIcon';
import BrandLogo from '../components/BrandLogo';
import { fmtSec } from '../lib/format';
import { metrikaGoal } from '../lib/metrica';

const PRESETS = [
  { km: 3, label: '3' },
  { km: 5, label: '5' },
  { km: 10, label: '10' },
  { km: 21.1, label: '21.1' },
  { km: 42.2, label: '42.2' },
];

const EQUIV = [
  { km: 5, label: '5 км' },
  { km: 10, label: '10 км' },
  { km: 21.1, label: 'Полумарафон' },
  { km: 42.2, label: 'Марафон' },
];

const PACES = [
  { key: 'easy', label: 'Лёгкий', low: 0.6, high: 0.7 },
  { key: 'marathon', label: 'Марафонский', low: 0.78, high: 0.82 },
  { key: 'threshold', label: 'Пороговый', low: 0.88, high: 0.92 },
  { key: 'interval', label: 'Интервальный', low: 0.95, high: 1.0 },
  { key: 'repetition', label: 'Повторный', low: 1.02, high: 1.08 },
];

const FAQ = [
  {
    q: 'Что такое VDOT?',
    a: 'VDOT — оценка аэробной формы по Дэниелсу: результат на соревновательной дистанции переводится в условный показатель VO2max, а по нему считаются тренировочные темпы и эквивалентные результаты на других дистанциях.',
  },
  {
    q: 'Насколько точны тренировочные темпы по VDOT?',
    a: 'Это ориентир, а не догма. Темпы зависят от рельефа, погоды, самочувствия и индивидуальной реакции на нагрузку. Используйте диапазоны и корректируйте по пульсу и ощущениям.',
  },
  {
    q: 'Можно ли вводить результат с тренировки, а не с соревнования?',
    a: 'Да, но надёжнее брать честную попытку на соревновании или контрольном старте. Тренировка с паузами и помощь партнёров могут завысить VDOT.',
  },
  {
    q: 'Почему для марафона эквивалент может быть оптимистичным?',
    a: 'Формула не знает вашего объёма, длинных и устойчивости. Поэтому для марафона смотрите ещё на Marathon Shape и реальный объём подготовки.',
  },
];

function vdotFromResult(distanceKm: number, timeSec: number): number | null {
  if (!(distanceKm > 0) || !(timeSec > 0)) return null;
  const meters = distanceKm * 1000;
  const minutes = timeSec / 60;
  const v = meters / minutes;
  const vo2 = -4.6 + 0.182258 * v + 0.000104 * v * v;
  const pct =
    0.8 +
    0.1894393 * Math.exp(-0.012778 * minutes) +
    0.2989558 * Math.exp(-0.1932605 * minutes);
  if (!(pct > 0)) return null;
  return vo2 / pct;
}

function vo2AtVelocity(velocityMetersPerMin: number): number {
  return -4.6 + 0.182258 * velocityMetersPerMin + 0.000104 * velocityMetersPerMin ** 2;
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

function paceForVo2(targetVo2: number): number | null {
  const a = 0.000104;
  const b = 0.182258;
  const c = -(4.6 + targetVo2);
  const disc = b * b - 4 * a * c;
  if (disc <= 0) return null;
  const velocity = (-b + Math.sqrt(disc)) / (2 * a);
  if (!(velocity > 0)) return null;
  return 60000 / velocity;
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

function parseTime(h: string, m: string, s: string): number {
  return Math.max(0, Math.round((Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(s) || 0)));
}

export default function VdotCalculatorPage({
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
    metrikaGoal('calc_vdot_open');
  }, []);

  const [distance, setDistance] = useState('10');
  const [hours, setHours] = useState('0');
  const [minutes, setMinutes] = useState('45');
  const [seconds, setSeconds] = useState('0');

  const km = Math.max(0, Number(distance.replace(',', '.')) || 0);
  const timeSec = parseTime(hours, minutes, seconds);
  const vdot = vdotFromResult(km, timeSec);
  const vdotRounded = vdot != null ? Math.round(vdot * 10) / 10 : null;

  const equivalents = useMemo(() => {
    if (!(vdot && vdot > 0)) return [];
    return EQUIV.map((item) => ({
      ...item,
      time: timeForVdot(vdot, item.km),
    }));
  }, [vdot]);

  const paces = useMemo(() => {
    if (!(vdot && vdot > 0)) return [];
    return PACES.map((item) => {
      const slow = paceForVo2(vdot * item.low);
      const fast = paceForVo2(vdot * item.high);
      return {
        ...item,
        slowPace: slow,
        fastPace: fast,
      };
    });
  }, [vdot]);

  const seoJsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Главная', item: 'https://smthrun.ru/' },
          { '@type': 'ListItem', position: 2, name: 'Калькуляторы', item: 'https://smthrun.ru/calculators/vdot' },
          { '@type': 'ListItem', position: 3, name: 'VDOT-калькулятор', item: 'https://smthrun.ru/calculators/vdot' },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'VDOT-калькулятор по Дэниелсу',
        url: 'https://smthrun.ru/calculators/vdot',
        applicationCategory: 'SportsApplication',
        operatingSystem: 'Any',
        inLanguage: 'ru',
        description: 'Калькулятор VDOT: результат на 3, 5, 10 км, полумарафоне или марафоне → VDOT, эквивалентные результаты и тренировочные темпы.',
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
    title: `VDOT-калькулятор: темпы тренировок по Дэниелсу — ${brand}`,
    description:
      'Введите результат на дистанции — получите VDOT, эквивалентные результаты на 5, 10, 21.1 и 42.2 км и тренировочные темпы: лёгкий, марафонский, пороговый, интервальный, повторный.',
    path: '/calculators/vdot',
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
        <h1>VDOT-калькулятор: темпы тренировок по Дэниелсу</h1>
        <p className="calc-lead">
          Введите результат на дистанции — калькулятор посчитает VDOT,
          эквивалентные результаты на других дистанциях и ориентировочные
          тренировочные темпы.
        </p>

        <div className="calc-card">
          <div className="calc-presets" role="group" aria-label="Дистанция">
            {PRESETS.map((p) => (
              <button
                key={p.km}
                type="button"
                className={`prep-chip${Math.abs(km - p.km) < 0.01 ? ' is-active' : ''}`}
                onClick={() => setDistance(String(p.km))}
              >
                {p.label}
              </button>
            ))}
            <label className="calc-distance-field">
              <span>Дистанция, км</span>
              <InputText
                value={distance}
                onChange={(e) => setDistance(e.target.value)}
                inputMode="decimal"
                aria-label="Дистанция в километрах"
              />
            </label>
          </div>

          <div className="calc-field">
            <span className="calc-label">Результат на дистанции</span>
            <div className="calc-time-row">
              <InputText
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                inputMode="numeric"
                aria-label="Часы"
              />
              <span>:</span>
              <InputText
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                inputMode="numeric"
                aria-label="Минуты"
              />
              <span>:</span>
              <InputText
                value={seconds}
                onChange={(e) => setSeconds(e.target.value)}
                inputMode="numeric"
                aria-label="Секунды"
              />
            </div>
          </div>

          <div className="calc-result" aria-live="polite">
            <div>
              <span>VDOT</span>
              <b>{vdotRounded ?? '—'}</b>
            </div>
            <div>
              <span>Темп результата</span>
              <b>
                {km > 0 && timeSec > 0
                  ? `${fmtSec(Math.round(timeSec / km))} /км`
                  : '—'}
              </b>
            </div>
            <div>
              <span>Скорость</span>
              <b>
                {km > 0 && timeSec > 0
                  ? `${(km / (timeSec / 3600)).toFixed(1).replace('.', ',')} км/ч`
                  : '—'}
              </b>
            </div>
          </div>

          {equivalents.length > 0 && (
            <div className="calc-splits">
              <div className="calc-splits-title">Эквивалентные результаты</div>
              <div className="calc-splits-table" role="region" aria-label="Эквивалентные результаты" tabIndex={0}>
                <div className="calc-split-row calc-split-head calc-proj-row">
                  <span>Дистанция</span>
                  <span>Время</span>
                </div>
                {equivalents.map((row) => (
                  <div className="calc-split-row calc-proj-row" key={row.km}>
                    <span>{row.label}</span>
                    <b>{row.time ? clockText(row.time) : '—'}</b>
                  </div>
                ))}
              </div>
            </div>
          )}

          {paces.length > 0 && (
            <div className="calc-splits">
              <div className="calc-splits-title">Тренировочные темпы (ориентир)</div>
              <div className="calc-splits-table" role="region" aria-label="Тренировочные темпы" tabIndex={0}>
                <div className="calc-split-row calc-split-head calc-proj-row">
                  <span>Тип</span>
                  <span>Темп /км</span>
                </div>
                {paces.map((row) => (
                  <div className="calc-split-row calc-proj-row" key={row.key}>
                    <span>{row.label}</span>
                    <b>
                      {row.fastPace && row.slowPace
                        ? `${fmtSec(Math.round(row.fastPace))}–${fmtSec(Math.round(row.slowPace))}`
                        : '—'}
                    </b>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="calc-note">
          VDOT и темпы — ориентир по формуле Джека Дэниелса. Реальная
          тренировка зависит от рельефа, погоды, объёма и самочувствия. Для
          персонального прогноза и плана откройте{' '}
          <a href={withBase('/tariffs')}>СмитРан</a> или почитайте{' '}
          <a href={learnPath('vdot')}>энциклопедию о VDOT</a>.
        </div>

        <section className="calc-app" aria-labelledby="calc-app-title">
          <div className="landing-kicker">Приложение</div>
          <h2 id="calc-app-title">VDOT показывает темпы. СмитРан — вашу форму</h2>
          <p className="calc-app-lead">
            СмитРан подключает часы и приложения, считает нагрузку и прогноз
            по вашим пробежкам, помогает готовиться к старту и разбирает
            каждую тренировку.
          </p>
          <div className="calc-app-grid">
            <div><b>Часы и приложения</b><span>Garmin, COROS, Polar, Suunto, Zepp, Intervals.icu; Apple Watch — через HealthFit.</span></div>
            <div><b>Форма и прогноз</b><span>CTL 42 дня, ATL 7 дней, TSB, Marathon Shape и прогноз с интервалом.</span></div>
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

        <section className="landing-faq" aria-labelledby="vdot-faq-title">
          <div className="landing-kicker">Вопросы</div>
          <h2 id="vdot-faq-title">Частые вопросы о VDOT</h2>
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
          <a href={withBase('/calculators/forecast')}>Прогноз времени</a> ·{' '}
          <a href={withBase('/calculators/hr-zones')}>Пульсовые зоны</a> ·{' '}
          <a href={learnPath('vdot')}>VDOT в энциклопедии</a> ·{' '}
          <a href={learnPath('jack-daniels')}>Джек Дэниелс</a>
        </p>
      </main>

      <footer className="landing-footer">
        <span>{brand} · беговой журнал</span>
        <a href={withBase('/tariffs')}>Тарифы</a>
        <a href={learnPath(null, 'article')}>Статьи</a>
        <a href={learnPath(null, 'term')}>Энциклопедия</a>
        <a href={withBase('/calculators/pace')}>Калькулятор темпа</a>
      </footer>
    </div>
  );
}
