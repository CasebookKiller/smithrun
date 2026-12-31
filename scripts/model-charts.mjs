// scripts/model-charts.mjs
//
// Статические SVG-графики для статей о том, как считается модель.
// Запуск: node scripts/model-charts.mjs
// Результат: public/charts/*.svg

import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../public/charts/', import.meta.url));

const W = 760;
const H = 380;
const PAD = { top: 42, right: 26, bottom: 46, left: 62 };

const C = {
  text: '#e7e9ee',
  muted: '#8b93a7',
  grid: '#2a2f3a',
  axis: '#3a4150',
  gold: '#e8a838',
  red: '#e0705a',
  blue: '#6aa9e0',
  green: '#7ec98f',
};

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function frame(title, subtitle) {
  return `<rect width="${W}" height="${H}" rx="14" fill="#14161b"/>
<text x="${PAD.left}" y="26" fill="${C.text}" font-family="system-ui, sans-serif" font-size="15" font-weight="600">${esc(title)}</text>
${
  subtitle
    ? `<text x="${PAD.left}" y="44" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="11">${esc(subtitle)}</text>`
    : ''
}`;
}

function svg(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${body}</svg>\n`;
}

function fmtPace(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function fmtTime(sec) {
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

/** Проекция Ригеля от 5 км: t = t5 * (d/5)^1.06. */
const T5 = 23 * 60;
const paceAt = (d) => (T5 * Math.pow(d / 5, 1.06)) / d;

function chartPace() {
  const left = PAD.left;
  const right = W - PAD.right;
  const top = PAD.top + 12;
  const bottom = H - PAD.bottom;
  const x = (d) => left + (d / 42.2) * (right - left);
  const yMin = 260; // 4:20
  const yMax = 345; // 5:45
  const y = (pace) => bottom - ((yMax - pace) / (yMax - yMin)) * (bottom - top);

  const ticks = [
    [5, '5 км'],
    [10, '10 км'],
    [21.1, '21,1 км'],
    [42.2, '42,2 км'],
  ];
  const paceTicks = [270, 290, 310, 330];

  let grid = '';
  for (const value of paceTicks) {
    grid += `<line x1="${left}" y1="${y(value)}" x2="${right}" y2="${y(value)}" stroke="${C.grid}" stroke-width="1"/>`;
    grid += `<text x="${left - 8}" y="${y(value) + 4}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="end">${fmtPace(value)}</text>`;
  }
  for (const [d, label] of ticks) {
    grid += `<line x1="${x(d)}" y1="${top}" x2="${x(d)}" y2="${bottom}" stroke="${C.grid}" stroke-width="1" stroke-dasharray="2 5"/>`;
    grid += `<text x="${x(d)}" y="${bottom + 18}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">${label}</text>`;
  }
  grid += `<line x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}" stroke="${C.axis}" stroke-width="1"/>`;
  grid += `<text x="${left}" y="${bottom + 36}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10">темп, мин/км</text>`;

  // Основная кривая и полоса интервала.
  const points = [];
  const upper = [];
  const lower = [];
  for (let d = 3; d <= 42.2; d += 0.4) {
    const pace = paceAt(d);
    const band = 3 + (d / 42.2) * 5; // 3–8%: чем дальше, тем шире
    points.push([x(d), y(pace)]);
    upper.push([x(d), y(pace * (1 + band / 100))]);
    lower.push([x(d), y(pace * (1 - band / 100))]);
  }
  const line = (list) =>
    list.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
  const band = `<polygon points="${line(upper)} ${line([...lower].reverse())}" fill="${C.gold}" opacity="0.10"/>`;
  const curve = `<polyline points="${line(points)}" fill="none" stroke="${C.gold}" stroke-width="2.4" stroke-linecap="round"/>`;

  // Точки-примеры с временем.
  let dots = '';
  for (const d of [5, 10, 21.1, 42.2]) {
    const pace = paceAt(d);
    dots += `<circle cx="${x(d)}" cy="${y(pace)}" r="4.5" fill="#14161b" stroke="${C.gold}" stroke-width="2"/>`;
    const seconds = T5 * Math.pow(d / 5, 1.06);
    dots += `<text x="${x(d)}" y="${y(pace) - 12}" fill="${C.text}" font-family="system-ui, sans-serif" font-size="11" text-anchor="middle">${fmtTime(seconds)}</text>`;
  }

  return svg(
    frame(
      'От темпа на короткой дистанции к длинной',
      'Пример: 5 км = 23:00. Кривая — не прямая: с ростом дистанции темп падает быстрее.'
    ) +
      grid +
      band +
      curve +
      dots +
      `<text x="${right}" y="${H - 14}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="end">заливка — примерный интервал прогноза</text>`
  );
}

