// src/components/Wheel.tsx
// Вертикальное «колесо» выбора числа: прокрутка с прилипанием.

import { useEffect, useMemo, useRef } from 'react';

interface Props {
  values: number[];
  value: number;
  onChange: (value: number) => void;
  label?: string;
  format?: (v: number) => string;
  height?: number;
}

const ITEM = 44;

export default function Wheel({
  values,
  value,
  onChange,
  label,
  format,
  height = 132,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const padding = (height - ITEM) / 2;
  const index = useMemo(() => {
    const i = values.indexOf(value);
    return i >= 0 ? i : 0;
  }, [values, value]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const target = index * ITEM;
    if (Math.abs(el.scrollTop - target) > 2) {
      el.scrollTo({ top: target, behavior: 'auto' });
    }
  }, [index]);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const i = Math.round(el.scrollTop / ITEM);
    const next = values[Math.max(0, Math.min(values.length - 1, i))];
    if (next != null && next !== value) onChange(next);
  };

  return (
    <div className="wheel-wrap" style={{ height }}>
      <div
        ref={ref}
        className="wheel"
        onScroll={onScroll}
        style={{ paddingTop: padding, paddingBottom: padding }}
      >
        {values.map((v) => (
          <div
            key={v}
            className={`wheel-item${v === value ? ' is-active' : ''}`}
            style={{ height: ITEM }}
            onClick={() => onChange(v)}
          >
            {format ? format(v) : v}
          </div>
        ))}
      </div>
      <div className="wheel-mask" />
      {label && <div className="wheel-label">{label}</div>}
    </div>
  );
}
