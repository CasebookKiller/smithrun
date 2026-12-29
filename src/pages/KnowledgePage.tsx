// src/pages/KnowledgePage.tsx

import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { Button } from 'primereact/button';

import {
  api,
  type KnowledgeItem,
  type KnowledgeSearchItem,
  type KnowledgeSearchResult,
  type KnowledgeType,
  type PublicRaceItem,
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
import PublicHeader from '../components/PublicHeader';

const TABS: Array<{ key: KnowledgeType; label: string }> = [
  { key: 'article', label: 'Статьи' },
  { key: 'term', label: 'Энциклопедия' },
  { key: 'person', label: 'Личности' },
  { key: 'event', label: 'События' },
];

const TYPE_LABELS: Record<KnowledgeType, string> = {
  article: 'Статьи',
  term: 'Энциклопедия',
  person: 'Личности',
  event: 'События',
};

const POPULAR_TOPICS = [
  'марафон',
  'план',
  'прогноз',
  'пульс',
  'восстановление',
  'основы',
];

function Highlight({ text, query }: { text: string; query?: string }) {
  const q = (query ?? '').trim();
  if (!q) return <>{text}</>;
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: React.ReactNode[] = [];
  let start = 0;
  let index = lower.indexOf(needle);
  let key = 0;
  while (index >= 0) {
    if (index > start) parts.push(text.slice(start, index));
    parts.push(
      <mark key={`m-${key++}`} className="kn-mark">
        {text.slice(index, index + needle.length)}
      </mark>
    );
    start = index + needle.length;
    index = lower.indexOf(needle, start);
  }
  if (start < text.length) parts.push(text.slice(start));
  return <>{parts}</>;
}

function plainSearchText(value: string): string {
  return value
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, ' ')
    .replace(/[*_`>#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function KnowledgeCard({
  item,
  query,
}: {
  item: KnowledgeSearchItem;
  query?: string;
}) {
  const rawExcerpt = item.snippet || item.excerpt || '';
  const excerpt = query ? plainSearchText(rawExcerpt) : rawExcerpt;
  return (
    <a className="knowledge-card" href={learnPath(item.slug)}>
      {item.cover_url && <img src={item.cover_url} alt="" loading="lazy" />}
      <span className="knowledge-card-type">
        {item.type === 'article'
          ? 'статья'
          : item.type === 'term'
            ? 'термин'
            : item.type === 'person'
              ? 'личность'
              : 'событие'}
      </span>
      <b>
        <Highlight text={item.title} query={query} />
      </b>
      {excerpt && (
        <span>
          {query ? <Highlight text={excerpt} query={query} /> : renderInline(excerpt)}
        </span>
      )}
    </a>
  );
}

function RaceResultCard({
  race,
  query,
}: {
  race: PublicRaceItem;
  query?: string;
}) {
  const place = [race.city, race.region].filter(Boolean).join(', ');
  const content = (
    <>
      <span className="kn-race-top">
        <span className="knowledge-card-type">забег</span>
        <span className="kn-race-date">{fmtDay(race.date)}</span>
      </span>
      <b>
        <Highlight text={race.title} query={query} />
      </b>
      {place && (
        <span className="kn-race-meta">
          <Highlight text={place} query={query} />
        </span>
      )}
      {race.distances && (
        <span className="kn-race-dist">
          <Highlight text={race.distances} query={query} />
        </span>
      )}
      {race.editor_note && <span className="kn-race-note">{race.editor_note}</span>}
    </>
  );
  if (race.url) {
    return (
      <a className="kn-race-card" href={race.url} target="_blank" rel="noreferrer">
        {content}
      </a>
    );
  }
  return (
    <a className="kn-race-card" href={withBase('/races')}>
      {content}
    </a>
  );
}

interface KnowledgeSeed {
  entry?: KnowledgeItem;
  items?: KnowledgeItem[];
  listType?: KnowledgeType;
  beginner?: KnowledgeItem[];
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
  const [query, setQuery] = useState(() => {
    if (slug || typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('q') ?? '';
  });
  const [loading, setLoading] = useState(
    slug ? !seededEntry : !seededList
  );
  const [error, setError] = useState(false);
  const [searchResult, setSearchResult] = useState<KnowledgeSearchResult | null>(
    null
  );
  const [beginnerItems, setBeginnerItems] = useState<KnowledgeItem[]>(
    SEED?.beginner ?? []
  );
  const [relatedItems, setRelatedItems] = useState<KnowledgeItem[]>([]);
  const [heroPool, setHeroPool] = useState<KnowledgeItem[]>(() =>
    (seededList ?? []).filter((item) => item.cover_url).slice(0, 12)
  );
  const [heroOffset, setHeroOffset] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [heroFx, setHeroFx] = useState(false);

  useEffect(() => {
    if (slug || heroPool.length >= 4) return;
    let alive = true;
    api
      .knowledgeList({ type: 'article', limit: 12 })
      .then((res) => {
        if (alive) {
          setHeroPool(res.items.filter((item) => item.cover_url).slice(0, 12));
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [slug, heroPool.length]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setHeroFx(!reduced.matches);
    sync();
    reduced.addEventListener('change', sync);
    return () => reduced.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!heroFx || heroPaused || heroPool.length < 4) return;
    const timer = window.setInterval(
      () => setHeroOffset((value) => (value + 1) % heroPool.length),
      5200
    );
    return () => window.clearInterval(timer);
  }, [heroFx, heroPaused, heroPool.length]);

  const heroCards =
    heroPool.length >= 3
      ? [0, 1, 2].map((slot) => heroPool[(heroOffset + slot) % heroPool.length])
      : [];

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
      setSearchResult(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = window.setTimeout(
      () => {
        if (q.length >= 2) {
          api
            .knowledgeSearch(q)
            .then((res) => {
              setSearchResult(res);
              setItems([]);
            })
            .catch(() => setError(true))
            .finally(() => setLoading(false));
        } else {
          setSearchResult(null);
          api
            .knowledgeList({ type: tab, limit: 200 })
            .then((res) => setItems(res.items))
            .catch(() => setError(true))
            .finally(() => setLoading(false));
        }
      },
      q.length >= 2 ? 220 : 0
    );
    return () => window.clearTimeout(timer);
  }, [slug, tab, query]);

  useEffect(() => {
    if (slug || SEED?.beginner?.length) return;
    api
      .knowledgeList({ rubric: 'beginner', limit: 6 })
      .then((res) => setBeginnerItems(res.items))
      .catch(() => undefined);
  }, [slug]);

  useEffect(() => {
    if (!entry) {
      setRelatedItems([]);
      return;
    }
    let alive = true;
    const tag = entry.tags?.[0];
    const params = tag ? { tag, limit: 6 } : { type: entry.type, limit: 6 };
    api
      .knowledgeList(params)
      .then((res) => {
        if (alive) {
          setRelatedItems(
            res.items.filter((item) => item.id !== entry.id).slice(0, 3)
          );
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [entry?.id]);

  useEffect(() => {
    if (slug || typeof window === 'undefined') return;
    const q = query.trim();
    const next =
      q.length >= 2
        ? withBase(`/learn?q=${encodeURIComponent(q)}`)
        : withBase(`/learn?type=${tab}`);
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== next) {
      window.history.replaceState(null, '', next);
    }
  }, [query, tab, slug]);

  const seoPath = slug
    ? `/learn/${slug}`
    : `/learn${tab ? `?type=${tab}` : ''}`;

  const seoTitle = entry
    ? `${entry.title} — ${brand}`
    : query.trim().length >= 2
      ? `Поиск: ${query.trim()} — ${brand}`
      : `Знания о беге: статьи, энциклопедия, личности и забеги — ${brand}`;
  const seoDescription =
    mathToPlain(entry?.excerpt ?? '') ||
    'Статьи, энциклопедия, личности тренеров и календарь забегов: методика тренировок, форма, прогноз и план — простыми словами.';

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
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'СмитРан · Знания',
          url: `${base}/learn`,
          potentialAction: {
            '@type': 'SearchAction',
            target: `${base}/learn?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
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
    <div className={`knowledge-page${slug ? '' : ' kn-list-page'}`}>
      <PublicHeader brand={brand} authenticated={authenticated} onLogin={onLogin} onBack={onBack} />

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
              {relatedItems.length > 0 && (
                <section className="knowledge-related-block">
                  <h2>Смотрите также</h2>
                  <div className="knowledge-grid">
                    {relatedItems.map((item) => (
                      <KnowledgeCard key={item.id} item={item} />
                    ))}
                  </div>
                </section>
              )}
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
            <section className={`kn-hero${query.trim() ? ' is-compact' : ''}`}>
              <div className="kn-hero-copy">
                <div className="landing-kicker">Знания</div>
                <h1>Бег по данным — простыми словами</h1>
                {!query.trim() && (
                  <p className="kn-lead">
                    Статьи, энциклопедия, личности тренеров и календарь забегов:
                    как устроены тренировки, форма, прогноз и план — от первых
                    5 км до марафона.
                  </p>
                )}
                <div className="knowledge-search kn-search">
                  <AppIcon name="search" size={19} />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Поиск по статьям, терминам, личностям и забегам"
                    aria-label="Поиск по знаниям и забегам"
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
                {!query.trim() && (
                  <>
                    <div className="kn-topics">
                      <span>Популярное:</span>
                      {POPULAR_TOPICS.map((topic) => (
                        <button
                          key={topic}
                          type="button"
                          onClick={() => setQuery(topic)}
                        >
                          {topic}
                        </button>
                      ))}
                    </div>
                    <div className="kn-pillars">
                      <span><AppIcon name="article" size={15} /> Статьи</span>
                      <span><AppIcon name="menu_book" size={15} /> Энциклопедия</span>
                      <span><AppIcon name="group" size={15} /> Личности</span>
                      <span><AppIcon name="emoji_events" size={15} /> Забеги</span>
                    </div>
                  </>
                )}
              </div>
              {!query.trim() && heroCards.length === 3 && (
                <div
                  className="kn-hero-visual"
                  onMouseEnter={() => setHeroPaused(true)}
                  onMouseLeave={() => setHeroPaused(false)}
                >
                  {heroCards.map((item, slot) => (
                    <a
                      key={item.id}
                      className={`kn-cover-card kn-cover-card--${slot + 1}`}
                      href={learnPath(item.slug)}
                    >
                      <img
                        key={item.cover_url}
                        src={item.cover_url ?? ''}
                        alt={item.title}
                        loading="eager"
                        decoding="async"
                      />
                    </a>
                  ))}
                </div>
              )}
            </section>

            {query.trim().length >= 2 ? (
              <section className="kn-search-section">
                {loading ? (
                  <div className="landing-empty">
                    <LogoSpinner /> Ищем по всем публикациям…
                  </div>
                ) : error ? (
                  <div className="landing-empty">
                    Не удалось выполнить поиск. Попробуйте позже.
                  </div>
                ) : searchResult && searchResult.total === 0 ? (
                  <div className="kn-empty">
                    <b>По запросу «{query.trim()}» ничего не найдено</b>
                    <span>Попробуйте другое слово или выберите тему:</span>
                    <div className="kn-topics">
                      {POPULAR_TOPICS.map((topic) => (
                        <button
                          key={topic}
                          type="button"
                          onClick={() => setQuery(topic)}
                        >
                          {topic}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : searchResult ? (
                  <>
                    <div className="kn-search-status">
                      Найдено <b>{searchResult.total}</b> по запросу «
                      {searchResult.query}»
                    </div>
                    {(['article', 'term', 'person', 'event'] as const).map(
                      (type) => {
                        const list = searchResult.groups[type] ?? [];
                        if (list.length === 0) return null;
                        return (
                          <div className="kn-result-group" key={type}>
                            <div className="kn-result-head">
                              <h2>{TYPE_LABELS[type]}</h2>
                              <span>{list.length}</span>
                            </div>
                            <div className="knowledge-grid">
                              {list.map((item) => (
                                <KnowledgeCard
                                  key={item.id}
                                  item={item}
                                  query={searchResult.query}
                                />
                              ))}
                            </div>
                          </div>
                        );
                      }
                    )}
                    {searchResult.races.length > 0 && (
                      <div className="kn-result-group">
                        <div className="kn-result-head">
                          <h2>Забеги</h2>
                          <span>{searchResult.races.length}</span>
                        </div>
                        <div className="kn-race-grid">
                          {searchResult.races.map((race) => (
                            <RaceResultCard
                              key={race.id}
                              race={race}
                              query={searchResult.query}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : null}
              </section>
            ) : (
              <>
                {beginnerItems.length > 0 && (
                  <section className="kn-beginner">
                    <div className="kn-section-head">
                      <div>
                        <div className="landing-kicker">С чего начать</div>
                        <h2>Новичкам</h2>
                      </div>
                      <span>Короткие материалы для старта</span>
                    </div>
                    <div className="knowledge-grid kn-beginner-grid">
                      {beginnerItems.map((item) => (
                        <KnowledgeCard key={item.id} item={item} />
                      ))}
                    </div>
                  </section>
                )}

                <div className="kn-list-head">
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
                    <a
                      className="prep-tab knowledge-races-link"
                      href={withBase('/races')}
                    >
                      Забеги
                    </a>
                  </div>
                  {!loading && !error && (
                    <span className="kn-count">{items.length} материалов</span>
                  )}
                </div>

                {loading ? (
                  <div className="landing-empty">
                    <LogoSpinner /> Загружаем…
                  </div>
                ) : error ? (
                  <div className="landing-empty">
                    Не удалось загрузить материалы.
                  </div>
                ) : items.length === 0 ? (
                  <div className="landing-empty">
                    Пока пусто — материалы скоро появятся.
                  </div>
                ) : (
                  <div className="knowledge-grid">
                    {items.map((item) => (
                      <KnowledgeCard key={item.id} item={item} />
                    ))}
                  </div>
                )}

                {!authenticated && (
                  <div className="knowledge-cta kn-cta">
                    <b>Хочешь план и прогноз под свой старт?</b>
                    <span>
                      Войди — и получи оценку формы, план подготовки и календарь
                      выполнения.
                    </span>
                    <Button onClick={onLogin}>Войти</Button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>

      <footer className="landing-footer">
        <span>{brand} · знания</span>
        <ChannelLinks />
        <a href={learnPath(null, 'article')}>Статьи</a>
        <a href={learnPath(null, 'term')}>Энциклопедия</a>
        <a href={withBase('/races')}>Забеги</a>
        <a href={withBase('/calculators/pace')}>Калькулятор темпа</a>
        <a href={withBase('/calculators/vdot')}>VDOT-калькулятор</a>
        <a href={withBase('/calculators/forecast')}>Прогноз времени</a>
        <a href={withBase('/calculators/hr-zones')}>Пульсовые зоны</a>
        <a href={withBase('/privacy')}>Политика конфиденциальности</a>
      </footer>
    </div>
  );
}
