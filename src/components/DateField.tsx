// src/components/DateField.tsx
//
// Дата в стиле приложения: кнопка с выбранной датой и календарь в диалоге,
// без нативного браузерного календаря.

import { useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';

import AppIcon from './AppIcon';

const MONTHS = [
  'январь',
  'февраль',
  'март',
  'апрель',
  'май',
  'июнь',
  'июль',
  'август',
  'сентябрь',
  'октябрь',
  'ноябрь',
  'декабрь',
];

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function toIso(year: number, month: number, day: number): string {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

function parseIso(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.slice(0, 10));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function todayParts(): { year: number; month: number; day: number } {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
  };
}

function todayIso(): string {
  const t = todayParts();
  return toIso(t.year, t.month, t.day);
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

/** Смещение первого дня месяца: понедельник = 0. */
function firstWeekdayOffset(year: number, month: number): number {
  return (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
}

function formatDisplay(value: string): string {
  const parts = parseIso(value);
  if (!parts) return value;
  return new Date(Date.UTC(parts.year, parts.month, parts.day)).toLocaleDateString(
    'ru-RU',
    { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }
  );
}

function formatLong(value: string): string {
  const parts = parseIso(value);
  if (!parts) return value;
  return new Date(Date.UTC(parts.year, parts.month, parts.day)).toLocaleDateString(
    'ru-RU',
    {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }
  );
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}

export default function DateField({
  value,
  onChange,
  min,
  max,
  placeholder = 'Выберите дату',
  className = '',
  ariaLabel,
}: Props) {
  const today = todayIso();
  const initial = parseIso(value) ?? parseIso(today)!;
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);

  const display = value ? formatDisplay(value) : placeholder;
  const cells = useMemo(() => {
    const offset = firstWeekdayOffset(viewYear, viewMonth);
    const count = daysInMonth(viewYear, viewMonth);
    return Array.from({ length: 42 }, (_, index) => {
      const day = index - offset + 1;
      if (day < 1 || day > count) return null;
      return { day, iso: toIso(viewYear, viewMonth, day) };
    });
  }, [viewYear, viewMonth]);

  const yearOptions = useMemo(() => {
    const current = todayParts().year;
    const minYear = min ? parseIso(min)?.year : undefined;
    const maxYear = max ? parseIso(max)?.year : undefined;
    const start = minYear ?? Math.min(viewYear, current) - 5;
    const end = maxYear ?? Math.max(viewYear, current) + 10;
    const years: number[] = [];
    for (let year = start; year <= end; year += 1) years.push(year);
    return years;
  }, [min, max, viewYear]);

  const openPicker = () => {
    const base = parseIso(value) ?? parseIso(today)!;
    setViewYear(base.year);
    setViewMonth(base.month);
    setOpen(true);
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  };

  const isDisabled = (iso: string) =>
    Boolean((min && iso < min) || (max && iso > max));

  return (
    <>
      <button
        type="button"
        className={`date-field${value ? '' : ' is-empty'}${className ? ` ${className}` : ''}`}
        onClick={openPicker}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        <AppIcon name="calendar_month" size={18} />
        <span>{display}</span>
      </button>

      <Dialog
        visible={open}
        onHide={() => setOpen(false)}
        header="Выберите дату"
        className="date-picker-dialog mobile-compact-dialog"
        style={{ width: '380px', maxWidth: '96vw' }}
        modal
      >
        <div className="date-picker">
          <div className="date-picker-head">
            <button
              type="button"
              className="date-picker-nav"
              aria-label="Предыдущий месяц"
              onClick={() => shiftMonth(-1)}
            >
              <AppIcon name="chevron_left" size={22} />
            </button>
            <div className="date-picker-title">
              <select
                aria-label="Месяц"
                value={viewMonth}
                onChange={(event) => setViewMonth(Number(event.target.value))}
              >
                {MONTHS.map((month, index) => (
                  <option key={month} value={index}>
                    {month}
                  </option>
                ))}
              </select>
              <select
                aria-label="Год"
                value={viewYear}
                onChange={(event) => setViewYear(Number(event.target.value))}
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="date-picker-nav"
              aria-label="Следующий месяц"
              onClick={() => shiftMonth(1)}
            >
              <AppIcon name="chevron_right" size={22} />
            </button>
          </div>

          <div className="date-picker-grid">
            {WEEKDAYS.map((weekday) => (
              <span className="date-picker-weekday" key={weekday}>
                {weekday}
              </span>
            ))}
            {cells.map((cell, index) => {
              if (!cell) {
                return <span className="date-picker-empty" key={`empty-${index}`} />;
              }
              const disabled = isDisabled(cell.iso);
              const selected = cell.iso === value;
              const isToday = cell.iso === today;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={`date-picker-day${selected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
                  disabled={disabled}
                  aria-pressed={selected}
                  aria-label={formatLong(cell.iso)}
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                  }}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="date-picker-footer">
            {!isDisabled(today) && (
              <Button
                size="small"
                text
                onClick={() => {
                  onChange(today);
                  setOpen(false);
                }}
              >
                Сегодня
              </Button>
            )}
            <Button size="small" text onClick={() => setOpen(false)}>
              Отмена
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
