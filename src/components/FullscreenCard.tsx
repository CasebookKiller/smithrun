// src/components/FullscreenCard.tsx
//
// Карточка «Экран» в кабинете владельца: полный экран для записи видео
// без адресной строки и подсказка для iPhone (PWA).

import { useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';

import AppIcon from './AppIcon';
import {
  currentFullscreenElement,
  enterFullscreen,
  exitFullscreen,
  fullscreenSupported,
  onFullscreenChange,
} from '../lib/fullscreen';

export default function FullscreenCard() {
  const supported = useMemo(() => fullscreenSupported(), []);
  const [active, setActive] = useState(
    () => currentFullscreenElement() != null
  );

  useEffect(
    () => onFullscreenChange(() => setActive(currentFullscreenElement() != null)),
    []
  );

  const toggle = async () => {
    if (active) {
      await exitFullscreen();
    } else {
      await enterFullscreen();
    }
    setActive(currentFullscreenElement() != null);
  };

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="videocam" size={20} /> Экран и запись
        </span>
      </div>

      <div className="account-hint">
        Полный экран убирает адресную строку — удобно записывать видео
        приложения.
      </div>

      <Button disabled={!supported} onClick={() => void toggle()}>
        <AppIcon name={active ? 'fullscreen_exit' : 'fullscreen'} size={18} />
        <span>
          {active ? 'Выйти из полного экрана' : 'Открыть на весь экран'}
        </span>
      </Button>

      {!supported && (
        <div className="account-hint">
          Этот браузер не поддерживает полный экран для страницы.
        </div>
      )}

      <div className="account-hint">
        На iPhone Safari полного экрана нет: «Поделиться» → «На экран Домой»,
        затем открыть приложение с иконки — адресной строки не будет.
      </div>
    </section>
  );
}
