// src/components/AppIcon.tsx
//
// Иконки Material Symbols — тот же подход, что AppIcon в wetothemoon-electron.
// Имя — лигатура Material Symbols: menu_book, add, edit, delete, logout, sell…

interface Props {
  name: string;
  size?: number;
  className?: string;
  /** Залитая версия иконки. */
  filled?: boolean;
  weight?: number;
  color?: string;
  title?: string;
}

export default function AppIcon({
  name,
  size = 20,
  className,
  filled = false,
  weight = 400,
  color,
  title,
}: Props) {
  return (
    <span
      className={`material-symbols-outlined app-icon ${className ?? ''}`}
      style={{
        fontSize: `${size}px`,
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' ${weight}, 'GRAD' 0, 'opsz' ${size}`,
        color,
      }}
      title={title}
      aria-hidden={title ? undefined : true}
    >
      {name}
    </span>
  );
}
