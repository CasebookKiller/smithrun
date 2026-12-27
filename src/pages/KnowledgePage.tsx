// src/pages/KnowledgePage.tsx

import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { Button } from 'primereact/button';

import {
  api,
  type KnowledgeItem,
  type KnowledgeType,
} from '../api';
import AppIcon from '../components/AppIcon';
import ChartFigure from '../components/ChartFigure';
import BrandLogo from '../components/BrandLogo';
import ChannelLinks from '../components/ChannelLinks';
import { fmtDay } from '../lib/format';
import { mathToPlain, renderMath } from '../lib/math';
import { learnPath, withBase } from '../lib/router';
import { useSeo } from '../lib/seo';
import LogoSpinner from '../components/LogoSpinner';

const TABS: Array<{ key: KnowledgeType; label: string }> = [
  { key: 'article', label: 'Статьи' },
  { key: 'term', label: 'Энциклопедия' },
  { key: 'person', label: 'Личности' },
  { key: 'event', label: 'События' },
];

interface KnowledgeSeed {
  entry?: KnowledgeItem;
  items?: KnowledgeItem[];
  listType?: KnowledgeType;
}

const SEED: KnowledgeSeed | null =
  typeof window !== 'undefined'
    ? ((window as unknown as { __SMITHRUN_SEED__?: KnowledgeSeed })
        .__SMITHRUN_SEED__ ?? null)
    : null;

function renderInline(text: string) {
  const parts = text.split(
    /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\$[^$]+\$)/g
  );
  return parts.map((part, index) => {
    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      return (
        <span
          key={index}
          className="knowledge-math-inline"
          dangerouslySetInnerHTML={{
            __html: renderMath(part.slice(1, -1)),
          }}
        />
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      // Внутри жирного может быть ссылка или код — разбираем рекурсивно.
      return <strong key={index}>{renderInline(part.slice(2, -2))}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const href = link[2];
      const internal =
        href.startsWith('#') ||
        (href.startsWith('/') && !href.startsWith('//'));
      const resolved =
        internal && href.startsWith('/') ? withBase(href) : href;
      return (
        <a
          key={index}
          href={resolved}
          {...(internal ? {} : { target: '_blank', rel: 'noreferrer' })}
        >
          {link[1]}
        </a>
      );
    }
    return part;
  });
}