function chartCriticalSpeed() {
  const left = PAD.left;
  const right = W - PAD.right;
  const top = PAD.top + 18;
  const bottom = H - PAD.bottom;
  const dMax = 42.2;
  const x = (km) => left + ((km - 0.5) / (dMax - 0.5)) * (right - left);
  const vMin = 2.4;
  const vMax = 4.4;
  const y = (speed) => bottom - ((speed - vMin) / (vMax - vMin)) * (bottom - top);
  const cs = 3.0;
  const dPrimeKm = 0.3;
  const speedAt = (km) => (km * cs) / Math.max(0.05, km - dPrimeKm);

  let grid = '';
  for (const speed of [2.5, 3, 3.5, 4]) {
    grid += `<line x1="${left}" y1="${y(speed)}" x2="${right}" y2="${y(speed)}" stroke="${C.grid}" stroke-width="1"/>`;
    grid += `<text x="${left - 8}" y="${y(speed) + 4}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="end">${speed.toFixed(1).replace('.', ',')}</text>`;
  }
  for (const km of [5, 10, 21, 42]) {
    grid += `<line x1="${x(km)}" y1="${top}" x2="${x(km)}" y2="${bottom}" stroke="${C.grid}" stroke-width="1" stroke-dasharray="2 5"/>`;
    grid += `<text x="${x(km)}" y="${bottom + 18}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">${km}</text>`;
  }
  grid += `<line x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}" stroke="${C.axis}" stroke-width="1"/>`;
  grid += `<text x="${(left + right) / 2}" y="${bottom + 36}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">дистанция, км</text>`;

  const points = [];
  for (let km = 0.8; km <= dMax; km += 0.2) {
    points.push(`${x(km).toFixed(1)},${y(speedAt(km)).toFixed(1)}`);
  }

  const asymptote = `<line x1="${left}" y1="${y(cs)}" x2="${right}" y2="${y(cs)}" stroke="${C.gold}" stroke-width="1.2" stroke-dasharray="6 5" opacity="0.7"/>`;
  let marks = `<text x="${x(30)}" y="${y(cs) - 8}" fill="${C.gold}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">CS = 3,0 м/с</text>`;
  const distances = [
    [5, '5 км'],
    [10, '10 км'],
    [21.1, '21,1 км'],
    [42.2, '42,2 км'],
  ];
  for (const [km, label] of distances) {
    const px = x(km);
    const py = y(speedAt(km));
    marks += `<circle cx="${px}" cy="${py}" r="4" fill="#14161b" stroke="${C.gold}" stroke-width="2"/>`;
    marks += `<text x="${px}" y="${py - 10}" fill="${C.text}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle" stroke="#14161b" stroke-width="3" paint-order="stroke">${label}</text>`;
  }

  return svg(
    frame(
      'Почему длинная дистанция упирается в CS',
      'Скорость = CS + D′ / время. Чем длиннее дистанция, тем меньше вклад D′.'
    ) +
      grid +
      asymptote +
      `<polyline points="${points.join(' ')}" fill="none" stroke="${C.blue}" stroke-width="2.4" stroke-linecap="round"/>` +
      marks
  );
}

