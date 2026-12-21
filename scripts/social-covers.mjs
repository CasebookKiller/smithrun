// scripts/social-covers.mjs
//
// Фирменные обложки для статей и публикаций:
// - горизонтальные 1200×630 (обложка статьи на сайте, og:image для превью);
// - вертикальные 1080×1350 (пост 4:5 для Telegram / MAX / VK).
// Обе темы генерируются сразу:
// - тёмная: public/images/social/<slug>-wide.png и <slug>-tall.png
// - светлая: public/images/social/light/<slug>-wide.png и <slug>-tall.png
// Запуск: node scripts/social-covers.mjs [--dark|--light] [slug ...]
//
// Регламент и обязательные шаги после генерации:
// smithrun-api/docs/CONTENT_WORKFLOW.md → «Обложки статей и терминов».
// Вкратце: у каждого опубликованного материала должны быть фирменные
// wide-обложки для тёмной и светлой темы; для соцсетей — tall-версия в
// attachments. Новый материал вне серий добавляется в EXTRA_COVERS.

import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const OUT_DIR = path.join(ROOT, 'public/images/social');
const LOGO_PATH = path.join(ROOT, 'public/logo-mark.svg');

// Две палитры для одной и той же графики: тёмная тема и светлая.
// Обложки для обеих тем генерируются сразу, чтобы при появлении
// переключателя темы не перерисовывать иллюстрации.
const PALETTES = {
  dark: {
    bg: '#12161f',
    bgDeep: '#0c1017',
    bgTop: '#161c28',
    text: '#eef0f4',
    muted: '#9aa3b5',
    dim: '#6f7789',
    gold: '#e8a838',
    goldSoft: '#f1c675',
    line: '#2a2f3a',
    card: '#171c26',
    blue: '#4a7fb5',
    glowStrong: 0.26,
    glowSoft: 0.07,
    glowBlue: 0.18,
  },
  light: {
    bg: '#f8f4ea',
    bgDeep: '#efe7d7',
    bgTop: '#fffdf8',
    text: '#1c212b',
    muted: '#6b7280',
    dim: '#8b857a',
    gold: '#b97914',
    goldSoft: '#94600d',
    line: '#d8cfbf',
    card: '#fffdf8',
    blue: '#7da4c8',
    glowStrong: 0.16,
    glowSoft: 0.05,
    glowBlue: 0.1,
  },
};

let C = PALETTES.dark;

const COVERS = [
  {
    slug: 'ocenka-begovoy-formy',
    no: 1,
    kicker: 'ТЕРМИН',
    title: ['Оценка', 'беговой формы'],
    subtitle: 'Что показывает и чего не знает',
    art: 'form',
  },
  {
    slug: 'itogi-goda-v-begu',
    no: 2,
    kicker: 'РАЗБОР',
    title: ['Итоги года', 'в беге'],
    subtitle: 'Что посмотреть в своих данных',
    art: 'year',
  },
  {
    slug: 'plan-k-vesennemu-startu',
    no: 3,
    kicker: 'ТРЕНИРОВКИ',
    title: ['План к', 'весеннему старту'],
    subtitle: 'Как считать недели от даты забега',
    art: 'plan',
  },
  {
    slug: 'kak-schitaetsya-gotovnost',
    no: 4,
    kicker: 'ТРЕНИРОВКИ',
    title: ['Оценка', 'готовности'],
    subtitle: 'Как считается и что в неё входит',
    art: 'readiness',
  },
  {
    slug: 'laktatnyy-porog-bez-formul',
    no: 5,
    kicker: 'ТЕРМИН',
    title: ['Лактатный порог', 'без формул'],
    subtitle: 'Граница между спокойной и напряжённой работой',
    art: 'lactate',
  },
  {
    slug: 'dlinnaya-trenirovka',
    no: 6,
    kicker: 'ТРЕНИРОВКИ',
    title: ['Длинная', 'тренировка'],
    subtitle: 'Зачем она в плане и когда её перенести',
    art: 'long',
  },
  {
    slug: 'temp-usilie-gap',
    no: 7,
    kicker: 'ТЕРМИН',
    title: ['Темп, усилие', 'и GAP'],
    subtitle: 'Почему одинаковый темп — разная нагрузка',
    art: 'gap',
  },
  {
    slug: 'propustil-trenirovku',
    no: 8,
    kicker: 'ТРЕНИРОВКИ',
    title: ['Пропустил', 'тренировку'],
    subtitle: 'Что делать с планом и объёмом',
    art: 'missed',
  },
  {
    slug: 'prognoz-s-intervalom',
    no: 9,
    kicker: 'РАЗБОР',
    title: ['Прогноз времени'],
    subtitle: 'Интервал, точность и ограничения',
    art: 'forecast',
  },
  {
    slug: 'starty-b-i-c',
    no: 10,
    kicker: 'ТРЕНИРОВКИ',
    title: ['Старты B и C'],
    subtitle: 'Зачем они до главного старта',
    art: 'races',
  },
  {
    slug: 'dnevnik-posle-probezhki',
    no: 11,
    kicker: 'ПРАКТИКА',
    title: ['Дневник после', 'пробежки'],
    subtitle: 'Какие заметки помогают видеть динамику',
    art: 'diary',
  },
  {
    slug: 'chto-novogo-v-smithrun',
    no: 12,
    kicker: 'НОВОСТИ',
    title: ['Что нового', 'в СмитРан'],
    subtitle: 'Коротко о правках за последнее время',
    art: 'news',
  },
];

const TERM_COVERS = [
  {
    slug: 'tempovaya-trenirovka',
    kicker: 'ТЕРМИН',
    title: ['Темповая', 'тренировка'],
    subtitle: 'Ровная работа в уверенно тяжёлом темпе',
    art: 'steady',
  },
  {
    slug: 'intervalnaya-trenirovka',
    kicker: 'ТЕРМИН',
    title: ['Интервальная', 'тренировка'],
    subtitle: 'Отрезки с восстановлением между ними',
    art: 'intervals',
  },
  {
    slug: 'vosstanovitelnaya-trenirovka',
    kicker: 'ТЕРМИН',
    title: ['Восстановительная', 'тренировка'],
    subtitle: 'Лёгкий бег, который помогает восстановиться',
    art: 'recovery',
  },
  {
    slug: 'nedelnyy-obyom',
    kicker: 'ТЕРМИН',
    title: ['Недельный', 'объём'],
    subtitle: 'Сумма километров за неделю',
    art: 'volume',
  },
  {
    slug: 'lichnyy-rekord',
    kicker: 'ТЕРМИН',
    title: ['Личный рекорд', '(PB)'],
    subtitle: 'Лучший результат на дистанции',
    art: 'record',
  },
  {
    slug: 'begovoy-dnevnik',
    kicker: 'ТЕРМИН',
    title: ['Беговой', 'дневник'],
    subtitle: 'Короткие заметки после пробежки',
    art: 'book',
  },
  {
    slug: 'korrektirovka-plana',
    kicker: 'ТЕРМИН',
    title: ['Корректировка', 'плана'],
    subtitle: 'Пересборка плана под текущую форму',
    art: 'revise',
  },
  {
    slug: 'statusy-trenirovok-v-plane',
    kicker: 'ТЕРМИН',
    title: ['Статусы', 'тренировок'],
    subtitle: 'Выполнено, пропущено, отдых, перенесено',
    art: 'statuses',
  },
  {
    slug: 'pikovyy-obyom',
    kicker: 'ТЕРМИН',
    title: ['Пиковый', 'объём'],
    subtitle: 'Максимальный километраж перед тейпером',
    art: 'peak',
  },
  {
    slug: 'shkala-borga',
    kicker: 'ТЕРМИН',
    title: ['Шкала Борга'],
    subtitle: 'Оценка усилия по ощущениям',
    art: 'scale',
  },
  {
    slug: 'ctl',
    kicker: 'ТЕРМИН',
    title: ['CTL — форма'],
    subtitle: 'Долгосрочная нагрузка за 42 дня',
    art: 'smooth',
  },
  {
    slug: 'atl',
    kicker: 'ТЕРМИН',
    title: ['ATL — усталость'],
    subtitle: 'Острая нагрузка за последние 7 дней',
    art: 'spikes',
  },
  {
    slug: 'acwr',
    kicker: 'ТЕРМИН',
    title: ['ACWR'],
    subtitle: 'Отношение острой нагрузки к привычной',
    art: 'ratio',
  },
  {
    slug: 'ramp-rate',
    kicker: 'ТЕРМИН',
    title: ['Ramp rate'],
    subtitle: 'Прирост нагрузки за неделю',
    art: 'steps',
  },
  {
    slug: 'vdot',
    kicker: 'ТЕРМИН',
    title: ['VDOT'],
    subtitle: 'Эффективный VO2max и темпы',
    art: 'vdot',
  },
  {
    slug: 'marathon-shape',
    kicker: 'ТЕРМИН',
    title: ['Marathon Shape'],
    subtitle: 'Готовность к марафону и старту',
    art: 'rings',
  },
  {
    slug: 'trimp-hrss',
    kicker: 'ТЕРМИН',
    title: ['TRIMP / HRSS'],
    subtitle: 'Нагрузка на сердце по пульсу',
    art: 'heartbeat',
  },
  {
    slug: 'pace-load',
    kicker: 'ТЕРМИН',
    title: ['Pace load'],
    subtitle: 'Нагрузка по темпу относительно порога',
    art: 'pace',
  },
  {
    slug: 'efficiency-factor',
    kicker: 'ТЕРМИН',
    title: ['Efficiency Factor'],
    subtitle: 'Сколько скорости на один удар пульса',
    art: 'ef',
  },
  {
    slug: 'decoupling',
    kicker: 'ТЕРМИН',
    title: ['Decoupling'],
    subtitle: 'Кардиальный дрейф во второй половине',
    art: 'decoupling',
  },
];

