// src/components/VkConsentScreen.tsx
//
// Экран согласия с пользовательским соглашением и политикой
// конфиденциальности при первом запуске VK Mini App (п. 1.1.4 правил VK).

import { useState } from 'react';
import { Button } from 'primereact/button';
import { Checkbox } from 'primereact/checkbox';

import AppIcon from './AppIcon';
import BrandLogo from './BrandLogo';

export default function VkConsentScreen({
  brand,
  busy,
  error,
  onAccept,
}: {
  brand: string;
  busy: boolean;
  error: string | null;
  onAccept: () => void;
}) {
  const [checked, setChecked] = useState(false);

  return (
    <div className="vk-consent-page">
      <div className="vk-consent-card">
        <div className="vk-consent-brand">
          <BrandLogo label={brand} />
        </div>
        <h1>Добро пожаловать в {brand}</h1>
        <p>
          {brand} — беговой журнал: дневник тренировок, оценка формы, прогноз и
          план подготовки. Для входа используются данные вашего профиля
          ВКонтакте.
        </p>

        <div className="vk-consent-docs">
          <a
            href="https://smthrun.ru/terms"
            target="_blank"
            rel="noopener noreferrer"
          >
            <AppIcon name="menu_book" size={17} />
            <span>Пользовательское соглашение</span>
          </a>
          <a
            href="https://smthrun.ru/privacy"
            target="_blank"
            rel="noopener noreferrer"
          >
            <AppIcon name="shield" size={17} />
            <span>Политика конфиденциальности</span>
          </a>
        </div>

        <label className="vk-consent-check">
          <Checkbox
            checked={checked}
            onChange={(event) => setChecked(Boolean(event.checked))}
            inputId="vk-consent-checkbox"
          />
          <span>
            Я принимаю Пользовательское соглашение и Политику
            конфиденциальности
          </span>
        </label>

        <p className="vk-consent-note">
          Данные профиля ВКонтакте (ID, имя, фото) нужны для входа и
          отображения аккаунта. Тренировочные данные используются только для
          работы дневника, прогноза и плана.
        </p>

        {error && (
          <div className="login-error" role="alert">
            {error}
          </div>
        )}

        <Button
          disabled={!checked || busy}
          onClick={onAccept}
          className="vk-consent-accept"
        >
          <AppIcon name="check_circle" size={17} />
          <span>{busy ? 'Сохраняем…' : 'Принять и продолжить'}</span>
        </Button>
      </div>
    </div>
  );
}