function chartComposite() {
  const left = PAD.left;
  const right = W - PAD.right;
  const top = PAD.top + 46;
  const bottom = H - PAD.bottom;
  const x = (d) => left + (d / 42.2) * (right - left);
  const yMin = 255;
  const yMax = 345;
  const y = (pace) => bottom - ((yMax - pace) / (yMax - yMin)) * (bottom - top);

  // Три окна: одна и та же формула T = a·D^k с разными a и k.
  const windows = [
    { key: 'fast', label: '35 дней', weight: 0.25, t5: 1350, k: 1.04, color: C.blue, dash: '5 4' },
    { key: 'mid', label: '90 дней', weight: 0.5, t5: 1390, k: 1.06, color: C.green, dash: '5 4' },
    { key: 'long', label: '220 дней', weight: 0.25, t5: 1440, k: 1.07, color: C.red, dash: '5 4' },
  ];
  const timeAt = (w, d) => (w.t5 / Math.pow(5, w.k)) * Math.pow(d, w.k);
  const paceAt = (w, d) => timeAt(w, d) / d;
  const compositePace = (d) =>
    windows.reduce((sum, w) => sum + w.weight * timeAt(w, d), 0) / d;

  let grid = '';
  for (const value of [270, 290, 310, 330]) {
    grid += `<line x1="${left}" y1="${y(value)}" x2="${right}" y2="${y(value)}" stroke="${C.grid}" stroke-width="1"/>`;
    grid += `<text x="${left - 8}" y="${y(value) + 4}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="end">${fmtPace(value)}</text>`;
  }
  for (const d of [5, 10, 21.1, 42.2]) {
    grid += `<line x1="${x(d)}" y1="${top}" x2="${x(d)}" y2="${bottom}" stroke="${C.grid}" stroke-width="1" stroke-dasharray="2 5"/>`;
    grid += `<text x="${x(d)}" y="${bottom + 18}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">${String(d).replace('.', ',')} км</text>`;
  }
  grid += `<line x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}" stroke="${C.axis}" stroke-width="1"/>`;
  grid += `<text x="${left}" y="${bottom + 36}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10">темп, мин/км</text>`;

  const curve = (paceFn, color, width, dash = '') => {
    const points = [];
    for (let d = 2; d <= 42.2; d += 0.4) {
      points.push(`${x(d).toFixed(1)},${y(paceFn(d)).toFixed(1)}`);
    }
    return `<polyline points="${points.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  };

  let legend = '';
  windows.forEach((w, i) => {
    const lx = left + i * 128;
    legend += `<line x1="${lx}" y1="${top - 18}" x2="${lx + 16}" y2="${top - 18}" stroke="${w.color}" stroke-width="2" stroke-dasharray="4 3"/>`;
    legend += `<text x="${lx + 21}" y="${top - 14}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10">${w.label} · ${Math.round(w.weight * 100)}%</text>`;
  });
  const cx = left + 3 * 128;
  legend += `<line x1="${cx}" y1="${top - 18}" x2="${cx + 16}" y2="${top - 18}" stroke="${C.gold}" stroke-width="2.6"/>`;
  legend += `<text x="${cx + 21}" y="${top - 14}" fill="${C.text}" font-family="system-ui, sans-serif" font-size="10">композит</text>`;

  // Подписи прогноза композита на 5, 21,1 и 42,2 км.
  let marks = '';
  for (const d of [5, 21.1, 42.2]) {
    const pace = compositePace(d);
    const px = x(d);
    const py = y(pace);
    marks += `<circle cx="${px}" cy="${py}" r="4" fill="#14161b" stroke="${C.gold}" stroke-width="2"/>`;
    const seconds = compositePace(d) * d;
    const label = fmtTime(seconds);
    const anchor = d > 30 || d < 10 ? 'end' : 'start';
    const dx = d > 30 || d < 10 ? -9 : 9;
    marks += `<text x="${px + dx}" y="${py - 10}" fill="${C.text}" font-family="system-ui, sans-serif" font-size="10" text-anchor="${anchor}" stroke="#14161b" stroke-width="3" paint-order="stroke">${label}</text>`;
  }

  return svg(
    frame(
      'Композит: три окна и их смесь',
      'Каждое окно — своя кривая T = a·D^k. Итоговый прогноз — взвешенная смесь, веса подбирает бэктест.'
    ) +
      legend +
      grid +
      windows
        .map((w) => curve((d) => paceAt(w, d), w.color, 1.6, w.dash))
        .join('') +
      curve(compositePace, C.gold, 2.8) +
      marks +
      `<text x="${right}" y="${bottom - 8}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="9.5" text-anchor="end">пример весов 25 / 50 / 25</text>`
  );
}

