// src/lib/haptics.ts
//
// Короткая вибрация телефона через Vibrate API.
// iOS Safari этот API не поддерживает — там вызовы тихо игнорируются.

type VibrateNavigator = Navigator & {
  vibrate?: (pattern: number | number[]) => boolean;
};

let lastAt = 0;

/** Одиночный тик. Частые вызовы подряд гасятся, чтобы не жужжало. */
export function haptic(ms = 8): void {
  const nav = navigator as VibrateNavigator;
  if (typeof nav.vibrate !== 'function') return;
  const now = Date.now();
  if (now - lastAt < 24) return;
  lastAt = now;
  try {
    nav.vibrate(ms);
  } catch {
    /* вибрация недоступна — не критично */
  }
}

/** Узор вибрации: подтверждения, финиш, важный порог. */
export function hapticPattern(pattern: number | number[]): void {
  const nav = navigator as VibrateNavigator;
  if (typeof nav.vibrate !== 'function') return;
  lastAt = Date.now();
  try {
    nav.vibrate(pattern);
  } catch {
    /* вибрация недоступна — не критично */
  }
}