// Остальные статьи и термины, которые уже были в энциклопедии до появления
// серийных обложек. Для них тоже генерируем широкие обложки, чтобы все карточки
// в «Знаниях» были в одном стиле.
const EXTRA_COVERS = [
  // Статьи
  {
    slug: 'intervals-icu-api-key',
    series: 'article',
    kicker: 'ИНСТРУКЦИЯ',
    title: ['Intervals.icu:', 'API-ключ и athlete id'],
    subtitle: 'Как подключить Intervals.icu к СмитРан',
    art: 'key',
  },
  {
    slug: 'pulsovye-zony-tanaka-karvonen',
    series: 'article',
    kicker: 'РАЗБОР',
    title: ['Пульсовые зоны', 'без 220 минус возраст'],
    subtitle: 'Танака, Карвонен и как построить зоны под себя',
    art: 'zones',
  },
  {
    slug: 'svoy-potolok-obema',
    series: 'article',
    kicker: 'ТРЕНИРОВКИ',
    title: ['Свой потолок', 'объёма'],
    subtitle: 'Как ограничить недельный километраж в плане',
    art: 'ceiling',
  },
  {
    slug: 'chto-delaet-ii',
    series: 'article',
    kicker: 'МЕТОДИКА',
    title: ['Что делает ИИ'],
    subtitle: 'Где помогает, что видит и чего не делает',
    art: 'ai',
  },
  {
    slug: 'puls-v-bege',
    series: 'article',
    kicker: 'РАЗБОР',
    title: ['Пульс в беге', 'без мифов'],
    subtitle: 'Что он показывает и где ошибаются стереотипы',
    art: 'pulse',
  },
  // Термины
  { slug: 'best-efforts', series: 'term', kicker: 'ТЕРМИН', title: ['Best efforts'], subtitle: 'Лучшие усилия на дистанциях', art: 'efforts' },
  { slug: 'durability', series: 'term', kicker: 'ТЕРМИН', title: ['Durability'], subtitle: 'Запас на длинной дистанции', art: 'endurance' },
  { slug: 'hrmax', series: 'term', kicker: 'ТЕРМИН', title: ['HRmax'], subtitle: 'Максимальный пульс и его оценка', art: 'hrmax' },
  { slug: 'hrv', series: 'term', kicker: 'ТЕРМИН', title: ['HRV'], subtitle: 'Вариабельность сердечного ритма', art: 'rr' },
  { slug: 'readiness', series: 'term', kicker: 'ТЕРМИН', title: ['Readiness'], subtitle: 'Чем отличается от оценки готовности', art: 'gauge' },
  { slug: 'rpe', series: 'term', kicker: 'ТЕРМИН', title: ['RPE'], subtitle: 'Воспринимаемая нагрузка 1–10', art: 'dial' },
  { slug: 'tsb', series: 'term', kicker: 'ТЕРМИН', title: ['TSB'], subtitle: 'Баланс нагрузки и восстановления', art: 'balance' },
  { slug: 'vo2max', series: 'term', kicker: 'ТЕРМИН', title: ['VO2max'], subtitle: 'Максимальное потребление кислорода', art: 'oxygen' },
  { slug: 'backtest', series: 'term', kicker: 'ТЕРМИН', title: ['Бэктест'], subtitle: 'Проверка прогноза на прошлом', art: 'backtest' },
  { slug: 'time-window', series: 'term', kicker: 'ТЕРМИН', title: ['Временное окно', 'формы (τ)'], subtitle: '35, 90 и 220 дней в оценке формы', art: 'windows' },
  { slug: 'hill-repeats', series: 'term', kicker: 'ТЕРМИН', title: ['Горки'], subtitle: 'Серия подъёмов с восстановлением', art: 'hills' },
  { slug: 'prediction-interval', series: 'term', kicker: 'ТЕРМИН', title: ['Интервал прогноза'], subtitle: 'Коридор вокруг расчётного времени', art: 'rangebar' },
  { slug: 'quality-session', series: 'term', kicker: 'ТЕРМИН', title: ['Качественная', 'тренировка'], subtitle: 'Интервалы, темп или фартлек', art: 'mix' },
  { slug: 'control-race', series: 'term', kicker: 'ТЕРМИН', title: ['Контрольный старт'], subtitle: 'Старт B как проверка формы', art: 'checkpoint' },
  { slug: 'critical-speed', series: 'term', kicker: 'ТЕРМИН', title: ['Критическая скорость', 'и D′'], subtitle: 'Скорость на длинной и запас D′', art: 'hyperbola' },
  { slug: 'karvonen', series: 'term', kicker: 'ТЕРМИН', title: ['Метод Карвонена'], subtitle: 'Зоны через резерв пульса', art: 'formula' },
  { slug: 'sleep-score', series: 'term', kicker: 'ТЕРМИН', title: ['Оценка сна'], subtitle: 'Число 0–100 за качество сна', art: 'sleep' },
  { slug: 'pravilo-80-20', series: 'term', kicker: 'ТЕРМИН', title: ['Правило 80/20'], subtitle: 'Большая часть объёма — легко', art: 'pie' },
  { slug: 'pre-registration', series: 'term', kicker: 'ТЕРМИН', title: ['Предрегистрация', 'прогноза'], subtitle: 'Прогноз фиксируется до старта', art: 'lock' },
  { slug: 'prior', series: 'term', kicker: 'ТЕРМИН', title: ['Приор'], subtitle: 'Априорные веса до появления данных', art: 'bell' },
  { slug: 'progression-run', series: 'term', kicker: 'ТЕРМИН', title: ['Прогрессивная', 'пробежка'], subtitle: 'Рост темпа от начала к концу', art: 'progression' },
  { slug: 'prompt', series: 'term', kicker: 'ТЕРМИН', title: ['Промпт'], subtitle: 'Текст запроса к ИИ', art: 'chat' },
  { slug: 'resting-hr', series: 'term', kicker: 'ТЕРМИН', title: ['Пульс покоя'], subtitle: 'Утренний пульс относительно своей базы', art: 'baseline' },
  { slug: 'deload', series: 'term', kicker: 'ТЕРМИН', title: ['Разгрузочная', 'неделя'], subtitle: 'Плановая неделя объёмом 72%', art: 'deload' },
  { slug: 'hr-reserve', series: 'term', kicker: 'ТЕРМИН', title: ['Резерв пульса', '(HRR)'], subtitle: 'Рабочий диапазон сердца', art: 'range' },
  { slug: 'power-law', series: 'term', kicker: 'ТЕРМИН', title: ['Степенная', 'зависимость'], subtitle: 'Время и дистанция: T = a × D^k', art: 'powerlaw' },
  { slug: 'taper', series: 'term', kicker: 'ТЕРМИН', title: ['Тейпер'], subtitle: 'Снижение объёма перед стартом', art: 'taper' },
  { slug: 'token', series: 'term', kicker: 'ТЕРМИН', title: ['Токен (ИИ)'], subtitle: 'Единица текста для языковой модели', art: 'tokens' },
  { slug: 'tanaka', series: 'term', kicker: 'ТЕРМИН', title: ['Формула Танаки'], subtitle: 'Максимальный пульс по возрасту', art: 'decline' },
  { slug: 'heuristic-forecast', series: 'term', kicker: 'ТЕРМИН', title: ['Эвристика', 'прогноза'], subtitle: 'Запасной расчёт без модели', art: 'regression' },
  { slug: 'anchor', series: 'term', kicker: 'ТЕРМИН', title: ['Якорь (anchor)'], subtitle: 'Опорное усилие на дистанции', art: 'anchor' },
];