function chartLoad() {
  const left = PAD.left;
  const right = W - PAD.right;
  const top = PAD.top + 16;
  const bottom = H - PAD.bottom;
  const weeks = 14;
  const x = (i) => left + (i / (weeks - 1)) * (right - left);
  const yMin = -25;
  const yMax = 65;
  const y = (value) => bottom - ((value - yMin) / (yMax - yMin)) * (bottom - top);

  const ctl = [32, 33, 35, 37, 39, 42, 45, 48, 50, 53, 55, 54, 50, 45];
  const atl = [30, 39, 34, 43, 37, 45, 40, 49, 44, 52, 48, 44, 41, 34];
  const tsb = ctl.map((value, i) => value - atl[i]);

  const line = (series, color, width = 2.2, dash = '') => {
    const points = series
      .map((value, i) => `${x(i).toFixed(1)},${y(value).toFixed(1)}`)
      .join(' ');
    return `<polyline points="${points}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  };

  let grid = '';
  for (const value of [0, 20, 40, 60]) {
    grid += `<line x1="${left}" y1="${y(value)}" x2="${right}" y2="${y(value)}" stroke="${C.grid}" stroke-width="1"/>`;
    grid += `<text x="${left - 8}" y="${y(value) + 4}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="end">${value}</text>`;
  }
  grid += `<line x1="${left}" y1="${y(0)}" x2="${right}" y2="${y(0)}" stroke="${C.axis}" stroke-width="1.2"/>`;
  // Тапер.
  grid += `<rect x="${x(10)}" y="${top}" width="${right - x(10)}" height="${bottom - top}" fill="#ffffff" opacity="0.03"/>`;
  grid += `<text x="${(x(10) + right) / 2}" y="${top + 14}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">подводка</text>`;
  grid += `<text x="${x(13)}" y="${bottom - 8}" fill="${C.text}" font-family="system-ui, sans-serif" font-size="10" text-anchor="end">старт</text>`;

  return svg(
    frame(
      'Нагрузка, усталость и свежесть',
      'CTL — накопленная нагрузка, ATL — усталость, TSB — разница: насколько вы свежи.'
    ) +
      grid +
      line(ctl, C.gold, 2.6) +
      line(atl, C.red, 2.0) +
      line(tsb, C.blue, 1.8, '5 4') +
      `<g font-family="system-ui, sans-serif" font-size="11">
        <rect x="${left + 6}" y="${top + 4}" width="8" height="3" fill="${C.gold}"/><text x="${left + 20}" y="${top + 8}" fill="${C.muted}">CTL</text>
        <rect x="${left + 66}" y="${top + 4}" width="8" height="3" fill="${C.red}"/><text x="${left + 80}" y="${top + 8}" fill="${C.muted}">ATL</text>
        <rect x="${left + 120}" y="${top + 4}" width="8" height="3" fill="${C.blue}"/><text x="${left + 134}" y="${top + 8}" fill="${C.muted}">TSB</text>
      </g>`
  );
}

