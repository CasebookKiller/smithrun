// src/lib/shareCard.ts
//
// Общий клиентский код шаринга карточек: загрузка готовой карточки на API,
// подготовка Telegram prepared message и вызовы WebApp.shareMessage /
// WebApp.shareToStory.

import { api } from '../api';
import { isMaxMiniApp, isVkMiniApp } from './miniApp';

export type ShareCardKind = 'run' | 'period' | 'year' | 'promo';

/** Платформа, в которой открыт диалог карточки — для контекстных подсказок. */
export function shareHintPlatform(): 'telegram' | 'max' | 'vk' | 'browser' {
  if (getTelegramShareCaps().initData) return 'telegram';
  if (isMaxMiniApp()) return 'max';
  if (isVkMiniApp()) return 'vk';
  return 'browser';
}

export function getTelegramShareCaps(): {
  app: any;
  initData: string;
  canChat: boolean;
  canStory: boolean;
} {
  const app =
    typeof window !== 'undefined' ? (window as any).Telegram?.WebApp : undefined;
  const initData = typeof app?.initData === 'string' ? app.initData : '';
  return {
    app,
    initData,
    canChat: Boolean(initData && typeof app?.shareMessage === 'function'),
    canStory: Boolean(initData && typeof app?.shareToStory === 'function'),
  };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(blob);
  });
}

export function telegramShareErrorMessage(err: unknown): string {
  const code = (err as { message?: string })?.message ?? '';
  if (code === 'telegram_not_linked') {
    return 'Привяжи Telegram к аккаунту СмитРан в разделе «Аккаунт» — и можно делиться карточкой.';
  }
  if (code === 'unauthorized') {
    return 'Сессия истекла — войди в Mini App заново.';
  }
  if (code === 'WebAppShareMessageOpened') {
    return 'Окно «Поделиться» уже открыто — закрой его и попробуй ещё раз.';
  }
  if (code === 'WebAppMethodUnsupported') {
    return 'Обнови Telegram — отправка карточки в чат требует Telegram 8.0+.';
  }
  if (code === 'telegram_share_unavailable') {
    return 'В этом клиенте Telegram кнопка «Поделиться» недоступна — обнови приложение.';
  }
  return 'Не удалось подготовить отправку в Telegram. Попробуй ещё раз.';
}

export async function shareCardToTelegramChat(input: {
  kind: ShareCardKind;
  title: string;
  description: string;
  blob: Blob;
  width: number;
  height: number;
  initData: string;
  onShared?: () => void;
}): Promise<{ token: string; url: string }> {
  const card = await api.createShareCard({
    kind: input.kind,
    title: input.title,
    description: input.description,
    imageDataUrl: await blobToDataUrl(input.blob),
    imageWidth: input.width,
    imageHeight: input.height,
  });
  const prepared = await api.prepareTelegramShare(card.token, input.initData);
  const app = (window as any).Telegram?.WebApp;
  if (!app || typeof app.shareMessage !== 'function') {
    throw new Error('telegram_share_unavailable');
  }
  app.shareMessage(prepared.preparedMessageId, (sent: boolean) => {
    if (!sent) return;
    void api.shareCardEvent(card.token, 'chat').catch(() => undefined);
    input.onShared?.();
  });
  return card;
}

export async function shareCardToTelegramStory(input: {
  kind: ShareCardKind;
  title: string;
  description: string;
  imageBlob: Blob;
  imageWidth: number;
  imageHeight: number;
  storyBlob: Blob;
  storyWidth: number;
  storyHeight: number;
  initData: string;
}): Promise<{ token: string; url: string }> {
  const card = await api.createShareCard({
    kind: input.kind,
    title: input.title,
    description: input.description,
    imageDataUrl: await blobToDataUrl(input.imageBlob),
    imageWidth: input.imageWidth,
    imageHeight: input.imageHeight,
    storyDataUrl: await blobToDataUrl(input.storyBlob),
    storyWidth: input.storyWidth,
    storyHeight: input.storyHeight,
  });
  const app = (window as any).Telegram?.WebApp;
  if (!app || typeof app.shareToStory !== 'function') {
    throw new Error('telegram_share_unavailable');
  }
  const storyText = `${input.title} — ${input.description}`.slice(0, 200);
  app.shareToStory(card.telegramStoryUrl ?? card.storyUrl ?? card.imageUrl, {
    text: storyText,
    widget_link: {
      url: card.telegramUrl,
      name: 'Открыть СмитРан',
    },
  });
  void api.shareCardEvent(card.token, 'story').catch(() => undefined);
  return card;
}
