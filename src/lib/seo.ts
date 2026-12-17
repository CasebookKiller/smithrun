// src/lib/seo.ts
//
// Мета-теги публичных страниц: title, description, canonical, OG и JSON-LD.
// Ставится из компонентов, перезаписывая значения предыдущей страницы.

import { useEffect } from 'react';

import { canonicalUrl } from './router';

interface SeoInput {
  title: string;
  description?: string | null;
  /** Путь без базы: '/learn/tsb' */
  path: string;
  type?: 'website' | 'article' | 'profile';
  image?: string | null;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

function upsertMeta(
  attr: 'name' | 'property',
  key: string,
  content: string
): void {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attr}="${key}"]`
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]'
  );
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function useSeo({
  title,
  description,
  path,
  type = 'website',
  image,
  jsonLd,
}: SeoInput): void {
  useEffect(() => {
    const fullTitle = title;
    const desc = (description ?? '').trim();
    document.title = fullTitle;
    if (desc) upsertMeta('name', 'description', desc);
    upsertMeta('property', 'og:title', fullTitle);
    if (desc) upsertMeta('property', 'og:description', desc);
    upsertMeta('property', 'og:type', type);
    upsertMeta('property', 'og:url', canonicalUrl(path));
    upsertMeta('property', 'og:site_name', 'СмитРан');
    upsertMeta('property', 'og:locale', 'ru_RU');
    if (image) upsertMeta('property', 'og:image', image);
    upsertMeta('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    upsertCanonical(canonicalUrl(path));

    const id = 'seo-jsonld';
    const old = document.getElementById(id);
    if (old) old.remove();
    if (jsonLd) {
      const script = document.createElement('script');
      script.id = id;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
  }, [title, description, path, type, image, jsonLd]);
}
