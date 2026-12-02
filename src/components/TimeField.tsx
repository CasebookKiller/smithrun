// src/components/TimeField.tsx
//
// Маленькое поле для часов/минут/секунд: обычный input без форматирования,
// чтобы курсор не прыгал и значение можно было стереть и ввести заново.

interface Props {
  value: number | null;
  max: number;
  label?: string;
  onValue: (value: number | null) => void;
  ariaLabel?: string;
  /** Не подставлять 0 при уходе с пустого поля. */
  keepEmpty?: boolean;
  placeholder?: string;
}

export default function TimeField({
  value,
  max,
  label,
  onValue,
  ariaLabel,
  keepEmpty = false,
  placeholder = '0',
}: Props) {
  return (
    <span className="time-field">
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        className="time-field__input"
        value={value == null ? '' : String(value)}
        placeholder={placeholder}
        maxLength={2}
        aria-label={ariaLabel ?? label}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
          if (!digits) {
            onValue(null);
            return;
          }
          onValue(Math.min(max, Number(digits)));
        }}
        onBlur={() => {
          if (value == null && !keepEmpty) onValue(0);
        }}
      />
      {label && <span className="time-field__label">{label}</span>}
    </span>
  );
}
