// src/components/ForecastExample.tsx
//
// Пример результата на лендинге: как выглядит прогноз и почему он такой.
// Данные синтетические, подписано «пример».

import { Button } from 'primereact/button';

import AppIcon from './AppIcon';

const FORECASTS = [
  { distance: '5 км', time: '23:10', interval: '±3%' },
  { distance: '10 км', time: '48:30', interval: '±4%' },
  { distance: '21,1 км', time: '1:47:20', interval: '±5%' },
  { distance: '42,2 км', time: '3:52:00', interval: '±7%' },
];

const HISTORY = [50.2, 50.1, 49.8, 49.6, 49.5, 49.2, 49.0, 48.8, 48.7, 48.5];

function ForecastChart() {
  const width = 280;
  const height = 92;
  const left = 8;
  const right = width - 8;
  const top = 10;
  const bottom = height - 18;
  const min = Math.min(...HISTORY);
  const max = Math.max(...HISTORY);
  const x = (index: number) =>
    left + (index / (HISTORY.length - 1)) * (right - left);
  const y = (value: number) =>
    bottom - ((max - value) / Math.max(0.1, max - min)) * (bottom - top);
  const points = HISTORY.map(
    (value, index) => `${x(index).toFixed(1)},${y(value).toFixed(1)}`
  );
  const area = `${left},${bottom} ${points.join(' ')} ${right},${bottom}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Пример динамики формы за 10 недель"
    >
      <line
        x1={left}
        y1={bottom}
        x2={right}
        y2={bottom}
        stroke="rgba(255,255,255,0.12)"
      />
      <polygon points={area} fill="#e8a838" opacity="0.1" />
      <polyline
        points={points.join(' ')}
        fill="none"
        stroke="#e8a838"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={x(HISTORY.length - 1)}
        cy={y(HISTORY[HISTORY.length - 1])}
        r="3.5"
        fill="#14161b"
        stroke="#e8a838"
        strokeWidth="2"
      />
      <text x={left} y={height - 3} className="forecast-mini-axis">
        10 недель назад
      </text>
      <text
        x={right}
        y={height - 3}
        textAnchor="end"
        className="forecast-mini-axis"
      >
        сейчас
      </text>
    </svg>
  );
}

export default function ForecastExample({ onCta }: { onCta: () => void }) {
  return (
    <section className="landing-section forecast-example" id="example">
      <div className="landing-section-head">
        <div>
          <div className="landing-kicker">Пример</div>
          <h2>Так выглядит прогноз</h2>
        </div>
      </div>
      <p className="forecast-example-lead">
        Синтетический профиль, чтобы показать результат. Ваш прогноз считается
        по вашим пробежкам, длинным, стартам и свежести.
      </p>

      <div className="forecast-example-card">
        <div className="forecast-example-profile">
          <div className="forecast-example-avatar">
            <AppIcon name="directions_run" size={22} />
          </div>
          <div className="forecast-example-who">
            <b>Бегун 42 года</b>
            <span>67 пробежек за 90 дней · последняя 2 дня назад</span>
          </div>
          <span className="forecast-example-tag">пример</span>
        </div>

        <div className="forecast-example-grid">
          {FORECASTS.map((item) => (
            <div key={item.distance}>
              <span>{item.distance}</span>
              <b>{item.time}</b>
              <em>{item.interval}</em>
            </div>
          ))}
        </div>

        <div className="forecast-example-bottom">
          <div className="forecast-example-why">
            <b>Почему так</b>
            <ul>
              <li>67 пробежек — достаточно для расчёта формы</li>
              <li>4 длинные ≥ 25 км — работает durability</li>
              <li>3 старта за год — есть опорные точки</li>
              <li>бэктест на 18 прошлых усилиях</li>
            </ul>
          </div>
          <div className="forecast-example-mini">
            <span>Динамика оценки на 10 км</span>
            <ForecastChart />
          </div>
        </div>

        <div className="forecast-example-actions">
          <Button onClick={onCta}>
            <AppIcon name="insights" size={17} />
            <span>Построить мой прогноз</span>
          </Button>
          <span>
            Это пример, а не ваш результат. Интервал — честный разброс по
            прошлым ошибкам модели.
          </span>
        </div>
      </div>
    </section>
  );
}
