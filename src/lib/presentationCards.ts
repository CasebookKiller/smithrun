// src/lib/presentationCards.ts
//
// Презентационные карточки СмитРан: данные слайдов и отрисовка на canvas
// в форматах сторис 9:16, поста 4:5, ленты 1:1 и поста 1.91:1.

export type PresentationFormat = 'story' | 'portrait' | 'square' | 'landscape';

export const PRESENTATION_FORMATS: Array<{
  id: PresentationFormat;
  label: string;
  hint: string;
  w: number;
  h: number;
}> = [
  {
    id: 'story',
    label: 'Сторис 9:16',
    hint: '1080×1920 — истории Instagram, Telegram и VK',
    w: 1080,
    h: 1920,
  },
  {
    id: 'portrait',
    label: 'Пост 4:5',
    hint: '1080×1350 — лента Instagram и VK',
    w: 1080,
    h: 1350,
  },
  {
    id: 'square',
    label: 'Лента 1:1',
    hint: '1080×1080 — лента VK, MAX и Telegram',
    w: 1080,
    h: 1080,
  },
  {
    id: 'landscape',
    label: 'Пост 1.91:1',
    hint: '1080×566 — пост и превью Telegram, VK и MAX',
    w: 1080,
    h: 566,
  },
];

export interface PresentationSlide {
  key: string;
  fileStem: string;
  shareTitle: string;
  shareDescription: string;
  kicker: string;
  title: string;
  lead?: string;
  badges?: string[];
  bullets?: string[];
  rows?: Array<{ label: string; text: string }>;
  footerLeft: string;
  footerRight: string;
  mark?: boolean;
}

