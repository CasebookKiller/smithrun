// src/components/SlideToConfirm.tsx
//
// Слайдер подтверждения в стиле финиша забега.

import { useRef, useState } from 'react';

import AppIcon from './AppIcon';
import { haptic, hapticPattern } from '../lib/haptics';

interface Props {
  label: string;
  busyLabel?: string;
  busy?: boolean;
  color?: string;
  onConfirm: () => void | Promise<void>;
}

export default function SlideToConfirm({
  label,
  busyLabel = 'Подожди…',
  busy = false,
  color = '#6c7cff',
  onConfirm,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  // Порог подтверждения: один тик, пока палец не вернулся назад.
  const readyRef = useRef(false);

  const maxDrag = () => {
    const width = trackRef.current?.getBoundingClientRect().width ?? 0;
    return Math.max(0, width - 60);
  };

  return (
    <div
      className="slide-confirm"
      ref={trackRef}
      style={{ ['--slide-color' as string]: color }}
    >
      <span className="slide-confirm__label">
        {busy ? busyLabel : label}
      </span>
      <div
        className={`slide-confirm__knob${dragging ? ' is-dragging' : ''}`}
        style={{ transform: `translateX(${dragX}px)` }}
        onPointerDown={(e) => {
          if (busy) return;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          setDragging(true);
          readyRef.current = false;
          haptic(6);
        }}
        onPointerMove={(e) => {
          if (!dragging || busy) return;
          const rect = trackRef.current?.getBoundingClientRect();
          if (!rect) return;
          const x = Math.min(
            maxDrag(),
            Math.max(0, e.clientX - rect.left - 32)
          );
          const edge = maxDrag();
          if (edge > 0 && x >= edge * 0.85) {
            if (!readyRef.current) {
              readyRef.current = true;
              haptic(16);
            }
          } else if (x < edge * 0.75) {
            readyRef.current = false;
          }
          setDragX(x);
        }}
        onPointerUp={() => {
          if (!dragging) return;
          setDragging(false);
          if (dragX >= maxDrag() * 0.85) {
            hapticPattern([16, 50, 24]);
            void onConfirm();
          }
          setDragX(0);
        }}
        onPointerCancel={() => {
          setDragging(false);
          setDragX(0);
        }}
      >
        <AppIcon name="double_arrow" size={22} />
      </div>
    </div>
  );
}
