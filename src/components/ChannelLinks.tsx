// src/components/ChannelLinks.tsx
//
// Ссылки на публичные каналы СмитРан в футере сайта.

import { isVkMiniApp } from '../lib/miniApp';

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
          >
            Telegram
          </a>
          <a
            className="footer-channel"
            href="https://max.ru/channel_smthrun"
            target="_blank"
            rel="noopener noreferrer"
          >
            MAX
          </a>
        </>
      )}
      <a
        className="footer-channel"
        href="https://vk.ru/smthrun_ru"
        target="_blank"
        rel="noopener noreferrer"
      >
        ВКонтакте
      </a>
    </span>
  );
}
