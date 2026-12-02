// src/components/SlideToConfirm.tsx
//
// Слайдер подтверждения в стиле финиша забега: сопротивление за краями,
// магнит у конца, пружинный возврат и вибрация на пороге.

import { useRef } from 'react';

import AppIcon from './AppIcon';
import { useSlideConfirm } from '../lib/useSlideConfirm';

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
  const slider = useSlideConfirm({
    trackRef,
    disabled: busy,
    onConfirm: () => void onConfirm(),
  });

  return (
    <div
      className={`slide-confirm${slider.ready ? ' is-ready' : ''}`}
      ref={trackRef}
      style={{ ['--slide-color' as string]: color }}
    >
      <span
        className="slide-confirm__fill"
        style={{ width: `${Math.max(0, slider.dragX + 52)}px` }}
      />
      <span className="slide-confirm__label">
        {busy ? busyLabel : label}
      </span>
      <div
        className={`slide-confirm__knob${slider.dragging ? ' is-dragging' : ''}${
          slider.ready ? ' is-ready' : ''
        }`}
        style={{
          transform: `translateX(${slider.dragX}px) scale(${
            slider.ready ? 1.1 : slider.dragging ? 1.05 : 1
          })`,
        }}
        {...slider.handlers}
      >
        <AppIcon name="double_arrow" size={22} />
      </div>
    </div>
  );
}
