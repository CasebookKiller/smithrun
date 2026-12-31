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
const API = process.env.SITE_API_BASE || 'https://api.smthrun.ru';
const base = (process.env.SITE_BASE ?? '/smithrun/').replace(/\/$/, '');

const template = await readFile(join(DIST, 'index.html'), 'utf8');

// Старый адрес тестовой главной: перенаправляем на / и закрываем от индексации.
const landingTestHtml = template
  .replace(
    /<title>[\s\S]*?<\/title>/,
    '<title>СмитРан — перенаправление на главную</title>'
  )
  .replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    '<meta name="description" content="Перенаправление на главную страницу СмитРан." />'
  )
  .replace(
    '</head>',
    `  <meta name="robots" content="noindex,nofollow" />\n  <link rel="canonical" href="${SITE}/" />\n  <script>location.replace("${base}/");</script>\n</head>`
  );
await writePage('landing-test', landingTestHtml);
const landingV1Html = template
  .replace(
    /<title>[\s\S]*?<\/title>/,
    '<title>СмитРан — первая версия главной</title>'
  )
  .replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    '<meta name="description" content="Первая версия главной страницы СмитРан." />'
  )
  .replace('</head>', '  <meta name="robots" content="noindex,nofollow" />\n</head>');
await writePage('landing-v1', landingV1Html);
const legal = JSON.parse(
  await readFile(
    fileURLToPath(new URL('../src/content/legal.json', import.meta.url)),
    'utf8'
  )
);
const seller = legal.seller;
const prices = legal.prices;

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

function splitMarkdownBlocks(body) {
  const blocks = [];
  let current = [];
  let inFence = false;
  for (const line of body.split('\n')) {
    if (line.trim().startsWith('```')) {
      inFence = !inFence;
      current.push(line);
      continue;
    }
    if (!inFence && line.trim() === '') {
      if (current.length > 0) {
        blocks.push(current.join('\n'));
        current = [];
      }
      continue;
    }
    if (!inFence && /^#{1,6}\s/.test(line) && current.length > 0) {
      blocks.push(current.join('\n'));
      current = [];
    }
    current.push(line);
  }
  if (current.length > 0) blocks.push(current.join('\n'));
  return blocks;
}

function codeLanguageLabel(language) {
  const key = String(language || '').trim().toLowerCase();
  const labels = {
    sh: 'Shell', bash: 'Shell', shell: 'Shell', zsh: 'Shell',
    powershell: 'PowerShell', ps1: 'PowerShell',
    cmd: 'CMD', bat: 'Batch',
    json: 'JSON', jsonc: 'JSONC',
    js: 'JavaScript', javascript: 'JavaScript',
    ts: 'TypeScript', typescript: 'TypeScript',
    py: 'Python', python: 'Python',
    html: 'HTML', css: 'CSS', yaml: 'YAML', yml: 'YAML', sql: 'SQL',
  };
  return labels[key] || (key ? key.toUpperCase() : 'Код');
}

