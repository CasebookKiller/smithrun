// src/components/AppUsageCard.tsx
//
// «Где открыть СмитРан»: карточка в Аккаунте и блок на лендинге —
// сайт, мини-приложения и боты Telegram/MAX/VK, каналы и возможности ботов.

import { useState } from 'react';

import AppIcon from './AppIcon';
import UsageBrandIcon from './UsageBrandIcon';
import { isVkMiniApp } from '../lib/miniApp';

function UsageItems({ collapsible = false }: { collapsible?: boolean }) {
  const vkOnly = isVkMiniApp();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const toggle = (key: string) =>
    setOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  const itemClass = (key: string) =>
    `app-usage-item${open[key] ? ' is-open' : ''}`;
  const more = (key: string) =>
    collapsible ? (
      <button
        type="button"
        className="app-usage-more"
        aria-expanded={Boolean(open[key])}
        onClick={() => toggle(key)}
      >
        <span>{open[key] ? 'Свернуть' : 'Подробнее'}</span>
        <AppIcon name="expand_more" size={16} />
      </button>
    ) : null;
  return (
    <div className="app-usage-list">
      {!vkOnly && (
        <>
      <div className={itemClass('site')}>
        <div className="app-usage-head">
          <UsageBrandIcon brand="site" />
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
        {more('site')}
      </div>
      <div className={itemClass('telegram')}>
        <div className="app-usage-head">
          <UsageBrandIcon brand="telegram" />
          <b>Telegram</b>
          <a
            href="https://t.me/smthrun_bot"
            target="_blank"
            rel="noopener noreferrer"
          >
            бот
          </a>
          <span>·</span>
          <a
            href="https://t.me/smthrun"
            target="_blank"
            rel="noopener noreferrer"
          >
            канал
          </a>
        </div>
        <p>
          Mini App открывается из бота: вход по Telegram-аккаунту, дневник,
          форма, прогноз, план и карточки. В боте доступны команды{' '}
          <code>/today</code> — тренировка на сегодня, <code>/plan</code> — план
          на неделю, <code>/forecast 10</code> — прогноз на дистанцию,{' '}
          <code>/notifications on|off</code> — уведомления. Карточки пробежек и
          итогов можно отправить в чат или в историю.
        </p>
        {more('telegram')}
      </div>
      <div className={itemClass('max')}>
        <div className="app-usage-head">
          <UsageBrandIcon brand="max" />
          <b>MAX</b>
          <a
            href="https://max.ru/se13803859_bot"
            target="_blank"
            rel="noopener noreferrer"
          >
            бот
          </a>
          <span>·</span>
          <a
            href="https://max.ru/channel_smthrun"
            target="_blank"
            rel="noopener noreferrer"
          >
            канал
          </a>
        </div>
        <p>
          Mini App открывается кнопкой в боте: вход по MAX-аккаунту без логина
          и пароля, дневник, форма, прогноз, план, итоги и оплата подписки
          прямо в MAX. Карточки пробежек и итогов тоже доступны.
        </p>
        {more('max')}
      </div>
        </>
      )}
      <div className={itemClass('vk')}>
        <div className="app-usage-head">
          <UsageBrandIcon brand="vk" />
          <b>ВКонтакте</b>
          <a
            href="https://vk.ru/smthrun_ru"
            target="_blank"
            rel="noopener noreferrer"
          >
            сообщество
          </a>
          {!vkOnly && (
            <>
              <span>·</span>
              <a
                href="https://vk.ru/app54981713"
                target="_blank"
                rel="noopener noreferrer"
              >
                мини-приложение
              </a>
            </>
          )}
        </div>
        <p>
          {vkOnly
            ? 'Вход по VK-аккаунту: дневник, форма, прогноз, план и итоги. Новости и обновления сервиса — в сообществе.'
            : 'Вход по VK-аккаунту: дневник, форма, прогноз, план и итоги в VK Mini App. После одобрения модерации приложение также появится в каталоге VK.'}
        </p>
        {more('vk')}
      </div>
    </div>
  );
}

export default function AppUsageCard({
  variant = 'account',
  collapsible = false,
}: {
  variant?: 'account' | 'landing';
  collapsible?: boolean;
}) {
  if (variant === 'landing') {
    return (
      <div className="app-usage-landing">
        <UsageItems collapsible={collapsible} />
      </div>
    );
  }
  return (
    <details className="account-card app-usage-card account-fold">
      <summary className="account-card-head">
        <span className="account-title">
          <AppIcon name="campaign" size={20} /> Где открыть СмитРан
        </span>
        <AppIcon
          name="expand_more"
          size={18}
          className="account-fold-chevron"
        />
      </summary>
      <div className="account-fold-body">
        <div className="account-hint">
          Один аккаунт для сайта и мини-приложений. Telegram, MAX и VK можно
          привязать в разделе «Вход и безопасность» — тогда вход в
          мини-приложении будет автоматическим.
        </div>
        <UsageItems collapsible={collapsible} />
      </div>
    </details>
  );
}