function chartGain() {
  const left = PAD.left + 150;
  const right = W - PAD.right - 30;
  const top = PAD.top + 30;
  const rowH = 64;
  const maxPct = 12;
  const x = (pct) => left + (pct / maxPct) * (right - left);

  const rows = [
    {
      label: 'Ожидаемо',
      sub: '~75 % плана',
      value: 4.3,
      color: C.gold,
    },
    {
      label: 'Оптимистично',
      sub: '100 % плана',
      value: 6.0,
      color: C.green,
    },
  ];

  let grid = '';
  for (const pct of [0, 2, 4, 6, 8, 10, 12]) {
    grid += `<line x1="${x(pct)}" y1="${top - 14}" x2="${x(pct)}" y2="${top + rows.length * rowH + 6}" stroke="${C.grid}" stroke-width="1"/>`;
    grid += `<text x="${x(pct)}" y="${top + rows.length * rowH + 24}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">${pct}%</text>`;
  }

  let bars = '';
  rows.forEach((row, i) => {
    const yTop = top + i * rowH;
    bars += `<text x="${left - 14}" y="${yTop + 17}" fill="${C.text}" font-family="system-ui, sans-serif" font-size="12" font-weight="600" text-anchor="end">${row.label}</text>`;
    bars += `<text x="${left - 14}" y="${yTop + 32}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="9.5" text-anchor="end">${row.sub}</text>`;
    bars += `<rect x="${left}" y="${yTop + 6}" width="${x(row.value) - left}" height="24" rx="4" fill="${row.color}" opacity="0.9"/>`;
    bars += `<text x="${x(row.value) + 8}" y="${yTop + 23}" fill="${C.text}" font-family="system-ui, sans-serif" font-size="11">+${row.value.toFixed(1).replace('.', ',')}%</text>`;
  });

  // Потолок по текущему объёму/CTL (пример: 60 км/нед или CTL 50 → 6%).
  const cap = 6;
  bars += `<line x1="${x(cap)}" y1="${top - 4}" x2="${x(cap)}" y2="${top + rows.length * rowH - 2}" stroke="${C.muted}" stroke-width="1.2" stroke-dasharray="3 3"/>`;
  bars += `<text x="${x(cap) - 6}" y="${top - 8}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="end">потолок 6%</text>`;

  return svg(
    frame(
      'Сценарий результата к старту',
      'От фактического CTL и объёма: ожидаемо при ~75% плана, оптимистично при 100%.'
    ) +
      grid +
      bars +
      `<text x="${PAD.left}" y="${H - 18}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10.5">Потолок: меньше 35 км/CTL 30 → 12% · 35/30 → 8,5% · 60/50 → 6% · 85/65 → 4%</text>`
  );
}

function chartDurability() {
  const left = PAD.left;
  const right = W - PAD.right;
  const top = PAD.top + 18;
  const bottom = H - PAD.bottom;
  const dMin = 0.6;
  const dMax = 1.05;
  const x = (d) => left + ((d - dMin) / (dMax - dMin)) * (right - left);
  const tMin = 3 * 3600 + 30 * 60; // 3:30
  const tMax = 6 * 3600 + 40 * 60; // 6:40
  const y = (sec) => bottom - ((tMax - sec) / (tMax - tMin)) * (bottom - top);
  // Нижняя граница: T = 42,2 км / (CS × durability), CS = 5:33/км.
  const cs = 1000 / 333.333;
  const timeAt = (d) => 42195 / (cs * d);

  let grid = '';
  for (const value of [3.5, 4, 4.5, 5, 5.5, 6, 6.5]) {
    const sec = value * 3600;
    grid += `<line x1="${left}" y1="${y(sec)}" x2="${right}" y2="${y(sec)}" stroke="${C.grid}" stroke-width="1"/>`;
    grid += `<text x="${left - 8}" y="${y(sec) + 4}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="end">${Math.floor(value)}:${String(Math.round((value % 1) * 60)).padStart(2, '0')}</text>`;
  }
  for (const d of [0.6, 0.7, 0.8, 0.9, 1, 1.05]) {
    grid += `<line x1="${x(d)}" y1="${top}" x2="${x(d)}" y2="${bottom}" stroke="${C.grid}" stroke-width="1" stroke-dasharray="2 5"/>`;
    grid += `<text x="${x(d)}" y="${bottom + 18}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">${String(d).replace('.', ',')}</text>`;
  }
  grid += `<line x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}" stroke="${C.axis}" stroke-width="1"/>`;
  grid += `<text x="${(left + right) / 2}" y="${bottom + 36}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">durability</text>`;

  const points = [];
  for (let d = dMin; d <= dMax + 0.001; d += 0.01) {
    points.push(`${x(d).toFixed(1)},${y(timeAt(d)).toFixed(1)}`);
  }
  const area = `${left},${bottom} ${points.join(' ')} ${right},${bottom}`;

  const short = (sec) => {
    const h = Math.floor(sec / 3600);
    const m = Math.round((sec % 3600) / 60);
    return `${h}:${String(m).padStart(2, '0')}`;
  };

  let marks = '';
  for (const d of [0.6, 0.8, 1, 1.05]) {
    const px = x(d);
    const py = y(timeAt(d));
    marks += `<circle cx="${px}" cy="${py}" r="4" fill="#14161b" stroke="${C.gold}" stroke-width="2"/>`;
    const label = short(timeAt(d));
    const anchor = d >= 1 ? 'end' : 'start';
    const dx = d >= 1 ? -9 : 14;
    const dy = d === 0.6 ? 13 : -9;
    marks += `<text x="${px + dx}" y="${py + dy}" fill="${C.text}" font-family="system-ui, sans-serif" font-size="10" text-anchor="${anchor}">${label}</text>`;
  }

  return svg(
    frame(
      'Durability задаёт предел марафона',
      'Пример для любителя: CS 3,0 м/с (5:33/км). У элиты CS выше — и предел быстрее.'
    ) +
      grid +
      `<polygon points="${area}" fill="${C.gold}" opacity="0.07"/>` +
      `<polyline points="${points.join(' ')}" fill="none" stroke="${C.gold}" stroke-width="2.4" stroke-linecap="round"/>` +
      marks +
      `<text x="${x(0.6) + 10}" y="${y(timeAt(0.6)) - 28}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10">мало длинных</text>` +
      `<text x="${right}" y="${bottom - 8}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="9.5" text-anchor="end">CS = 5:33/км, 42,2 км</text>`
  );
}

