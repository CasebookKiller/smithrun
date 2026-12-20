// src/components/AppUsageCard.tsx
//
// Карточка «Где открыть СмитРан» в аккаунте: сайт, мини-приложения и боты
// Telegram/MAX/VK, каналы и краткие возможности ботов.

import AppIcon from './AppIcon';

export default function AppUsageCard() {
  return (
    <section className="account-card app-usage-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="campaign" size={20} /> Где открыть СмитРан
        </span>
      </div>
      <div className="account-hint">
        Один аккаунт для сайта и мини-приложений. Telegram, MAX и VK можно
        привязать в разделе «Вход и безопасность» — тогда вход в мини-приложении
        будет автоматическим.
      </div>
      <div className="app-usage-list">
        <div className="app-usage-item">
          <div className="app-usage-head">
            <b>Сайт</b>
            <a
              href="https://smthrun.ru"
              target="_blank"
              rel="noopener noreferrer"
            >
              smthrun.ru
            </a>
          </div>
          <p>
            Полная версия: дневник, план подготовки, прогноз, импорт тренировок,
            итоги периода и года, настройки и подписка.
          </p>
        </div>
        <div className="app-usage-item">
          <div className="app-usage-head">
            <b>Telegram</b>
            <a
              href="https://t.me/smthrun_bot"
              target="_blank"
              rel="noopener noreferrer"
            >
              @smthrun_bot
            </a>
            <span>·</span>
            <a
              href="https://t.me/smthrun"
              target="_blank"
              rel="noopener noreferrer"
            >
              канал @smthrun
            </a>
          </div>
          <p>
            Mini App открывается из бота: вход по Telegram-аккаунту, дневник,
            форма, прогноз, план и карточки. В боте доступны команды{' '}
            <code>/today</code> — тренировка на сегодня, <code>/plan</code> —
            план на неделю, <code>/forecast 10</code> — прогноз на дистанцию,{' '}
            <code>/notifications on|off</code> — уведомления. Карточки пробежек
            и итогов можно отправить в чат или в историю.
          </p>
        </div>
        <div className="app-usage-item">
          <div className="app-usage-head">
            <b>MAX</b>
            <a
              href="https://max.ru/se13803859_bot"
              target="_blank"
              rel="noopener noreferrer"
            >
              @se13803859_bot
            </a>
            <span>·</span>
            <a
              href="https://max.ru/channel_smthrun"
              target="_blank"
              rel="noopener noreferrer"
            >
              канал MAX
            </a>
          </div>
          <p>
            Mini App открывается кнопкой в боте: вход по MAX-аккаунту без
            логина и пароля, дневник, форма, прогноз, план, итоги и оплата
            подписки прямо в MAX. Карточки пробежек и итогов тоже доступны.
          </p>
        </div>
        <div className="app-usage-item">
          <div className="app-usage-head">
            <b>ВКонтакте</b>
            <a
              href="https://vk.ru/smthrun_ru"
              target="_blank"
              rel="noopener noreferrer"
            >
              сообщество smthrun_ru
            </a>
            <span>·</span>
            <a
              href="https://vk.ru/app54981713"
              target="_blank"
              rel="noopener noreferrer"
            >
              мини-приложение VK
            </a>
          </div>
          <p>
            Вход по VK-аккаунту: дневник, форма, прогноз, план и итоги в VK
            Mini App. После одобрения модерации приложение также появится в
            каталоге VK.
          </p>
        </div>
      </div>
    </section>
  );
}
