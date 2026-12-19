// src/components/AuthShell.tsx
//
// Единый каркас экранов входа/регистрации/сброса пароля и модального входа:
// логотип, заголовок, кнопка «назад»/закрытия, тело и футер.

import type { ReactNode } from 'react';

import AppIcon from './AppIcon';
import BrandLogo from './BrandLogo';

interface Props {
  brand: string;
  title?: string;
  subtitle?: string;
  variant?: 'page' | 'dialog';
  onBack?: () => void;
  onClose?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

export default function AuthShell({
  brand,
  title,
  subtitle,
  variant = 'page',
  onBack,
  onClose,
  children,
  footer,
}: Props) {
  return (
    <div className={`auth-shell auth-shell-${variant}`}>
      <div className="auth-shell-head">
        {onBack && (
          <button
            type="button"
            className="auth-shell-back"
            aria-label="Назад"
            onClick={onBack}
          >
            <AppIcon name="arrow_back" size={20} />
          </button>
        )}
        <div className="login-brand">
          <BrandLogo label={brand} />
        </div>
        {onClose && (
          <button
            type="button"
            className="login-dialog-close auth-shell-close"
            aria-label="Закрыть"
            onClick={onClose}
          >
            <AppIcon name="close" size={20} />
          </button>
        )}
      </div>

      {(subtitle || title) && (
        <div className="auth-shell-heading">
          {subtitle && <div className="login-sub">{subtitle}</div>}
          {title && <h1 className="auth-shell-title">{title}</h1>}
        </div>
      )}

      <div className="auth-shell-body">{children}</div>
      {footer && <div className="auth-shell-footer">{footer}</div>}
    </div>
  );
}