function chartPrior() {
  const left = 74;
  const right = W - 54;
  const top = 92;
  const barH = 54;
  const segments = [
    { label: '35 дней', value: 0.5, color: C.gold },
    { label: '90 дней', value: 0.35, color: C.green },
    { label: '220 дней', value: 0.15, color: C.blue },
  ];
  const total = segments.reduce((sum, item) => sum + item.value, 0);
  let x = left;
  let bars = '';
  for (const segment of segments) {
    const width = ((right - left) * segment.value) / total;
    bars += `<rect x="${x}" y="${top}" width="${width}" height="${barH}" fill="${segment.color}" opacity="0.9"/>`;
    bars += `<text x="${x + width / 2}" y="${top + barH / 2 + 5}" fill="#14161b" font-family="system-ui, sans-serif" font-size="14" font-weight="600" text-anchor="middle">${Math.round(segment.value * 100)}%</text>`;
    bars += `<text x="${x + width / 2}" y="${top + barH + 24}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="11" text-anchor="middle">${segment.label}</text>`;
    x += width;
  }
  return svg(
    frame(
      'Приор для 5 км: как распределяются веса',
      'Пока данных мало, модель не доверяет одному временному окну.'
    ) +
      `<text x="${left}" y="${top - 18}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10">вес окна</text>` +
      bars +
      `<text x="${left}" y="${top + barH + 70}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="11">Короткие дистанции больше доверяют быстрому окну, длинные — медленному.</text>` +
      `<text x="${left}" y="${top + barH + 92}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="11">Когда накопится бэктест, веса сдвигаются к тем окнам, что точнее.</text>` +
      `<text x="${left}" y="${H - 26}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10">Пример приора: 0,5 / 0,35 / 0,15.</text>`
  );
}

