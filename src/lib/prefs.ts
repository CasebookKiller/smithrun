// src/lib/prefs.ts

const SUMMARY_DAYS_KEY = 'smithrun_summary_days';

export const SUMMARY_PERIODS = [90, 182, 365];

export function getSummaryDays(): number {
  try {
    const value = Number(localStorage.getItem(SUMMARY_DAYS_KEY));
    return SUMMARY_PERIODS.includes(value) ? value : 90;
  } catch {
    return 90;
  }
}

export function saveSummaryDays(days: number): void {
  try {
    localStorage.setItem(SUMMARY_DAYS_KEY, String(days));
  } catch {
    /* приватный режим — не критично */
  }
}
