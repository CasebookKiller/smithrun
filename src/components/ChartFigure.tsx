// src/components/ChartFigure.tsx
//
// График в статье: на мобильных можно открыть на весь экран.
// Пытаемся включить полноэкранный режим и развернуть в ландшафт;
// если браузер не умеет — показываем график боком с подсказкой.

import { useCallback, useEffect, useRef, useState } from 'react';

import AppIcon from './AppIcon';

interface Props {
  src: string;
  alt: string;
  caption?: string;
}

export default function ChartFigure({ src, alt, caption }: Props) {
  const [open, setOpen] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const close = useCallback(() => {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        unlock?: () => void;
      };
      orientation.unlock?.();
    } catch {
      /* не поддерживается */
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    }
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const update = () => setPortrait(window.innerHeight > window.innerWidth);
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, close]);

  const openFull = () => {
    setOpen(true);
    window.requestAnimationFrame(() => {
      const element = overlayRef.current;
      if (!element) return;
      const enter = async () => {
        try {
          await element.requestFullscreen?.();
        } catch {
          /* полноэкранный режим недоступен */
        }
        try {
          const orientation = screen.orientation as ScreenOrientation & {
            lock?: (mode: string) => Promise<void>;
          };
          await orientation.lock?.('landscape');
        } catch {
          /* блокировка ориентации недоступна — покажем боком */
        }
      };
      void enter();
    });
  };

  return (
    <div className="knowledge-chart-wrap">
      <figure className="knowledge-figure knowledge-chart">
        <img src={src} alt={alt} loading="lazy" />
        {caption && <figcaption>{caption}</figcaption>}
      </figure>

      <div className="knowledge-chart-actions">
        <span className="knowledge-chart-hint">
          ↔ график можно прокрутить вбок
        </span>
        <button
          type="button"
          className="chart-open-btn"
          onClick={openFull}
        >
          <AppIcon name="fullscreen" size={16} />
          <span>На весь экран</span>
        </button>
      </div>

      {open && (
        <div
          ref={overlayRef}
          className="chart-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={alt}
        >
          <button
            type="button"
            className="chart-overlay-close"
            aria-label="Закрыть"
            onClick={close}
          >
            <AppIcon name="close" size={22} />
          </button>
          <div
            className={`chart-overlay-stage${portrait ? ' is-rotated' : ''}`}
          >
            <img src={src} alt={alt} />
          </div>
          {portrait && (
            <div className="chart-rotate-hint">
              <AppIcon name="screen_rotation" size={18} />
              <span>Поверните телефон</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
