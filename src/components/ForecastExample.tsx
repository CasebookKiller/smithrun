// src/components/ForecastExample.tsx
//
// Пример результата на лендинге: карточка в том же виде, что оценка
// старта в «Забегах» — вердикт, оценка, данные, проекция, рекомендации
// и разворачиваемый план. Данные синтетические, подписано «пример».

import { Button } from 'primereact/button';

import AppIcon from './AppIcon';

const WEEKS = [
  { week: 1, phase: 'база', km: 55, long: 25.7 },
  { week: 5, phase: 'база', km: 59, long: 25.9 },
  { week: 10, phase: 'объём', km: 63, long: 29.3 },
  { week: 15, phase: 'пик', km: 65, long: 33.8 },
  { week: 18, phase: 'тейпер', km: 45, long: 27 },
  { week: 20, phase: 'старт', km: 26, long: 42.2 },
];

export default function ForecastExample({ onCta }: { onCta: () => void }) {
  return (
    <section className="landing-section forecast-example" id="example">
      <div className="landing-section-head">
        <div>
          <div className="landing-kicker">Пример</div>
          <h2>Так выглядит оценка и прогноз</h2>
        </div>
      </div>
      <p className="forecast-example-lead">
        Синтетический профиль, чтобы показать, как выглядит оценка старта.
        Ваш прогноз считается по вашим пробежкам, длинным, стартам и
        свежести.
      </p>

      <div className="forecast-example-card">
        <div className="prep-readiness forecast-example-readiness">
          <details className="prep-readiness-fold" open>
            <summary className="prep-readiness-head">
              <div className="prep-score prep-score--almost">72</div>
              <div className="prep-readiness-text">
                <strong>
                  База есть, но 3:40 пока амбициозно; 20 недель есть.
                </strong>
                <span>
                  почти готов · текущая оценка 3 ч. 52 мин. 00 сек. при цели
                  3 ч. 40 мин.
                </span>
                <span className="readiness-role is-main">
                  главный старт · пример плана
                </span>
              </div>
              <AppIcon
                name="expand_more"
                size={18}
                className="prep-chevron"
              />
            </summary>

            <div className="prep-readiness-body">
              <div className="prep-score-bar">
                <span style={{ width: '72%' }} />
              </div>

              <div className="readiness-data readiness-data--ok">
                <div className="readiness-data-head">
                  <AppIcon name="verified" size={16} />
                  <b>Достаточно данных</b>
                  <span>прогноз — прикидка</span>
                </div>
                <ul>
                  <li>
                    <span>Интервалы: 1/2</span>
                    <em>
                      Две интервальные за 2 месяца — проверим тип усилия по
                      структуре, а не только по пульсу.
                    </em>
                  </li>
                </ul>
              </div>

              <div className="prep-readiness-grid">
                <span>Недельный объём</span>
                <strong>51,1 км</strong>
                <span>Длинная</span>
                <strong>25,7 км</strong>
                <span>Регулярность</span>
                <strong>5,6 дн/нед</strong>
                <span>Пробежек за 56 дней</span>
                <strong>45</strong>
              </div>

              <div className="prep-projection-note">
                К старту через 20 нед. с учётом объёма, качества и длинных
                (проекция до 10%) ожидается 3 ч. 45 мин. 30 сек. · −2.8%
              </div>

              <div className="prep-warning-note">
                Прогноз 3 ч. 45 мин. 30 сек. медленнее цели на 5 мин. 30
                сек.
              </div>

              <div className="prep-subtitle">Рекомендации</div>
              <ul className="prep-advice">
                <li>
                  Держи объём 50–65 км/нед и одну качественную тренировку в
                  неделю.
                </li>
                <li>
                  Длинные от 26 до 32 км делай спокойно, с питанием и
                  гидратацией.
                </li>
                <li>
                  Через 8 недель проверь цель по контрольному старту на 10–21
                  км.
                </li>
              </ul>

              <details className="forecast-example-weeks">
                <summary>
                  <AppIcon name="calendar_month" size={16} />
                  <span>План по неделям</span>
                </summary>
                <div className="forecast-example-week-list">
                  {WEEKS.map((week) => (
                    <div key={week.week}>
                      <span>{week.week}</span>
                      <em>{week.phase}</em>
                      <b>{week.km} км</b>
                      <small>длинная {week.long} км</small>
                    </div>
                  ))}
                </div>
              </details>

              <div className="forecast-example-actions">
                <Button onClick={onCta}>
                  <AppIcon name="insights" size={17} />
                  <span>Построить мой прогноз</span>
                </Button>
                <span>
                  Это пример, а не ваш результат. Ваш прогноз считается по
                  вашим пробежкам и стартам.
                </span>
              </div>
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}
