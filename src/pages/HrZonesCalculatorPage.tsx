// src/pages/HrZonesCalculatorPage.tsx
//
// Публичный калькулятор пульсовых зон для бега: возраст, пульс покоя и
// максимальный пульс → пять зон по методам % HRmax, Карвонена и Танака.

import { useEffect, useMemo, useState } from 'react';
import { InputText } from 'primereact/inputtext';

import { useSeo } from '../lib/seo';
import { learnPath, withBase } from '../lib/router';
import AppIcon from '../components/AppIcon';
import BrandLogo from '../components/BrandLogo';
import { metrikaGoal } from '../lib/metrica';

const ZONES = [
  { key: 1, name: 'Лёгкая / восстановительная', from: 0.5, to: 0.6, color: '#7fb3ff' },
  { key: 2, name: 'Интенсивная / лёгкая', from: 0.6, to: 0.7, color: '#5fd3a6' },
  { key: 3, name: 'Аэробная / темповая', from: 0.7, to: 0.8, color: '#f1c675' },
  { key: 4, name: 'Анаэробная / пороговая', from: 0.8, to: 0.9, color: '#ff9f6b' },
  { key: 5, name: 'МПК', from: 0.9, to: 1, color: '#ff7a7a' },
];

const FAQ = [
  {
    q: 'Как рассчитать пульсовые зоны для бега?',
    a: 'Нужно знать максимальный пульс и, желательно, пульс покоя. Максимальный пульс можно оценить по формуле Танаки: 208 − 0,7 × возраст, либо взять из теста/часов. Затем зоны считаются в процентах от максимума или по резерву пульса (метод Карвонена).',
  },
  {
    q: 'Чем отличается метод Карвонена от метода Танака?',
    a: 'Карвонен считает зоны от резерва пульса: пульс покоя + (HRmax − пульс покоя) × процент зоны. Танака — это формула оценки максимального пульса по возрасту; зоны по ней считаются как процент от полученного максимума.',
  },
  {
    q: 'Какие зоны пульса использовать для лёгкого бега и интервалов?',
    a: 'Лёгкий бег обычно держат в зоне 1–2 (около 50–70% HRmax или ниже аэробного порога), а интервалы и пороговую работу — в зонах 4–5. Точные границы лучше уточнить по лактатному тесту или у тренера.',
  },
  {
    q: 'Это медицинская рекомендация?',
    a: 'Нет. Калькулятор даёт ориентировочные зоны по формулам. Индивидуальные реакции на пульс зависят от тренированности, здоровья, погоды и препаратов; при проблемах с сердцем или давлением нужна консультация врача.',
  },
];

function parseNum(value: string): number {
  return Math.max(0, Number(value.replace(',', '.')) || 0);
}

function range(max: number, from: number, to: number): string {
  return `${Math.round(max * from)}–${Math.round(max * to)}`;
}

function karvonen(
  max: number,
  rest: number,
  from: number,
  to: number
): string {
  const reserve = max - rest;
  if (!(reserve > 0)) return '—';
  return `${Math.round(rest + reserve * from)}–${Math.round(
    rest + reserve * to
  )}`;
}

