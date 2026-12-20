// src/lib/miniApp.ts
//
// Определение запуска внутри MAX Mini App и открытие внешних ссылок
// через MAX Bridge.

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
  return (
    /(?:^|[#&])(?:WebAppData|WebAppPlatform)=/.test(window.location.hash) ||
    Boolean((window as any).WebApp?.initData)
  );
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