function chartReadiness() {
  const left = PAD.left;
  const right = W - PAD.right;
  const top = PAD.top + 18;
  const bottom = H - PAD.bottom;
  const xMin = -30;
  const xMax = 30;
  const x = (tsb) => left + ((tsb - xMin) / (xMax - xMin)) * (right - left);
  const y = (score) => bottom - (score / 100) * (bottom - top);
  const scoreAt = (tsb) => Math.max(0, Math.min(100, 60 + tsb * 1.5));

  let grid = '';
  for (const score of [0, 25, 50, 75, 100]) {
    grid += `<line x1="${left}" y1="${y(score)}" x2="${right}" y2="${y(score)}" stroke="${C.grid}" stroke-width="1"/>`;
    grid += `<text x="${left - 8}" y="${y(score) + 4}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="end">${score}</text>`;
  }
  for (const tsb of [-30, -20, -10, 0, 10, 20, 30]) {
    grid += `<line x1="${x(tsb)}" y1="${top}" x2="${x(tsb)}" y2="${bottom}" stroke="${C.grid}" stroke-width="1" stroke-dasharray="2 5"/>`;
    grid += `<text x="${x(tsb)}" y="${bottom + 18}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">${tsb}</text>`;
  }
  grid += `<line x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}" stroke="${C.axis}" stroke-width="1"/>`;
  grid += `<text x="${(left + right) / 2}" y="${bottom + 36}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">TSB</text>`;

  const points = [];
  for (let tsb = xMin; tsb <= xMax; tsb += 0.5) {
    points.push(`${x(tsb).toFixed(1)},${y(scoreAt(tsb)).toFixed(1)}`);
  }
  let marks = '';
  for (const tsb of [-20, 0, 10]) {
    const px = x(tsb);
    const py = y(scoreAt(tsb));
    marks += `<circle cx="${px}" cy="${py}" r="4" fill="#14161b" stroke="${C.gold}" stroke-width="2"/>`;
    marks += `<text x="${px}" y="${py - 10}" fill="${C.text}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle" stroke="#14161b" stroke-width="3" paint-order="stroke">${Math.round(scoreAt(tsb))}</text>`;
  }

  return svg(
    frame(
      'TSB переводится в балл готовности',
      '60 + TSB × 1.5, ограничение 0–100. Пример: TSB −20 → 30, TSB +10 → 75.'
    ) +
      grid +
      `<rect x="${left}" y="${top}" width="${x(-10) - left}" height="${bottom - top}" fill="${C.red}" opacity="0.05"/>` +
      `<rect x="${x(10)}" y="${top}" width="${right - x(10)}" height="${bottom - top}" fill="${C.green}" opacity="0.05"/>` +
      `<polyline points="${points.join(' ')}" fill="none" stroke="${C.gold}" stroke-width="2.4" stroke-linecap="round"/>` +
      marks
  );
}

function chartInterval() {
  const left = PAD.left;
  const right = W - PAD.right;
  const top = PAD.top + 18;
  const bottom = H - PAD.bottom;
  const x = (n) => left + ((n - 3) / (30 - 3)) * (right - left);
  const y = (pct) => bottom - (pct / 13) * (bottom - top);

  const points = [
    [3, 12],
    [5, 10],
    [8, 8.2],
    [12, 6.8],
    [18, 5.6],
    [24, 4.4],
    [30, 3.5],
  ];

  let grid = '';
  for (const pct of [0, 3, 6, 9, 12]) {
    grid += `<line x1="${left}" y1="${y(pct)}" x2="${right}" y2="${y(pct)}" stroke="${C.grid}" stroke-width="1"/>`;
    grid += `<text x="${left - 8}" y="${y(pct) + 4}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="end">±${pct}%</text>`;
  }
  grid += `<line x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}" stroke="${C.axis}" stroke-width="1"/>`;
  for (const n of [5, 10, 15, 20, 25, 30]) {
    grid += `<text x="${x(n)}" y="${bottom + 18}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">${n}</text>`;
  }
  grid += `<text x="${(left + right) / 2}" y="${bottom + 36}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">результатов на дистанции</text>`;

  const line = points
    .map(([n, pct]) => `${x(n).toFixed(1)},${y(pct).toFixed(1)}`)
    .join(' ');
  const area = `${left},${bottom} ${line} ${right},${bottom}`;
  let dots = '';
  for (const [n, pct] of points) {
    dots += `<circle cx="${x(n)}" cy="${y(pct)}" r="3.5" fill="#14161b" stroke="${C.gold}" stroke-width="2"/>`;
  }

  return svg(
    frame(
      'Чем больше результатов, тем уже интервал',
      'Ширина — разброс ошибок на похожих усилиях, а не обещание точности.'
    ) +
      grid +
      `<polygon points="${area}" fill="${C.gold}" opacity="0.08"/>` +
      `<polyline points="${line}" fill="none" stroke="${C.gold}" stroke-width="2.4" stroke-linecap="round"/>` +
      dots +
      `<text x="${right}" y="${top + 8}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="end">пример: 21 результат → ±6%</text>`
  );
}

