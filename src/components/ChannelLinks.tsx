// src/components/ChannelLinks.tsx
//
// Ссылки на публичные каналы СмитРан в футере сайта.

import { isVkMiniApp } from '../lib/miniApp';
import UsageBrandIcon from './UsageBrandIcon';

export default function ChannelLinks() {
  const vkOnly = isVkMiniApp();
  return (
    <span className="footer-channels">
      {!vkOnly && (
        <>
          <a
            className="footer-channel"
            href="https://t.me/smthrun"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Telegram-канал СмитРан"
            title="Telegram"
          >
            <UsageBrandIcon brand="telegram" />
          </a>
          <a
            className="footer-channel"
            href="https://max.ru/channel_smthrun"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Канал СмитРан в MAX"
            title="MAX"
          >
            <UsageBrandIcon brand="max" />
          </a>
        </>
      )}
      <a
        className="footer-channel"
        href="https://vk.ru/smthrun_ru"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Сообщество СмитРан во ВКонтакте"
        title="ВКонтакте"
      >
        <UsageBrandIcon brand="vk" />
      </a>
    </span>
  );
}