export const PRESENTATION_SLIDES: PresentationSlide[] = [
  {
    key: 'cover',
    fileStem: 'smthrun-presentation-01-cover',
    shareTitle: 'СмитРан — беговой журнал',
    shareDescription:
      'Оценка беговой формы, прогноз на старт, персональный план и дневник пробежек. smthrun.ru',
    kicker: 'БЕГОВОЙ ЖУРНАЛ',
    title: 'СмитРан',
    lead: 'Оценка беговой формы, прогноз на старт, персональный план и дневник пробежек — по данным часов и файлов.',
    badges: ['Форма', 'Прогноз', 'План', 'Дневник', 'Итоги'],
    footerLeft: 'smthrun.ru',
    footerRight: 'Telegram · MAX · ВКонтакте',
    mark: true,
  },
  {
    key: 'features',
    fileStem: 'smthrun-presentation-02-features',
    shareTitle: 'Что внутри СмитРан',
    shareDescription:
      'Оценка формы, прогноз на 5/10/21,1/42,2 км, персональный план, дневник, итоги и карточки для сторис.',
    kicker: 'ВОЗМОЖНОСТИ',
    title: 'Что внутри',
    bullets: [
      'Оценка беговой формы и готовности',
      'Прогноз времени на 5, 10, 21,1 и 42,2 км',
      'Персональный план подготовки по неделям',
      'Дневник: пробежки, пульс, темп, графики и трек',
      'Итоги периода и года, карточки для сторис и ленты',
      'Разбор тренировок с ИИ-тренером — в подписке',
    ],
    footerLeft: 'smthrun.ru',
    footerRight: 'Без таблиц в блокноте',
  },
  {
    key: 'places',
    fileStem: 'smthrun-presentation-03-where',
    shareTitle: 'Где открыть СмитРан',
    shareDescription:
      'Сайт smthrun.ru, Telegram-бот @smthrun_bot, MAX-бот @se13803859_bot, сообщество и мини-приложение VK.',
    kicker: 'ГДЕ ОТКРЫТЬ',
    title: 'Один аккаунт — везде',
    rows: [
      { label: 'Сайт', text: 'smthrun.ru — полная версия' },
      {
        label: 'Telegram',
        text: 'бот @smthrun_bot — Mini App и команды · канал t.me/smthrun',
      },
      {
        label: 'MAX',
        text: 'бот @se13803859_bot — Mini App · канал max.ru/channel_smthrun',
      },
      {
        label: 'ВКонтакте',
        text: 'сообщество vk.ru/smthrun_ru · мини-приложение vk.ru/app54981713',
      },
    ],
    footerLeft: 'Один вход',
    footerRight: 'email · Telegram · MAX · VK',
  },
  {
    key: 'telegram',
    fileStem: 'smthrun-presentation-04-telegram',
    shareTitle: 'Telegram-бот @smthrun_bot',
    shareDescription:
      'Mini App и команды бота: /today, /plan, /forecast, /notifications; карточки пробежек и итогов в чат и историю.',
    kicker: 'TELEGRAM',
    title: '@smthrun_bot',
    rows: [
      {
        label: 'Mini App',
        text: 'дневник, форма, прогноз, план, итоги',
      },
      {
        label: '/today · /plan',
        text: 'тренировка на сегодня и план на неделю',
      },
      { label: '/forecast 10', text: 'прогноз на дистанцию' },
      { label: '/notifications on|off', text: 'уведомления от бота' },
      {
        label: 'Карточки',
        text: 'отправка в чат и в историю Telegram',
      },
    ],
    footerLeft: 't.me/smthrun_bot',
    footerRight: 'канал t.me/smthrun',
  },
  {
    key: 'max',
    fileStem: 'smthrun-presentation-05-max',
    shareTitle: 'СмитРан в MAX',
    shareDescription:
      'Mini App в MAX: вход по MAX-аккаунту, дневник, форма, прогноз, план, итоги, оплата подписки и карточки.',
    kicker: 'MAX',
    title: 'СмитРан в MAX',
    rows: [
      {
        label: 'Открыть',
        text: '@se13803859_bot → кнопка приложения',
      },
      {
        label: 'Вход',
        text: 'по MAX-аккаунту, без логина и пароля',
      },
      {
        label: 'Внутри',
        text: 'дневник, форма, прогноз, план, итоги',
      },
      {
        label: 'Подписка',
        text: 'оплата прямо в Mini App MAX',
      },
      {
        label: 'Карточки',
        text: 'пробежки и итоги — можно поделиться',
      },
    ],
    footerLeft: '@se13803859_bot',
    footerRight: 'max.ru/channel_smthrun',
  },
  {
    key: 'vk',
    fileStem: 'smthrun-presentation-06-vk',
    shareTitle: 'СмитРан в VK',
    shareDescription:
      'Мини-приложение и сообщество ВКонтакте: вход по VK-аккаунту, дневник, форма, прогноз, план, итоги и карточки.',
    kicker: 'ВКОНТАКТЕ',
    title: 'СмитРан в VK',
    rows: [
      {
        label: 'Открыть',
        text: 'vk.ru/smthrun_ru → мини-приложение',
      },
      {
        label: 'Вход',
        text: 'по VK-аккаунту, без логина и пароля',
      },
      {
        label: 'Внутри',
        text: 'дневник, форма, прогноз, план, итоги',
      },
      {
        label: 'Карточки',
        text: 'пробежки и итоги — можно поделиться',
      },
      {
        label: 'Сообщество',
        text: 'новости, анонсы и обновления сервиса',
      },
    ],
    footerLeft: 'vk.ru/smthrun_ru',
    footerRight: 'vk.ru/app54981713',
  },
];

const GOLD = '#e8a838';
const GOLD_SOFT = '#f1c675';
const TEXT = '#f2f4f8';
const BODY = '#c3c8d4';
const MUTED = '#8b93a7';

