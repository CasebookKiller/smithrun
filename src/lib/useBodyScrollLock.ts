// src/lib/useBodyScrollLock.ts

import { useEffect } from 'react';

/** Блокирует прокрутку страницы, пока открыт диалог. */
export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [locked]);
}
