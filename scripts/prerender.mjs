// scripts/prerender.mjs
//
// Генерирует статические страницы публичного раздела «Знания», чтобы
// поисковые роботы видели текст без выполнения JS. SPA поверх этого
// просто монтируется в #root и заменяет содержимое.
//
// Запуск: node scripts/prerender.mjs (после vite build и build-seo)

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import katex from 'katex';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const SITE = 'https://smthrun.ru';
const API = 'https://api.smthrun.ru';
const base = (process.env.SITE_BASE ?? '/smithrun/').replace(/\/$/, '');

const template = await readFile(join(DIST, 'index.html'), 'utf8');

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMath(tex, displayMode) {
  try {
    return katex.renderToString(String(tex).trim(), {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      output: 'htmlAndMathml',
    });
  } catch {
    return esc(tex);
  }
}

function mathToPlain(text) {
  return String(text).replace(/\$([^$]+)\$/g, (_m, tex) =>
    String(tex)
      .replace(/\\(?:mathrm|text)\{([^}]*)\}/g, '$1')
      .replace(/\\times/g, '×')
      .replace(/\\cdot/g, '·')
      .replace(/\\approx/g, '≈')
      .replace(/\\ge/g, '≥')
      .replace(/\\le/g, '≤')
      .replace(/[{}\\]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

function inline(text) {
  let out = esc(text);
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (_m, label, href) => `<a href="${href}">${label}</a>`
  );
  out = out.replace(/\$([^$]+)\$/g, (_m, tex) => renderMath(tex, false));
  return out;
}

function markdownToHtml(body) {
  const blocks = body.split(/\n{2,}/);
  return blocks
    .map((block) => {
      const text = block.trim();
      if (!text) return '';
      if (text.startsWith('## ')) return `<h2>${inline(text.slice(3))}</h2>`;
      if (text.startsWith('# ')) return `<h2>${inline(text.slice(2))}</h2>`;
      const blockMath = text.match(/^\$\$([\s\S]+?)\$\$$/);
      if (blockMath) {
        return `<div class="knowledge-math">${renderMath(blockMath[1], true)}</div>`;
      }
      const image = text.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      if (image) {
        const caption = image[1] ? `<figcaption>${esc(image[1])}</figcaption>` : '';
        if (image[2].includes('/charts/')) {
          return `<div class="knowledge-chart-wrap"><figure class="knowledge-figure knowledge-chart"><img src="${image[2]}" alt="${esc(image[1])}" loading="lazy" />${caption}</figure><div class="knowledge-chart-actions"><a class="chart-open-btn" href="${image[2]}" target="_blank" rel="noopener">На весь экран</a></div></div>`;
        }
        return `<figure><img src="${image[2]}" alt="${esc(image[1])}" loading="lazy" />${caption}</figure>`;
      }
      const lines = text.split('\n').map((line) => line.trim());
      if (lines.every((line) => /^\d+\.\s/.test(line))) {
        return `<ol>${lines
          .map((line) => `<li>${inline(line.replace(/^\d+\.\s*/, ''))}</li>`)
          .join('')}</ol>`;
      }
      if (lines.every((line) => line.startsWith('- '))) {
        return `<ul>${lines
          .map((line) => `<li>${inline(line.replace(/^-\s*/, ''))}</li>`)
          .join('')}</ul>`;
      }
      const cls = text.startsWith('**Связанные термины:**')
        ? ' class="knowledge-related"'
        : '';
      return `<p${cls}>${inline(text.replace(/\n/g, ' '))}</p>`;
    })
    .join('\n');
}

function urlFor(slug) {
  return `${base}/learn/${encodeURIComponent(slug)}`;
}

const knowledgeHeader = `<header class="landing-header">
  <a class="landing-brand" href="${base}/"><img class="brand-logo" alt="СмитРан" src="${base}/logo-smithrun.svg" /></a>
  <nav class="landing-nav"><a href="${base}/">На главную</a></nav>
  <button type="button" class="landing-login"><span class="material-symbols-outlined app-icon" aria-hidden="true" style="font-size:17px;">login</span><span>Войти</span></button>
</header>`;
const knowledgeFooter = `<footer class="landing-footer"><span>СмитРан · знания</span><a href="${base}/learn">Статьи</a><a href="${base}/learn">Энциклопедия</a><a href="${base}/privacy">Политика конфиденциальности</a></footer>`;

function withHead({ title, description, path, type = 'article', image, jsonLd, body, seed }) {
  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${esc(description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${esc(title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${esc(description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:type" content="${type}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${SITE}${path}" />`
  );
  if (image) {
    html = html.replace(
      '</head>',
      `<meta property="og:image" content="${esc(image)}" />\n</head>`
    );
  }
  html = html.replace(
    '</head>',
    `<link rel="canonical" href="${SITE}${path}" />\n` +
      `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>\n</head>`
  );
  // Статический стартовый экран нужен только корневому index.html:
  // он же обслуживает hash-маршруты приложения. На страницах знаний — нет.
  if (path !== '/') {
    html = html.replace(/<!--boot-splash-->[\s\S]*?<!--\/boot-splash-->\s*/g, '');
  }

  // Функция вместо строки: иначе `$$` в тексте/JSON трактуется как
  // подстановка replace и схлопывается в один `$`.
  html = html.replace(
    '<div id="root"></div>',
    () => `<div id="root">${body}</div>`
  );
  if (seed) {
    const json = JSON.stringify(seed).replace(/</g, '\\u003c');
    html = html.replace(
      '</body>',
      () => `<script>window.__SMITHRUN_SEED__=${json};</script>\n</body>`
    );
  }
  return html;
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

function fmtDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

async function writePage(path, html) {
  const file = join(DIST, path, 'index.html');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}

let items = [];
try {
  const data = await fetchJson(`${API}/knowledge?limit=200`);
  items = Array.isArray(data.items) ? data.items : [];
} catch (error) {
  console.warn('prerender: API недоступен, пропускаю', error.message);
  process.exit(0);
}

const typeLabel = { article: 'Статья', term: 'Термин', person: 'Личность', event: 'Событие' };

// Обложка списка знаний
const listCards = items
  .map((item) => {
    const href = base ? `${base}${urlFor(item.slug).slice(base.length)}` : urlFor(item.slug);
    return `<a class="knowledge-card" href="${href}">
  <span class="knowledge-card-type">${typeLabel[item.type] ?? ''}</span>
  <b>${esc(item.title)}</b>
  ${item.excerpt ? `<span>${inline(item.excerpt)}</span>` : ''}
</a>`;
  })
  .join('\n');

const listBody = `<div class="knowledge-page">${knowledgeHeader}<main class="knowledge-main">
  <div class="knowledge-head"><div><div class="landing-kicker">Знания</div><h1>Статьи и энциклопедия</h1></div></div>
  <div class="knowledge-grid">${listCards}</div>
</main>${knowledgeFooter}</div>`;

await writePage(
  'learn',
  withHead({
    title: 'Статьи и энциклопедия — СмитРан',
    description:
      'Статьи и энциклопедия о беге: методика тренировок, термины и разборы.',
    path: '/learn',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Статьи и энциклопедия',
      url: `${SITE}/learn`,
      inLanguage: 'ru',
    },
    body: listBody,
  })
);

let pages = 0;
for (const item of items) {
  let entry;
  try {
    const data = await fetchJson(`${API}/knowledge/${encodeURIComponent(item.slug)}`);
    entry = data.item;
  } catch {
    continue;
  }
  if (!entry) continue;

  const path = `/learn/${entry.slug}`;
  const bodyHtml = markdownToHtml(entry.body ?? '');
  const meta = [
    fmtDate(entry.published_at),
    entry.tags?.length ? entry.tags.join(', ') : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const articleBody = `<div class="knowledge-page">${knowledgeHeader}<main class="knowledge-main"><article class="knowledge-entry">
  <div class="knowledge-nav">
    <a class="knowledge-back" href="${base}/learn"><span class="material-symbols-outlined app-icon" aria-hidden="true" style="font-size:16px;">arrow_back</span> Назад</a>
    <a class="knowledge-back is-muted" href="${base}/learn">Все материалы</a>
  </div>
  <div class="knowledge-meta">${esc(meta)}</div>
  <h1>${esc(entry.title)}</h1>
  ${entry.excerpt ? `<div class="knowledge-excerpt">${inline(entry.excerpt)}</div>` : ''}
  <div class="knowledge-body">${bodyHtml}</div>
</article></main>${knowledgeFooter}</div>`;

  const breadcrumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Главная', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'Знания', item: `${SITE}/learn` },
      { '@type': 'ListItem', position: 3, name: entry.title, item: `${SITE}${path}` },
    ],
  };

  const jsonLd =
    entry.type === 'term'
      ? [
          breadcrumbs,
          {
            '@context': 'https://schema.org',
            '@type': 'DefinedTerm',
            name: entry.title,
            description: entry.excerpt ? mathToPlain(entry.excerpt) : undefined,
            inDefinedTermSet: {
              '@type': 'DefinedTermSet',
              name: 'Энциклопедия бега',
              url: `${SITE}/learn?type=term`,
            },
            url: `${SITE}${path}`,
          },
        ]
      : entry.type === 'person'
        ? [
            breadcrumbs,
            {
              '@context': 'https://schema.org',
              '@type': 'Person',
              name: entry.title,
              description: entry.excerpt ? mathToPlain(entry.excerpt) : undefined,
              url: `${SITE}${path}`,
            },
          ]
        : [
            breadcrumbs,
            {
              '@context': 'https://schema.org',
              '@type': 'Article',
              headline: entry.title,
              description: entry.excerpt ? mathToPlain(entry.excerpt) : undefined,
              datePublished: entry.published_at ?? undefined,
              dateModified: entry.updated_at ?? undefined,
              inLanguage: 'ru',
              mainEntityOfPage: `${SITE}${path}`,
              image: entry.cover_url ?? undefined,
              author: { '@type': 'Organization', name: 'СмитРан' },
              publisher: {
                '@type': 'Organization',
                name: 'СмитРан',
                logo: `${SITE}/icons/icon-512.png`,
              },
            },
          ];

  await writePage(
    `learn/${entry.slug}`,
    withHead({
      title: `${entry.title} — СмитРан`,
      description: entry.excerpt ? mathToPlain(entry.excerpt) : 'Материал о беге и подготовке.',
      path,
      type: entry.type === 'person' ? 'profile' : 'article',
      image: entry.cover_url,
      jsonLd,
      body: articleBody,
      seed: { entry },
    })
  );
  pages += 1;
}


// Политика конфиденциальности — статическая копия для роботов
const privacyBody = `<main class="knowledge-main"><article class="knowledge-entry">
  <h1>Политика конфиденциальности</h1>
  <div class="knowledge-meta">действует с 11 декабря 2026</div>
  <div class="knowledge-body">
    <h2>Кто обрабатывает данные</h2>
    <p>Сервис «СмитРан» обрабатывает персональные данные в соответствии с Федеральным законом № 152-ФЗ «О персональных данных». Оператор — владелец Сервиса. Контакт: support@smthrun.ru.</p>
    <h2>Какие данные мы собираем</h2>
    <ul>
      <li>учётные данные: e-mail или логин, хеш пароля;</li>
      <li>тренировочные данные: пробежки, планы, силовые, пульс и сон;</li>
      <li>дневник питания: продукты, калории, вода, вес;</li>
      <li>технические данные: устройство, IP, журналы ошибок;</li>
      <li>веб-аналитика Яндекс.Метрика.</li>
    </ul>
    <h2>Зачем используем</h2>
    <p>Вход в аккаунт, расчёт прогноза и плана, синхронизация с приложением, улучшение интерфейса, ответы в поддержку.</p>
    <h2>Где храним</h2>
    <p>На серверах в Российской Федерации (Cloud.ru). Пароли — только в виде необратимого хеша Argon2.</p>
    <h2>Ваши права</h2>
    <p>Исправить данные в личном кабинете, удалить профиль и все персональные данные: «Аккаунт» → «Удаление аккаунта». Удаление необратимо.</p>
    <h2>Cookies и аналитика</h2>
    <p>Cookies нужны для входа, Метрика — для статистики посещений.</p>
  </div>
</article></main>`;

await writePage(
  'privacy',
  withHead({
    title: 'Политика конфиденциальности — СмитРан',
    description:
      'Какие данные собирает «СмитРан», зачем, где хранит и как удалить профиль и персональные данные.',
    path: '/privacy',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Политика конфиденциальности',
      url: `${SITE}/privacy`,
      inLanguage: 'ru',
    },
    body: privacyBody,
  })
);

// Главная: статический блок под SPA, чтобы робот увидел описание и ссылки
const homeLinks = items
  .slice(0, 5)
  .map((item) => `<li><a href="${urlFor(item.slug)}">${esc(item.title)}</a></li>`)
  .join('');

const homeBody = `<main class="knowledge-main">
  <div class="landing-kicker">Бег, форма и подготовка</div>
  <h1>СмитРан - план подготовки, оценка беговой формы и прогноз на забег</h1>
  <p>Тренируйся по данным: план подготовки к старту, прогноз темпа, оценка готовности и статьи о методике.</p>
  <p><a href="${base}/learn">Статьи и энциклопедия</a></p>
  <h2>Материалы</h2>
  <ul>${homeLinks}</ul>
</main>`;

const homeHtml = withHead({
  title: 'СмитРан - план подготовки, оценка беговой формы и прогноз на забег',
  description:
    'СмитРан — беговой сервис: персональный план подготовки к забегу, оценка беговой формы по вашим тренировкам, прогноз времени на старт, разбор пробежек и статьи о беге.',
  path: '/',
  jsonLd: [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'СмитРан',
      url: `${SITE}/`,
      logo: `${SITE}/icons/icon-512.png`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'СмитРан',
      url: `${SITE}/`,
      inLanguage: 'ru',
    },
  ],
  body: homeBody,
});
await writeFile(join(DIST, 'index.html'), homeHtml);

console.log(`prerender: ${pages} материалов + список + главная`);
