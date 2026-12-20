// src/components/ChannelLinks.tsx
//
// Ссылки на публичные каналы СмитРан в футере сайта.

export default function ChannelLinks() {
  return (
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
        href="https://max.ru/channel_prosto_beg"
        target="_blank"
        rel="noopener noreferrer"
      >
        MAX
      </a>
      <a
        className="footer-channel"
        href="https://vk.ru/smthrun_ru"
        target="_blank"
        rel="noopener noreferrer"
      >
        ВКонтакте
      </a>
    </>
  );
}