function splitMarkdownBlocks(body: string): string[] {
  const blocks: string[] = [];
  let current: string[] = [];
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

function codeLanguageLabel(language: string): string {
  const key = language.trim().toLowerCase();
  const labels: Record<string, string> = {
    sh: 'Shell',
    bash: 'Shell',
    shell: 'Shell',
    zsh: 'Shell',
    powershell: 'PowerShell',
    ps1: 'PowerShell',
    cmd: 'CMD',
    bat: 'Batch',
    json: 'JSON',
    jsonc: 'JSONC',
    js: 'JavaScript',
    javascript: 'JavaScript',
    ts: 'TypeScript',
    typescript: 'TypeScript',
    py: 'Python',
    python: 'Python',
    html: 'HTML',
    css: 'CSS',
    yaml: 'YAML',
    yml: 'YAML',
    sql: 'SQL',
  };
  return labels[key] ?? (language ? language.toUpperCase() : 'Код');
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const done = () => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    };
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        done();
        return;
      }
    } catch {
      /* попробуем запасной способ */
    }
    const area = document.createElement('textarea');
    area.value = code;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
      done();
    } catch {
      /* игнорируем */
    }
    document.body.removeChild(area);
  };
  return (
    <div className="knowledge-code-block">
      <div className="knowledge-code-head">
        <span className="knowledge-code-lang">
          {codeLanguageLabel(language)}
        </span>
        <button
          type="button"
          className={`knowledge-code-copy${copied ? ' is-copied' : ''}`}
          onClick={() => void copy()}
          aria-label="Скопировать код"
        >
          {copied ? 'Скопировано' : 'Копировать'}
        </button>
      </div>
      <pre className="knowledge-code">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderBody(body: string) {
  const blocks = splitMarkdownBlocks(body);
  return blocks.map((block, index) => {
    const text = block.trim();
    if (!text) return null;
    const fenced = text.match(/^```([a-zA-Z0-9_-]*)\n([\s\S]*?)\n```$/);
    if (fenced) {
      return (
        <CodeBlock
          key={index}
          code={fenced[2]}
          language={fenced[1]}
        />
      );
    }
    if (text.split('\n').every((line) => line.trim().startsWith('>'))) {
      const lines = text
        .split('\n')
        .map((line) => line.trim().replace(/^>\s?/, ''));
      return (
        <blockquote key={index} className="knowledge-quote">
          {lines.map((line, i) => (
            <span key={i}>
              {renderInline(line)}
              {i < lines.length - 1 && <br />}
            </span>
          ))}
        </blockquote>
      );
    }
    if (text.startsWith('#### ')) {
      return <h4 key={index}>{renderInline(text.slice(5))}</h4>;
    }
    if (text.startsWith('### ')) {
      return <h3 key={index}>{renderInline(text.slice(4))}</h3>;
    }
    if (text.startsWith('## ')) {
      return <h2 key={index}>{renderInline(text.slice(3))}</h2>;
    }
    if (text.startsWith('# ')) {
      return <h2 key={index}>{renderInline(text.slice(2))}</h2>;
    }
    const blockMath = text.match(/^\$\$([\s\S]+?)\$\$$/);
    if (blockMath) {
      return (
        <div
          key={index}
          className="knowledge-math"
          dangerouslySetInnerHTML={{ __html: renderMath(blockMath[1], true) }}
        />
      );
    }
    const image = text.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (image) {
      if (image[2].includes('/charts/')) {
        return (
          <ChartFigure
            key={index}
            src={image[2]}
            alt={image[1]}
            caption={image[1] || undefined}
          />
        );
      }
      return (
        <figure key={index} className="knowledge-figure">
          <img src={image[2]} alt={image[1]} loading="lazy" />
          {image[1] && <figcaption>{image[1]}</figcaption>}
        </figure>
      );
    }
    const rows = text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (
      rows.length >= 2 &&
      rows.every((line) => line.startsWith('|') && line.endsWith('|'))
    ) {
      const cells = (line: string) =>
        line
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());
      const separator = /^\|?[\s:|-]+\|?$/;
      const header = cells(rows[0]);
      const bodyRows = rows
        .slice(1)
        .filter((line) => !separator.test(line))
        .map(cells);
      return (
        <div key={index} className="knowledge-table-wrap">
          <table className="knowledge-table">
            <thead>
              <tr>
                {header.map((cell, cellIndex) => (
                  <th key={cellIndex}>{renderInline(cell)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{renderInline(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (text.split('\n').every((line) => /^\d+\.\s/.test(line.trim()))) {
      const firstLine = text.split('\n')[0].trim();
      const start = Number(firstLine.match(/^(\d+)\./)?.[1] ?? 1);
      return (
        <ol key={index} start={start > 1 ? start : undefined}>
          {text.split('\n').map((line) => (
            <li key={line}>
              {renderInline(line.trim().replace(/^\d+\.\s*/, ''))}
            </li>
          ))}
        </ol>
      );
    }
    const checklistLines = text.split('\n').map((line) => line.trim());
    if (checklistLines.every((line) => /^-\s+\[[ xX]\]\s?/.test(line))) {
      return (
        <ul key={index} className="knowledge-checklist">
          {checklistLines.map((line, itemIndex) => {
            const match = line.match(/^-\s+\[([ xX])\]\s?(.*)$/);
            const checked = match ? match[1].toLowerCase() === 'x' : false;
            const label = match ? match[2] : line.replace(/^-\s*/, '');
            return (
              <li key={itemIndex} className="knowledge-checklist-item">
                <label>
                  <input type="checkbox" checked={checked} disabled readOnly />
                  <span>{renderInline(label)}</span>
                </label>
              </li>
            );
          })}
        </ul>
      );
    }
    if (text.split('\n').every((line) => line.trim().startsWith('- '))) {
      return (
        <ul key={index}>
          {text.split('\n').map((line) => (
            <li key={line}>{renderInline(line.replace(/^-\s*/, ''))}</li>
          ))}
        </ul>
      );
    }
    const related =
      text.startsWith('**Связанные термины:**') ||
      text.startsWith('**Связанные материалы:**');
    return (
      <p key={index} className={related ? 'knowledge-related' : undefined}>
        {renderInline(text)}
      </p>
    );
  });
}

export default function KnowledgePage({
  brand,
  slug,
  initialTab,
  authenticated,
  onLogin,
  onBack,
}: {
  brand: string;
  slug: string | null;
  initialTab?: KnowledgeType | null;
  authenticated: boolean;
  onLogin: () => void;
  onBack: () => void;
}) {
  const initialType = initialTab ?? 'article';
  const seededEntry =
    slug && SEED?.entry && SEED.entry.slug === slug ? SEED.entry : null;
  const seededList =
    !slug && SEED?.items && SEED.listType === initialType ? SEED.items : null;
  const [tab, setTab] = useState<KnowledgeType>(initialType);
  const [items, setItems] = useState<KnowledgeItem[]>(seededList ?? []);
  const [entry, setEntry] = useState<KnowledgeItem | null>(seededEntry);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(
    slug ? !seededEntry : !seededList
  );
  const [error, setError] = useState(false);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setError(false);
    if (slug) {
      if (SEED?.entry && SEED.entry.slug === slug) {
        setEntry(SEED.entry);
        setLoading(false);
        return;
      }
      setLoading(true);
      setEntry(null);
      api
        .knowledgeEntry(slug)
        .then((res) => setEntry(res.item))
        .catch(() => setError(true))
        .finally(() => setLoading(false));
      return;
    }
    setEntry(null);
    const q = query.trim();
    if (!q && SEED?.items && SEED.listType === tab) {
      setItems(SEED.items);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = window.setTimeout(
      () => {
        api
          .knowledgeList(
            q.length >= 2 ? { q, limit: 200 } : { type: tab, limit: 200 }
          )
          .then((res) => setItems(res.items))
          .catch(() => setError(true))
          .finally(() => setLoading(false));
      },
      q.length >= 2 ? 250 : 0
    );
    return () => window.clearTimeout(timer);
  }, [slug, tab, query]);

  const seoPath = slug
    ? `/learn/${slug}`
    : `/learn${tab ? `?type=${tab}` : ''}`;

  const seoTitle = entry
    ? `${entry.title} — ${brand}`
    : `Статьи и энциклопедия — ${brand}`;
  const seoDescription =
    mathToPlain(entry?.excerpt ?? '') ||
    'Статьи и энциклопедия о беге: методика тренировок, термины и разборы.';

  const goBack = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const from = (window.history.state as { from?: unknown } | null)?.from;
    if (typeof from === 'string' && from) {
      event.preventDefault();
      window.history.back();
    }
  };

  const seoJsonLd = useMemo(() => {
    const base = 'https://smthrun.ru';
    const breadcrumbs = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Главная', item: `${base}/` },
        { '@type': 'ListItem', position: 2, name: 'Знания', item: `${base}/learn` },
        ...(entry
          ? [
              {
                '@type': 'ListItem',
                position: 3,
                name: entry.title,
                item: `${base}${seoPath}`,
              },
            ]
          : []),
      ],
    };
    if (!entry) {
      return [
        breadcrumbs,
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Статьи и энциклопедия',
          url: `${base}/learn`,
          inLanguage: 'ru',
        },
      ];
    }
    if (entry.type === 'person') {
      return [
        breadcrumbs,
        {
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: entry.title,
          description: entry.excerpt ? mathToPlain(entry.excerpt) : undefined,
          url: `${base}${seoPath}`,
        },
      ];
    }
    if (entry.type === 'term') {
      return [
        breadcrumbs,
        {
          '@context': 'https://schema.org',
          '@type': 'DefinedTerm',
          name: entry.title,
          description: entry.excerpt ? mathToPlain(entry.excerpt) : undefined,
          inDefinedTermSet: {
            '@type': 'DefinedTermSet',
            name: 'Энциклопедия бега',
            url: `${base}/learn?type=term`,
          },
          url: `${base}${seoPath}`,
        },
      ];
    }
    return [
      breadcrumbs,
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: entry.title,
        description: entry.excerpt ? mathToPlain(entry.excerpt) : undefined,
        datePublished: entry.published_at ?? undefined,
        dateModified: entry.updated_at ?? undefined,
        inLanguage: 'ru',
        mainEntityOfPage: `${base}${seoPath}`,
        image: entry.cover_url ?? undefined,
        author: { '@type': 'Organization', name: brand },
        publisher: {
          '@type': 'Organization',
          name: brand,
          logo: `${base}/icons/icon-512.png`,
        },
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry?.id, seoPath]);

  useSeo({
    title: seoTitle,
    description: seoDescription,
    path: seoPath,
    type: entry ? (entry.type === 'person' ? 'profile' : 'article') : 'website',
    image: entry?.cover_url ?? null,
    jsonLd: seoJsonLd,
  });

  return (
    <div className="knowledge-page">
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

      <main className="knowledge-main">
        {slug ? (
          loading ? (
            <div className="landing-empty"><LogoSpinner />Загружаем материал…</div>
          ) : error || !entry ? (
            <div className="landing-empty">
              Материал не найден.{' '}
              <a href={learnPath()}>Вернуться в знания</a>
            </div>
          ) : (
            <article className="knowledge-entry">
              <div className="knowledge-nav">
                <a
                  className="knowledge-back"
                  href={learnPath()}
                  onClick={goBack}
                >
                  <AppIcon name="arrow_back" size={16} /> Назад
                </a>
                <a className="knowledge-back is-muted" href={learnPath()}>
                  Все материалы
                </a>
              </div>
              {entry.cover_url && (
                <img
                  src={entry.cover_url}
                  alt=""
                  className={
                    entry.cover_url.endsWith('.svg')
                      ? 'knowledge-cover is-diagram'
                      : 'knowledge-cover'
                  }
                />
              )}
              <div className="knowledge-meta">
                {entry.published_at
                  ? fmtDay(entry.published_at)
                  : 'черновик'}
                {entry.tags.length > 0 && ` · ${entry.tags.join(', ')}`}
              </div>
              <h1>{entry.title}</h1>
              {entry.excerpt && (
                <div className="knowledge-excerpt">{renderInline(entry.excerpt)}</div>
              )}
              <div className="knowledge-body">{renderBody(entry.body ?? '')}</div>
              {!authenticated && (
                <div className="knowledge-cta">
                  <b>Хочешь план и прогноз под свой старт?</b>
                  <span>
                    Войди — и получи оценку формы, план и календарь
                    выполнения.
                  </span>
                  <Button onClick={onLogin}>Войти</Button>
                </div>
              )}
            </article>
          )
        ) : (
          <>
            <div className="knowledge-head">
              <div>
                <div className="landing-kicker">Знания</div>
                <h1>Статьи и энциклопедия</h1>
              </div>

            </div>

            <div className="knowledge-search">
              <AppIcon name="search" size={18} />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Поиск по статьям и терминам"
                aria-label="Поиск по знаниям"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Очистить поиск"
                  onClick={() => setQuery('')}
                >
                  <AppIcon name="close" size={16} />
                </button>
              )}
            </div>

            {query.trim().length >= 2 ? (
              <div className="knowledge-search-result">
                {loading
                  ? 'Ищем…'
                  : `Найдено: ${items.length}`}
              </div>
            ) : (
              <div className="prep-tabs knowledge-tabs">
              {TABS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`prep-tab${tab === item.key ? ' is-active' : ''}`}
                  onClick={() => {
                    setTab(item.key);
                    window.history.replaceState(
                      null,
                      '',
                      withBase(`/learn?type=${item.key}`)
                    );
                  }}
                >
                  {item.label}
                </button>
              ))}
              </div>
            )}

            {loading ? (
              <div className="landing-empty"><LogoSpinner />Загружаем…</div>
            ) : error ? (
              <div className="landing-empty">Не удалось загрузить материалы.</div>
            ) : items.length === 0 ? (
              <div className="landing-empty">Пока пусто — материалы скоро появятся.</div>
            ) : (
              <div className="knowledge-grid">
                {items.map((item) => (
                  <a
                    className="knowledge-card"
                    href={learnPath(item.slug)}
                    key={item.id}
                  >
                    {item.cover_url && (
                      <img src={item.cover_url} alt="" loading="lazy" />
                    )}
                    <span className="knowledge-card-type">
                      {item.type === 'article'
                        ? 'статья'
                        : item.type === 'term'
                          ? 'термин'
                          : item.type === 'person'
                            ? 'личность'
                            : 'событие'}
                    </span>
                    <b>{item.title}</b>
                    {item.excerpt && <span>{renderInline(item.excerpt)}</span>}
                  </a>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <footer className="landing-footer">
        <span>{brand} · знания</span>
        <ChannelLinks />
        <a href={learnPath()}>Статьи</a>
        <a href={learnPath()}>Энциклопедия</a>
        <a href={withBase('/calculators/pace')}>Калькулятор темпа</a>
        <a href={withBase('/calculators/vdot')}>VDOT-калькулятор</a>
        <a href={withBase('/calculators/forecast')}>Прогноз времени</a>
        <a href={withBase('/calculators/hr-zones')}>Пульсовые зоны</a>
        <a href={withBase('/privacy')}>Политика конфиденциальности</a>
      </footer>
    </div>
  );
}