function chartVdot() {
  const vdot = 45;
  const zones = [
    { key: 'E', label: 'лёгкий', min: 59, max: 74, color: C.green },
    { key: 'M', label: 'марафонский', min: 75, max: 84, color: C.blue },
    { key: 'T', label: 'пороговый', min: 83, max: 88, color: C.gold },
    { key: 'I', label: 'интервалы', min: 97, max: 100, color: C.red },
    { key: 'R', label: 'повторения', min: 105, max: 110, color: '#c58ee8' },
  ];
  const speedForVo2 = (target) => {
    const a = 0.000104;
    const b = 0.182258;
    const c = -(4.6 + target);
    return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  };
  const paceAt = (pct) => 60000 / speedForVo2((vdot * pct) / 100);

  const left = 166;
  const right = W - 40;
  const top = PAD.top + 38;
  const bottom = H - PAD.bottom + 6;
  const paceMin = 3.5 * 60; // 3:30 — быстрее всего
  const paceMax = 6.7 * 60; // 6:42 — медленнее всего
  const x = (sec) =>
    left + ((sec - paceMin) / (paceMax - paceMin)) * (right - left);
  const rowH = (bottom - top) / zones.length;
  const barH = 26;

  let grid = '';
  for (const sec of [3.5, 4, 4.5, 5, 5.5, 6, 6.5].map((m) => m * 60)) {
    grid += `<line x1="${x(sec)}" y1="${top - 6}" x2="${x(sec)}" y2="${bottom}" stroke="${C.grid}" stroke-width="1" stroke-dasharray="2 5"/>`;
    grid += `<text x="${x(sec)}" y="${bottom + 18}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">${fmtPace(sec)}</text>`;
  }
  grid += `<line x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}" stroke="${C.axis}" stroke-width="1"/>`;
  grid += `<text x="${(left + right) / 2}" y="${bottom + 36}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle">темп, мин/км</text>`;

  let rows = '';
  zones.forEach((zone, index) => {
    const cy = top + rowH * index + rowH / 2;
    const fast = paceAt(zone.max);
    const slow = paceAt(zone.min);
    const bx = x(fast);
    const bw = Math.max(6, x(slow) - bx);
    rows += `<text x="${left - 14}" y="${cy - 2}" fill="${C.text}" font-family="system-ui, sans-serif" font-size="12" font-weight="600" text-anchor="end">${zone.key} — ${esc(zone.label)}</text>`;
    rows += `<text x="${left - 14}" y="${cy + 13}" fill="${C.muted}" font-family="system-ui, sans-serif" font-size="9" text-anchor="end">${zone.min}–${zone.max}% VDOT</text>`;
    rows += `<rect x="${bx.toFixed(1)}" y="${(cy - barH / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${barH}" rx="6" fill="${zone.color}" opacity="0.88"/>`;
    const range = `${fmtPace(fast)}–${fmtPace(slow)}`;
    if (bw < 78) {
      rows += `<text x="${(bx + bw + 8).toFixed(1)}" y="${(cy + 4).toFixed(1)}" fill="${C.text}" font-family="system-ui, sans-serif" font-size="10" font-weight="600" text-anchor="start">${range}</text>`;
    } else {
      rows += `<text x="${(bx + bw / 2).toFixed(1)}" y="${(cy + 4).toFixed(1)}" fill="#14161b" font-family="system-ui, sans-serif" font-size="10" font-weight="700" text-anchor="middle">${range}</text>`;
    }
  });

  return svg(
    frame(
      'Темпы по VDOT 45: пять тренировочных зон',
      'Границы зон по формуле Дэниелса; с ростом VDOT вся лестница сдвигается к быстрым темпам.'
    ) +
      grid +
      rows
  );
}

await mkdir(OUT, { recursive: true });
const files = {
  'model-pace-distance.svg': chartPace(),
  'model-load.svg': chartLoad(),
  'model-plan-gain.svg': chartGain(),
  'model-interval.svg': chartInterval(),
  'model-durability.svg': chartDurability(),
  'model-composite.svg': chartComposite(),
  'model-critical-speed.svg': chartCriticalSpeed(),
  'model-prior.svg': chartPrior(),
  'model-readiness.svg': chartReadiness(),
  'model-vdot-paces.svg': chartVdot(),
};
for (const [name, content] of Object.entries(files)) {
  await writeFile(`${OUT}${name}`, content, 'utf8');
  console.log(`charts: ${name}`);
}
