// src/lib/router.ts
//
// Публичные страницы (лендинг, знания, регистрация) живут на реальных
// путях, приложение — на hash-маршрутах. Здесь — единые помощники,
// чтобы один и тот же код работал и на smthrun.ru, и на GitHub Pages
// (там база /smithrun/).

export const SITE_URL = 'https://smthrun.ru';

/** Префикс сборки: '' для своего домена, '/smithrun' для Pages. */
export const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '');

export function withBase(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_PATH}${clean}`;
}

/** Убирает префикс сборки: '/smithrun/learn/tsb' → '/learn/tsb'. */
export function stripBase(pathname: string): string {
  if (BASE_PATH && pathname.startsWith(BASE_PATH)) {
    const rest = pathname.slice(BASE_PATH.length);
    return rest.startsWith('/') ? rest : `/${rest}`;
  }
  return pathname || '/';
}

/** Ссылка на знания: без slug — список, со slug — материал. */
export function learnPath(
  slug?: string | null,
  type?: string | null
): string {
  if (slug) return withBase(`/learn/${encodeURIComponent(slug)}`);
  if (type) return withBase(`/learn?type=${type}`);
  return withBase('/learn');
}

/** Переход по публичному пути без перезагрузки страницы. */
export function pushPath(path: string): void {
  window.history.pushState({ from: window.location.href }, '', withBase(path));
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/** Ссылка «канонический адрес» всегда на основной домен. */
export function canonicalUrl(path: string): string {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
