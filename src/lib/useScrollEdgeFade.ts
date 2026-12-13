// src/lib/useScrollEdgeFade.ts
//
// Подсказка прокрутки у горизонтальных полос: плавное затухание только
// с той стороны, куда ещё можно прокрутить.

import { useEffect } from 'react';

const SELECTOR = '.prep-tabs, .owner-tabs';

export function useScrollEdgeFade() {
  useEffect(() => {
    const update = (element: HTMLElement) => {
      const max = element.scrollWidth - element.clientWidth;
      element.classList.toggle('is-fade-left', element.scrollLeft > 2);
      element.classList.toggle(
        'is-fade-right',
        max > 2 && element.scrollLeft < max - 2
      );
    };

    const updateAll = () => {
      document
        .querySelectorAll<HTMLElement>(SELECTOR)
        .forEach((element) => update(element));
    };

    const onScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.matches(SELECTOR)) {
        update(target);
      }
    };

    document.addEventListener('scroll', onScroll, true);
    const observer = new MutationObserver(updateAll);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', updateAll);
    updateAll();
    const frame = window.requestAnimationFrame(updateAll);

    return () => {
      document.removeEventListener('scroll', onScroll, true);
      observer.disconnect();
      window.removeEventListener('resize', updateAll);
      window.cancelAnimationFrame(frame);
    };
  }, []);
}