function setFont(
  ctx: CanvasRenderingContext2D,
  weight: number,
  size: number
): void {
  ctx.font = `${weight} ${size}px Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let line = '';
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width <= maxWidth || !line) {
        line = next;
      } else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  inset: number,
  radius: number
): void {
  ctx.fillStyle = '#12161f';
  ctx.fillRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#1c2333');
  grad.addColorStop(0.45, '#131824');
  grad.addColorStop(1, '#0f131b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(
    W * 0.85,
    H * -0.05,
    0,
    W * 0.85,
    H * -0.05,
    W * 0.75
  );
  glow.addColorStop(0, 'rgba(232, 168, 56, 0.16)');
  glow.addColorStop(1, 'rgba(232, 168, 56, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  roundRect(ctx, inset, inset, W - inset * 2, H - inset * 2, radius);
  ctx.strokeStyle = 'rgba(232, 168, 56, 0.4)';
  ctx.lineWidth = Math.max(2, Math.round(Math.min(W, H) / 240));
  ctx.stroke();
}

function drawTop(
  ctx: CanvasRenderingContext2D,
  W: number,
  padX: number,
  y: number,
  brandSize: number,
  kickerSize: number,
  slide: PresentationSlide
): void {
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  setFont(ctx, 800, brandSize);
  ctx.fillStyle = GOLD;
  ctx.fillText('smthrun', padX, y);
  ctx.textAlign = 'right';
  setFont(ctx, 700, kickerSize);
  ctx.fillStyle = GOLD_SOFT;
  ctx.fillText(slide.kicker, W - padX, y + brandSize * 0.28);
  ctx.textAlign = 'left';
}

function drawTitle(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  lineHeight: number
): number {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  setFont(ctx, 800, size);
  ctx.fillStyle = TEXT;
  const lines = wrapLines(ctx, text, maxWidth);
  let cy = y;
  for (const line of lines) {
    ctx.fillText(line, x, cy);
    cy += size * lineHeight;
  }
  return cy;
}

function drawLead(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  lineHeight: number
): number {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  setFont(ctx, 400, size);
  ctx.fillStyle = BODY;
  const lines = wrapLines(ctx, text, maxWidth);
  let cy = y;
  for (const line of lines) {
    ctx.fillText(line, x, cy);
    cy += size * lineHeight;
  }
  return cy;
}

function drawBadges(
  ctx: CanvasRenderingContext2D,
  items: string[],
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  gap: number
): number {
  setFont(ctx, 600, size);
  const padX = size * 0.85;
  const pillH = size * 2.1;
  let cx = x;
  let cy = y;
  for (const item of items) {
    const w = ctx.measureText(item).width + padX * 2;
    if (cx > x && cx + w > x + maxWidth) {
      cx = x;
      cy += pillH + gap;
    }
    roundRect(ctx, cx, cy, w, pillH, pillH / 2);
    ctx.fillStyle = 'rgba(232, 168, 56, 0.1)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 168, 56, 0.35)';
    ctx.lineWidth = Math.max(1, size * 0.06);
    ctx.stroke();
    ctx.fillStyle = GOLD_SOFT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item, cx + w / 2, cy + pillH / 2 + size * 0.04);
    cx += w + gap;
  }
  return cy + pillH;
}

function drawBullets(
  ctx: CanvasRenderingContext2D,
  items: string[],
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  lineHeight: number,
  gap: number
): number {
  const dotR = Math.max(3, size * 0.14);
  const indent = size * 0.9;
  let cy = y;
  for (const item of items) {
    setFont(ctx, 400, size);
    const lines = wrapLines(ctx, item, maxWidth - indent);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(x + dotR, cy + size * 0.62, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = BODY;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (const line of lines) {
      ctx.fillText(line, x + indent, cy);
      cy += size * lineHeight;
    }
    cy += gap;
  }
  return cy - gap;
}

function measureRows(
  ctx: CanvasRenderingContext2D,
  rows: Array<{ label: string; text: string }>,
  width: number,
  labelSize: number,
  textSize: number,
  padX: number,
  padY: number,
  gapAfterLabel: number,
  textLineHeight: number
): Array<{ lines: string[]; height: number }> {
  return rows.map((row) => {
    setFont(ctx, 400, textSize);
    const lines = wrapLines(ctx, row.text, width - padX * 2);
    const height =
      padY * 2 +
      labelSize * 1.2 +
      gapAfterLabel +
      lines.length * textSize * textLineHeight;
    return { lines, height };
  });
}

function drawRows(
  ctx: CanvasRenderingContext2D,
  rows: Array<{ label: string; text: string }>,
  x: number,
  y: number,
  width: number,
  maxHeight: number,
  cfg: {
    labelSize: number;
    textSize: number;
    padX: number;
    padY: number;
    gap: number;
    textLineHeight: number;
    labelGap: number;
  }
): number {
  const measured = measureRows(
    ctx,
    rows,
    width,
    cfg.labelSize,
    cfg.textSize,
    cfg.padX,
    cfg.padY,
    cfg.labelGap,
    cfg.textLineHeight
  );
  const baseTotal =
    measured.reduce((sum, item) => sum + item.height, 0) +
    cfg.gap * Math.max(0, rows.length - 1);
  const extra = maxHeight - baseTotal;
  const gap =
    rows.length > 1
      ? cfg.gap + Math.max(0, Math.min(cfg.gap * 2.2, extra / rows.length))
      : cfg.gap;
  let cy = y;
  measured.forEach((item, index) => {
    const row = rows[index];
    const h = item.height;
    roundRect(ctx, x, cy, width, h, Math.max(8, cfg.textSize * 0.55));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = Math.max(1, cfg.textSize * 0.06);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    setFont(ctx, 700, cfg.labelSize);
    ctx.fillStyle = GOLD_SOFT;
    ctx.fillText(row.label, x + cfg.padX, cy + cfg.padY);
    let ly = cy + cfg.padY + cfg.labelSize * 1.2 + cfg.labelGap;
    setFont(ctx, 400, cfg.textSize);
    ctx.fillStyle = BODY;
    for (const line of item.lines) {
      ctx.fillText(line, x + cfg.padX, ly);
      ly += cfg.textSize * cfg.textLineHeight;
    }
    cy += h + (index < measured.length - 1 ? gap : 0);
  });
  return cy;
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  W: number,
  padX: number,
  footerTop: number,
  footerH: number,
  size: number,
  slide: PresentationSlide
): void {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = Math.max(1, size * 0.07);
  ctx.beginPath();
  ctx.moveTo(padX, footerTop);
  ctx.lineTo(W - padX, footerTop);
  ctx.stroke();
  const midY = footerTop + footerH / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  setFont(ctx, 700, size);
  ctx.fillStyle = GOLD_SOFT;
  ctx.fillText(slide.footerLeft, padX, midY);
  ctx.textAlign = 'right';
  setFont(ctx, 400, size * 0.9);
  ctx.fillStyle = MUTED;
  ctx.fillText(slide.footerRight, W - padX, midY);
  ctx.textAlign = 'left';
}

function drawMark(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  cx: number,
  cy: number,
  maxH: number,
  maxW: number
): void {
  if (!image || maxH <= 0 || maxW <= 0) return;
  const ratio = image.width / image.height || 489 / 546;
  let h = maxH;
  let w = h * ratio;
  if (w > maxW) {
    w = maxW;
    h = w / ratio;
  }
  ctx.globalAlpha = 0.96;
  ctx.drawImage(image, cx - w / 2, cy - h / 2, w, h);
  ctx.globalAlpha = 1;
}

interface VerticalConfig {
  W: number;
  H: number;
  padX: number;
  padTop: number;
  brand: number;
  kicker: number;
  gapTopTitle: number;
  title: number;
  titleLH: number;
  gapTitleLead: number;
  lead: number;
  leadLH: number;
  gapLeadBadges: number;
  gapLeadBullets: number;
  badge: number;
  badgeGap: number;
  list: number;
  listLH: number;
  listGap: number;
  rowLabel: number;
  rowText: number;
  rowPadX: number;
  rowPadY: number;
  rowGap: number;
  rowLabelGap: number;
  rowTextLH: number;
  footer: number;
  footerH: number;
  inset: number;
  radius: number;
  markMax: number;
}

const VERTICAL: Record<'story' | 'portrait' | 'square', VerticalConfig> = {
  story: {
    W: 1080,
    H: 1920,
    padX: 96,
    padTop: 92,
    brand: 54,
    kicker: 28,
    gapTopTitle: 68,
    title: 108,
    titleLH: 1.08,
    gapTitleLead: 40,
    lead: 42,
    leadLH: 1.45,
    gapLeadBadges: 46,
    gapLeadBullets: 50,
    badge: 31,
    badgeGap: 14,
    list: 40,
    listLH: 1.4,
    listGap: 26,
    rowLabel: 34,
    rowText: 32,
    rowPadX: 30,
    rowPadY: 20,
    rowGap: 18,
    rowLabelGap: 6,
    rowTextLH: 1.35,
    footer: 30,
    footerH: 86,
    inset: 28,
    radius: 52,
    markMax: 330,
  },
  portrait: {
    W: 1080,
    H: 1350,
    padX: 76,
    padTop: 68,
    brand: 42,
    kicker: 23,
    gapTopTitle: 42,
    title: 78,
    titleLH: 1.08,
    gapTitleLead: 26,
    lead: 32,
    leadLH: 1.42,
    gapLeadBadges: 30,
    gapLeadBullets: 32,
    badge: 24,
    badgeGap: 10,
    list: 31,
    listLH: 1.38,
    listGap: 18,
    rowLabel: 26,
    rowText: 24,
    rowPadX: 22,
    rowPadY: 14,
    rowGap: 10,
    rowLabelGap: 4,
    rowTextLH: 1.35,
    footer: 24,
    footerH: 68,
    inset: 20,
    radius: 40,
    markMax: 210,
  },
  square: {
    W: 1080,
    H: 1080,
    padX: 64,
    padTop: 56,
    brand: 36,
    kicker: 20,
    gapTopTitle: 30,
    title: 62,
    titleLH: 1.08,
    gapTitleLead: 18,
    lead: 26,
    leadLH: 1.4,
    gapLeadBadges: 20,
    gapLeadBullets: 20,
    badge: 20,
    badgeGap: 8,
    list: 26,
    listLH: 1.36,
    listGap: 11,
    rowLabel: 22,
    rowText: 20,
    rowPadX: 16,
    rowPadY: 9,
    rowGap: 6,
    rowLabelGap: 3,
    rowTextLH: 1.32,
    footer: 20,
    footerH: 54,
    inset: 16,
    radius: 34,
    markMax: 140,
  },
};

function drawVertical(
  canvas: HTMLCanvasElement,
  slide: PresentationSlide,
  format: 'story' | 'portrait' | 'square',
  mark: HTMLImageElement | null
): void {
  const cfg = VERTICAL[format];
  const { W, H } = cfg;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  drawBackground(ctx, W, H, cfg.inset, cfg.radius);

  const x = cfg.padX;
  const width = W - cfg.padX * 2;
  const footerTop = H - cfg.padTop * 0.55 - cfg.footerH;
  let y = cfg.padTop;

  drawTop(ctx, W, cfg.padX, y, cfg.brand, cfg.kicker, slide);
  y += cfg.brand + cfg.gapTopTitle;

  y = drawTitle(
    ctx,
    slide.title,
    x,
    y,
    width,
    slide.mark ? cfg.title * 1.25 : cfg.title,
    cfg.titleLH
  );

  if (slide.lead) {
    y += cfg.gapTitleLead;
    y = drawLead(
      ctx,
      slide.lead,
      x,
      y,
      width,
      cfg.lead,
      cfg.leadLH
    );
  }

  if (slide.badges?.length) {
    y += slide.lead ? cfg.gapLeadBadges : cfg.gapTitleLead;
    y = drawBadges(
      ctx,
      slide.badges,
      x,
      y,
      width,
      cfg.badge,
      cfg.badgeGap
    );
  }

  if (slide.mark) {
    const top = y + 24;
    const bottom = footerTop - 24;
    if (bottom > top) {
      drawMark(
        ctx,
        mark,
        W / 2,
        (top + bottom) / 2,
        Math.min(cfg.markMax, (bottom - top) * 0.9),
        width * 0.6
      );
    }
  } else if (slide.bullets?.length) {
    y += slide.lead ? cfg.gapLeadBullets : cfg.gapTitleLead;
    drawBullets(
      ctx,
      slide.bullets,
      x,
      y,
      width,
      cfg.list,
      cfg.listLH,
      cfg.listGap
    );
  } else if (slide.rows?.length) {
    y += slide.lead ? cfg.gapLeadBullets : cfg.gapTitleLead;
    drawRows(
      ctx,
      slide.rows,
      x,
      y,
      width,
      footerTop - 16 - y,
      {
        labelSize: cfg.rowLabel,
        textSize: cfg.rowText,
        padX: cfg.rowPadX,
        padY: cfg.rowPadY,
        labelGap: cfg.rowLabelGap,
        gap: cfg.rowGap,
        textLineHeight: cfg.rowTextLH,
      }
    );
  }

  drawFooter(ctx, W, cfg.padX, footerTop, cfg.footerH, cfg.footer, slide);
}

function drawLandscape(
  canvas: HTMLCanvasElement,
  slide: PresentationSlide,
  mark: HTMLImageElement | null
): void {
  const W = 1080;
  const H = 566;
  const padX = 52;
  const padTop = 38;
  const inset = 10;
  const footerH = 44;
  const footerTop = H - 32 - footerH;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  drawBackground(ctx, W, H, inset, 24);

  drawTop(ctx, W, padX, padTop, 26, 15, slide);

  const leftX = padX;
  const leftW = 430;
  const rightX = 524;
  const rightW = W - padX - rightX;
  const topY = padTop + 42;

  if (slide.mark) {
    let y = drawTitle(ctx, slide.title, leftX, topY, leftW, 58, 1.08);
    if (slide.lead) {
      y += 16;
      y = drawLead(ctx, slide.lead, leftX, y, leftW, 20, 1.42);
    }
    if (slide.badges?.length) {
      drawBadges(ctx, slide.badges, leftX, y + 18, leftW, 15, 7);
    }
    drawMark(
      ctx,
      mark,
      810,
      (padTop + 26 + footerTop) / 2,
      Math.min(280, footerTop - padTop - 24),
      230
    );
  } else if (slide.bullets?.length) {
    drawTitle(ctx, slide.title, leftX, topY, leftW, 52, 1.08);
    if (slide.lead) {
      drawLead(ctx, slide.lead, leftX, topY + 70, leftW, 20, 1.42);
    }
    drawBullets(
      ctx,
      slide.bullets,
      rightX,
      padTop + 44,
      rightW,
      20,
      1.35,
      11
    );
  } else if (slide.rows?.length) {
    drawTitle(ctx, slide.title, leftX, topY + 24, leftW, 50, 1.08);
    if (slide.lead) {
      drawLead(ctx, slide.lead, leftX, topY + 96, leftW, 20, 1.42);
    }
    drawRows(
      ctx,
      slide.rows,
      rightX,
      padTop + 24,
      rightW,
      footerTop - 10 - (padTop + 24),
      {
        labelSize: 18,
        textSize: 17,
        padX: 14,
        padY: 7,
        labelGap: 2,
        gap: 6,
        textLineHeight: 1.32,
      }
    );
  }

  drawFooter(ctx, W, padX, footerTop, footerH, 16, slide);
}

export async function renderPresentationCard(
  canvas: HTMLCanvasElement,
  slide: PresentationSlide,
  format: PresentationFormat,
  options?: { pixelWidth?: number; mark?: HTMLImageElement | null }
): Promise<void> {
  const meta = PRESENTATION_FORMATS.find((item) => item.id === format);
  if (!meta) return;
  let mark = options?.mark;
  if (mark === undefined && slide.mark) {
    mark = await loadPresentationMark();
  }
  const pixelWidth = options?.pixelWidth ?? meta.w;
  const scale = pixelWidth / meta.w;

  let source: HTMLCanvasElement;
  if (format === 'landscape') {
    source = document.createElement('canvas');
    drawLandscape(source, slide, mark ?? null);
  } else {
    source = document.createElement('canvas');
    drawVertical(source, slide, format, mark ?? null);
  }

  canvas.width = Math.max(1, Math.round(meta.w * scale));
  canvas.height = Math.max(1, Math.round(meta.h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  source.width = 0;
  source.height = 0;
}

let markPromise: Promise<HTMLImageElement | null> | null = null;

export function loadPresentationMark(): Promise<HTMLImageElement | null> {
  if (!markPromise) {
    markPromise = new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = `${import.meta.env.BASE_URL}logo-mark.svg`;
    });
  }
  return markPromise;
}