function rightLabel(item) {
  if (item.series === 'term') return 'ЭНЦИКЛОПЕДИЯ';
  if (item.series === 'article') return 'СТАТЬЯ';
  return `${String(item.no).padStart(2, '0')} / ${String(COVERS.length).padStart(2, '0')}`;
}

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const stroke = (d, color = C.gold, width = 6, extra = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

const dot = (cx, cy, r, fill = C.gold, extra = '') =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;

const ln = (x1, y1, x2, y2, color = C.line, width = 3, extra = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;

const rc = (x, y, w, h, rx, fill, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;

const tick = (x, y1, y2, color = C.muted, width = 4) => ln(x, y1, x, y2, color, width);

/** Тематическая графика в области 400×230. */
function art(kind) {
  switch (kind) {
    case 'form':
      return `
        ${stroke('M8 212 H396', C.line, 3)}
        ${stroke('M8 212 V14', C.line, 3)}
        ${stroke('M20 195 C100 185 140 160 200 128 C260 96 305 78 388 44', C.gold, 8)}
        <line x1="8" y1="78" x2="396" y2="78" stroke="${C.muted}" stroke-width="3" stroke-dasharray="10 12"/>
        <circle cx="300" cy="80" r="16" fill="${C.bg}" stroke="${C.goldSoft}" stroke-width="8"/>
        ${dot(110, 184, 7, C.dim)}
        ${dot(200, 128, 7, C.dim)}
        ${dot(388, 44, 8, C.goldSoft)}`;
    case 'year':
      return `
        ${[42, 88, 150, 62, 110, 175, 138, 92, 196, 160, 120, 205]
          .map((h, i) => {
            const x = 14 + i * 32;
            const fill = i === 8 || i === 11 ? C.gold : i === 6 ? C.goldSoft : C.line;
            return `<rect x="${x}" y="${214 - h}" width="20" height="${h}" rx="5" fill="${fill}"/>`;
          })
          .join('')}
        ${stroke('M8 214 H396', C.line, 3)}
        ${stroke('M22 108 L106 90 L170 116 L234 72 L298 60 L378 36', C.gold, 6)}
        ${dot(378, 36, 8, C.goldSoft)}`;
    case 'plan':
      return `
        ${stroke('M8 130 H392', C.line, 10)}
        ${stroke('M8 130 H150', C.gold, 10)}
        ${stroke('M150 130 H255', C.goldSoft, 10)}
        ${stroke('M255 130 H330', C.muted, 10)}
        ${stroke('M330 130 H392', C.gold, 10)}
        ${[8, 150, 255, 330, 392].map((x) => dot(x, 130, 12, C.bg, `stroke="${C.gold}" stroke-width="5"`)).join('')}
        <rect x="46" y="42" width="72" height="58" rx="12" fill="${C.card}" stroke="${C.line}" stroke-width="3"/>
        <rect x="46" y="42" width="72" height="18" rx="6" fill="${C.gold}" opacity="0.85"/>
        <rect x="222" y="32" width="58" height="58" rx="12" fill="${C.card}" stroke="${C.gold}" stroke-width="4"/>
        ${stroke('M236 62 L248 74 L270 50', C.goldSoft, 5)}
        ${stroke('M356 160 L388 186 L356 212', C.gold, 6)}`;
    case 'readiness':
      return `
        <path d="M96 36 A64 64 0 1 0 146 144 A52 52 0 1 1 96 36 Z" fill="${C.gold}" opacity="0.9"/>
        ${stroke('M8 160 H70 L96 108 L128 194 L160 128 L188 158 H392', C.goldSoft, 7)}
        ${[270, 310, 350, 390].map((x, i) => `<line x1="${x}" y1="192" x2="${x}" y2="214" stroke="${i < 3 ? C.gold : C.line}" stroke-width="8" stroke-linecap="round"/>`).join('')}
        ${dot(330, 74, 8, C.gold)}`;
    case 'lactate':
      return `
        ${stroke('M12 212 H392', C.line, 3)}
        ${stroke('M12 212 V12', C.line, 3)}
        ${stroke('M20 198 C120 190 200 168 260 128 C310 94 352 48 386 20', C.gold, 8)}
        <line x1="260" y1="16" x2="260" y2="212" stroke="${C.muted}" stroke-width="3" stroke-dasharray="10 12"/>
        <line x1="12" y1="128" x2="392" y2="128" stroke="${C.muted}" stroke-width="3" stroke-dasharray="10 12"/>
        <circle cx="260" cy="128" r="14" fill="${C.bg}" stroke="${C.goldSoft}" stroke-width="7"/>
        <rect x="262" y="18" width="130" height="108" rx="14" fill="${C.gold}" opacity="0.08"/>`;
    case 'long':
      return `
        ${stroke('M14 206 C90 206 104 146 176 152 C248 158 260 92 330 96 C370 98 386 66 392 36', C.gold, 8)}
        ${stroke('M22 117 L84 52 L146 117 Z', C.line, 4)}
        ${stroke('M76 117 L128 74 L180 117 Z', C.line, 4)}
        ${dot(14, 206, 11, C.goldSoft)}
        ${dot(392, 36, 11, C.gold)}
        ${[95, 205, 305].map((x) => `<circle cx="${x}" cy="${x === 95 ? 164 : x === 205 ? 137 : 98}" r="6" fill="${C.muted}"/>`).join('')}`;
    case 'gap':
      return `
        <path d="M8 212 L78 128 L148 172 L230 84 L310 152 L392 104 L392 212 Z" fill="${C.line}" opacity="0.55"/>
        ${stroke('M8 170 L78 112 L148 146 L230 78 L310 122 L392 88', C.muted, 4, 'stroke-dasharray="10 12"')}
        ${stroke('M8 152 C84 152 126 106 202 112 C274 118 320 84 392 60', C.gold, 8)}
        ${dot(202, 112, 9, C.goldSoft)}`;
    case 'missed':
      return `
        ${Array.from({ length: 12 }, (_, i) => {
          const x = 22 + (i % 4) * 62;
          const y = 32 + Math.floor(i / 4) * 58;
          const missed = i === 5;
          return `<rect x="${x}" y="${y}" width="44" height="40" rx="9" fill="${missed ? C.gold + '26' : C.card}" stroke="${missed ? C.gold : C.line}" stroke-width="${missed ? 4 : 3}"/>`;
        }).join('')}
        ${stroke('M238 130 L266 154 L300 112', C.gold, 7)}
        ${stroke('M324 128 C350 92 378 80 392 78', C.goldSoft, 6)}
        ${stroke('M378 78 H394 V94', C.goldSoft, 6)}`;
    case 'forecast':
      return `
        ${stroke('M12 60 H392 M12 118 H392 M12 176 H392', C.line, 3, 'stroke-dasharray="6 12"')}
        <rect x="84" y="102" width="252" height="32" rx="16" fill="${C.gold}" opacity="0.22"/>
        ${stroke('M84 118 H336', C.gold, 8)}
        <line x1="84" y1="88" x2="84" y2="148" stroke="${C.goldSoft}" stroke-width="6" stroke-linecap="round"/>
        <line x1="336" y1="88" x2="336" y2="148" stroke="${C.goldSoft}" stroke-width="6" stroke-linecap="round"/>
        ${dot(210, 118, 14, C.gold)}
        ${stroke('M12 212 H392', C.line, 3)}`;
    case 'races':
      return `
        ${stroke('M14 212 H392', C.line, 3)}
        <path d="M40 212 L40 96" stroke="${C.muted}" stroke-width="4"/>
        <path d="M40 96 L92 112 L40 128 Z" fill="${C.muted}"/>
        <path d="M180 212 L180 54" stroke="${C.gold}" stroke-width="6"/>
        <path d="M180 54 L248 76 L180 98 Z" fill="${C.gold}"/>
        <path d="M326 212 L326 126" stroke="${C.muted}" stroke-width="4"/>
        <path d="M326 126 L378 142 L326 158 Z" fill="${C.muted}"/>
        ${stroke('M40 212 C120 180 160 134 204 106 C260 78 320 158 372 186', C.goldSoft, 4, 'stroke-dasharray="8 12"')}
        ${dot(180, 54, 9, C.goldSoft)}`;
    case 'diary':
      return `
        <rect x="28" y="24" width="250" height="186" rx="16" fill="${C.card}" stroke="${C.line}" stroke-width="3"/>
        ${[64, 104, 144, 184].map((y, i) => stroke(`M54 ${y} H${i === 3 ? 198 : 246}`, i === 0 ? C.goldSoft : C.dim, 5)).join('')}
        ${stroke('M314 184 L384 58 L398 74 L328 200 L302 206 Z', C.gold, 5)}
        ${stroke('M306 178 L334 194', C.goldSoft, 4)}
        ${stroke('M60 184 L76 198 L108 154', C.gold, 7)}`;
    case 'intervals':
      return `
        ${stroke('M8 196 H392', C.line, 3)}
        ${[34, 106, 178, 250, 322]
          .map(
            (x, i) =>
              `<rect x="${x}" y="${74 - (i % 2) * 10}" width="44" height="${118 + (i % 2) * 10}" rx="13" fill="${i === 2 ? C.goldSoft : C.gold}" opacity="${i === 2 ? 1 : 0.82}"/>`
          )
          .join('')}
        ${stroke('M12 210 H388', C.dim, 3, 'stroke-dasharray="6 10"')}`;
    case 'peak':
      return `
        ${stroke('M8 198 H392', C.line, 3)}
        ${stroke('M8 198 C90 194 140 160 200 112 C250 72 286 42 320 48 C356 54 372 112 394 156', C.gold, 8)}
        <line x1="320" y1="22" x2="320" y2="198" stroke="${C.muted}" stroke-width="3" stroke-dasharray="10 12"/>
        ${dot(320, 48, 11, C.goldSoft)}`;
    case 'scale':
      return `
        ${stroke('M10 210 H392', C.line, 3)}
        ${Array.from({ length: 10 }, (_, i) => {
          const h = 18 + i * 17;
          const x = 14 + i * 38;
          const fill = i === 6 || i === 7 ? C.gold : i === 9 ? C.goldSoft : C.line;
          return `<rect x="${x}" y="${210 - h}" width="24" height="${h}" rx="6" fill="${fill}"/>`;
        }).join('')}`;
    case 'steady':
      return `
        ${ln(8, 196, 392, 196, C.line, 3)}
        ${ln(8, 126, 392, 126, C.muted, 3, 'stroke-dasharray="10 12"')}
        ${stroke('M14 164 H386', C.gold, 8)}
        ${dot(14, 164, 9, C.goldSoft)}
        ${dot(386, 164, 9, C.goldSoft)}
        ${tick(140, 180, 192, C.gold, 4)}${tick(260, 180, 192, C.gold, 4)}`;
    case 'recovery':
      return `
        ${stroke('M10 136 C55 110 95 162 140 136 C185 110 225 162 270 136 C315 110 350 148 390 134', C.muted, 4)}
        ${stroke('M10 164 C55 148 95 180 140 164 C185 148 225 180 270 164 C315 148 350 170 390 164', C.gold, 7)}
        ${dot(326, 70, 10, C.goldSoft)}
        ${dot(352, 88, 5, C.muted)}`;
    case 'volume':
      return `
        ${ln(8, 212, 392, 212, C.line, 3)}
        ${[72, 112, 56, 132, 86, 164, 62]
          .map((h, i) => rc(22 + i * 49, 210 - h, 34, h, 8, i === 5 ? C.gold : i === 3 ? C.goldSoft : C.line))
          .join('')}
        ${dot(293, 28, 7, C.goldSoft)}`;
    case 'record':
      return `
        <circle cx="200" cy="116" r="86" fill="none" stroke="${C.line}" stroke-width="4"/>
        <circle cx="200" cy="116" r="62" fill="none" stroke="${C.gold}" stroke-width="6"/>
        ${stroke('M170 120 L192 142 L234 92', C.goldSoft, 9)}`;
    case 'book':
      return `
        ${rc(28, 34, 176, 166, 14, C.card, `stroke="${C.line}" stroke-width="3"`)}
        ${rc(204, 34, 168, 166, 14, C.card, `stroke="${C.line}" stroke-width="3"`)}
        ${ln(204, 42, 204, 192, C.goldSoft, 4)}
        ${[74, 108, 142].map((y) => stroke(`M56 ${y} H174`, C.dim, 5)).join('')}
        ${[74, 108, 142].map((y) => stroke(`M230 ${y} H346`, C.dim, 5)).join('')}
        ${stroke('M262 34 V98', C.gold, 5)}`;
    case 'revise':
      return `
        ${ln(14, 150, 386, 150, C.line, 5)}
        ${[50, 150, 250, 350].map((x) => dot(x, 150, 11, C.gold, `stroke="${C.bg}" stroke-width="5"`)).join('')}
        ${stroke('M150 122 C200 54 300 54 336 118', C.goldSoft, 5)}
        ${stroke('M322 112 L338 122 L342 102', C.goldSoft, 5)}`;
    case 'statuses':
      return `
        ${rc(42, 32, 142, 72, 16, C.card, `stroke="${C.line}" stroke-width="3"`)}
        ${stroke('M88 68 L104 84 L130 54', C.goldSoft, 6)}
        ${rc(216, 32, 142, 72, 16, C.card, `stroke="${C.line}" stroke-width="3"`)}
        ${stroke('M268 50 L306 86 M306 50 L268 86', C.muted, 6)}
        ${rc(42, 126, 142, 72, 16, C.card, `stroke="${C.line}" stroke-width="3"`)}
        <path d="M112 144 A18 18 0 1 0 122 178 A14 14 0 1 1 112 144 Z" fill="${C.muted}"/>
        ${rc(216, 126, 142, 72, 16, C.card, `stroke="${C.line}" stroke-width="3"`)}
        ${stroke('M264 162 H312 M298 148 L314 162 L298 176', C.gold, 6)}`;
    case 'smooth':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${ln(12, 196, 12, 28, C.line, 3)}
        ${stroke('M12 190 C120 186 220 150 300 94 C342 64 366 48 386 40', C.gold, 8)}
        ${ln(12, 88, 388, 88, C.muted, 3, 'stroke-dasharray="10 12"')}
        ${dot(300, 94, 9, C.goldSoft)}`;
    case 'spikes':
      return `
        ${ln(8, 196, 392, 196, C.line, 3)}
        ${stroke('M12 196 L40 196 L52 84 L64 196 L110 196 L122 58 L134 196 L182 196 L194 100 L206 196 L264 196 L276 140 L288 196 L386 196', C.gold, 6)}
        ${dot(122, 58, 8, C.goldSoft)}`;
    case 'ratio':
      return `
        ${rc(20, 104, 110, 32, 16, C.line)}
        ${rc(130, 96, 150, 48, 24, C.gold, 'opacity="0.28"')}
        ${stroke('M130 120 H280', C.gold, 6)}
        ${rc(280, 104, 94, 32, 16, C.line)}
        ${ln(24, 172, 376, 172, C.line, 3)}
        ${dot(210, 120, 12, C.goldSoft, `stroke="${C.bg}" stroke-width="5"`)}`;
    case 'steps':
      return `
        ${stroke('M18 198 H82 V152 H146 V112 H210 V74 H274 V44 H344', C.gold, 7)}
        ${stroke('M330 66 L384 28 M356 26 H386 V56', C.goldSoft, 5)}
        ${ln(12, 204, 392, 204, C.line, 3)}`;
    case 'vdot':
      return `
        ${ln(30, 42, 30, 204, C.line, 3)}
        ${[328, 278, 228, 178, 128]
          .map((w, i) => rc(48, 40 + i * 34, w, 18, 9, i % 2 === 0 ? C.gold : C.goldSoft, `opacity="${1 - i * 0.1}"`))
          .join('')}`;
    case 'rings':
      return `
        <g transform="rotate(-90 200 116)">
          <circle cx="200" cy="116" r="64" fill="none" stroke="${C.gold}" stroke-width="16" pathLength="100" stroke-dasharray="29 71" stroke-dashoffset="0"/>
          <circle cx="200" cy="116" r="64" fill="none" stroke="${C.goldSoft}" stroke-width="16" pathLength="100" stroke-dasharray="24 76" stroke-dashoffset="-31"/>
          <circle cx="200" cy="116" r="64" fill="none" stroke="${C.gold}" stroke-width="16" opacity="0.65" pathLength="100" stroke-dasharray="14 86" stroke-dashoffset="-57"/>
          <circle cx="200" cy="116" r="64" fill="none" stroke="${C.muted}" stroke-width="16" pathLength="100" stroke-dasharray="14 86" stroke-dashoffset="-73"/>
          <circle cx="200" cy="116" r="64" fill="none" stroke="${C.dim}" stroke-width="16" pathLength="100" stroke-dasharray="14 86" stroke-dashoffset="-89"/>
        </g>
        ${dot(200, 116, 12, C.goldSoft)}`;
    case 'heartbeat':
      return `
        <path d="M8 196 H70 L94 150 L120 208 L154 96 L184 170 L214 136 L244 196 H392 V196 H8 Z" fill="${C.gold}" opacity="0.12"/>
        ${stroke('M8 196 H70 L94 150 L120 208 L154 96 L184 170 L214 136 L244 196 H392', C.gold, 6)}`;
    case 'pulse':
      return `
        ${ln(12, 58, 388, 58, C.line, 3, 'stroke-dasharray="5 12"')}
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${stroke('M12 148 H66 L92 112 L118 180 L146 82 L172 152 L198 132 L224 148 H388', C.gold, 7)}
        ${stroke('M236 100 H384', C.muted, 4, 'stroke-dasharray="10 12"')}
        ${dot(146, 82, 9, C.goldSoft)}`;
    case 'pace':
      return `
        ${ln(12, 70, 388, 70, C.line, 3)}
        ${ln(12, 116, 388, 116, C.line, 3)}
        ${ln(12, 162, 388, 162, C.line, 3)}
        ${stroke('M60 116 H240', C.gold, 8)}
        ${stroke('M260 116 H350', C.muted, 8)}
        ${ln(240, 44, 240, 190, C.goldSoft, 4, 'stroke-dasharray="8 10"')}
        ${dot(240, 116, 10, C.goldSoft)}`;
    case 'ef':
      return `
        <path d="M200 194 C138 150 72 110 72 66 C72 36 102 24 128 34 C154 44 184 72 200 98 C216 72 246 44 272 34 C298 24 328 36 328 66 C328 110 262 150 200 194 Z" fill="none" stroke="${C.gold}" stroke-width="7" stroke-linejoin="round"/>
        ${stroke('M140 132 L246 88', C.goldSoft, 6)}
        ${stroke('M218 84 L250 86 L238 116', C.goldSoft, 6)}`;
    case 'decoupling':
      return `
        ${ln(200, 26, 200, 204, C.dim, 3, 'stroke-dasharray="8 10"')}
        ${stroke('M16 176 L200 124', C.gold, 7)}
        ${stroke('M200 124 L384 66', C.gold, 7)}
        ${stroke('M200 124 L384 172', C.muted, 5, 'stroke-dasharray="10 10"')}
        ${dot(16, 176, 8, C.goldSoft)}
        ${dot(200, 124, 10, C.goldSoft)}
        ${dot(384, 66, 8, C.gold)}
        ${dot(384, 172, 8, C.muted)}`;
    case 'key':
      return `
        <circle cx="120" cy="116" r="44" fill="none" stroke="${C.gold}" stroke-width="10"/>
        ${dot(120, 116, 14, C.goldSoft)}
        ${ln(164, 116, 356, 116, C.gold, 10)}
        ${ln(280, 116, 280, 160, C.gold, 8)}
        ${ln(320, 116, 320, 154, C.gold, 8)}`;
    case 'zones':
      return `
        ${[0, 1, 2, 3, 4]
          .map((i) => rc(24, 46 + i * 32, 352, 22, 8, i < 2 ? C.line : i < 4 ? C.gold : C.goldSoft, `opacity="${0.38 + i * 0.15}"`))
          .join('')}
        ${dot(362, 186, 7, C.goldSoft)}`;
    case 'ceiling':
      return `
        ${ln(12, 198, 388, 198, C.line, 3)}
        ${stroke('M14 192 C100 184 170 150 230 100 C272 66 306 62 350 62 H388', C.gold, 8)}
        ${ln(12, 62, 388, 62, C.muted, 3, 'stroke-dasharray="10 12"')}
        ${dot(350, 62, 10, C.goldSoft)}`;
    case 'ai':
      return `
        ${ln(90, 70, 200, 112, C.muted, 4)}
        ${ln(300, 56, 200, 112, C.muted, 4)}
        ${ln(130, 170, 200, 112, C.muted, 4)}
        ${ln(310, 164, 200, 112, C.muted, 4)}
        ${dot(90, 70, 13, C.goldSoft)}${dot(300, 56, 13, C.goldSoft)}
        ${dot(130, 170, 13, C.goldSoft)}${dot(310, 164, 13, C.goldSoft)}
        <circle cx="200" cy="112" r="26" fill="${C.gold}" opacity="0.92"/>
        ${dot(200, 112, 8, C.bg)}`;
    case 'efforts':
      return `
        ${ln(12, 198, 392, 198, C.line, 3)}
        ${stroke('M40 180 L122 164 L210 136 L300 106 L376 84', C.gold, 7)}
        ${[40, 122, 210, 300, 376].map((x, i) => dot(x, [180, 164, 136, 106, 84][i], 9, i === 4 ? C.goldSoft : C.gold)).join('')}`;
    case 'endurance':
      return `
        ${stroke('M12 138 C110 130 170 156 250 134 C310 118 350 128 388 116', C.gold, 7)}
        ${stroke('M12 162 C110 156 170 178 250 158 C310 144 350 152 388 142', C.muted, 4, 'stroke-dasharray="10 10"')}
        ${[60, 150, 240, 330].map((x, i) => dot(x, [138, 148, 133, 125][i], 6, i === 3 ? C.goldSoft : C.muted)).join('')}`;
    case 'hrmax':
      return `
        <path d="M200 196 C140 152 78 112 78 70 C78 42 106 30 132 40 C158 50 186 76 200 100 C214 76 242 50 268 40 C294 30 322 42 322 70 C322 112 260 152 200 196 Z" fill="none" stroke="${C.gold}" stroke-width="6" stroke-linejoin="round"/>
        ${ln(20, 48, 380, 48, C.muted, 3, 'stroke-dasharray="10 12"')}
        ${dot(200, 100, 9, C.goldSoft)}`;
    case 'rr':
      return `
        ${ln(12, 158, 388, 158, C.line, 2)}
        ${[[30, 58], [54, 34], [86, 74], [104, 42], [142, 66], [170, 38], [190, 80], [226, 46], [262, 62], [282, 36], [318, 72], [350, 44], [376, 58]]
          .map(([x, h]) => ln(x, 158 - h / 2, x, 158 + h / 2, C.gold, 5))
          .join('')}
        ${[42, 120, 210, 300, 364].map((x) => dot(x, 186, 5, C.muted)).join('')}`;
    case 'gauge':
      return `
        <circle cx="200" cy="116" r="68" fill="none" stroke="${C.line}" stroke-width="16"/>
        <circle cx="200" cy="116" r="68" fill="none" stroke="${C.gold}" stroke-width="16" pathLength="100" stroke-dasharray="76 24" transform="rotate(-90 200 116)" stroke-linecap="round"/>
        ${dot(200, 116, 13, C.goldSoft)}`;
    case 'dial': {
      const ticks = Array.from({ length: 7 }, (_, i) => {
        const a = Math.PI - (i * Math.PI) / 6;
        return ln(
          Math.round(200 + Math.cos(a) * 148),
          Math.round(168 - Math.sin(a) * 148),
          Math.round(200 + Math.cos(a) * 126),
          Math.round(168 - Math.sin(a) * 126),
          i >= 4 ? C.gold : C.muted,
          4
        );
      }).join('');
      return `
        <path d="M52 168 A148 148 0 0 1 348 168" fill="none" stroke="${C.line}" stroke-width="10" stroke-linecap="round"/>
        ${ticks}
        ${stroke('M200 168 L272 84', C.gold, 7)}
        ${dot(200, 168, 13, C.goldSoft)}`;
    }
    case 'balance':
      return `
        ${ln(200, 44, 200, 198, C.gold, 6)}
        ${ln(104, 66, 296, 58, C.gold, 7)}
        ${ln(104, 66, 64, 138, C.muted, 4)}${ln(104, 66, 144, 138, C.muted, 4)}
        ${ln(296, 58, 256, 132, C.muted, 4)}${ln(296, 58, 336, 132, C.muted, 4)}
        <path d="M54 138 Q104 168 154 138 Z" fill="none" stroke="${C.goldSoft}" stroke-width="5"/>
        <path d="M246 132 Q296 162 346 132 Z" fill="none" stroke="${C.goldSoft}" stroke-width="5"/>
        ${ln(156, 198, 244, 198, C.gold, 6)}`;
    case 'oxygen':
      return `
        ${stroke('M12 176 C100 166 160 184 240 168 C300 156 340 164 388 150', C.gold, 6)}
        ${[[112, 92, 15, 10], [220, 70, 16, 11], [312, 112, 14, 9]]
          .map(([x, y, r1, r2]) => `<circle cx="${x}" cy="${y}" r="${r1}" fill="none" stroke="${C.goldSoft}" stroke-width="5"/><circle cx="${x + r1 + r2 + 6}" cy="${y + 8}" r="${r2}" fill="${C.gold}" opacity="0.85"/>`)
          .join('')}`;
    case 'backtest':
      return `
        ${ln(12, 190, 388, 190, C.line, 3)}
        ${ln(180, 34, 180, 190, C.muted, 3, 'stroke-dasharray="8 10"')}
        ${stroke('M24 154 L60 148 L96 128 L132 132 L168 108', C.gold, 6)}
        ${stroke('M168 108 L210 96 L252 112 L300 74 L352 86', C.muted, 5, 'stroke-dasharray="10 10"')}
        ${[24, 60, 96, 132, 168].map((x, i) => dot(x, [154, 148, 128, 132, 108][i], 7, C.goldSoft)).join('')}
        ${[210, 252, 300, 352].map((x, i) => dot(x, [96, 112, 74, 86][i], 7, C.muted)).join('')}`;
    case 'windows':
      return `
        <g transform="rotate(-90 160 116)">
          <circle cx="160" cy="116" r="98" fill="none" stroke="${C.muted}" stroke-width="8" pathLength="100" stroke-dasharray="34 66"/>
          <circle cx="160" cy="116" r="72" fill="none" stroke="${C.gold}" stroke-width="8" pathLength="100" stroke-dasharray="52 48"/>
          <circle cx="160" cy="116" r="46" fill="none" stroke="${C.goldSoft}" stroke-width="8" pathLength="100" stroke-dasharray="72 28"/>
        </g>
        ${dot(160, 116, 12, C.goldSoft)}`;
    case 'hills':
      return `
        ${stroke('M14 196 L130 84 L196 196', C.gold, 7)}
        ${stroke('M196 196 L262 84 L328 196', C.gold, 7)}
        ${stroke('M328 196 L360 146 L388 196', C.muted, 5)}
        ${stroke('M148 52 C190 34 226 34 270 52', C.goldSoft, 4, 'stroke-dasharray="8 10"')}
        ${dot(130, 84, 9, C.goldSoft)}${dot(262, 84, 9, C.goldSoft)}`;
    case 'rangebar':
      return `
        ${stroke('M64 156 C64 96 80 74 200 74 C320 74 336 96 336 156', C.muted, 4, 'stroke-dasharray="10 10"')}
        ${ln(64, 156, 336, 156, C.gold, 7)}
        ${ln(60, 140, 60, 170, C.goldSoft, 6)}
        ${ln(340, 140, 340, 170, C.goldSoft, 6)}
        ${dot(200, 156, 11, C.goldSoft)}`;
    case 'mix':
      return `
        ${ln(8, 196, 392, 196, C.line, 3)}
        ${[92, 58, 116, 70, 100, 54]
          .map((h, i) => rc(34 + i * 52, 196 - h, 34, h, 10, i % 2 ? C.goldSoft : C.gold))
          .join('')}
        ${stroke('M18 150 H382', C.muted, 3, 'stroke-dasharray="8 12"')}`;
    case 'checkpoint':
      return `
        ${ln(140, 44, 140, 200, C.gold, 7)}
        ${stroke('M140 52 L246 76 L140 102 Z', C.gold, 5)}
        ${stroke('M200 166 L226 190 L280 132', C.goldSoft, 8)}`;
    case 'hyperbola':
      return `
        ${ln(16, 198, 392, 198, C.line, 3)}
        ${ln(16, 198, 16, 22, C.line, 3)}
        ${ln(16, 110, 392, 110, C.muted, 3, 'stroke-dasharray="10 12"')}
        ${stroke('M40 52 C110 98 160 106 220 110 C290 114 340 112 386 112', C.gold, 8)}
        ${dot(200, 110, 9, C.goldSoft)}`;
    case 'formula':
      return `
        ${ln(40, 116, 360, 116, C.line, 12)}
        ${ln(40, 116, 190, 116, C.muted, 12)}
        ${ln(190, 116, 360, 116, C.gold, 12)}
        ${ln(190, 84, 190, 148, C.goldSoft, 6)}
        ${dot(40, 116, 11, C.muted)}${dot(360, 116, 11, C.goldSoft)}
        ${tick(120, 58, 74, C.dim, 4)}${tick(280, 58, 74, C.dim, 4)}`;
    case 'sleep':
      return `
        <path d="M120 54 A58 58 0 1 0 178 150 A44 44 0 1 1 120 54 Z" fill="${C.gold}" opacity="0.9"/>
        ${dot(310, 80, 7, C.goldSoft)}${dot(350, 120, 5, C.goldSoft)}${dot(300, 160, 4, C.muted)}`;
    case 'baseline':
      return `
        ${ln(12, 162, 388, 162, C.line, 3)}
        ${stroke('M12 160 C80 158 110 150 160 150 C210 150 230 162 300 160 C340 159 360 156 388 156', C.gold, 7)}
        ${dot(70, 86, 22, C.goldSoft)}
        ${ln(70, 50, 70, 62, C.gold, 4)}${ln(38, 86, 50, 86, C.gold, 4)}${ln(90, 86, 102, 86, C.gold, 4)}`;
    case 'pie':
      return `
        <g transform="rotate(-90 200 116)">
          <circle cx="200" cy="116" r="68" fill="none" stroke="${C.line}" stroke-width="26"/>
          <circle cx="200" cy="116" r="68" fill="none" stroke="${C.gold}" stroke-width="26" pathLength="100" stroke-dasharray="78 22"/>
          <circle cx="200" cy="116" r="68" fill="none" stroke="${C.goldSoft}" stroke-width="26" pathLength="100" stroke-dasharray="18 82" stroke-dashoffset="-81"/>
        </g>
        ${dot(200, 116, 10, C.goldSoft)}`;
    case 'lock':
      return `
        ${rc(110, 112, 180, 110, 20, C.card, `stroke="${C.gold}" stroke-width="7"`)}
        <path d="M148 112 V82 C148 42 252 42 252 82 V112" fill="none" stroke="${C.gold}" stroke-width="9" stroke-linecap="round"/>
        ${dot(200, 158, 14, C.goldSoft)}
        ${ln(200, 158, 200, 186, C.goldSoft, 7)}`;
    case 'bell':
      return `
        <path d="M20 196 C90 196 110 60 200 60 C290 60 310 196 380 196 Z" fill="${C.gold}" opacity="0.12"/>
        ${stroke('M20 196 C90 196 110 60 200 60 C290 60 310 196 380 196', C.gold, 7)}
        ${ln(200, 60, 200, 190, C.muted, 3, 'stroke-dasharray="8 10"')}
        ${dot(200, 60, 9, C.goldSoft)}`;
    case 'progression':
      return `
        ${ln(12, 196, 388, 196, C.line, 3)}
        ${stroke('M18 184 L140 150 L250 108 L384 44', C.gold, 7)}
        ${[18, 140, 250, 384].map((x, i) => dot(x, [184, 150, 108, 44][i], 8, i === 3 ? C.goldSoft : C.gold)).join('')}`;
    case 'chat':
      return `
        <path d="M46 50 H354 A20 20 0 0 1 374 70 V160 A20 20 0 0 1 354 180 H190 L140 220 V180 H46 A20 20 0 0 1 26 160 V70 A20 20 0 0 1 46 50 Z" fill="${C.card}" stroke="${C.gold}" stroke-width="6" stroke-linejoin="round"/>
        ${[86, 118, 150].map((y, i) => stroke(`M70 ${y} H${i === 2 ? 240 : 320}`, i === 0 ? C.goldSoft : C.dim, 6)).join('')}`;
    case 'tokens':
      return `
        ${Array.from({ length: 12 }, (_, i) => {
          const x = 54 + (i % 4) * 78;
          const y = 46 + Math.floor(i / 4) * 58;
          return rc(x, y, 56, 40, 12, i === 5 ? C.gold : i === 8 ? C.goldSoft : C.line);
        }).join('')}`;
    case 'decline':
      return `
        ${ln(16, 198, 392, 198, C.line, 3)}
        ${ln(16, 198, 16, 22, C.line, 3)}
        ${stroke('M30 58 C120 72 250 114 380 168', C.gold, 8)}
        ${[70, 130, 190, 250, 310, 370].map((x, i) => dot(x, [68, 80, 98, 118, 140, 164][i], 6, C.muted)).join('')}`;
    case 'powerlaw':
      return `
        ${ln(16, 198, 392, 198, C.line, 3)}
        ${ln(16, 198, 16, 22, C.line, 3)}
        ${stroke('M20 190 C100 186 190 160 260 118 C310 88 350 52 384 26', C.gold, 8)}
        ${ln(60, 190, 340, 70, C.muted, 3, 'stroke-dasharray="8 10"')}
        ${dot(260, 118, 9, C.goldSoft)}`;
    case 'range':
      return `
        ${ln(118, 44, 118, 196, C.muted, 4)}
        ${ln(282, 44, 282, 196, C.muted, 4)}
        ${stroke('M118 196 H282', C.line, 8)}
        ${stroke('M118 44 H282', C.gold, 7)}
        ${dot(118, 196, 11, C.muted)}${dot(282, 44, 11, C.goldSoft)}
        ${ln(150, 130, 250, 130, C.goldSoft, 4, 'stroke-dasharray="6 8"')}`;
    case 'taper':
      return `
        ${ln(8, 196, 392, 196, C.line, 3)}
        ${[150, 118, 86, 56].map((h, i) => rc(40 + i * 68, 196 - h, 44, h, 10, i === 3 ? C.goldSoft : C.gold)).join('')}
        ${ln(330, 50, 330, 196, C.goldSoft, 5)}
        ${stroke('M330 58 L376 70 L330 82 Z', C.goldSoft, 4)}`;
    case 'deload':
      return `
        ${ln(8, 196, 392, 196, C.line, 3)}
        ${[120, 140, 155, 92, 135, 158, 172, 196]
          .map((h, i) => rc(22 + i * 46, 196 - h, 30, h, 7, i === 3 ? C.goldSoft : C.line))
          .join('')}
        ${dot(161, 76, 7, C.goldSoft)}`;
    case 'regression':
      return `
        ${ln(16, 198, 392, 198, C.line, 3)}
        ${ln(16, 198, 16, 22, C.line, 3)}
        ${stroke('M34 178 L376 62', C.gold, 7)}
        ${[[60, 150], [110, 166], [150, 120], [210, 132], [250, 96], [300, 108], [340, 68], [365, 84]]
          .map(([x, y]) => dot(x, y, 7, C.goldSoft))
          .join('')}`;
    case 'anchor':
      return `
        ${stroke('M12 190 C110 180 180 150 230 100 C280 60 330 54 388 42', C.gold, 7)}
        <circle cx="230" cy="100" r="24" fill="none" stroke="${C.goldSoft}" stroke-width="6"/>
        ${ln(230, 60, 230, 140, C.muted, 3)}
        ${ln(190, 100, 270, 100, C.muted, 3)}
        ${dot(230, 100, 7, C.goldSoft)}`;
    case 'news':
    default:
      return `
        <rect x="20" y="22" width="104" height="104" rx="22" fill="${C.gold}" opacity="0.16" stroke="${C.gold}" stroke-width="4"/>
        ${stroke('M72 46 V102 M44 74 H100', C.gold, 8)}
        ${[150, 184, 214].map((y, i) => stroke(`M156 ${y} H${i === 1 ? 292 : 344}`, i === 0 ? C.goldSoft : C.muted, 8)).join('')}
        ${[150, 184, 214].map((y, i) => dot(134, y, 7, i === 0 ? C.gold : C.dim)).join('')}
        ${stroke('M352 132 L363 158 L390 168 L363 178 L352 204 L341 178 L314 168 L341 158 Z', C.gold, 5)}`;
  }
}

function defs() {
  return `<defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${C.bgTop}"/>
      <stop offset="0.55" stop-color="${C.bg}"/>
      <stop offset="1" stop-color="${C.bgDeep}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${C.gold}" stop-opacity="${C.glowStrong}"/>
      <stop offset="0.55" stop-color="${C.gold}" stop-opacity="${C.glowSoft}"/>
      <stop offset="1" stop-color="${C.gold}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${C.blue}" stop-opacity="${C.glowBlue}"/>
      <stop offset="1" stop-color="${C.blue}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rule" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.gold}" stop-opacity="0.75"/>
      <stop offset="0.5" stop-color="${C.gold}" stop-opacity="0.18"/>
      <stop offset="1" stop-color="${C.gold}" stop-opacity="0"/>
    </linearGradient>
  </defs>`;
}

function titleBlock(item, { x, firstY, lineHeight, fontSize }) {
  return item.title
    .map(
      (line, i) =>
        `<text x="${x}" y="${firstY + i * lineHeight}" fill="${C.text}" font-family="'Roboto Condensed', 'Roboto', 'DejaVu Sans', sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="-0.5">${esc(line)}</text>`
    )
    .join('');
}

/** Горизонтальная обложка 1200×630: для статьи на сайте и og:image. */
function wideSvg(item, logoDataUri) {
  const W = 1200;
  const H = 630;
  const oneLine = item.title.length === 1;
  const firstY = oneLine ? 270 : 238;
  const subtitleY = firstY + (item.title.length - 1) * 78 + 70;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${defs()}
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="1010" cy="90" r="420" fill="url(#glow)"/>
  <circle cx="70" cy="620" r="300" fill="url(#glow2)"/>
  <circle cx="930" cy="430" r="270" fill="none" stroke="${C.gold}" stroke-opacity="0.09" stroke-width="2"/>
  <circle cx="930" cy="430" r="200" fill="none" stroke="${C.gold}" stroke-opacity="0.07" stroke-width="2"/>

  <image href="${logoDataUri}" x="60" y="40" width="42" height="47"/>
  <text x="116" y="75" fill="${C.text}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="27" font-weight="700">СмитРан</text>
  <text x="1140" y="66" text-anchor="end" fill="${C.goldSoft}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="19" font-weight="700" letter-spacing="3.5">${esc(item.kicker)}</text>
  <text x="1140" y="94" text-anchor="end" fill="${C.dim}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="18" letter-spacing="1.5">${rightLabel(item)}</text>

  <rect x="60" y="150" width="52" height="5" rx="2.5" fill="${C.gold}"/>

  ${titleBlock(item, { x: 60, firstY, lineHeight: 78, fontSize: 68 })}
  <text x="60" y="${subtitleY}" fill="${C.text}" fill-opacity="0.82" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="25" font-weight="400">${esc(item.subtitle)}</text>

  <g transform="translate(748 310)">
    ${art(item.art)}
  </g>

  <rect x="60" y="565" width="1080" height="2" fill="url(#rule)"/>
  <text x="60" y="606" fill="${C.muted}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="21">СмитРан · ранний доступ</text>
  <text x="1140" y="606" text-anchor="end" fill="${C.goldSoft}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="21" font-weight="600">smthrun.ru</text>
</svg>`;
}

/** Вертикальная обложка 1080×1350 (4:5): для постов в Telegram / MAX / VK. */
function tallSvg(item, logoDataUri) {
  const W = 1080;
  const H = 1350;
  const oneLine = item.title.length === 1;
  const firstY = oneLine ? 410 : 390;
  const subtitleY = firstY + (item.title.length - 1) * 98 + 90;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${defs()}
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="940" cy="170" r="540" fill="url(#glow)"/>
  <circle cx="70" cy="1280" r="420" fill="url(#glow2)"/>
  <circle cx="780" cy="920" r="330" fill="none" stroke="${C.gold}" stroke-opacity="0.09" stroke-width="2"/>
  <circle cx="780" cy="920" r="245" fill="none" stroke="${C.gold}" stroke-opacity="0.07" stroke-width="2"/>

  <image href="${logoDataUri}" x="70" y="54" width="54" height="61"/>
  <text x="140" y="99" fill="${C.text}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="36" font-weight="700">СмитРан</text>
  <text x="1010" y="88" text-anchor="end" fill="${C.goldSoft}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="24" font-weight="700" letter-spacing="4">${esc(item.kicker)}</text>
  <text x="1010" y="120" text-anchor="end" fill="${C.dim}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="22" letter-spacing="2">${rightLabel(item)}</text>

  <rect x="72" y="240" width="58" height="6" rx="3" fill="${C.gold}"/>

  ${titleBlock(item, { x: 72, firstY, lineHeight: 98, fontSize: 86 })}
  <text x="72" y="${subtitleY}" fill="${C.text}" fill-opacity="0.82" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="32" font-weight="400">${esc(item.subtitle)}</text>

  <g transform="translate(566 810) scale(1.06)">
    ${art(item.art)}
  </g>

  <rect x="72" y="1198" width="936" height="2" fill="url(#rule)"/>
  <text x="72" y="1250" fill="${C.muted}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="25">СмитРан · ранний доступ</text>
  <text x="1008" y="1250" text-anchor="end" fill="${C.goldSoft}" font-family="'Roboto', 'DejaVu Sans', sans-serif" font-size="25" font-weight="600">smthrun.ru</text>
</svg>`;
}

async function findChrome() {
  for (const bin of ['google-chrome', 'chromium', 'chromium-browser']) {
    try {
      await new Promise((resolve, reject) => {
        execFile('which', [bin], (err) => (err ? reject(err) : resolve(true)));
      });
      return bin;
    } catch {
      // пробуем следующий
    }
  }
  throw new Error('Chrome не найден');
}

async function renderPng(svg, outFile, chrome, width, height, bgColor) {
  const tmp = await mkdtemp(path.join(tmpdir(), 'sr-cover-'));
  const htmlPath = path.join(tmp, 'cover.html');
  const pngPath = path.join(tmp, 'cover.png');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:${bgColor};}svg{display:block}</style></head><body>${svg}</body></html>`;
  await writeFile(htmlPath, html);
  try {
    await new Promise((resolve, reject) => {
      execFile(
        chrome,
        [
          '--headless=new',
          '--disable-gpu',
          '--no-sandbox',
          '--hide-scrollbars',
          '--force-device-scale-factor=1',
          `--window-size=${width},${height}`,
          '--virtual-time-budget=1500',
          `--screenshot=${pngPath}`,
          `file://${htmlPath}`,
        ],
        { timeout: 45_000 },
        (err) => (err ? reject(err) : resolve(true))
      );
    });
    await writeFile(outFile, await readFile(pngPath));
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  await mkdir(path.join(OUT_DIR, 'light'), { recursive: true });
  const chrome = await findChrome();
  const logo = await readFile(LOGO_PATH, 'utf8');
  const logoDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logo)}`;
  const args = process.argv.slice(2);
  const themeArgs = args.filter((arg) => arg.startsWith('--'));
  const themes = themeArgs.length > 0
    ? themeArgs
        .map((arg) => arg.replace(/^--/, ''))
        .filter((theme) => theme in PALETTES)
    : ['dark', 'light'];
  if (themes.length === 0) {
    throw new Error('Неизвестная тема. Доступно: --dark, --light');
  }
  const only = args.filter((arg) => !arg.startsWith('--'));
  const want = (slug) => only.length === 0 || only.includes(slug);
  const entries = [
    ...COVERS.map((item) => ({ item, tall: true })),
    ...TERM_COVERS.map((item) => ({ item: { ...item, series: 'term' }, tall: false })),
    ...EXTRA_COVERS.map((item) => ({ item, tall: item.series !== 'term' })),
  ];
  const jobs = [];
  for (const { item, tall } of entries) {
    if (!want(item.slug)) continue;
    for (const theme of themes) {
      C = PALETTES[theme];
      const dir = theme === 'light' ? path.join(OUT_DIR, 'light') : OUT_DIR;
      const prefix = theme === 'light' ? 'light/' : '';
      jobs.push({
        svg: wideSvg(item, logoDataUri),
        out: path.join(dir, `${item.slug}-wide.png`),
        w: 1200,
        h: 630,
        bg: C.bg,
        name: `${prefix}${item.slug}-wide.png`,
      });
      if (tall) {
        jobs.push({
          svg: tallSvg(item, logoDataUri),
          out: path.join(dir, `${item.slug}-tall.png`),
          w: 1080,
          h: 1350,
          bg: C.bg,
          name: `${prefix}${item.slug}-tall.png`,
        });
      }
    }
  }
  // По 4 параллельных Chrome — быстрее и без перегрузки.
  let index = 0;
  const workers = Array.from({ length: Math.min(4, jobs.length) }, async () => {
    while (index < jobs.length) {
      const job = jobs[index++];
      await renderPng(job.svg, job.out, chrome, job.w, job.h, job.bg);
      console.log(`cover: ${job.name}`);
    }
  });
  await Promise.all(workers);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
