// src/components/FullscreenCard.tsx
//
// Карточка «Экран и установка» в кабинете владельца: полный экран для записи
// видео без адресной строки и установка приложения (PWA).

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

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export default function FullscreenCard() {
  const supported = useMemo(() => fullscreenSupported(), []);
  const [active, setActive] = useState(
    () => currentFullscreenElement() != null
  );
  const [installed, setInstalled] = useState(isStandalone);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(
    null
  );

  useEffect(
    () =>
      onFullscreenChange(() => setActive(currentFullscreenElement() != null)),
    []
  );

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const toggle = async () => {
    if (active) {
      await exitFullscreen();
    } else {
      await enterFullscreen();
    }
    setActive(currentFullscreenElement() != null);
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === 'accepted') setInstalled(true);
    setInstallEvent(null);
  };

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="videocam" size={20} /> Экран и установка
        </span>
      </div>

      <div className="account-subtitle">Полный экран</div>
      <div className="account-hint">
        Убирает адресную строку — удобно записывать видео приложения.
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

      <div className="account-subtitle">Установка приложения</div>
      {installed ? (
        <div className="account-hint">
          Приложение открыто в отдельном окне — адресной строки нет.
        </div>
      ) : installEvent ? (
        <Button onClick={() => void install()}>
          <AppIcon name="install_mobile" size={18} />
          <span>Установить приложение</span>
        </Button>
      ) : (
        <div className="account-hint">
          Android/Chrome: меню браузера → «Установить приложение».
          <br />
          iPhone Safari: «Поделиться» → «На экран Домой».
        </div>
      )}
    </section>
  );
}
