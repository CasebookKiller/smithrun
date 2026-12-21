// scripts/social-covers.mjs
//
// Фирменные обложки для статей и публикаций:
// - горизонтальные 1200×630 (обложка статьи на сайте, og:image для превью);
// - вертикальные 1080×1350 (пост 4:5 для Telegram / MAX / VK).
// Запуск: node scripts/social-covers.mjs [slug ...]
// Результат: public/images/social/<slug>-wide.png и <slug>-tall.png
//
// Регламент и обязательные шаги после генерации:
// smithrun-api/docs/CONTENT_WORKFLOW.md → «Обложки статей и терминов».
// Вкратце: у каждого опубликованного материала должна быть фирменная
// wide-обложка в cover_url; для соцсетей — tall-версия в attachments.
// Новый материал вне серий добавляется в EXTRA_COVERS.

import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const OUT_DIR = path.join(ROOT, 'public/images/social');
const LOGO_PATH = path.join(ROOT, 'public/logo-mark.svg');

const C = {
  bg: '#12161f',
  bgDeep: '#0c1017',
  text: '#eef0f4',
  muted: '#9aa3b5',
  dim: '#6f7789',
  gold: '#e8a838',
  goldSoft: '#f1c675',
  line: '#2a2f3a',
  card: '#171c26',
};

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
    art: 'lactate',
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
    art: 'readiness',
  },
  {
    slug: 'nedelnyy-obyom',
    kicker: 'ТЕРМИН',
    title: ['Недельный', 'объём'],
    subtitle: 'Сумма километров за неделю',
    art: 'year',
  },
  {
    slug: 'lichnyy-rekord',
    kicker: 'ТЕРМИН',
    title: ['Личный рекорд', '(PB)'],
    subtitle: 'Лучший результат на дистанции',
    art: 'races',
  },
  {
    slug: 'begovoy-dnevnik',
    kicker: 'ТЕРМИН',
    title: ['Беговой', 'дневник'],
    subtitle: 'Короткие заметки после пробежки',
    art: 'diary',
  },
  {
    slug: 'korrektirovka-plana',
    kicker: 'ТЕРМИН',
    title: ['Корректировка', 'плана'],
    subtitle: 'Пересборка плана под текущую форму',
    art: 'plan',
  },
  {
    slug: 'statusy-trenirovok-v-plane',
    kicker: 'ТЕРМИН',
    title: ['Статусы', 'тренировок'],
    subtitle: 'Выполнено, пропущено, отдых, перенесено',
    art: 'missed',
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
    art: 'form',
  },
  {
    slug: 'atl',
    kicker: 'ТЕРМИН',
    title: ['ATL — усталость'],
    subtitle: 'Острая нагрузка за последние 7 дней',
    art: 'intervals',
  },
  {
    slug: 'acwr',
    kicker: 'ТЕРМИН',
    title: ['ACWR'],
    subtitle: 'Отношение острой нагрузки к привычной',
    art: 'peak',
  },
  {
    slug: 'ramp-rate',
    kicker: 'ТЕРМИН',
    title: ['Ramp rate'],
    subtitle: 'Прирост нагрузки за неделю',
    art: 'scale',
  },
  {
    slug: 'vdot',
    kicker: 'ТЕРМИН',
    title: ['VDOT'],
    subtitle: 'Эффективный VO2max и темпы',
    art: 'forecast',
  },
  {
    slug: 'marathon-shape',
    kicker: 'ТЕРМИН',
    title: ['Marathon Shape'],
    subtitle: 'Готовность к марафону и старту',
    art: 'plan',
  },
  {
    slug: 'trimp-hrss',
    kicker: 'ТЕРМИН',
    title: ['TRIMP / HRSS'],
    subtitle: 'Нагрузка на сердце по пульсу',
    art: 'lactate',
  },
  {
    slug: 'pace-load',
    kicker: 'ТЕРМИН',
    title: ['Pace load'],
    subtitle: 'Нагрузка по темпу относительно порога',
    art: 'gap',
  },
  {
    slug: 'efficiency-factor',
    kicker: 'ТЕРМИН',
    title: ['Efficiency Factor'],
    subtitle: 'Сколько скорости на один удар пульса',
    art: 'form',
  },
  {
    slug: 'decoupling',
    kicker: 'ТЕРМИН',
    title: ['Decoupling'],
    subtitle: 'Кардиальный дрейф во второй половине',
    art: 'readiness',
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
    art: 'diary',
  },
  {
    slug: 'pulsovye-zony-tanaka-karvonen',
    series: 'article',
    kicker: 'РАЗБОР',
    title: ['Пульсовые зоны', 'без 220 минус возраст'],
    subtitle: 'Танака, Карвонен и как построить зоны под себя',
    art: 'scale',
  },
  {
    slug: 'svoy-potolok-obema',
    series: 'article',
    kicker: 'ТРЕНИРОВКИ',
    title: ['Свой потолок', 'объёма'],
    subtitle: 'Как ограничить недельный километраж в плане',
    art: 'peak',
  },
  {
    slug: 'chto-delaet-ii',
    series: 'article',
    kicker: 'МЕТОДИКА',
    title: ['Что делает ИИ'],
    subtitle: 'Где помогает, что видит и чего не делает',
    art: 'news',
  },
  // Термины
  { slug: 'best-efforts', series: 'term', kicker: 'ТЕРМИН', title: ['Best efforts'], subtitle: 'Лучшие усилия на дистанциях', art: 'forecast' },
  { slug: 'durability', series: 'term', kicker: 'ТЕРМИН', title: ['Durability'], subtitle: 'Запас на длинной дистанции', art: 'long' },
  { slug: 'hrmax', series: 'term', kicker: 'ТЕРМИН', title: ['HRmax'], subtitle: 'Максимальный пульс и его оценка', art: 'readiness' },
  { slug: 'hrv', series: 'term', kicker: 'ТЕРМИН', title: ['HRV'], subtitle: 'Вариабельность сердечного ритма', art: 'form' },
  { slug: 'readiness', series: 'term', kicker: 'ТЕРМИН', title: ['Readiness'], subtitle: 'Чем отличается от оценки готовности', art: 'readiness' },
  { slug: 'rpe', series: 'term', kicker: 'ТЕРМИН', title: ['RPE'], subtitle: 'Воспринимаемая нагрузка 1–10', art: 'scale' },
  { slug: 'tsb', series: 'term', kicker: 'ТЕРМИН', title: ['TSB'], subtitle: 'Баланс нагрузки и восстановления', art: 'peak' },
  { slug: 'vo2max', series: 'term', kicker: 'ТЕРМИН', title: ['VO2max'], subtitle: 'Максимальное потребление кислорода', art: 'lactate' },
  { slug: 'backtest', series: 'term', kicker: 'ТЕРМИН', title: ['Бэктест'], subtitle: 'Проверка прогноза на прошлом', art: 'form' },
  { slug: 'time-window', series: 'term', kicker: 'ТЕРМИН', title: ['Временное окно', 'формы (τ)'], subtitle: '35, 90 и 220 дней в оценке формы', art: 'form' },
  { slug: 'hill-repeats', series: 'term', kicker: 'ТЕРМИН', title: ['Горки'], subtitle: 'Серия подъёмов с восстановлением', art: 'gap' },
  { slug: 'prediction-interval', series: 'term', kicker: 'ТЕРМИН', title: ['Интервал прогноза'], subtitle: 'Коридор вокруг расчётного времени', art: 'forecast' },
  { slug: 'quality-session', series: 'term', kicker: 'ТЕРМИН', title: ['Качественная', 'тренировка'], subtitle: 'Интервалы, темп или фартлек', art: 'intervals' },
  { slug: 'control-race', series: 'term', kicker: 'ТЕРМИН', title: ['Контрольный старт'], subtitle: 'Старт B как проверка формы', art: 'races' },
  { slug: 'critical-speed', series: 'term', kicker: 'ТЕРМИН', title: ['Критическая скорость', 'и D′'], subtitle: 'Скорость на длинной и запас D′', art: 'lactate' },
  { slug: 'karvonen', series: 'term', kicker: 'ТЕРМИН', title: ['Метод Карвонена'], subtitle: 'Зоны через резерв пульса', art: 'scale' },
  { slug: 'sleep-score', series: 'term', kicker: 'ТЕРМИН', title: ['Оценка сна'], subtitle: 'Число 0–100 за качество сна', art: 'readiness' },
  { slug: 'pravilo-80-20', series: 'term', kicker: 'ТЕРМИН', title: ['Правило 80/20'], subtitle: 'Большая часть объёма — легко', art: 'year' },
  { slug: 'pre-registration', series: 'term', kicker: 'ТЕРМИН', title: ['Предрегистрация', 'прогноза'], subtitle: 'Прогноз фиксируется до старта', art: 'diary' },
  { slug: 'prior', series: 'term', kicker: 'ТЕРМИН', title: ['Приор'], subtitle: 'Априорные веса до появления данных', art: 'form' },
  { slug: 'progression-run', series: 'term', kicker: 'ТЕРМИН', title: ['Прогрессивная', 'пробежка'], subtitle: 'Рост темпа от начала к концу', art: 'form' },
  { slug: 'prompt', series: 'term', kicker: 'ТЕРМИН', title: ['Промпт'], subtitle: 'Текст запроса к ИИ', art: 'news' },
  { slug: 'resting-hr', series: 'term', kicker: 'ТЕРМИН', title: ['Пульс покоя'], subtitle: 'Утренний пульс относительно своей базы', art: 'readiness' },
  { slug: 'deload', series: 'term', kicker: 'ТЕРМИН', title: ['Разгрузочная', 'неделя'], subtitle: 'Плановая неделя объёмом 72%', art: 'plan' },
  { slug: 'hr-reserve', series: 'term', kicker: 'ТЕРМИН', title: ['Резерв пульса', '(HRR)'], subtitle: 'Рабочий диапазон сердца', art: 'scale' },
  { slug: 'power-law', series: 'term', kicker: 'ТЕРМИН', title: ['Степенная', 'зависимость'], subtitle: 'Время и дистанция: T = a × D^k', art: 'forecast' },
  { slug: 'taper', series: 'term', kicker: 'ТЕРМИН', title: ['Тейпер'], subtitle: 'Снижение объёма перед стартом', art: 'peak' },
  { slug: 'token', series: 'term', kicker: 'ТЕРМИН', title: ['Токен (ИИ)'], subtitle: 'Единица текста для языковой модели', art: 'news' },
  { slug: 'tanaka', series: 'term', kicker: 'ТЕРМИН', title: ['Формула Танаки'], subtitle: 'Максимальный пульс по возрасту', art: 'scale' },
  { slug: 'heuristic-forecast', series: 'term', kicker: 'ТЕРМИН', title: ['Эвристика', 'прогноза'], subtitle: 'Запасной расчёт без модели', art: 'forecast' },
  { slug: 'anchor', series: 'term', kicker: 'ТЕРМИН', title: ['Якорь (anchor)'], subtitle: 'Опорное усилие на дистанции', art: 'form' },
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
      <stop offset="0" stop-color="#161c28"/>
      <stop offset="0.55" stop-color="${C.bg}"/>
      <stop offset="1" stop-color="${C.bgDeep}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${C.gold}" stop-opacity="0.26"/>
      <stop offset="0.55" stop-color="${C.gold}" stop-opacity="0.07"/>
      <stop offset="1" stop-color="${C.gold}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#4a7fb5" stop-opacity="0.18"/>
      <stop offset="1" stop-color="#4a7fb5" stop-opacity="0"/>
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

