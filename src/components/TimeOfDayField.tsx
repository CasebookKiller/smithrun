// src/components/TimeOfDayField.tsx
//
// Время суток «чч:мм» без нативного диалога времени.

import AppIcon from './AppIcon';
import TimeField from './TimeField';

interface Props {
  /** «HH:MM» или null. */
  value: string | null;
  onChange: (value: string | null) => void;
}

function parse(value: string | null): {
  hours: number | null;
  minutes: number | null;
} {
  if (!value) return { hours: null, minutes: null };
  const match = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return { hours: null, minutes: null };
  return {
    hours: Number(match[1]),
    minutes: Number(match[2]),
  };
}

export default function TimeOfDayField({ value, onChange }: Props) {
  const { hours, minutes } = parse(value);

  const apply = (nextHours: number | null, nextMinutes: number | null) => {
    if (nextHours == null && nextMinutes == null) {
      onChange(null);
      return;
    }
    const h = nextHours ?? 0;
    const m = nextMinutes ?? 0;
    onChange(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  };

  return (
    <div className="time-of-day">
      <TimeField
        value={hours}
        max={23}
        label="ч"
        ariaLabel="Часы старта"
        keepEmpty
        placeholder="00"
        onValue={(v) => apply(v, minutes)}
      />
      <span className="time-of-day__sep">:</span>
      <TimeField
        value={minutes}
        max={59}
        label="мин"
        ariaLabel="Минуты старта"
        keepEmpty
        placeholder="00"
        onValue={(v) => apply(hours, v)}
      />
      {value && (
        <button
          type="button"
          className="time-of-day__clear"
          aria-label="Очистить время"
          onClick={() => onChange(null)}
        >
          <AppIcon name="close" size={14} />
        </button>
      )}
    </div>
  );
}