export default function HrZonesCalculatorPage({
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
  const [age, setAge] = useState('35');
  const [restHr, setRestHr] = useState('60');
  const [maxHr, setMaxHr] = useState('');

  useEffect(() => {
    metrikaGoal('calc_hr_open');
  }, []);

  const values = useMemo(() => {
    const ageNum = Math.max(0, Math.min(120, parseNum(age)));
    const restNum = parseNum(restHr);
    const maxInput = parseNum(maxHr);
    const tanakaMax = Math.round(208 - 0.7 * ageNum);
    const maxUsed = maxInput > 0 ? Math.round(maxInput) : tanakaMax;
    const rest = restNum > 0 && restNum < maxUsed ? Math.round(restNum) : null;
    const reserve = rest != null ? maxUsed - rest : null;
    return {
      ageNum,
      rest,
      maxUsed,
      tanakaMax,
      maxIsManual: maxInput > 0,
      reserve,
    };
  }, [age, restHr, maxHr]);

  const seoJsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Главная', item: 'https://smthrun.ru/' },
          { '@type': 'ListItem', position: 2, name: 'Калькуляторы', item: 'https://smthrun.ru/calculators/hr-zones' },
          { '@type': 'ListItem', position: 3, name: 'Калькулятор пульсовых зон', item: 'https://smthrun.ru/calculators/hr-zones' },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Калькулятор пульсовых зон для бега',
        url: 'https://smthrun.ru/calculators/hr-zones',
        applicationCategory: 'SportsApplication',
        operatingSystem: 'Any',
        inLanguage: 'ru',
        description:
          'Расчёт пульсовых зон для бега по возрасту, пульсу покоя и максимальному пульсу: методы Карвонена, Танака и % от HRmax.',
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
    title: `Калькулятор пульсовых зон для бега — ${brand}`,
    description:
      'Рассчитайте пульсовые зоны для бега по возрасту, пульсу покоя и максимальному пульсу: методы Карвонена, Танака и % от HRmax. Таблица 5 зон и пояснения.',
    path: '/calculators/hr-zones',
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
        <h1>Калькулятор пульсовых зон для бега</h1>
        <p className="calc-lead">
          Введите возраст, пульс покоя и максимальный пульс — или оставьте
          максимум пустым, и калькулятор посчитает его по формуле Танаки.
          Ниже — пять пульсовых зон по трём методам.
        </p>

        <div className="calc-card">
          <div className="calc-grid calc-hr-inputs">
            <div className="calc-field">
              <span className="calc-label">Возраст, лет</span>
              <InputText
                value={age}
                onChange={(e) => setAge(e.target.value)}
                inputMode="numeric"
                aria-label="Возраст"
              />
            </div>
            <div className="calc-field">
              <span className="calc-label">Пульс в покое, уд/мин</span>
              <InputText
                value={restHr}
                onChange={(e) => setRestHr(e.target.value)}
                inputMode="numeric"
                aria-label="Пульс в покое"
              />
            </div>
            <div className="calc-field">
              <span className="calc-label">Максимальный пульс, уд/мин</span>
              <InputText
                value={maxHr}
                onChange={(e) => setMaxHr(e.target.value)}
                inputMode="numeric"
                placeholder={`Танака: ${values.tanakaMax}`}
                aria-label="Максимальный пульс"
              />
            </div>
          </div>

          <div className="calc-result" aria-live="polite">
            <div>
              <span>
                HRmax {values.maxIsManual ? 'вручную' : 'по Танаке'}
              </span>
              <b>{values.maxUsed} уд/мин</b>
            </div>
            <div>
              <span>Пульс покоя</span>
              <b>{values.rest != null ? `${values.rest} уд/мин` : '—'}</b>
            </div>
            <div>
              <span>Резерв пульса</span>
              <b>{values.reserve != null ? `${values.reserve} уд/мин` : '—'}</b>
            </div>
          </div>

          <div className="calc-splits">
            <div className="calc-splits-title">Таблица пульсовых зон</div>
            <div
              className="calc-hr-table-wrap"
              role="region"
              aria-label="Пульсовые зоны по методам"
              tabIndex={0}
            >
              <table className="calc-hr-table">
                <thead>
                  <tr>
                    <th>Зона</th>
                    <th>% HRmax</th>
                    <th>Карвонен</th>
                    <th>Танака</th>
                  </tr>
                </thead>
                <tbody>
                  {ZONES.map((zone) => (
                    <tr key={zone.key}>
                      <th scope="row">
                        <span
                          className="calc-hr-dot"
                          style={{ background: zone.color }}
                        />
                        <span>
                          <b>{zone.key}</b> · {zone.name}
                        </span>
                      </th>
                      <td>{range(values.maxUsed, zone.from, zone.to)}</td>
                      <td>
                        {values.rest != null
                          ? karvonen(
                              values.maxUsed,
                              values.rest,
                              zone.from,
                              zone.to
                            )
                          : '—'}
                      </td>
                      <td>{range(values.tanakaMax, zone.from, zone.to)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="calc-note">
              Зоны указаны в уд/мин. Карвонен использует пульс покоя и
              резерв пульса, % HRmax — процент от максимума, Танака —
              оценку максимума по возрасту (208 − 0,7 × возраст). Это
              ориентиры, а не медицинская рекомендация.
            </div>
          </div>
        </div>

        <div className="calc-note">
          Хотите видеть свои реальные зоны и время в них? В{' '}
          <a href={withBase('/tariffs')}>СмитРане</a> зоны считаются по
          вашим пробежкам и пульсу, с распределением нагрузки и разбором
          длинных. Почитайте{' '}
          <a href={learnPath('pulsovye-zony-tanaka-karvonen')}>
            как считаются пульсовые зоны
          </a>
          .
        </div>

        <section className="calc-app" aria-labelledby="calc-app-title">
          <div className="landing-kicker">Приложение</div>
          <h2 id="calc-app-title">
            Общие зоны — калькулятор. Персональные — в СмитРане
          </h2>
          <p className="calc-app-lead">
            СмитРан подключает часы и приложения, считает время в пульсовых
            зонах по вашим пробежкам, показывает распределение нагрузки и
            подсказывает, хватает ли лёгкого и качественного объёма.
          </p>
          <div className="calc-app-grid">
            <div><b>Часы и приложения</b><span>Garmin, COROS, Polar, Suunto, Zepp, Intervals.icu; Apple Watch — через HealthFit.</span></div>
            <div><b>Форма и нагрузка</b><span>CTL 42 дня, ATL 7 дней, TSB, HRSS и распределение интенсивности.</span></div>
            <div><b>План к старту</b><span>Недели подготовки, длинные, темповые и адаптация под жизнь.</span></div>
            <div><b>Разбор пробежек</b><span>GAP, пульс, сплиты, время в зонах и дрейф пульса.</span></div>
          </div>
          <div className="calc-app-actions">
            {authenticated ? (
              <button
                type="button"
                className="calc-app-primary"
                onClick={() => {
                  metrikaGoal('calc_cta_open_app');
                  onBack();
                }}
              >
                Открыть приложение
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="calc-app-primary"
                  onClick={() => {
                    metrikaGoal('calc_cta_register');
                    (onRegister ?? onLogin)();
                  }}
                >
                  Начать бесплатно
                </button>
                <button
                  type="button"
                  className="calc-app-secondary"
                  onClick={() => {
                    metrikaGoal('calc_cta_login');
                    onLogin();
                  }}
                >
                  Войти
                </button>
              </>
            )}
            <a href={withBase('/tariffs')}>Тарифы</a>
          </div>
        </section>

        <section className="landing-faq" aria-labelledby="hr-faq-title">
          <div className="landing-kicker">Вопросы</div>
          <h2 id="hr-faq-title">Частые вопросы о пульсовых зонах</h2>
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
          <a href={withBase('/calculators/forecast')}>Прогноз времени</a> ·{' '}
          <a href={learnPath('pulsovye-zony-tanaka-karvonen')}>
            Пульсовые зоны: Танака и Карвонен
          </a>
        </p>
      </main>

      <footer className="landing-footer">
        <span>{brand} · беговой журнал</span>
        <a href={withBase('/tariffs')}>Тарифы</a>
        <a href={learnPath(null, 'article')}>Статьи</a>
        <a href={learnPath(null, 'term')}>Энциклопедия</a>
        <a href={withBase('/calculators/pace')}>Калькулятор темпа</a>
        <a href={withBase('/calculators/vdot')}>VDOT-калькулятор</a>
        <a href={withBase('/calculators/forecast')}>Прогноз времени</a>
        <a href={withBase('/calculators/hr-zones')}>Пульсовые зоны</a>
      </footer>
    </div>
  );
}