function markdownToHtml(body) {
  const blocks = splitMarkdownBlocks(body);
  return blocks
    .map((block) => {
      const text = block.trim();
      if (!text) return '';
      const fenced = text.match(/^```([a-zA-Z0-9_-]*)\n([\s\S]*?)\n```$/);
      if (fenced) {
        return `<div class="knowledge-code-block"><div class="knowledge-code-head"><span class="knowledge-code-lang">${esc(codeLanguageLabel(fenced[1]))}</span><button type="button" class="knowledge-code-copy" data-code-copy>Копировать</button></div><pre class="knowledge-code"><code>${esc(fenced[2])}</code></pre></div>`;
      }
      if (text.split('\n').every((line) => line.trim().startsWith('>'))) {
        const lines = text.split('\n').map((line) => line.trim().replace(/^>\s?/, ''));
        return `<blockquote class="knowledge-quote">${lines.map((line) => inline(line)).join('<br>')}</blockquote>`;
      }
      if (text.startsWith('#### ')) return `<h4>${inline(text.slice(5))}</h4>`;
      if (text.startsWith('### ')) return `<h3>${inline(text.slice(4))}</h3>`;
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
      const tableRows = text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      if (
        tableRows.length >= 2 &&
        tableRows.every((line) => line.startsWith('|') && line.endsWith('|'))
      ) {
        const cells = (line) =>
          line
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((cell) => cell.trim());
        const separator = /^\|?[\s:|-]+\|?$/;
        const header = cells(tableRows[0]);
        const bodyRows = tableRows.slice(1).filter((line) => !separator.test(line)).map(cells);
        return `<div class="knowledge-table-wrap"><table class="knowledge-table"><thead><tr>${header
          .map((cell) => `<th>${inline(cell)}</th>`)
          .join('')}</tr></thead><tbody>${bodyRows
          .map(
            (row) =>
              `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join('')}</tr>`
          )
          .join('')}</tbody></table></div>`;
      }
      const lines = text.split('\n').map((line) => line.trim());
      if (lines.every((line) => /^\d+\.\s/.test(line))) {
        const start = Number(lines[0].match(/^(\d+)\./)?.[1] ?? 1);
        return `<ol${start > 1 ? ` start="${start}"` : ''}>${lines
          .map((line) => `<li>${inline(line.replace(/^\d+\.\s*/, ''))}</li>`)
          .join('')}</ol>`;
      }
      if (lines.every((line) => /^-\s+\[[ xX]\]\s?/.test(line))) {
        return `<ul class="knowledge-checklist">${lines
          .map((line) => {
            const match = line.match(/^-\s+\[([ xX])\]\s?(.*)$/);
            const checked = match ? match[1].toLowerCase() === 'x' : false;
            const label = match ? match[2] : line.replace(/^-\s*/, '');
            return `<li class="knowledge-checklist-item"><label><input type="checkbox" disabled${checked ? ' checked' : ''} /><span>${inline(label)}</span></label></li>`;
          })
          .join('')}</ul>`;
      }
      if (lines.every((line) => line.startsWith('- '))) {
        return `<ul>${lines
          .map((line) => `<li>${inline(line.replace(/^-\s*/, ''))}</li>`)
          .join('')}</ul>`;
      }
      const cls =
        text.startsWith('**Связанные термины:**') ||
        text.startsWith('**Связанные материалы:**')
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
  <nav class="landing-nav" aria-label="Основная навигация"><a href="${base}/learn">Знания</a><a href="${base}/races">Забеги</a><a href="${base}/tariffs">Тарифы</a></nav>
  <button type="button" class="landing-login"><span class="material-symbols-outlined app-icon" aria-hidden="true" style="font-size:17px;">login</span><span>Войти</span></button>
</header>`;
const knowledgeFooter = `<footer class="landing-footer"><span>СмитРан · знания</span><span class="footer-channels"><a class="footer-channel" href="https://t.me/smthrun" target="_blank" rel="noopener noreferrer">Telegram</a><a class="footer-channel" href="https://max.ru/channel_smthrun" target="_blank" rel="noopener noreferrer">MAX</a><a class="footer-channel" href="https://vk.ru/smthrun_ru" target="_blank" rel="noopener noreferrer">ВКонтакте</a></span><a href="${base}/learn?type=article">Статьи</a><a href="${base}/learn?type=term">Энциклопедия</a><a href="${base}/races">Забеги</a><a href="${base}/calculators/pace">Калькулятор темпа</a><a href="${base}/calculators/vdot">VDOT-калькулятор</a><a href="${base}/calculators/forecast">Прогноз времени</a><a href="${base}/calculators/hr-zones">Пульсовые зоны</a><a href="${base}/privacy">Политика конфиденциальности</a></footer>`;

const legalHeader = `<header class="landing-header">
  <a class="landing-brand" href="${base}/"><img class="brand-logo" alt="СмитРан" src="${base}/logo-smithrun.svg" /></a>
  <nav class="landing-nav"><a href="${base}/tariffs">Тарифы</a><a href="${base}/learn?type=article">Статьи</a><a href="${base}/learn?type=term">Энциклопедия</a><a href="${base}/races">Забеги</a></nav>
  <a class="landing-login" href="${base}/#/">Войти</a>
</header>`;
function legalTabs(active) {
  const tabs = [
    ["tariffs", "Тарифы"],
    ["offer", "Оферта"],
    ["terms", "Соглашение"],
    ["requisites", "Реквизиты"],
  ];
  return `<nav class="legal-tabs" aria-label="Документы">${tabs
    .map(([key, label]) => `<a class="legal-tab${key === active ? " is-active" : ""}" href="${base}/${key}"${key === active ? " aria-current=\"page\"" : ""}>${label}</a>`)
    .join("")}</nav>`;
}
const legalFooter = `<footer class="landing-footer"><span>СмитРан · беговой журнал</span><a href="${base}/tariffs">Тарифы</a><a href="${base}/offer">Оферта</a><a href="${base}/terms">Соглашение</a><a href="${base}/requisites">Реквизиты</a><a href="${base}/developers">Разработчикам</a><a href="${base}/learn?type=article">Статьи</a><a href="${base}/learn?type=term">Энциклопедия</a><a href="${base}/races">Забеги</a><a href="${base}/privacy">Политика конфиденциальности</a></footer>`;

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
  // Стартовый экран оставляем на всех страницах: пока React не смонтировался,
  // он закрывает статическую SEO-разметку, поэтому при F5 не видно подмены
  // стилей и разметки. Роботы при этом читают статический контент в #root.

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
  if (html.includes('data-code-copy')) {
    const copyScript = `<script>(function(){document.addEventListener('click',function(e){var btn=e.target.closest('[data-code-copy]');if(!btn)return;var block=btn.closest('.knowledge-code-block');var code=block&&block.querySelector('pre code');if(!code)return;var text=code.textContent||'';function done(){var old=btn.textContent;btn.textContent='Скопировано';btn.classList.add('is-copied');setTimeout(function(){btn.textContent=old;btn.classList.remove('is-copied');},1500);}if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done).catch(function(){});}else{var ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy');done();}catch(err){}document.body.removeChild(ta);}});})();</script>`;
    html = html.replace('</body>', () => `${copyScript}\n</body>`);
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

let beginnerItems = [];
try {
  const data = await fetchJson(`${API}/knowledge?rubric=beginner&limit=6`);
  beginnerItems = Array.isArray(data.items) ? data.items : [];
} catch {
  beginnerItems = [];
}
let articleItems = [];
try {
  const data = await fetchJson(`${API}/knowledge?type=article&limit=200`);
  articleItems = Array.isArray(data.items) ? data.items : [];
} catch {
  articleItems = [];
}

const listTopics = ['марафон', 'план', 'прогноз', 'пульс', 'восстановление', 'основы']
  .map((topic) => `<a href="${base}/learn?q=${encodeURIComponent(topic)}">${esc(topic)}</a>`)
  .join(' · ');

const listBody = `<div class="knowledge-page kn-list-page">${knowledgeHeader}<main class="knowledge-main">
  <section class="kn-hero">
    <div class="landing-kicker">Знания</div>
    <h1>Бег по данным — простыми словами</h1>
    <p class="kn-lead">Статьи, энциклопедия, личности тренеров и календарь забегов: как устроены тренировки, форма, прогноз и план — от первых 5 км до марафона.</p>
    <form class="knowledge-search kn-search" action="${base}/learn" method="get">
      <input type="search" name="q" placeholder="Поиск по статьям, терминам, личностям и забегам" aria-label="Поиск по знаниям и забегам" />
    </form>
    <p class="kn-topics">Популярное: ${listTopics} · <a href="${base}/races">забеги</a></p>
  </section>
  <div class="knowledge-grid">${listCards}</div>
</main>${knowledgeFooter}</div>`;

await writePage(
  'learn',
  withHead({
    title: 'Знания о беге: статьи, энциклопедия, личности и забеги — СмитРан',
    description:
      'Статьи, энциклопедия, личности тренеров и календарь забегов: методика тренировок, форма, прогноз и план — простыми словами.',
    path: '/learn',
    type: 'website',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Статьи и энциклопедия',
        url: `${SITE}/learn`,
        inLanguage: 'ru',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'СмитРан · Знания',
        url: `${SITE}/learn`,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${SITE}/learn?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
    body: listBody,
    seed: {
      items: articleItems,
      listType: 'article',
      beginner: beginnerItems,
    },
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
const privacyBody = `<div class="knowledge-page">${legalHeader}<main class="knowledge-main"><article class="knowledge-entry">
  <h1>Политика конфиденциальности</h1>
  <div class="knowledge-meta">действует с 19 декабря 2026</div>
  <div class="knowledge-body">
    <h2>Кто обрабатывает данные</h2>
    <p>Сервис «СмитРан» обрабатывает персональные данные в соответствии с Федеральным законом № 152-ФЗ «О персональных данных». Оператор — Кузнецов Алексей Васильевич, самозанятый, ИНН 771872173102, адрес: Москва, Большая Черкизовская, д. 24, корп. 4, кв. 1, телефон: +7 (926) 572-94-63. Контакт: support@smthrun.ru.</p>
    <h2>Какие данные мы собираем</h2>
    <ul>
      <li>учётные данные: e-mail или логин, хеш пароля;</li>
      <li>тренировочные данные: пробежки, планы, силовые, пульс и сон;</li>
      <li>дневник питания: продукты, калории, вода, вес;</li>
      <li>платёжные данные: история платежей и возвратов, суммы, статусы и идентификаторы операций ЮKassa; данные карты вводятся на стороне ЮKassa и в Сервис не передаются;</li>
      <li>технические данные: устройство, IP, журналы ошибок;</li>
      <li>веб-аналитика Яндекс.Метрика.</li>
    </ul>
    <h2>Зачем используем</h2>
    <p>Вход в аккаунт, расчёт прогноза и плана, синхронизация с приложением, улучшение интерфейса, ответы в поддержку.</p>
    <h2>Где храним</h2>
    <p>На серверах в Российской Федерации (Cloud.ru). Пароли — только в виде необратимого хеша Argon2.</p>
    <h2>Передача третьим лицам</h2>
    <p>Мы не продаём данные. Для проведения платежей, возвратов и формирования чеков НПД данные передаются платёжному партнёру ЮKassa и в сервис «Мой налог» (ФНС России) в объёме, необходимом для исполнения закона. Веб-аналитика Яндекс.Метрика получает обезличенные данные о посещениях.</p>
    <h2>Ваши права</h2>
    <p>Исправить данные в личном кабинете, удалить профиль и все персональные данные: «Аккаунт» → «Удаление аккаунта». Удаление необратимо.</p>
    <h2>Cookies и локальное хранилище</h2>
    <p>Для входа используется обязательная сессионная cookie <code>smithrun_session</code> (httpOnly). Cookie на лендинге могут запоминать факт отправки заявки на ранний доступ. Яндекс.Метрика используется для обезличенной статистики посещений. В localStorage могут храниться настройки интерфейса и черновики.</p>
    <p>Cookies не используются для античита пробного периода и платежей: ограничения проверяются на сервере по аккаунту и сохранённому способу оплаты ЮKassa.</p>
  </div>
</article></main>${legalFooter}</div>`;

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

// Публичные страницы для ЮKassa: тарифы, оферта, реквизиты.
const offerSections = legal.offer
  .map(
    (section) =>
      `<h2>${esc(section.title)}</h2>` +
      section.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('') +
      (section.list.length
        ? `<ul>${section.list.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`
        : '')
  )
  .join('\n');
const offerBody = `<div class="knowledge-page legal-page">${legalHeader}<main class="knowledge-main">${legalTabs("offer")}<article class="knowledge-entry"><h1>Публичная оферта</h1><div class="knowledge-meta">действует с ${esc(seller.offerDate)}</div><div class="knowledge-body">${offerSections}</div></article></main>${legalFooter}</div>`;
await writePage(
  'offer',
  withHead({
    title: 'Публичная оферта — СмитРан',
    description:
      'Публичная оферта СмитРан: предмет договора, тарифы и цены, порядок оплаты, момент оказания услуг, возвраты и реквизиты исполнителя.',
    path: '/offer',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Публичная оферта',
      url: `${SITE}/offer`,
      inLanguage: 'ru',
    },
    body: offerBody,
  })
);

const termsBody = `<div class="knowledge-page legal-page">${legalHeader}<main class="knowledge-main">${legalTabs("terms")}<article class="knowledge-entry"><h1>Пользовательское соглашение</h1><div class="knowledge-meta">действует с ${esc(seller.offerDate)}</div><div class="knowledge-body"><p>Настоящее соглашение регулирует использование сервиса «СмитРан» на сайте ${esc(seller.site)} и в мини-приложениях Telegram, MAX и ВКонтакте. Исполнитель — ${esc(seller.name)}, ${esc(seller.status)}, ИНН ${esc(seller.inn)}.</p><h2>1. Принятие условий</h2><p>Начиная использовать Сервис, в том числе проходя регистрацию или вход через сторонний аккаунт, пользователь подтверждает, что ознакомился и согласен с настоящим соглашением, публичной офертой и политикой конфиденциальности.</p><h2>2. Аккаунт</h2><p>Пользователь обязуется указывать достоверные данные, обеспечивать сохранность пароля и отвечать за действия в своём аккаунте. Удалить аккаунт и связанные данные можно в разделе «Аккаунт».</p><h2>3. Описание Сервиса</h2><p>Сервис предоставляет инструменты для бегового дневника, оценки формы, прогноза на дистанции и подготовки плана тренировок. Расчёты и рекомендации носят информационный характер и не являются медицинской консультацией.</p><h2>4. Платные функции</h2><p>Тарифы и состав платных функций опубликованы на странице «Тарифы». Оплата проходит через платёжного партнёра ЮKassa; условия оплаты, продления и возврата определены публичной офертой.</p><h2>5. Данные и контент</h2><p>Пользователь сохраняет права на свои данные и записи. Обработка персональных данных осуществляется в соответствии с политикой конфиденциальности. Запрещается загружать материалы, нарушающие закон или права третьих лиц, содержащие вредоносный код.</p><h2>6. Запрещённые действия</h2><p>Не допускаются обход ограничений доступа, вмешательство в работу Сервиса, массовые автоматизированные запросы и использование Сервиса для нарушения законодательства РФ.</p><h2>7. Ответственность и изменения</h2><p>Сервис предоставляется «как есть». Исполнитель вправе изменять условия соглашения, публикуя новую редакцию на этой странице; продолжение использования означает согласие с изменениями.</p><h2>8. Контакты</h2><p>Поддержка: <a href="mailto:${esc(seller.support)}">${esc(seller.support)}</a> · телефон: ${esc(seller.phone)} · адрес для корреспонденции: ${esc(seller.address)}. Документы: <a href="${base}/offer">публичная оферта</a>, <a href="${base}/privacy">политика конфиденциальности</a>, <a href="${base}/requisites">реквизиты</a>.</p></div></article></main>${legalFooter}</div>`;
await writePage(
  'terms',
  withHead({
    title: 'Пользовательское соглашение — СмитРан',
    description:
      'Пользовательское соглашение сервиса СмитРан: условия использования, аккаунт, платные функции, пользовательские данные и контакты.',
    path: '/terms',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Пользовательское соглашение',
      url: `${SITE}/terms`,
      inLanguage: 'ru',
    },
    body: termsBody,
  })
);

const reqRows = legal.requisites.rows
  .map(
    (row) =>
      `<div class="legal-row"><span>${esc(row.label)}</span><b>${esc(row.value)}</b></div>`
  )
  .join('');
const reqServices = legal.requisites.services
  .map((item) => `<li>${esc(item)}</li>`)
  .join('');
const requisitesBody = `<div class="knowledge-page legal-page">${legalHeader}<main class="knowledge-main">${legalTabs("requisites")}<article class="knowledge-entry"><h1>Реквизиты</h1><div class="knowledge-meta">действуют с ${esc(seller.offerDate)}</div><div class="knowledge-body"><h2>Исполнитель</h2><div class="legal-rows">${reqRows}</div><h2>Услуги и тарифы</h2><ul>${reqServices}</ul><h2>Документы</h2><p><a href="${base}/offer">Публичная оферта</a> · <a href="${base}/tariffs">Тарифы</a> · <a href="${base}/privacy">Политика конфиденциальности</a></p><p>Телефон: <a href="tel:${esc(seller.phone.replace(/[^+\d]/g, ""))}">${esc(seller.phone)}</a> · адрес для корреспонденции: ${esc(seller.address)}. Поддержка: <a href="mailto:${esc(seller.support)}">${esc(seller.support)}</a> · юридические вопросы: <a href="mailto:${esc(seller.email)}">${esc(seller.email)}</a></p></div></article></main>${legalFooter}</div>`;
await writePage(
  'requisites',
  withHead({
    title: 'Реквизиты — СмитРан',
    description:
      'Реквизиты исполнителя сервиса СмитРан: Кузнецов Алексей Васильевич, самозанятый, ИНН 771872173102, контакты и описание услуг.',
    path: '/requisites',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Реквизиты',
      url: `${SITE}/requisites`,
      inLanguage: 'ru',
    },
    body: requisitesBody,
  })
);

const tariffsBody = `<div class="knowledge-page legal-page">${legalHeader}<main class="knowledge-main">${legalTabs("tariffs")}<article class="knowledge-entry tariffs-page"><div class="landing-kicker">Тарифы</div><h1>Тарифы СмитРан</h1><div class="knowledge-meta">действуют с ${esc(seller.offerDate)}</div><div class="knowledge-body"><div class="tariff-notice ui-notice">Сейчас идёт ранний доступ: оплата «СмитРан Про» откроется позже. Цены и условия ниже — для будущего запуска.</div><p class="knowledge-excerpt">Бесплатный дневник, синхронизация с часами и базовый прогноз — для всех. «СмитРан Про» добавляет больше планов, ИИ-тренера, глубокую аналитику и готовые документы.</p><div class="tariff-grid"><section class="tariff-card"><span class="tariff-eyebrow">Бесплатно</span><h2>Старт</h2><div class="tariff-price">0 ₽</div><p class="tariff-note">Бесплатный доступ</p><ul><li>синхронизация с часами и сервисами (Zepp, Intervals, Garmin, COROS, Polar, Suunto);</li><li>дневник, пробежки, базовая сводка;</li><li>базовый прогноз и оценка готовности;</li><li>результаты стартов, база знаний, итоги года;</li><li>карточки пробежек с логотипом.</li></ul></section><section class="tariff-card is-featured"><span class="tariff-badge">Подписка</span><h2>СмитРан Про</h2><div class="tariff-price">${prices.month} ₽ <small>/ мес</small></div><p class="tariff-note">или ${prices.year.toLocaleString("ru-RU")} ₽ в год — выгоднее на 2 месяца</p><ul><li>снятие лимитов планов, дополнительные старты и промежуточные B/C;</li><li>ИИ-тренер: разбор пробежек и рекомендации (${prices.aiMonthlyActions} действий в месяц);</li><li>глубокая аналитика: усилия, отрезки, пульсовые зоны, GAP, динамика формы;</li><li>PDF-отчёт и беговой дневник;</li><li>карточки без логотипа и личный API/MCP-доступ;</li><li>силовые и питание, ультра-профили и продвинутый план.</li></ul></section></div><p class="tariff-note">Состав и лимиты бесплатного тарифа «Старт» могут меняться — актуальные условия всегда опубликованы на этой странице.</p><h2>Бесплатные планы</h2><ul><li><b>5 км</b> — без ограничений;</li><li><b>1 активный план</b> на полумарафон или марафон;</li><li>если длинного плана нет — <b>до 3 активных планов на 10 км</b>;</li><li>активный план — старт ещё не прошёл, план не удалён; после старта или удаления слот освобождается;</li><li>бесплатный план включает только главный старт, без промежуточных B/C.</li></ul><h2>ИИ-действия</h2><p>В подписку «СмитРан Про» входит ${prices.aiMonthlyActions} действий ИИ в месяц. Дополнительный пакет — ${prices.aiPackActions} действий за ${prices.aiPackPrice} ₽.</p><h2>Оплата и продление</h2><p>Подписка «СмитРан Про» продлевается автоматически с сохранённой карты, если автопродление включено; отменить можно в любой момент в личном кабинете до окончания оплаченного периода. Пробный период сейчас не проводится.</p><p>Оплаченный месяц действует по календарю до конца дня: при оплате 5 января — до 23:59 5 февраля по Москве; год — до конца дня 5 января следующего года. При включённом автопродлении списание и следующий период происходят в то же число следующего месяца (года), например каждое 5-е число; если такого числа в месяце нет — в последний день месяца.</p><p>Оплата проходит через сервис ЮKassa банковскими картами, через СБП и другими доступными способами. Данные карты вводятся на стороне ЮKassa и в «СмитРан» не передаются.</p><h2>Чеки НПД</h2><p>После успешной оплаты чек формируется в сервисе «Мой налог» (налог на профессиональный доход) и направляется на e-mail, указанный в аккаунте. Для пробного периода и отменённого удержания 1 ₽ чек не создаётся, так как доход не возникает.</p><h2>Возврат и отмена подписки</h2><p>Отменить автопродление можно в любой момент в Аккаунте — доступ сохранится до конца оплаченного периода. Для возврата напишите на <a href="mailto:${esc(seller.support)}">${esc(seller.support)}</a> с указанием аккаунта и даты оплаты.</p><p>Возврат неиспользованной части оплаченного периода производится пропорционально оставшемуся периоду тем же способом, которым была произведена оплата (через ЮKassa), в срок до 10 рабочих дней после согласования обращения. Если доступ не был предоставлен или не работает по вине Исполнителя, возврат производится в полном объёме.</p><p>После возврата доступ к платным функциям прекращается, если стороны не согласовали иное, автопродление отключается, а чек НПД за возвращённую оплату отменяется или корректируется.</p><h2>Как получить доступ</h2><p>Услуга цифровая. После успешной оплаты подписка активируется автоматически в личном кабинете на сайте ${esc(seller.site)} в течение нескольких минут. Дополнительная доставка не требуется.</p><h2>После окончания подписки</h2><p>Все созданные планы, пробежки и данные остаются доступными. Новые планы сверх бесплатных лимитов не создаются, платные функции отключаются; ничего не удаляется.</p><h2>Контакты и документы</h2><p>Телефон: <a href="tel:${esc(seller.phone.replace(/[^+\d]/g, ""))}">${esc(seller.phone)}</a> · адрес для корреспонденции: ${esc(seller.address)}. Поддержка: <a href="mailto:${esc(seller.support)}">${esc(seller.support)}</a>. Документы: <a href="${base}/offer">публичная оферта</a>, <a href="${base}/requisites">реквизиты</a>, <a href="${base}/privacy">политика конфиденциальности</a>.</p></div></article></main>${legalFooter}</div>`;
await writePage(
  'tariffs',
  withHead({
    title: 'Тарифы — СмитРан',
    description:
      'Тарифы СмитРан: бесплатный доступ «Старт», подписка «СмитРан Про» 189 ₽ в месяц или 1 890 ₽ в год и пакет ИИ-действий.',
    path: '/tariffs',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Тарифы СмитРан',
      url: `${SITE}/tariffs`,
      inLanguage: 'ru',
    },
    body: tariffsBody,
  })
);

// Документация для разработчиков и LLM-агентов (статическая версия)
const devFooter = `<footer class="landing-footer"><span>СмитРан · разработчикам</span><a href="${base}/tariffs">Тарифы</a><a href="${base}/offer">Оферта</a><a href="${base}/requisites">Реквизиты</a><a href="${base}/developers">Разработчикам</a><a href="${base}/learn?type=article">Статьи</a><a href="${base}/learn?type=term">Энциклопедия</a><a href="${base}/races">Забеги</a><a href="${base}/privacy">Политика конфиденциальности</a></footer>`;
const developersBody = `<div class="knowledge-page dev-page">${legalHeader}<main class="knowledge-main"><article class="knowledge-entry dev-entry">
  <div class="landing-kicker">Разработчикам</div>
  <h1>API и MCP для агентов</h1>
  <p class="dev-lead">СмитРан отдаёт тренировочные данные через собственный REST API v1 и MCP-сервер. Доступ — по персональному токену (Personal Access Token) и через тариф «СмитРан Про». Агент может читать аналитику, записывать RPE/заметки, wellness и планировать только будущие тренировки — история и завершённые пробежки не переписываются.</p>
  <p><a href="${base}/#/account">Создать токен</a> · <a href="https://api.smthrun.ru/openapi.json">OpenAPI-спецификация</a> · <a href="${base}/marshruty">Маршруты года</a></p>
  <div class="dev-callout"><b>Быстрый старт</b><ol>
    <li>Откройте Аккаунт → «API и MCP для агентов».</li>
    <li>Создайте персональный токен — он показывается один раз.</li>
    <li>Передавайте его в заголовке <code>Authorization: Bearer smr_pat_…</code>.</li>
    <li>REST: <code>https://api.smthrun.ru/api/v1</code> · MCP: <code>https://api.smthrun.ru/mcp</code></li>
  </ol></div>
  <h2>Авторизация и скоупы</h2>
  <p>Токен хранится в виде хеша, имеет срок действия (30 / 90 / 365 дней или бессрочно), скоупы чтения и записи и отзывается в Аккаунте. Скоупы: <code>read:profile</code>, <code>read:activities</code>, <code>read:wellness</code>, <code>read:fitness</code>, <code>read:plan</code>, <code>read:races</code>, <code>write:activities</code>, <code>write:wellness</code>, <code>write:plan</code>, <code>write:profile</code>. Журнал обращений агентов доступен в Аккаунте; лимиты — 600 запросов за 15 минут и 10 000 в сутки на токен. Спецификация OpenAPI: <a href="https://api.smthrun.ru/openapi.json">/openapi.json</a>.</p>
  <h2>REST API v1</h2>
  <pre class="dev-code" tabindex="0"><code>curl -H "Authorization: Bearer smr_pat_…" \\
  "https://api.smthrun.ru/api/v1/fitness?days=30"</code></pre>
  <ul>
    <li><code>GET /api/v1/me</code> — профиль, пороги, зоны, Critical Speed / D′</li>
    <li><code>GET /api/v1/activities</code> — список пробежек</li>
    <li><code>GET /api/v1/activities/:id</code> — пробежка и аналитика</li>
    <li><code>GET /api/v1/activities/:id/streams</code> — секундные потоки</li>
    <li><code>GET /api/v1/recap-routes</code> — GPS-маршруты за год и манифест для локального рендера «Маршрутов года»</li>
    <li><code>GET /api/v1/fitness</code> — CTL/ATL/TSB/rampRate</li>
    <li><code>GET /api/v1/fitness/projection</code> — прогноз формы по плану</li>
    <li><code>GET /api/v1/records</code> — рекорды по длительности</li>
    <li><code>GET /api/v1/wellness</code> — сон, пульс покоя, вес, HRV</li>
    <li><code>GET /api/v1/pace-curve</code>, <code>/best-efforts</code>, <code>/hr-curve</code></li>
    <li><code>GET /api/v1/totals</code>, <code>/compare</code></li>
    <li><code>GET /api/v1/plan</code>, <code>/planned-races</code>, <code>/forecast</code>, <code>/race-results</code></li>
    <li><code>GET /api/v1/context</code> — единый контекст для агента</li>
    <li><code>GET /api/v1/marathon-shape</code> — Marathon Shape и готовность к старту</li>
    <li><code>GET /api/v1/vdot</code> — Effective VO2max / VDOT и темпы E/M/T/I/R</li>
    <li><code>GET /api/v1/training-status</code> — тренировочный статус и готовность</li>
    <li><code>GET /api/v1/seasons</code> — сравнение сезонов по годам</li>
    <li><code>GET /api/v1/training-distribution</code> — распределение интенсивности и 80/20</li>
    <li><code>GET /api/v1/durability</code> — устойчивость на длинных: EF, decoupling, fade</li>
    <li><code>PATCH /api/v1/activities/:id/feedback</code> — RPE, заметка, кроссовки (<code>write:activities</code>)</li>
    <li><code>POST /api/v1/wellness</code> — запись wellness (<code>write:wellness</code>)</li>
    <li><code>POST /api/v1/plan/workouts</code>, <code>/move</code>, <code>PATCH</code>/<code>DELETE /api/v1/plan/workouts/:id</code> — будущие тренировки (<code>write:plan</code>)</li>
  </ul>
  <h2>MCP-сервер</h2>
  <p>Streamable HTTP JSON-RPC 2.0: <code>https://api.smthrun.ru/mcp</code>, авторизация тем же Bearer-токеном. Поддерживаются <code>initialize</code>, <code>tools/list</code>, <code>tools/call</code>, <code>resources/list</code>, <code>resources/read</code>, <code>prompts/list</code>, <code>prompts/get</code>.</p>
  <pre class="dev-code" tabindex="0"><code>{
  "mcpServers": {
    "smithrun": {
      "type": "http",
      "url": "https://api.smthrun.ru/mcp",
      "headers": { "Authorization": "Bearer smr_pat_…" }
    }
  }
}</code></pre>
  <h3>OpenCode</h3>
  <pre class="dev-code" tabindex="0"><code>{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "smithrun": {
        "type": "remote",
        "url": "https://api.smthrun.ru/mcp",
        "oauth": false,
        "protocol": "legacy",
        "headers": { "Authorization": "Bearer smr_pat_…" }
      }
    }
  }
}</code></pre>
  <p>Инструменты: get_athlete_context, get_marathon_shape, get_recap_routes, get_effective_vdot, get_training_status, get_season_comparison, get_training_distribution, get_durability_trends, get_profile, get_fitness, get_form_projection, list_activities, get_activity, get_activity_streams, get_wellness, get_totals, get_best_efforts, get_pace_curve, get_hr_curve, get_records, compare_activities, get_plan, get_planned_races, get_forecast, get_race_results, update_activity_feedback, log_wellness, create_plan_workouts, update_planned_workout, move_planned_workouts, delete_planned_workout. Ресурсы: <code>smithrun://profile</code>, <code>smithrun://fitness/latest</code>, <code>smithrun://plan</code>, <code>smithrun://races/planned</code>. Промпты: review_week, build_plan, adapt_plan, render_routes_video_local.</p>
  <h2>Частые вопросы</h2>
  <details><summary>Как создать токен для API и MCP?</summary><p>Войдите в аккаунт, откройте «Аккаунт → API и MCP для агентов» и создайте персональный токен — он показывается один раз.</p></details>
  <details><summary>Нужен ли тариф «СмитРан Про»?</summary><p>Да, доступ к API и MCP входит в «СмитРан Про».</p></details>
  <details><summary>Какие лимиты запросов?</summary><p>600 запросов за 15 минут и 10 000 в сутки на токен; при превышении — 429 и Retry-After.</p></details>
  <details><summary>Можно ли через MCP собрать «Маршруты года» на своём компьютере?</summary><p>Да: get_recap_routes и GET /api/v1/recap-routes отдают GPS-маршруты и манифест route-globe, рендер выполняется локально в Chrome + ffmpeg.</p></details>
  <h2>Календарь тренировок (.ics)</h2>
  <p><code>https://api.smthrun.ru/calendar/plan.ics?token=smr_pat_…</code> — подписка на тренировки плана и старты в Google/Apple/Outlook.</p>
</article></main>${devFooter}</div>`;

await writePage(
  'developers',
  withHead({
    title: 'API и MCP для разработчиков и LLM-агентов — СмитРан',
    description:
      'Документация СмитРан API v1 и MCP-сервера: персональные токены, REST-эндпоинты, MCP для OpenCode, Claude Code и Cursor, локальный рендер «Маршрутов года», календарь .ics.',
    path: '/developers',
    type: 'website',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'TechArticle',
        name: 'API и MCP для разработчиков и LLM-агентов',
        url: `${SITE}/developers`,
        inLanguage: 'ru',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          ['Как создать токен для API и MCP?', 'Войдите в аккаунт, откройте «Аккаунт → API и MCP для агентов» и создайте персональный токен — он показывается один раз.'],
          ['Нужен ли тариф «СмитРан Про»?', 'Да, доступ к API и MCP входит в «СмитРан Про».'],
          ['Какие лимиты запросов?', '600 запросов за 15 минут и 10 000 в сутки на токен; при превышении — 429 и Retry-After.'],
          ['Можно ли через MCP собрать «Маршруты года» на своём компьютере?', 'Да: get_recap_routes и GET /api/v1/recap-routes отдают GPS-маршруты и манифест route-globe, рендер выполняется локально в Chrome + ffmpeg.'],
        ].map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
    body: developersBody,
  })
);

// Публичная страница «Маршруты»
const routesBody = `<div class="knowledge-page">${legalHeader}<main class="knowledge-main"><article class="knowledge-entry">
  <div class="landing-kicker">Маршруты года</div>
  <h1>Твои пробежки за год — на 3D-карте и глобусе</h1>
  <p>Города, районы, любимые маршруты и самая длинная пробежка. Импортируй историю Strava или подключи часы — получи красивый вертикальный ролик для соцсетей.</p>
  <p>Сборка Маршрутов года открыта с 1 декабря по 31 января. Бегать в январе не обязательно — ролик собирается по вашим пробежкам за весь год. В следующем году — больше сцен и анимаций.</p>
  <h2>Как это работает</h2>
  <ol>
    <li>Загрузите историю Strava или подключите часы (Garmin, COROS, Polar, Suunto, Zepp, Intervals.icu).</li>
    <li>СмитРан соберёт GPS-маршруты за год: города, районы, любимые маршруты и самую длинную пробежку.</li>
    <li>Получите бесплатный тизер 10 секунд или полный ролик 28 секунд в «СмитРан Про» — в Telegram или скачайте с сайта.</li>
  </ol>
  <p>Пока сборка Маршрутов года закрыта, данные доступны через REST API v1 и MCP-сервер: агент может забрать пробежки, GPS-потоки и форму, помочь собрать свою визуализацию или ролик. <a href="${base}/developers">Подключить MCP и API</a>.</p>
  <p><a href="${base}/learn/kak-perenesti-istoriyu-iz-strava">Как перенести историю из Strava</a> · <a href="${base}/tariffs">Тарифы</a> · <a href="${base}/developers">Разработчикам</a></p>
  <p><a href="${base}/">На главную СмитРан</a></p>
</article></main>${legalFooter}</div>`;
await writePage(
  'marshruty',
  withHead({
    title: 'Маршруты года — 3D-карта пробежек и ролик для соцсетей — СмитРан',
    description:
      'СмитРан собирает ваши GPS-пробежки за год на 3D-карте и глобусе: города, районы, любимые маршруты. Бесплатный тизер 10 секунд, полный ролик 28 секунд в «СмитРан Про». Сборка открыта с 1 декабря по 31 января.',
    path: '/marshruty',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Маршруты — пробежки за год на 3D-карте',
      url: `${SITE}/marshruty`,
      inLanguage: 'ru',
    },
    body: routesBody,
  })
);

// Календарь предстоящих забегов (только одобренные в кабинете)
let races = [];
try {
  const data = await fetchJson(`${API}/race-calendar?limit=200`);
  races = Array.isArray(data.items) ? data.items : [];
} catch (error) {
  console.warn('prerender: календарь забегов недоступен', error.message);
}
const raceRows = races
  .map((item) => {
    const place = [item.city, item.region].filter(Boolean).join(', ') || 'Россия';
    const meta = [
      place,
      item.distances,
      item.verified_at ? 'проверено редакцией' : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const label = `${item.editor_pick ? '★ ' : ''}${item.title}`;
    const title = item.url
      ? `<a href="${esc(item.url)}">${esc(label)}</a>`
      : esc(label);
    const note = item.editor_note
      ? `<br><em>${esc(item.editor_note)}</em>`
      : '';
    return `<li><b>${fmtDate(item.date)}</b> — ${title}${note}<br><span>${esc(meta)}</span></li>`;
  })
  .join('\n');
const racesBody = `<div class="knowledge-page">${knowledgeHeader}<main class="knowledge-main">
  <div class="knowledge-head"><div><div class="landing-kicker">Календарь</div><h1>Предстоящие забеги</h1></div></div>
  ${races.length > 0 ? `<ul>${raceRows}</ul>` : '<p>Одобренные забеги пока не опубликованы.</p>'}
</main>${knowledgeFooter}</div>`;
await writePage(
  'races',
  withHead({
    title: 'Календарь забегов России — СмитРан',
    description:
      'Предстоящие беговые старты России: даты, города, дистанции и ссылки на официальные страницы событий.',
    path: '/races',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Календарь забегов России',
      url: `${SITE}/races`,
      inLanguage: 'ru',
    },
    body: racesBody,
  })
);

// Калькулятор темпа и времени (публичная страница для поиска)
const calcFaq = [
  ['Как перевести темп в время на дистанции?', 'Умножьте темп на километр в секундах на дистанцию в километрах. Например, темп 5:30/км (330 секунд) на 10 км даёт 3300 секунд, то есть 55:00.'],
  ['Как перевести время на дистанции в темп?', 'Разделите общее время в секундах на дистанцию в километрах. Например, 42,2 км за 3:52:00 (13920 секунд) — это примерно 5:30 на километр.'],
  ['Почему реальный темп на трассе отличается от расчётного?', 'На результат влияют рельеф, погода, питание, старт с толпой и самочувствие. Для горных трасс смотрите GAP, а для личного прогноза — раздел «Знания» и приложение СмитРан.'],
  ['Можно ли использовать калькулятор для полумарафона и марафона?', 'Да. Выберите пресет дистанции или введите свою — калькулятор покажет темп, скорость и сплиты по километрам.'],
];
const calcBody = `<div class="knowledge-page">${knowledgeHeader}<main class="knowledge-main calc-main">
  <div class="landing-kicker">Калькулятор</div>
  <h1>Калькулятор темпа и времени бега</h1>
  <p class="calc-lead">Введите дистанцию и время — получите темп на километр. Или задайте темп — калькулятор посчитает финишное время и сплиты по километрам для 5 км, 10 км, полумарафона и марафона.</p>
  <div class="calc-card"><p><b>Формула:</b> темп (сек/км) = время (сек) / дистанция (км); время = темп × дистанция.</p><p>Например: 10 км за 55:00 — это 5:30/км и 10,9 км/ч. Марафон за 3:52:00 — это 5:30/км.</p><p><a href="${base}/calculators/pace">Открыть интерактивный калькулятор</a> · <a href="${base}/learn/kak-stroitsya-prognoz">Как строится прогноз</a> · <a href="${base}/learn/gap-i-relef">GAP и рельеф</a></p></div>
  <section class="calc-app"><div class="landing-kicker">Приложение</div><h2>Калькулятор считает темп. СмитРан — вашу форму</h2><p>СмитРан подключает Garmin, COROS, Polar, Suunto, Zepp и Intervals.icu (Apple Watch — через HealthFit), считает CTL 42 дня, ATL 7 дней, TSB, Marathon Shape и прогноз времени с интервалом, строит план к старту и разбирает каждую пробежку: GAP, пульс, сплиты, эффективность и дрейф пульса.</p><p><a href="${base}/tariffs">Тарифы</a> · <a href="${base}/learn/kak-stroitsya-prognoz">Как строится прогноз</a> · <a href="${base}/">Открыть СмитРан</a></p></section>
  <h2>Частые вопросы о темпе</h2>
  ${calcFaq.map(([q,a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
</main>${knowledgeFooter}</div>`;
await writePage(
  'calculators/pace',
  withHead({
    title: 'Калькулятор темпа и времени бега — СмитРан',
    description: 'Перевести темп в время и время в темп: калькулятор для 5 км, 10 км, полумарафона и марафона. Темп на километр, скорость и сплиты.',
    path: '/calculators/pace',
    type: 'website',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Калькулятор темпа и времени бега', url: `${SITE}/calculators/pace`, applicationCategory: 'SportsApplication', operatingSystem: 'Any', inLanguage: 'ru' },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: calcFaq.map(([q,a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
    body: calcBody,
  })
);

const vdotFaq = [
  ['Что такое VDOT?', 'VDOT — оценка аэробной формы по Дэниелсу: результат на соревновательной дистанции переводится в условный показатель VO2max, а по нему считаются тренировочные темпы и эквивалентные результаты на других дистанциях.'],
  ['Насколько точны тренировочные темпы по VDOT?', 'Это ориентир, а не догма. Темпы зависят от рельефа, погоды, самочувствия и индивидуальной реакции на нагрузку. Используйте диапазоны и корректируйте по пульсу и ощущениям.'],
  ['Можно ли вводить результат с тренировки, а не с соревнования?', 'Да, но надёжнее брать честную попытку на соревновании или контрольном старте. Тренировка с паузами и помощь партнёров могут завысить VDOT.'],
  ['Почему для марафона эквивалент может быть оптимистичным?', 'Формула не знает вашего объёма, длинных и устойчивости. Поэтому для марафона смотрите ещё на Marathon Shape и реальный объём подготовки.'],
];
const vdotBody = `<div class="knowledge-page">${knowledgeHeader}<main class="knowledge-main calc-main">
  <div class="landing-kicker">Калькулятор</div>
  <h1>VDOT-калькулятор: темпы тренировок по Дэниелсу</h1>
  <p class="calc-lead">Введите результат на дистанции — калькулятор посчитает VDOT, эквивалентные результаты на 5, 10, 21.1 и 42.2 км и тренировочные темпы: лёгкий, марафонский, пороговый, интервальный и повторный.</p>
  <div class="calc-card"><p><b>Формула:</b> VO2 = −4,6 + 0,182258·v + 0,000104·v², где v — скорость в м/мин; VDOT = VO2 / процент VO2max для длительности результата.</p><p>Например, 10 км за 45:00 дают VDOT около 50,7. Тренировочные темпы по VDOT — ориентир, а не догма.</p><p><a href="${base}/calculators/vdot">Открыть интерактивный VDOT-калькулятор</a> · <a href="${base}/calculators/pace">Калькулятор темпа и времени</a> · <a href="${base}/learn/vdot">VDOT в энциклопедии</a></p></div>
  <h2>Частые вопросы о VDOT</h2>
  ${vdotFaq.map(([q,a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
</main>${knowledgeFooter}</div>`;
await writePage(
  'calculators/vdot',
  withHead({
    title: 'VDOT-калькулятор: темпы тренировок по Дэниелсу — СмитРан',
    description: 'Введите результат на дистанции — получите VDOT, эквивалентные результаты на 5, 10, 21.1 и 42.2 км и тренировочные темпы: лёгкий, марафонский, пороговый, интервальный, повторный.',
    path: '/calculators/vdot',
    type: 'website',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'VDOT-калькулятор по Дэниелсу', url: `${SITE}/calculators/vdot`, applicationCategory: 'SportsApplication', operatingSystem: 'Any', inLanguage: 'ru' },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: vdotFaq.map(([q,a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
    body: vdotBody,
  })
);

const forecastFaq = [
  ['Как калькулятор прогнозирует время на другой дистанции?', 'Он сравнивает два ориентира: пересчёт по VDOT Дэниелса и формулу Ригеля T₂ = T₁ × (D₂/D₁)^1,06. Затем показывает диапазон с запасом на рельеф, погоду и подготовку.'],
  ['Почему прогноз — диапазон, а не одна цифра?', 'Один результат не знает вашего объёма, длинных, восстановления и условий на трассе. Чем длиннее целевая дистанция, тем шире может быть разброс.'],
  ['Чем это отличается от прогноза в приложении СмитРан?', 'Калькулятор даёт общий ориентир по одному результату. Приложение строит персональный прогноз по вашим пробежкам: GAP, пульс, свежесть, качество усилий, погодные поправки и бэктест, с интервалом и объяснением изменений.'],
  ['Подходит ли калькулятор для марафона?', 'Как грубый ориентир — да. Но для марафона важны объём и длинные: смотрите также Marathon Shape и реальную подготовку, а не только пересчёт с 5 или 10 км.'],
];
const forecastBody = `<div class="knowledge-page">${knowledgeHeader}<main class="knowledge-main calc-main">
  <div class="landing-kicker">Калькулятор</div>
  <h1>Калькулятор прогноза времени бега</h1>
  <p class="calc-lead">Введите известный результат и целевую дистанцию — калькулятор покажет ориентировочное время и диапазон по VDOT и формуле Ригеля. Это общая оценка, а не персональный прогноз по вашим тренировкам.</p>
  <div class="calc-card"><p>Формула Ригеля: T₂ = T₁ × (D₂/D₁)^1,06. Второй ориентир — пересчёт через VDOT Дэниелса. Диапазон учитывает расхождение методов и запас на условия.</p><p><a href="${base}/calculators/forecast">Открыть интерактивный калькулятор прогноза</a> · <a href="${base}/calculators/pace">Калькулятор темпа</a> · <a href="${base}/calculators/vdot">VDOT-калькулятор</a> · <a href="${base}/learn/kak-stroitsya-prognoz">Как строится прогноз</a></p></div>
  <h2>Частые вопросы о прогнозе</h2>
  ${forecastFaq.map(([q,a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
</main>${knowledgeFooter}</div>`;
await writePage(
  'calculators/forecast',
  withHead({
    title: 'Калькулятор прогноза времени бега — СмитРан',
    description: 'Узнайте ориентировочное время на 5, 10, 21.1 или 42.2 км по известному результату. Расчёт по VDOT и Riegel с честным диапазоном.',
    path: '/calculators/forecast',
    type: 'website',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Калькулятор прогноза времени бега', url: `${SITE}/calculators/forecast`, applicationCategory: 'SportsApplication', operatingSystem: 'Any', inLanguage: 'ru' },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: forecastFaq.map(([q,a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
    body: forecastBody,
  })
);

const hrFaq = [
  ['Как рассчитать пульсовые зоны для бега?', 'Нужно знать максимальный пульс и, желательно, пульс покоя. Максимальный пульс можно оценить по формуле Танаки: 208 − 0,7 × возраст, либо взять из теста/часов. Затем зоны считаются в процентах от максимума или по резерву пульса (метод Карвонена).'],
  ['Чем отличается метод Карвонена от метода Танака?', 'Карвонен считает зоны от резерва пульса: пульс покоя + (HRmax − пульс покоя) × процент зоны. Танака — это формула оценки максимального пульса по возрасту; зоны по ней считаются как процент от полученного максимума.'],
  ['Какие зоны пульса использовать для лёгкого бега и интервалов?', 'Лёгкий бег обычно держат в зоне 1–2 (около 50–70% HRmax или ниже аэробного порога), а интервалы и пороговую работу — в зонах 4–5. Точные границы лучше уточнить по лактатному тесту или у тренера.'],
  ['Это медицинская рекомендация?', 'Нет. Калькулятор даёт ориентировочные зоны по формулам. Индивидуальные реакции на пульс зависят от тренированности, здоровья, погоды и препаратов; при проблемах с сердцем или давлением нужна консультация врача.'],
];
const hrBody = `<div class="knowledge-page">${knowledgeHeader}<main class="knowledge-main calc-main">
  <div class="landing-kicker">Калькулятор</div>
  <h1>Калькулятор пульсовых зон для бега</h1>
  <p class="calc-lead">Введите возраст, пульс покоя и максимальный пульс (или оставьте максимум пустым — посчитаем по формуле Танаки). Калькулятор покажет пять пульсовых зон по методам % HRmax, Карвонена и Танака.</p>
  <div class="calc-card"><p>Формула Танаки для HRmax: 208 − 0,7 × возраст. Карвонен: пульс покоя + (HRmax − пульс покоя) × процент зоны. % HRmax: процент от максимального пульса. Это ориентиры, а не медицинская рекомендация.</p><p><a href="${base}/calculators/hr-zones">Открыть интерактивный калькулятор пульсовых зон</a> · <a href="${base}/calculators/pace">Калькулятор темпа</a> · <a href="${base}/calculators/vdot">VDOT-калькулятор</a> · <a href="${base}/calculators/forecast">Прогноз времени</a></p></div>
  <h2>Частые вопросы о пульсовых зонах</h2>
  ${hrFaq.map(([q,a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
</main>${knowledgeFooter}</div>`;
await writePage(
  'calculators/hr-zones',
  withHead({
    title: 'Калькулятор пульсовых зон для бега — СмитРан',
    description: 'Рассчитайте пульсовые зоны для бега по возрасту, пульсу покоя и максимальному пульсу: методы Карвонена, Танака и % от HRmax. Таблица 5 зон и пояснения.',
    path: '/calculators/hr-zones',
    type: 'website',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Калькулятор пульсовых зон для бега', url: `${SITE}/calculators/hr-zones`, applicationCategory: 'SportsApplication', operatingSystem: 'Any', inLanguage: 'ru' },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: hrFaq.map(([q,a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
    body: hrBody,
  })
);

// Главная: статический блок под SPA, чтобы робот увидел описание, план и FAQ.
const homeFaq = [
  {
    q: 'Что такое СмитРан?',
    a: 'Беговой сервис для аналитики и подготовки к стартам: собирает пробежки из часов и приложений, показывает форму и нагрузку, считает прогноз времени и помогает строить план.',
  },
  {
    q: 'Какие часы и приложения поддерживаются?',
    a: 'Garmin, COROS, Polar, Suunto, Zepp и Intervals.icu. Также можно загрузить архив Strava, файлы FIT, GPX и TCX.',
  },
  {
    q: 'Как строится план подготовки?',
    a: 'План генерируется автоматически под выбранную дистанцию — 5, 10, 21,1 или 42,2 км — по вашим пробежкам: объёму, длинным, качеству и пульсу. План обновляется по факту выполнения.',
  },
  {
    q: 'Сколько стоит СмитРан?',
    a: 'Есть бесплатный тариф «Старт» с дневником, синхронизацией и базовым прогнозом. «СмитРан Про» добавляет расширенные планы, ИИ-разбор и глубокую аналитику.',
  },
  {
    q: 'Как считается прогноз времени?',
    a: 'По вашим пробежкам: модель учитывает GAP и рельеф, пульс, свежесть, качество усилий, погодную поправку и проверяет себя на прошлых данных. Поэтому показывается интервал, а не одна гарантированная цифра.',
  },
  {
    q: 'Есть ли API и MCP для агентов?',
    a: 'Да. В «СмитРан Про» доступен личный API с токенами и MCP-сервер для OpenCode, Claude Code, Cursor и других клиентов. Документация — в разделе «Разработчикам».',
  },
  {
    q: 'Можно ли перенести уже накопленную историю?',
    a: 'Да: через Intervals.icu, архив Strava, файлы FIT/GPX/TCX или HealthFit для Apple Watch. Подключение не обязательно — можно просто загрузить архив.',
  },
];

const homeLinks = items
  .slice(0, 5)
  .map((item) => `<li><a href="${urlFor(item.slug)}">${esc(item.title)}</a></li>`)
  .join('');

const homeBody = `<main class="knowledge-main">
  <div class="landing-kicker">Персональный план подготовки</div>
  <h1>План подготовки, собранный из ваших пробежек</h1>
  <p>СмитРан анализирует ваши пробежки и автоматически строит план под выбранную дистанцию — 5, 10, 21,1 или 42,2 км. Внутри — прогноз к старту, нагрузка, восстановление и подстройка плана по факту.</p>
  <p>Garmin, COROS, Polar, Suunto, Zepp, Intervals.icu · импорт Strava-архива.</p>
  <p><a href="${base}/tariffs">Тарифы</a> · <a href="${base}/offer">Оферта</a> · <a href="${base}/terms">Соглашение</a> · <a href="${base}/requisites">Реквизиты</a> · <a href="${base}/developers">Разработчикам</a> · <a href="${base}/about">Об авторе</a> · <a href="${base}/privacy">Политика конфиденциальности</a></p>
  <p><a href="${base}/learn">Статьи и энциклопедия</a> · <a href="${base}/races">Забеги</a> · <a href="${base}/calculators/pace">Калькулятор темпа</a> · <a href="${base}/calculators/vdot">VDOT-калькулятор</a> · <a href="${base}/calculators/forecast">Прогноз времени</a> · <a href="${base}/calculators/hr-zones">Пульсовые зоны</a></p>
  <h2>Материалы</h2>
  <ul>${homeLinks}</ul>
  <h2>Частые вопросы</h2>
  ${homeFaq
    .map(
      (item) =>
        `<details><summary>${esc(item.q)}</summary><p>${esc(item.a)}</p></details>`
    )
    .join('\n  ')}
</main>`;

const homeHtml = withHead({
  title: 'СмитРан — персональный план подготовки к забегу по вашим пробежкам',
  description:
    'СмитРан строит персональный план подготовки к 5, 10, 21.1 или 42.2 км по вашим пробежкам, считает прогноз времени и показывает беговую форму.',
  path: '/',
  jsonLd: [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'СмитРан',
      alternateName: 'smthrun',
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
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: homeFaq.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    },
  ],
  body: homeBody,
});
await writeFile(join(DIST, 'index.html'), homeHtml);

// «Об авторе»: если страница включена в API, отдаём полноценный статический
// текст для поисковиков; иначе — SPA-оболочку.
function aboutParagraphs(text) {
  return String(text || '')
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `<p>${inline(part)}</p>`)
    .join('');
}

let aboutHtml = null;
try {
  const aboutData = await fetchJson(`${API}/about`);
  const content = aboutData?.content;
  if (aboutData?.ok && content) {
    const sections = Array.isArray(content.sections) ? content.sections : [];
    const timeline = Array.isArray(content.timeline) ? content.timeline : [];
    const aboutBody = `<div class="knowledge-page about-page">${knowledgeHeader}<main class="about-main">
      <section class="about-hero">
        <div class="about-hero-copy">
          <div class="landing-kicker">${esc(content.kicker ?? 'Об авторе')}</div>
          <h1>${esc(content.title ?? 'Кто делает СмитРан')}</h1>
          <div class="about-subtitle">${esc(content.subtitle ?? '')}</div>
          <div class="about-lead">${aboutParagraphs(content.lead)}</div>
        </div>
        ${
          content.photoUrl
            ? `<div class="about-hero-card"><img src="${esc(content.photoUrl)}" alt="${esc(content.subtitle ?? 'Алексей Кузнецов')}" class="about-photo" /><b>Алексей Кузнецов</b><span>разработчик · юрист · марафонец</span></div>`
            : ''
        }
      </section>
      ${
        timeline.length > 0
          ? `<section class="about-timeline" aria-label="Коротко обо мне">${timeline
              .map(
                (item) =>
                  `<div class="about-timeline-item"><b>${esc(item.label)}</b><span>${esc(item.text)}</span></div>`
              )
              .join('')}</section>`
          : ''
      }
      <section class="about-sections">${sections
        .map(
          (section, index) =>
            `<article class="about-section${index === 0 ? ' is-wide' : ''}"><h2>${esc(section.title)}</h2>${aboutParagraphs(section.body)}</article>`
        )
        .join('')}</section>
      <section class="about-tech"><h2>${esc(content.techTitle ?? 'Из чего сделан СмитРан')}</h2>${aboutParagraphs(content.techText)}</section>
      ${content.closing ? `<blockquote class="about-closing">${esc(content.closing)}</blockquote>` : ''}
      <div class="about-links">
        <a href="${base}/developers">API и MCP для агентов</a>
        <a href="${base}/learn?type=article">Статьи о беге</a>
        <a href="${base}/requisites">Реквизиты</a>
        <a href="mailto:i@casebookkiller.ru">Написать автору</a>
      </div>
    </main>${knowledgeFooter}</div>`;
    aboutHtml = withHead({
      title: `${content.title ?? 'Кто делает СмитРан'} — СмитРан`,
      description:
        content.subtitle ||
        'Кто делает СмитРан: разработчик, юрист и марафонец.',
      path: '/about',
      type: 'profile',
      image: content.photoUrl || undefined,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: content.title ?? 'Кто делает СмитРан',
        description: content.subtitle ?? '',
        url: `${SITE}/about`,
        inLanguage: 'ru',
        mainEntity: {
          '@type': 'Person',
          name: 'Алексей Кузнецов',
          jobTitle: 'Разработчик, юрист, марафонец',
          url: `${SITE}/about`,
          image: content.photoUrl || undefined,
        },
      },
      body: aboutBody,
    });
  }
} catch {
  /* страница выключена или API недоступен — оставим SPA-оболочку */
}
if (!aboutHtml) {
  aboutHtml = template
    .replace(
      /<title>[\s\S]*?<\/title>/,
      '<title>Об авторе — СмитРан</title>'
    )
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      '<meta name="description" content="Кто делает СмитРан: разработчик, юрист и марафонец." />'
    );
}
await writePage('about', aboutHtml);

console.log(`prerender: ${pages} материалов + список + главная`);