async function renderPng(svg, outFile, chrome, width, height) {
  const tmp = await mkdtemp(path.join(tmpdir(), 'sr-cover-'));
  const htmlPath = path.join(tmp, 'cover.html');
  const pngPath = path.join(tmp, 'cover.png');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:${C.bg};}svg{display:block}</style></head><body>${svg}</body></html>`;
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
  const chrome = await findChrome();
  const logo = await readFile(LOGO_PATH, 'utf8');
  const logoDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logo)}`;
  const only = process.argv.slice(2);
  const want = (slug) => only.length === 0 || only.includes(slug);
  const jobs = [];
  for (const item of COVERS) {
    if (!want(item.slug)) continue;
    jobs.push({
      svg: wideSvg(item, logoDataUri),
      out: path.join(OUT_DIR, `${item.slug}-wide.png`),
      w: 1200,
      h: 630,
      name: `${item.slug}-wide.png`,
    });
    jobs.push({
      svg: tallSvg(item, logoDataUri),
      out: path.join(OUT_DIR, `${item.slug}-tall.png`),
      w: 1080,
      h: 1350,
      name: `${item.slug}-tall.png`,
    });
  }
  for (const item of TERM_COVERS) {
    if (!want(item.slug)) continue;
    jobs.push({
      svg: wideSvg({ ...item, series: 'term' }, logoDataUri),
      out: path.join(OUT_DIR, `${item.slug}-wide.png`),
      w: 1200,
      h: 630,
      name: `${item.slug}-wide.png`,
    });
  }
  for (const item of EXTRA_COVERS) {
    if (!want(item.slug)) continue;
    jobs.push({
      svg: wideSvg(item, logoDataUri),
      out: path.join(OUT_DIR, `${item.slug}-wide.png`),
      w: 1200,
      h: 630,
      name: `${item.slug}-wide.png`,
    });
    if (item.series !== 'term') {
      jobs.push({
        svg: tallSvg(item, logoDataUri),
        out: path.join(OUT_DIR, `${item.slug}-tall.png`),
        w: 1080,
        h: 1350,
        name: `${item.slug}-tall.png`,
      });
    }
  }
  // По 4 параллельных Chrome — быстрее и без перегрузки.
  let index = 0;
  const workers = Array.from({ length: Math.min(4, jobs.length) }, async () => {
    while (index < jobs.length) {
      const job = jobs[index++];
      await renderPng(job.svg, job.out, chrome, job.w, job.h);
      console.log(`cover: ${job.name}`);
    }
  });
  await Promise.all(workers);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
