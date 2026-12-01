// src/components/BrandHome.tsx
//
// Заголовок экрана в шапке: иконка и название. По нажатию ведёт на главную.

import AppIcon from './AppIcon';

interface Props {
  icon: string;
  label: string;
  onClick: () => void;
}

export default function BrandHome({ icon, label, onClick }: Props) {
  return (
    <button
      type="button"
      className="brand brand-home"
      onClick={onClick}
      aria-label={`${label} — на главную`}
      title="На главную"
    >
      <AppIcon name={icon} size={22} />
      <span>{label}</span>
    </button>
  );
}
