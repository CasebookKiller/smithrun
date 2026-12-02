// src/lib/useSlideConfirm.ts
//
// Ползунок «потяни до конца»: сопротивление за краями, магнит у конца,
// пружинный возврат и вибрация на пороге. Общий для финиша и выхода.

import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

import { haptic, hapticPattern } from './haptics';

const KNOB = 52;
const PAD = 4;
// Последние 12% пути идут с сопротивлением: ручка «натягивается» к концу.
const EDGE_ZONE = 0.12;

interface Options {
  trackRef: RefObject<HTMLDivElement | null>;
  /** Доля пути, на которой срабатывает подтверждение. */
  threshold?: number;
  disabled?: boolean;
  onConfirm: () => void;
}

export interface SlideState {
  dragX: number;
  dragging: boolean;
  ready: boolean;
  maxDrag: () => number;
  handlers: {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: () => void;
    onPointerCancel: () => void;
  };
}

export function useSlideConfirm({
  trackRef,
  threshold = 0.85,
  disabled = false,
  onConfirm,
}: Options): SlideState {
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);

  const maxDrag = () => {
    const width = trackRef.current?.getBoundingClientRect().width ?? 0;
    return Math.max(0, width - KNOB - PAD * 2);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    readyRef.current = false;
    setReady(false);
    haptic(6);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (!dragging || disabled) return;
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;

    const max = maxDrag();
    if (max <= 0) return;

    const raw = e.clientX - rect.left - 32;
    let x = Math.min(max, Math.max(0, raw));

    // Сопротивление у конца: замедляем ход, будто ползунок натягивают.
    const zone = max * EDGE_ZONE;
    if (zone > 0 && raw >= max - zone) {
      const over = Math.min(raw, max) - (max - zone);
      x = max - zone + zone * (1 - Math.exp(-over / (zone * 0.7)));
    }

    // Магнит у самого конца: ручка прилипает к краю.
    if (raw >= max * 0.97) x = max;

    if (raw >= max * threshold) {
      if (!readyRef.current) {
        readyRef.current = true;
        setReady(true);
        haptic(16);
      }
    } else if (raw < max * (threshold - 0.08)) {
      readyRef.current = false;
      setReady(false);
    }

    setDragX(x);
  };

  const reset = () => {
    setDragging(false);
    setReady(false);
    readyRef.current = false;
    setDragX(0);
  };

  const onPointerUp = () => {
    if (!dragging) return;
    const confirmed = readyRef.current;
    reset();
    if (confirmed) {
      hapticPattern([16, 50, 24]);
      void onConfirm();
    }
  };

  return {
    dragX,
    dragging,
    ready,
    maxDrag,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: reset,
    },
  };
}
