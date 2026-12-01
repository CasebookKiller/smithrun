// src/components/SlideToConfirm.tsx
//
// Слайдер подтверждения в стиле финиша забега.

import { useRef, useState } from 'react';

import AppIcon from './AppIcon';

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
        }}
        onPointerMove={(e) => {
          if (!dragging || busy) return;
          const rect = trackRef.current?.getBoundingClientRect();
          if (!rect) return;
          setDragX(
            Math.min(maxDrag(), Math.max(0, e.clientX - rect.left - 32))
          );
        }}
        onPointerUp={() => {
          if (!dragging) return;
          setDragging(false);
          if (dragX >= maxDrag() * 0.85) void onConfirm();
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
