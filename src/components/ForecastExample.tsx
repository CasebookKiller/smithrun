// src/components/ForecastExample.tsx
//
// Пример результата на лендинге: карточка как оценка старта в «Забегах»,
// плюс переключатель дистанций и пояснение слева.

import { useState } from 'react';
import { Button } from 'primereact/button';

import AppIcon from './AppIcon';
import { learnPath } from '../lib/router';

interface ExampleData {
  key: string;
  tab: string;
  title: string;
  score: number;
  level: 'ready' | 'almost' | 'low';
  levelLabel: string;
  verdict: string;
  current: string;
  target: string;
  role: string;
  dataLabel: string;
  dataNote: string;
  dataLevel: 'ok' | 'partial' | 'insufficient';
  missing: Array<{ label: string; hint: string }>;
  metrics: Array<[string, string]>;
  weeks: number;
  projected: string;
  improvementPct: string;
  warning?: string;
  advice: string[];
}

const EXAMPLES: ExampleData[] = [
  {
    key: 'marathon',
    tab: 'Марафон',
    title: '42,2 км · цель 3:40',
    score: 72,
    level: 'almost',
    levelLabel: 'почти готов',
    verdict: 'База есть, но 3:40 пока амбициозно; 20 недель есть.',
    current: '3 ч. 52 мин. 00 сек.',
    target: '3 ч. 40 мин.',
    role: 'главный старт · пример плана',
    dataLabel: 'Достаточно данных',
    dataNote: 'прогноз — прикидка',
    dataLevel: 'ok',
    missing: [
      {
        label: 'Интервалы: 1/2',
        hint: 'Две интервальные за 2 месяца — проверим тип усилия по структуре, а не только по пульсу.',
      },
    ],
    metrics: [
      ['Недельный объём', '51,1 км'],
      ['Длинная', '25,7 км'],
      ['Регулярность', '5,6 дн/нед'],
      ['Пробежек за 56 дней', '45'],
    ],
    weeks: 20,
    projected: '3 ч. 45 мин. 30 сек.',
    improvementPct: '2,8',
    warning: 'Прогноз медленнее цели на 5 мин. 30 сек.',
    advice: [
      'Держи объём 50–65 км/нед и одну качественную тренировку в неделю.',
      'Длинные от 26 до 32 км делай спокойно, с питанием и гидратацией.',
      'Через 8 недель проверь цель по контрольному старту на 10–21 км.',
    ],
  },
  {
    key: 'half',
    tab: 'Полумарафон',
    title: '21,1 км · цель 1:45',
    score: 86,
    level: 'ready',
    levelLabel: 'готов',
    verdict: 'База есть, цель 1:45 реалистична; 12 недель есть.',
    current: '1 ч. 52 мин. 10 сек.',
    target: '1 ч. 45 мин.',
    role: 'главный старт · пример плана',
    dataLabel: 'Достаточно данных',
    dataNote: 'прогноз откалиброван',
    dataLevel: 'ok',
    missing: [],
    metrics: [
      ['Недельный объём', '49,4 км'],
      ['Длинная', '19,0 км'],
      ['Регулярность', '5,2 дн/нед'],
      ['Пробежек за 56 дней', '41'],
    ],
    weeks: 12,
    projected: '1 ч. 47 мин. 20 сек.',
    improvementPct: '4,3',
    advice: [
      'Держи 45–55 км/нед без резких скачков.',
      'Одна пороговая работа в неделю — в целевом темпе полумарафона.',
      'Длинные 18–21 км делай в спокойном темпе.',
    ],
  },
  {
    key: 'ten',
    tab: '10 км',
    title: '10 км · цель 48:00',
    score: 79,
    level: 'almost',
    levelLabel: 'почти готов',
    verdict: 'Форма близка к 48:00, не хватает пары быстрых работ; 8 недель есть.',
    current: '49:40',
    target: '48:00',
    role: 'главный старт · пример плана',
    dataLabel: 'Достаточно данных',
    dataNote: 'прогноз откалиброван',
    dataLevel: 'ok',
    missing: [],
    metrics: [
      ['Недельный объём', '42,5 км'],
      ['Длинная', '14,0 км'],
      ['Регулярность', '4,9 дн/нед'],
      ['Пробежек за 56 дней', '36'],
    ],
    weeks: 8,
    projected: '48:30',
    improvementPct: '2,4',
    warning: 'Прогноз медленнее цели на 30 сек.',
    advice: [
      'Добавь одну работу в целевом темпе 4:48–5:00/км.',
      'Лёгкие держи по 5:50–6:20/км, без ускорений.',
      'За 2 недели до старта убери лишний объём, оставь свежесть.',
    ],
  },
];

