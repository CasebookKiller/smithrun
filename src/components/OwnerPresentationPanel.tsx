// src/components/OwnerPresentationPanel.tsx
//
// Презентационные карточки СмитРан для каналов и соцсетей (владельцу):
// возможности приложения, где открыть, что умеют боты Telegram и MAX.
// Карточки 4:5 (1080×1350) сохраняются в PNG и отправляются в Telegram.

import { useRef, useState, type ReactNode } from 'react';
import { Button } from 'primereact/button';

import AppIcon from './AppIcon';
import { withBase } from '../lib/router';
import {
  getTelegramShareCaps,
  shareCardToTelegramChat,
  telegramShareErrorMessage,
} from '../lib/shareCard';

interface SlideDef {
  key: string;
  fileStem: string;
  shareTitle: string;
  shareDescription: string;
  node: ReactNode;
}

const BADGES = ['Форма', 'Прогноз', 'План', 'Дневник', 'Итоги'];

export default function OwnerPresentationPanel() {
  const refs = useRef<Array<HTMLDivElement | null>>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const slides: SlideDef[] = [
    {
      key: 'cover',
      fileStem: 'smthrun-presentation-01-cover',
      shareTitle: 'СмитРан — беговой журнал',
      shareDescription:
        'Оценка беговой формы, прогноз на старт, персональный план и дневник пробежек. smthrun.ru',
      node: (
        <div className="presentation-card pres-cover">
          <div className="pres-top">
            <span className="pres-brand">smthrun</span>
            <span className="pres-kicker">Беговой журнал</span>
          </div>
          <h3 className="pres-title pres-title-xl">СмитРан</h3>
          <p className="pres-lead">
            Оценка беговой формы, прогноз на старт, персональный план и дневник
            пробежек — по данным часов и файлов.
          </p>
          <div className="pres-badges">
            {BADGES.map((badge) => (
              <span key={badge}>{badge}</span>
            ))}
          </div>
          <div className="pres-cover-mark">
            <img src={withBase('/logo-mark.svg')} alt="" />
          </div>
          <div className="pres-footer">
            <b>smthrun.ru</b>
            <span>Telegram · MAX · ВКонтакте</span>
          </div>
        </div>
      ),
    },
    {
      key: 'features',
      fileStem: 'smthrun-presentation-02-features',
      shareTitle: 'Что внутри СмитРан',
      shareDescription:
        'Оценка формы, прогноз на 5/10/21,1/42,2 км, персональный план, дневник, итоги и карточки для сторис.',
      node: (
        <div className="presentation-card">
          <div className="pres-top">
            <span className="pres-brand">smthrun</span>
            <span className="pres-kicker">Возможности</span>
          </div>
          <h3 className="pres-title">Что внутри</h3>
          <ul className="pres-list">
            <li>Оценка беговой формы и готовности</li>
            <li>Прогноз времени на 5, 10, 21,1 и 42,2 км</li>
            <li>Персональный план подготовки по неделям</li>
            <li>Дневник: пробежки, пульс, темп, графики и трек</li>
            <li>Итоги периода и года, карточки для сторис и ленты</li>
            <li>Разбор тренировок с ИИ-тренером — в подписке</li>
          </ul>
          <div className="pres-footer">
            <b>smthrun.ru</b>
            <span>Без таблиц в блокноте</span>
          </div>
        </div>
      ),
    },
    {
      key: 'places',
      fileStem: 'smthrun-presentation-03-where',
      shareTitle: 'Где открыть СмитРан',
      shareDescription:
        'Сайт smthrun.ru, Telegram-бот @smthrun_bot, MAX-бот @se13803859_bot, сообщество и мини-приложение VK.',
      node: (
        <div className="presentation-card">
          <div className="pres-top">
            <span className="pres-brand">smthrun</span>
            <span className="pres-kicker">Где открыть</span>
          </div>
          <h3 className="pres-title">Один аккаунт — везде</h3>
          <div className="pres-rows">
            <div className="pres-row">
              <b>Сайт</b>
              <span>smthrun.ru — полная версия</span>
            </div>
            <div className="pres-row">
              <b>Telegram</b>
              <span>
                бот @smthrun_bot — Mini App и команды
                <br />
                канал t.me/smthrun
              </span>
            </div>
            <div className="pres-row">
              <b>MAX</b>
              <span>
                бот @se13803859_bot — Mini App
                <br />
                канал max.ru/channel_smthrun
              </span>
            </div>
            <div className="pres-row">
              <b>ВКонтакте</b>
              <span>
                сообщество vk.ru/smthrun_ru
                <br />
                мини-приложение vk.ru/app54981713
              </span>
            </div>
          </div>
          <div className="pres-footer">
            <b>Один вход</b>
            <span>email · Telegram · MAX · VK</span>
          </div>
        </div>
      ),
    },
    {
      key: 'telegram',
      fileStem: 'smthrun-presentation-04-telegram',
      shareTitle: 'Telegram-бот @smthrun_bot',
      shareDescription:
        'Mini App и команды бота: /today, /plan, /forecast, /notifications; карточки пробежек и итогов в чат и историю.',
      node: (
        <div className="presentation-card">
          <div className="pres-top">
            <span className="pres-brand">smthrun</span>
            <span className="pres-kicker">Telegram</span>
          </div>
          <h3 className="pres-title">@smthrun_bot</h3>
          <div className="pres-rows">
            <div className="pres-row">
              <b>Mini App</b>
              <span>дневник, форма, прогноз, план, итоги</span>
            </div>
            <div className="pres-row">
              <b>/today · /plan</b>
              <span>тренировка на сегодня и план на неделю</span>
            </div>
            <div className="pres-row">
              <b>/forecast 10</b>
              <span>прогноз на дистанцию</span>
            </div>
            <div className="pres-row">
              <b>/notifications on|off</b>
              <span>уведомления от бота</span>
            </div>
            <div className="pres-row">
              <b>Карточки</b>
              <span>отправка в чат и в историю Telegram</span>
            </div>
          </div>
          <div className="pres-footer">
            <b>t.me/smthrun_bot</b>
            <span>канал t.me/smthrun</span>
          </div>
        </div>
      ),
    },
    {
      key: 'max',
      fileStem: 'smthrun-presentation-05-max',
      shareTitle: 'СмитРан в MAX',
      shareDescription:
        'Mini App в MAX: вход по MAX-аккаунту, дневник, форма, прогноз, план, итоги, оплата подписки и карточки.',
      node: (
        <div className="presentation-card">
          <div className="pres-top">
            <span className="pres-brand">smthrun</span>
            <span className="pres-kicker">MAX</span>
          </div>
          <h3 className="pres-title">СмитРан в MAX</h3>
          <div className="pres-rows">
            <div className="pres-row">
              <b>Открыть</b>
              <span>@se13803859_bot → кнопка приложения</span>
            </div>
            <div className="pres-row">
              <b>Вход</b>
              <span>по MAX-аккаунту, без логина и пароля</span>
            </div>
            <div className="pres-row">
              <b>Внутри</b>
              <span>дневник, форма, прогноз, план, итоги</span>
            </div>
            <div className="pres-row">
              <b>Подписка</b>
              <span>оплата прямо в Mini App MAX</span>
            </div>
            <div className="pres-row">
              <b>Карточки</b>
              <span>пробежки и итоги — можно поделиться</span>
            </div>
          </div>
          <div className="pres-footer">
            <b>@se13803859_bot</b>
            <span>max.ru/channel_smthrun</span>
          </div>
        </div>
      ),
    },
    {
      key: 'vk',
      fileStem: 'smthrun-presentation-06-vk',
      shareTitle: 'СмитРан в VK',
      shareDescription:
        'Мини-приложение и сообщество ВКонтакте: вход по VK-аккаунту, дневник, форма, прогноз, план, итоги и карточки.',
      node: (
        <div className="presentation-card">
          <div className="pres-top">
            <span className="pres-brand">smthrun</span>
            <span className="pres-kicker">ВКонтакте</span>
          </div>
          <h3 className="pres-title">СмитРан в VK</h3>
          <div className="pres-rows">
            <div className="pres-row">
              <b>Открыть</b>
              <span>vk.ru/smthrun_ru → мини-приложение</span>
            </div>
            <div className="pres-row">
              <b>Вход</b>
              <span>по VK-аккаунту, без логина и пароля</span>
            </div>
            <div className="pres-row">
              <b>Внутри</b>
              <span>дневник, форма, прогноз, план, итоги</span>
            </div>
            <div className="pres-row">
              <b>Карточки</b>
              <span>пробежки и итоги — можно поделиться</span>
            </div>
            <div className="pres-row">
              <b>Сообщество</b>
              <span>новости, анонсы и обновления сервиса</span>
            </div>
          </div>
          <div className="pres-footer">
            <b>vk.ru/smthrun_ru</b>
            <span>vk.ru/app54981713</span>
          </div>
        </div>
      ),
    },
  ];

  const capture = async (
    index: number,
    mime: string,
    quality?: number
  ): Promise<{ blob: Blob; width: number; height: number } | null> => {
    const el = refs.current[index];
    if (!el) return null;
    await document.fonts.ready;
    const html2canvas = (await import('html2canvas')).default;
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    const scale = 1080 / width;
    const canvas = await html2canvas(el, {
      scale,
      backgroundColor: '#12161f',
      useCORS: true,
      logging: false,
      width,
      height,
      windowWidth: window.innerWidth,
      windowHeight: window.innerHeight,
      scrollX: 0,
      scrollY: 0,
    });
    const dims = { width: canvas.width, height: canvas.height };
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mime, quality)
    );
    canvas.width = 0;
    canvas.height = 0;
    return blob ? { blob, ...dims } : null;
  };

  const download = async (index: number) => {
    const slide = slides[index];
    if (!slide) return;
    setBusy(`download-${index}`);
    setError(null);
    setNotice(null);
    try {
      const shot = await capture(index, 'image/png');
      if (!shot) throw new Error('no_blob');
      const url = URL.createObjectURL(shot.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${slide.fileStem}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      setNotice(`Карточка сохранена: ${slide.fileStem}.png`);
    } catch {
      setError('Не удалось сохранить карточку');
    } finally {
      setBusy(null);
    }
  };

  const tgCaps = getTelegramShareCaps();

  const shareTelegramChat = async (index: number) => {
    const slide = slides[index];
    if (!slide || !tgCaps.canChat) return;
    setBusy(`chat-${index}`);
    setError(null);
    setNotice(null);
    try {
      const shot = await capture(index, 'image/jpeg', 0.92);
      if (!shot) throw new Error('no_blob');
      await shareCardToTelegramChat({
        kind: 'promo',
        title: slide.shareTitle,
        description: slide.shareDescription,
        blob: shot.blob,
        width: shot.width,
        height: shot.height,
        initData: tgCaps.initData,
        onShared: () => setNotice('Карточка отправлена в Telegram.'),
      });
    } catch (err) {
      setError(telegramShareErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="account-card owner-presentation">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="auto_awesome" size={20} /> Презентация СмитРан
        </span>
      </div>
      <div className="account-hint">
        Готовые карточки 4:5 (1080×1350) для каналов и соцсетей: возможности
        приложения, где открыть, что умеют боты Telegram и MAX. Скачивай PNG
        или отправляй в Telegram.
      </div>
      {notice && <div className="account-notice">{notice}</div>}
      {error && <div className="timeline-error">{error}</div>}
      <div className="owner-presentation-grid">
        {slides.map((slide, index) => (
          <div className="presentation-item" key={slide.key}>
            <div
              ref={(el) => {
                refs.current[index] = el;
              }}
              className="presentation-frame"
            >
              {slide.node}
            </div>
            <div className="presentation-actions">
              <Button
                size="small"
                disabled={busy != null}
                onClick={() => void download(index)}
              >
                <AppIcon name="download" size={16} />
                <span>{busy === `download-${index}` ? 'Сохраняем…' : 'PNG'}</span>
              </Button>
              {tgCaps.canChat && (
                <Button
                  size="small"
                  text
                  disabled={busy != null}
                  onClick={() => void shareTelegramChat(index)}
                >
                  <AppIcon name="send" size={16} />
                  <span>В чат Telegram</span>
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
