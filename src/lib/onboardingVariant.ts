// src/lib/onboardingVariant.ts
//
// A/B-вариант текста Telegram-онбординга: фиксируем за устройством в
// localStorage, чтобы показы/клики и конверсия считались по вариантам.

export type OnboardingVariant = 'A' | 'B';

const STORAGE_KEY = 'smithrun_onboarding_variant';

export function getOnboardingVariant(): OnboardingVariant {
  if (typeof window === 'undefined') return 'A';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'A' || saved === 'B') return saved;
    const next: OnboardingVariant = Math.random() < 0.5 ? 'A' : 'B';
    window.localStorage.setItem(STORAGE_KEY, next);
    return next;
  } catch {
    return 'A';
  }
}

export function onboardingCopy(variant: OnboardingVariant) {
  if (variant === 'B') {
    return {
      heading: 'Месяц «СмитРан Про» в подарок',
      lead: 'Подпишитесь на канал @smthrun и запустите бота @smthrun_bot — начислим +30 дней «СмитРан Про» один раз на аккаунт.',
      checkButton: 'Проверить и получить бонус',
    };
  }
  return {
    heading: 'Подпишитесь на канал и запустите бота',
    lead: 'Новости и обновления — в канале @smthrun, тренировки и напоминания — через бота @smthrun_bot. За подписку на канал и запуск бота — +30 дней «СмитРан Про» один раз на аккаунт.',
    checkButton: 'Проверить подписку',
  };
}