export default function ForecastExample({ onCta }: { onCta: () => void }) {
  const [active, setActive] = useState('marathon');
  const data = EXAMPLES.find((item) => item.key === active) ?? EXAMPLES[0];

  return (
    <section className="landing-section forecast-example" id="example">
      <div className="forecast-example-layout">
        <div className="forecast-example-aside">
          <div className="landing-kicker">Пример</div>
          <h2>Так выглядит оценка и прогноз</h2>
          <p>
            Синтетический профиль, чтобы показать результат. Ваш прогноз
            считается по вашим пробежкам, длинным, стартам и свежести.
          </p>

          <div
            className="forecast-example-tabs"
            role="tablist"
            aria-label="Примеры дистанций"
          >
            {EXAMPLES.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={item.key === active}
                className={item.key === active ? 'is-active' : undefined}
                onClick={() => setActive(item.key)}
              >
                {item.tab}
              </button>
            ))}
          </div>

          <div className="forecast-example-guide">
            <b>Что смотреть в карточке</b>
            <ul>
              <li>
                <strong>Текущая оценка</strong> — что показывают ваши
                пробежки сейчас.
              </li>
              <li>
                <strong>К старту</strong> — прогноз с учётом плана, не больше
                10%.
              </li>
              <li>
                <strong>Прикидка / откалибровано</strong> — честный статус
                точности.
              </li>
              <li>
                <strong>Рекомендации</strong> — что подтянуть до старта.
              </li>
            </ul>
            <a href={learnPath('gotovnost-kak-schitaem')}>
              Как считается оценка
              <AppIcon name="arrow_forward" size={15} />
            </a>
          </div>
        </div>

        <div className="forecast-example-main">
          <div className="forecast-example-card">
            <div className="prep-readiness forecast-example-readiness">
              <div className="prep-readiness-head">
                <div className={`prep-score prep-score--${data.level}`}>
                  {data.score}
                </div>
                <div className="prep-readiness-text">
                  <strong>{data.verdict}</strong>
                  <span>{data.levelLabel}</span>
                  <span className="readiness-role is-main">
                    {data.role}
                  </span>
                </div>
              </div>

              <div className="prep-readiness-body">
                  <div className="prep-score-bar">
                    <span style={{ width: `${data.score}%` }} />
                  </div>

                  <div className="readiness-key">
                    <div className="readiness-key-item">
                      <span>Сейчас</span>
                      <b>{data.current}</b>
                    </div>
                    <div className="readiness-key-item">
                      <span>Цель</span>
                      <b>{data.target}</b>
                    </div>
                    <div className="readiness-key-item is-projection">
                      <span>К старту</span>
                      <b>{data.projected}</b>
                      <em>−{data.improvementPct}%</em>
                    </div>
                  </div>

                  <div
                    className={`readiness-data readiness-data--${data.dataLevel}`}
                  >
                    <div className="readiness-data-head">
                      <AppIcon name="verified" size={16} />
                      <b>{data.dataLabel}</b>
                      <span>{data.dataNote}</span>
                    </div>
                    {data.missing.length > 0 && (
                      <ul>
                        {data.missing.map((item) => (
                          <li key={item.label}>
                            <span>{item.label}</span>
                            <em>{item.hint}</em>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="prep-readiness-grid">
                    {data.metrics.map(([label, value]) => (
                      <div key={label} style={{ display: 'contents' }}>
                        <span>{label}</span>
                        <strong>{value}</strong>
                      </div>
                    ))}
                  </div>

                  <div className="prep-projection-note">
                    Через {data.weeks} нед. с учётом объёма, качества,
                    сценарий при выполнении плана: ожидаемо и оптимистично.
                  </div>

                  {data.warning && (
                    <div className="prep-warning-note">{data.warning}</div>
                  )}

                  <div className="prep-subtitle">Рекомендации</div>
                  <ul className="prep-advice">
                    {data.advice.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>

                  <div className="prep-plan-head landing-plan-summary">
                    <span>План на {data.weeks} нед.</span>
                    <span className="prep-plan-projected">
                      к старту {data.projected} (−{data.improvementPct}%)
                    </span>
                  </div>


                  <div className="forecast-example-actions">
                    <Button onClick={onCta}>
                      <AppIcon name="insights" size={17} />
                      <span>Получить свой прогноз</span>
                    </Button>
                    <span>
                      Это пример, а не ваш результат. Ваш прогноз считается
                      по вашим пробежкам и стартам.
                    </span>
                  </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
