// src/components/AppIcon.tsx
//
// Иконки Material Symbols — тот же подход, что AppIcon в wetothemoon-electron.
// Имя — лигатура Material Symbols: menu_book, add, edit, delete, logout, sell…

interface Props {
  name: string;
  size?: number;
  className?: string;
  /** Залитая версия иконки (отдельный сабсет шрифта). */
  filled?: boolean;
  color?: string;
  title?: string;
}

export default function AppIcon({
  name,
  size = 20,
  className,
  filled = false,
  color,
  title,
}: Props) {
  return (
    <span
      className={`material-symbols-outlined app-icon ${className ?? ''}`}
      style={{
        fontSize: `${size}px`,
        fontFamily: filled
          ? "'Material Symbols Outlined Filled'"
          : undefined,
        color,
      }}
      title={title}
      aria-hidden={title ? undefined : true}
    >
      {name}
    </span>
  );
}
