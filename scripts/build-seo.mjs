// scripts/build-seo.mjs
//
// SEO-файлы после сборки:
//  - свой домен (SITE_BASE=/): robots.txt с sitemap + sitemap.xml из API;
//  - GitHub Pages (SITE_BASE=/smithrun/): robots.txt с Disallow (зеркало)
//    и 404.html — копия index.html, чтобы работали реальные пути.
//
// Запуск: node scripts/build-seo.mjs   (после vite build)

import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const SITE = 'https://smthrun.ru';
const API = process.env.SITE_API_BASE || 'https://api.smthrun.ru';
const base = process.env.SITE_BASE ?? '/smithrun/';
const isMirror = base !== '/';

await writeFile(
  join(DIST, 'robots.txt'),
  isMirror
    ? `# Зеркало сайта. Основной адрес: ${SITE}/\nUser-agent: *\nDisallow: /\n`
    : `User-agent: *\nAllow: /\n\nUser-agent: Yandex\nAllow: /\nClean-param: utm_source&utm_medium&utm_campaign&utm_term&utm_content&yclid&gclid\n\nSitemap: ${SITE}/sitemap.xml\n`
);
console.log(`robots.txt: ${isMirror ? 'закрыт (зеркало)' : 'открыт'}`);

if (isMirror) {
  // Pages: неизвестные пути отдаёт 404.html — там тот же SPA.
  await copyFile(join(DIST, 'index.html'), join(DIST, '404.html'));
  console.log('404.html: создан для GitHub Pages');
} else {
  let items = [];
  try {
    const res = await fetch(`${API}/knowledge?limit=200`);
    if (res.ok) {
      const data = await res.json();
      items = Array.isArray(data.items) ? data.items : [];
    }
  } catch (error) {
    console.warn('sitemap: не удалось получить материалы', error.message);
  }

  let aboutEnabled = false;
  try {
    const aboutRes = await fetch(`${API}/about`);
    if (aboutRes.ok) {
      const aboutData = await aboutRes.json();
      aboutEnabled = Boolean(aboutData?.ok && aboutData?.content);
    }
  } catch {
    /* если API недоступен — просто не добавляем страницу */
  }

  const urls = [
    { loc: `${SITE}/`, priority: '1.0', changefreq: 'weekly' },
    { loc: `${SITE}/learn`, priority: '0.8', changefreq: 'weekly' },
    { loc: `${SITE}/races`, priority: '0.7', changefreq: 'weekly' },
    { loc: `${SITE}/calculators/pace`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE}/calculators/vdot`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE}/calculators/forecast`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE}/calculators/hr-zones`, priority: '0.8', changefreq: 'monthly' },
    ...(aboutEnabled
      ? [{ loc: `${SITE}/about`, priority: '0.5', changefreq: 'monthly' }]
      : []),
    { loc: `${SITE}/tariffs`, priority: '0.6', changefreq: 'monthly' },
    { loc: `${SITE}/offer`, priority: '0.4', changefreq: 'yearly' },
    { loc: `${SITE}/requisites`, priority: '0.4', changefreq: 'yearly' },
    { loc: `${SITE}/marshruty`, priority: '0.7', changefreq: 'monthly' },
    { loc: `${SITE}/developers`, priority: '0.5', changefreq: 'monthly' },
    { loc: `${SITE}/privacy`, priority: '0.3', changefreq: 'yearly' },
    ...items.map((item) => ({
      loc: `${SITE}/learn/${item.slug}`,
      lastmod: (item.updated_at ?? item.published_at ?? '').slice(0, 10),
      priority: item.type === 'article' ? '0.7' : '0.6',
      changefreq: 'monthly',
    })),
  ];

  const body = urls
    .map(
      (url) =>
        `  <url>\n    <loc>${url.loc}</loc>\n` +
        (url.lastmod ? `    <lastmod>${url.lastmod}</lastmod>\n` : '') +
        `    <changefreq>${url.changefreq}</changefreq>\n` +
        `    <priority>${url.priority}</priority>\n  </url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
  await writeFile(join(DIST, 'sitemap.xml'), xml);
  console.log(`sitemap.xml: ${urls.length} адресов`);
}
