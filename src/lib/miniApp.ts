// src/lib/miniApp.ts
//
// Определение запуска внутри MAX Mini App и открытие внешних ссылок
// через MAX Bridge.

export function isTelegramMiniApp(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    /tgWebApp/i.test(window.location.hash + window.location.search) ||
    Boolean((window as any).TelegramWebviewProxy) ||
    Boolean((window as any).Telegram?.WebApp?.initData)
  );
}

export function isVkMiniApp(): boolean {
  if (typeof window === 'undefined') return false;
  const query = window.location.search.replace(/^\?/, '');
  return (
    /(?:^|&)vk_user_id=/.test(query) &&
    (/(?:^|&)sign=/.test(query) || /(?:^|&)vk_app_id=/.test(query))
  );
}

export function isMaxMiniApp(): boolean {
  if (typeof window === 'undefined') return false;
  if (
    /(?:^|[#&])(?:WebAppData|WebAppPlatform)=/.test(window.location.hash) ||
    Boolean((window as any).WebApp?.initData)
  ) {
    return true;
  }
  // В мобильном клиенте MAX WebView может открыться без hash в адресной
  // строке: ориентируемся на referrer max.ru и данные, которые MAX Bridge
  // уже успел сохранить в sessionStorage.
  try {
    if (/(^|\.)max\.ru$/i.test(new URL(document.referrer).hostname)) {
      return true;
    }
    if (sessionStorage.getItem('WebAppData')) return true;
  } catch {
    /* ignore */
  }
  return false;
}

/**
 * Достать initData MAX Mini App из адресной строки или sessionStorage.
 * MAX Bridge кладёт WebAppData в hash, но в WebView он может быть доступен
 * только в записи навигации, поэтому читаем и её.
 */
export function readMaxWebAppData(): string {
  if (typeof window === 'undefined') return '';
  const fromHash = (hash: string): string => {
    if (!hash) return '';
    try {
      return new URLSearchParams(hash.replace(/^#/, '')).get('WebAppData') || '';
    } catch {
      return '';
    }
  };

  const live = fromHash(window.location.hash);
  if (live || typeof performance === 'undefined') {
    if (live) return live;
  } else {
    try {
      const nav = performance.getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined;
      if (nav?.name) {
        const fromNav = fromHash(new URL(nav.name).hash);
        if (fromNav) return fromNav;
      }
    } catch {
      /* ignore */
    }
  }

  try {
    return sessionStorage.getItem('WebAppData') || '';
  } catch {
    return '';
  }
}

/** Значение параметра из initData (start_param и т. п.). */
export function initDataParam(initData: string, key: string): string {
  if (!initData) return '';
  try {
    return new URLSearchParams(initData).get(key) || '';
  } catch {
    return '';
  }
}

/**
 * Открыть внешнюю ссылку из MAX Mini App.
 * MAX Bridge требует вызов из обработчика клика (без await до вызова).
 */
export function openMaxExternalLink(url: string): boolean {
  if (!url) return false;
  const app = (window as any).WebApp;
  if (typeof app?.openLink === 'function') {
    try {
      app.openLink(url);
      return true;
    } catch {
      /* fallback ниже */
    }
  }
  try {
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (opened) return true;
  } catch {
    /* ignore */
  }
  window.location.assign(url);
  return true;
}
