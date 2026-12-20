// src/components/OwnerPresentationPanel.tsx
//
// Презентационные карточки СмитРан для каналов и соцсетей (владельцу):
// 6 слайдов в форматах сторис 9:16, пост 4:5, лента 1:1 и пост 1.91:1.
// Рисуем на canvas, сохраняем PNG и отправляем в Telegram.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'primereact/button';

import AppIcon from './AppIcon';
import {
  PRESENTATION_FORMATS,
  PRESENTATION_SLIDES,
  loadPresentationMark,
  renderPresentationCard,
  type PresentationFormat,
} from '../lib/presentationCards';
import {
  getTelegramShareCaps,
  shareCardToTelegramChat,
  shareCardToTelegramStory,
  telegramShareErrorMessage,
} from '../lib/shareCard';

type BusyAction = { key: string; kind: 'download' | 'chat' | 'story' };

export default function OwnerPresentationPanel() {
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const [format, setFormat] = useState<PresentationFormat>('portrait');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState<BusyAction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const formatMeta = useMemo(
    () =>
      PRESENTATION_FORMATS.find((item) => item.id === format) ??
      PRESENTATION_FORMATS[1],
    [format]
  );

  useEffect(() => {
    let alive = true;
    setReady(false);
    const paint = async () => {
      try {
        await document.fonts.ready;
        await Promise.all(
          [400, 500, 600, 700, 800].map((weight) =>
            document.fonts.load(`${weight} 40px Inter`).catch(() => null)
          )
        );
      } catch {
        /* шрифт не критичен */
      }
      const mark = await loadPresentationMark();
      if (!alive) return;
      const previewWidth =
        format === 'story' ? 420 : format === 'landscape' ? 700 : 520;
      await Promise.all(
        PRESENTATION_SLIDES.map(async (slide, index) => {
          const canvas = canvasRefs.current[index];
          if (!canvas) return;
          await renderPresentationCard(canvas, slide, format, {
            pixelWidth: previewWidth,
            mark,
          });
        })
      );
      if (alive) setReady(true);
    };
    void paint();
    return () => {
      alive = false;
    };
  }, [format]);

  const capture = useCallback(
    async (
      index: number,
      mime: string,
      quality?: number
    ): Promise<{ blob: Blob; width: number; height: number } | null> => {
      const slide = PRESENTATION_SLIDES[index];
      if (!slide) return null;
      await document.fonts.ready;
      const mark = await loadPresentationMark();
      const canvas = document.createElement('canvas');
      await renderPresentationCard(canvas, slide, format, {
        pixelWidth: formatMeta.w,
        mark,
      });
      const dims = { width: canvas.width, height: canvas.height };
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, mime, quality)
      );
      canvas.width = 0;
      canvas.height = 0;
      return blob ? { blob, ...dims } : null;
    },
    [format, formatMeta.w]
  );

  const download = async (index: number) => {
    const slide = PRESENTATION_SLIDES[index];
    if (!slide) return;
    setBusy({ key: slide.key, kind: 'download' });
    setError(null);
    setNotice(null);
    try {
      const shot = await capture(index, 'image/png');
      if (!shot) throw new Error('no_blob');
      const url = URL.createObjectURL(shot.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${slide.fileStem}-${format}-${shot.width}x${shot.height}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      setNotice(
        `Сохранено: ${slide.fileStem}-${format}-${shot.width}x${shot.height}.png`
      );
    } catch {
      setError('Не удалось сохранить карточку');
    } finally {
      setBusy(null);
    }
  };

  const tgCaps = getTelegramShareCaps();

  const shareTelegramChat = async (index: number) => {
    const slide = PRESENTATION_SLIDES[index];
    if (!slide || !tgCaps.canChat) return;
    setBusy({ key: slide.key, kind: 'chat' });
    setError(null);
    setNotice(null);
    try {
      // Для чата 9:16 обрезается — берём 4:5.
      const chatFormat: PresentationFormat =
        format === 'story' ? 'portrait' : format;
      const chatMeta =
        PRESENTATION_FORMATS.find((item) => item.id === chatFormat) ??
        formatMeta;
      const mark = await loadPresentationMark();
      const canvas = document.createElement('canvas');
      await renderPresentationCard(canvas, slide, chatFormat, {
        pixelWidth: chatMeta.w,
        mark,
      });
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.92)
      );
      const dims = { width: canvas.width, height: canvas.height };
      canvas.width = 0;
      canvas.height = 0;
      if (!blob) throw new Error('no_blob');
      await shareCardToTelegramChat({
        kind: 'promo',
        title: slide.shareTitle,
        description: slide.shareDescription,
        blob,
        width: dims.width,
        height: dims.height,
        initData: tgCaps.initData,
        onShared: () => setNotice('Карточка отправлена в Telegram.'),
      });
    } catch (err) {
      setError(telegramShareErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const shareTelegramStory = async (index: number) => {
    const slide = PRESENTATION_SLIDES[index];
    if (!slide || !tgCaps.canStory || format !== 'story') return;
    setBusy({ key: slide.key, kind: 'story' });
    setError(null);
    setNotice(null);
    try {
      const shot = await capture(index, 'image/jpeg', 0.92);
      if (!shot) throw new Error('no_blob');
      await shareCardToTelegramStory({
        kind: 'promo',
        title: slide.shareTitle,
        description: slide.shareDescription,
        imageBlob: shot.blob,
        imageWidth: shot.width,
        imageHeight: shot.height,
        storyBlob: shot.blob,
        storyWidth: shot.width,
        storyHeight: shot.height,
        initData: tgCaps.initData,
      });
      setNotice('Открыли редактор истории — опубликуй её в Telegram.');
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
        Готовые карточки для каналов и соцсетей: возможности приложения, где
        открыть, что умеют боты Telegram и MAX, и VK. Выбери формат — PNG
        скачается в точном размере для нужной площадки.
      </div>

      <div className="share-card-group share-card-group--wide presentation-formats">
        <span>Формат</span>
        <div className="share-card-chips">
          {PRESENTATION_FORMATS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={format === item.id ? 'is-on' : undefined}
              title={item.hint}
              onClick={() => setFormat(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <small className="share-card-format-hint">
          {formatMeta.hint} · {formatMeta.w}×{formatMeta.h} px
        </small>
      </div>

      {notice && <div className="account-notice">{notice}</div>}
      {error && <div className="timeline-error">{error}</div>}

      <div className="owner-presentation-grid">
        {PRESENTATION_SLIDES.map((slide, index) => {
          const isBusy = busy?.key === slide.key;
          return (
            <div
              className={`presentation-item is-${format}`}
              key={slide.key}
            >
              <div className="presentation-frame">
                <canvas
                  ref={(el) => {
                    canvasRefs.current[index] = el;
                  }}
                  aria-label={`Карточка презентации: ${slide.title}`}
                  className={ready ? undefined : 'is-loading'}
                />
              </div>
              <div className="presentation-actions">
                <Button
                  size="small"
                  disabled={busy != null || !ready}
                  onClick={() => void download(index)}
                >
                  <AppIcon name="download" size={16} />
                  <span>
                    {isBusy && busy?.kind === 'download'
                      ? 'Сохраняем…'
                      : `PNG ${formatMeta.w}×${formatMeta.h}`}
                  </span>
                </Button>
                {tgCaps.canChat && (
                  <Button
                    size="small"
                    text
                    disabled={busy != null || !ready}
                    onClick={() => void shareTelegramChat(index)}
                  >
                    <AppIcon name="send" size={16} />
                    <span>
                      {isBusy && busy?.kind === 'chat'
                        ? 'Готовим…'
                        : 'В чат Telegram'}
                    </span>
                  </Button>
                )}
                {tgCaps.canStory && format === 'story' && (
                  <Button
                    size="small"
                    text
                    disabled={busy != null || !ready}
                    onClick={() => void shareTelegramStory(index)}
                  >
                    <AppIcon name="auto_awesome" size={16} />
                    <span>
                      {isBusy && busy?.kind === 'story'
                        ? 'Готовим…'
                        : 'В историю Telegram'}
                    </span>
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
