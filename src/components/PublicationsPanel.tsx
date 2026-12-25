// src/components/PublicationsPanel.tsx
//
// Публикации в каналы MAX, Telegram и VK: управление каналами,
// черновики, отложенные посты. Один пост можно отправить сразу
// в несколько выбранных каналов.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { MultiSelect } from 'primereact/multiselect';

import {
  ApiError,
  api,
  type MaxStatus,
  type Publication,
  type PublicationAttachment,
  type PublicationChannel,
  type PublicationChannelsStatus,
  type PublicationPlatform,
} from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

const STATUS_LABELS: Record<Publication['status'], string> = {
  draft: 'черновик',
  pending_approval: 'на утверждении',
  revision: 'на доработке',
  scheduled: 'в очереди',
  sending: 'отправляется',
  sent: 'опубликовано',
  failed: 'ошибка',
};

const PLATFORM_LABELS: Record<PublicationPlatform, string> = {
  max: 'MAX',
  telegram: 'Telegram',
  vk: 'VK',
};

const PLATFORM_OPTIONS: Array<{
  label: string;
  value: PublicationPlatform;
}> = [
  { label: 'Telegram', value: 'telegram' },
  { label: 'VK', value: 'vk' },
  { label: 'MAX', value: 'max' },
];

const ERROR_LABELS: Record<string, string> = {
  telegram_not_configured: 'Telegram-бот не настроен',
  telegram_api_error: 'Telegram не принял канал — проверь, что бот админ',
  telegram_chat_not_found: 'Канал не найден или бот не добавлен в него',
  telegram_not_channel: 'Это не канал Telegram',
  vk_not_configured: 'Не задан VK_COMMUNITY_TOKEN на сервере',
  vk_community_not_found: 'Сообщество VK не найдено',
  vk_api_error: 'VK не принял запрос — проверь права ключа (wall, photos)',
  vk_telegram_promo_forbidden: 'В посте для VK нельзя упоминать Telegram — уберите ссылку или воронку',
  max_not_configured: 'MAX-бот не настроен',
  channel_empty: 'Укажи канал',
};

function errorText(err: unknown): string {
  if (err instanceof ApiError) {
    return ERROR_LABELS[err.message] ?? err.message;
  }
  return err instanceof Error ? err.message : 'неизвестная ошибка';
}

function fmtDate(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toAttachments(
  raw: string,
  videoUrl = '',
  linkUrl = '',
  linkText = 'Открыть статью'
): PublicationAttachment[] {
  const images: PublicationAttachment[] = raw
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^https?:\/\//i.test(line))
    .slice(0, 12)
    .map((url) => ({ type: 'image', payload: { url } }));
  const result: PublicationAttachment[] = [];
  const video = videoUrl.trim();
  if (/^https?:\/\//i.test(video)) {
    result.push({ type: 'video', payload: { url: video } });
  }
  result.push(...images);
  const link = linkUrl.trim();
  if (/^https?:\/\//i.test(link)) {
    result.push({
      type: 'inline_keyboard',
      payload: {
        text: linkText.trim() || 'Открыть статью',
        url: link,
      },
    });
  }
  return result;
}

function channelLabel(channel: PublicationChannel): string {
  const name =
    channel.title ??
    (channel.username ? `@${channel.username}` : channel.external_id);
  return `${PLATFORM_LABELS[channel.platform]} · ${name}`;
}

export default function PublicationsPanel() {
  const [status, setStatus] = useState<MaxStatus | null>(null);
  const [channelsStatus, setChannelsStatus] =
    useState<PublicationChannelsStatus | null>(null);
  const [items, setItems] = useState<Publication[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedChannelIds, setSelectedChannelIds] = useState<string[]>([]);
  const [channelsInitialized, setChannelsInitialized] = useState(false);
  const [addPlatform, setAddPlatform] =
    useState<PublicationPlatform>('telegram');
  const [addExternalId, setAddExternalId] = useState('');

  const [text, setText] = useState('');
  const [images, setImages] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('Открыть статью');
  const [scheduledAt, setScheduledAt] = useState('');

  const load = useCallback(async () => {
    setError(null);
    try {
      const [maxStatus, chStatus, list] = await Promise.all([
        api.adminMaxStatus(),
        api.adminPublicationChannels(),
        api.adminPublications(),
      ]);
      setStatus(maxStatus);
      setChannelsStatus(chStatus);
      setItems(list.items);
    } catch {
      setError('Не удалось загрузить публикации');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const channels = useMemo(
    () => channelsStatus?.channels ?? [],
    [channelsStatus]
  );

  useEffect(() => {
    if (!channelsStatus || channelsInitialized) return;
    setSelectedChannelIds(channelsStatus.channels.map((channel) => channel.id));
    setChannelsInitialized(true);
  }, [channelsStatus, channelsInitialized]);

  useEffect(() => {
    if (!channelsStatus || !channelsInitialized) return;
    const active = new Set(channelsStatus.channels.map((channel) => channel.id));
    setSelectedChannelIds((prev) => {
      const next = prev.filter((id) => active.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [channelsStatus, channelsInitialized]);

  const channelOptions = channels.map((channel) => ({
    label: channelLabel(channel),
    value: channel.id,
  }));

  const selectedChannels = channels.filter((channel) =>
    selectedChannelIds.includes(channel.id)
  );

  const canPost =
    selectedChannels.length > 0 &&
    (text.trim().length > 0 ||
      toAttachments(images, videoUrl, linkUrl, linkText).length > 0);

  const insertCta = () => {
    const platforms = new Set(selectedChannels.map((channel) => channel.platform));
    if (platforms.size === 0) return;
    const botUsername = channelsStatus?.telegramUsername || 'smthrun_bot';
    const appUrl = channelsStatus?.appUrl || 'https://smthrun.ru';
    const lines: string[] = [];
    if (platforms.has('telegram')) {
      lines.push(
        `🏃 Открыть СмитРан в Telegram: https://t.me/${botUsername}`
      );
    }
    if (platforms.has('max')) {
      const maxBot = channelsStatus?.maxBotUsername || 'se13803859_bot';
      lines.push(`🏃 Открыть СмитРан в MAX: https://max.ru/${maxBot}`);
    }
    if (platforms.has('vk')) {
      lines.push(
        `🏃 Открыть СмитРан: ${appUrl}/?utm_source=vk&utm_medium=channel`
      );
    }
    const cta = lines.join('\n');
    setText((prev) => {
      const base = prev.trim();
      return `${base}${base ? '\n\n' : ''}${cta}`.slice(0, 4000);
    });
  };

  const create = async (mode: 'draft' | 'approval') => {
    if (!canPost) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const targets = selectedChannels;
    const failures: string[] = [];
    let saved = 0;
    let failedApproval = 0;
    const attachments = toAttachments(images, videoUrl, linkUrl, linkText);
    const scheduledIso = scheduledAt
      ? new Date(scheduledAt).toISOString()
      : null;
    for (const channel of targets) {
      try {
        const result = await api.adminCreatePublication({
          channelId: Number(channel.id),
          text: text.trim(),
          attachments,
          scheduledAt: scheduledIso,
          forApproval: mode === 'approval',
        });
        saved += 1;
        if (mode === 'approval' && result.approvalSent === false) {
          failedApproval += 1;
          failures.push(
            `${channelLabel(channel)}: не отправлено в Telegram (${result.approvalError ?? 'ошибка'})`
          );
        }
      } catch (err) {
        failures.push(`${channelLabel(channel)}: ${errorText(err)}`);
      }
    }
    if (failures.length > 0) {
      setError(`Замечания: ${failures.join('; ')}`);
    }
    if (saved > 0) {
      if (mode === 'approval') {
        setNotice(
          `Отправлено на утверждение: ${saved - failedApproval} из ${targets.length} каналов. ` +
            'Одобрите публикацию в Telegram-боте или здесь — и она встанет в очередь.'
        );
      } else {
        setNotice(`Черновики сохранены: ${saved} из ${targets.length}`);
      }
    }
    if (failures.length === 0) {
      setText('');
      setImages('');
      setVideoUrl('');
      setLinkUrl('');
      setLinkText('Открыть статью');
      setScheduledAt('');
    }
    await load();
    setBusy(false);
  };

  const approve = async (item: Publication) => {
    setBusy(true);
    setError(null);
    try {
      await api.adminApprovePublication(item.id);
      setNotice('Публикация одобрена и поставлена в очередь рассылки');
      await load();
    } catch (err) {
      setError(`Не удалось одобрить: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const revise = async (item: Publication) => {
    setBusy(true);
    setError(null);
    try {
      await api.adminRevisePublication(item.id, '');
      setNotice('Публикация возвращена на доработку');
      await load();
    } catch (err) {
      setError(`Не удалось вернуть на доработку: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const requestApproval = async (item: Publication) => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.adminRequestPublicationApproval(item.id);
      setNotice(
        res.error
          ? `Отправлено на утверждение, но Telegram: ${res.error}`
          : 'Отправлено на утверждение в Telegram-бот'
      );
      await load();
    } catch (err) {
      setError(`Не удалось отправить на утверждение: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const publish = async (item: Publication) => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.adminPublishPublication(item.id);
      if (res.ok) {
        setNotice('Пост опубликован');
      } else {
        setError(`Не удалось опубликовать: ${res.error ?? 'ошибка'}`);
      }
      await load();
    } catch (err) {
      setError(`Не удалось опубликовать: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item: Publication) => {
    setBusy(true);
    setError(null);
    try {
      await api.adminDeletePublication(item.id);
      await load();
    } catch {
      setError('Не удалось удалить публикацию');
    } finally {
      setBusy(false);
    }
  };

  const addChannel = async () => {
    const value = addExternalId.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminAddPublicationChannel({
        platform: addPlatform,
        externalId: value,
      });
      setNotice(`Канал добавлен: ${channelLabel(res.channel)}`);
      setAddExternalId('');
      await load();
    } catch (err) {
      setError(`Не удалось добавить канал: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const removeChannel = async (channel: PublicationChannel) => {
    const name =
      channel.title ??
      (channel.username ? `@${channel.username}` : channel.external_id);
    if (!window.confirm(`Убрать канал «${name}» из публикаций?`)) return;
    setBusy(true);
    setError(null);
    try {
      await api.adminRemovePublicationChannel(channel.id);
      setNotice('Канал убран');
      await load();
    } catch {
      setError('Не удалось убрать канал');
    } finally {
      setBusy(false);
    }
  };

  const connectWebhook = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.adminMaxSubscribe();
      setNotice(`Вебхук MAX подписан: ${res.url}`);
      await load();
    } catch {
      setError('Не удалось подписать вебхук. Проверь MAX_WEBHOOK_SECRET.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <section className="account-card">
        <div className="dash-loading">
          <LogoSpinner />
          Загружаем публикации…
        </div>
      </section>
    );
  }

  const platforms = channelsStatus?.platforms;
  const addPlaceholder =
    addPlatform === 'telegram'
      ? '@smthrun_channel или -100…'
      : addPlatform === 'vk'
        ? 'smthrun_ru или 244384091'
        : '-77723597159136';

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="campaign" size={20} /> Публикации в каналы
        </span>
        <span className="pub-platforms">
          {(['telegram', 'vk', 'max'] as PublicationPlatform[]).map((p) => (
            <span
              key={p}
              className={`pub-platform is-${p}${platforms?.[p] ? ' is-on' : ''}`}
              title={platforms?.[p] ? 'подключено' : 'не настроено'}
            >
              {PLATFORM_LABELS[p]}
            </span>
          ))}
        </span>
      </div>

      {(error || notice) && (
        <div className={error ? 'timeline-error' : 'account-notice'}>
          {error ?? notice}
        </div>
      )}

      <div className="pub-channels">
        <div className="pub-channels-head">
          <span>Каналы</span>
          <Button
            size="small"
            text
            disabled={busy}
            onClick={() => void load()}
          >
            <AppIcon name="refresh" size={16} />
            <span>Обновить</span>
          </Button>
        </div>

        {channels.length === 0 ? (
          <div className="account-hint">
            Каналов пока нет. Добавь Telegram-канал или VK-сообщество ниже.
            Для MAX также можно подписать вебхук и добавить бота в канал —
            канал появится сам.
          </div>
        ) : (
          <div className="pub-channel-list">
            {channels.map((channel) => (
              <div className="pub-channel" key={channel.id}>
                <span className={`pub-platform is-${channel.platform}`}>
                  {PLATFORM_LABELS[channel.platform]}
                </span>
                <span className="pub-channel-title">
                  {channel.title ??
                    (channel.username
                      ? `@${channel.username}`
                      : channel.external_id)}
                </span>
                {channel.username && channel.title && (
                  <span className="pub-channel-id">
                    @{channel.username}
                  </span>
                )}
                <Button
                  size="small"
                  text
                  severity="danger"
                  disabled={busy}
                  aria-label={`Убрать канал ${channel.title ?? channel.id}`}
                  onClick={() => void removeChannel(channel)}
                >
                  <AppIcon name="delete" size={15} />
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="pub-channel-add">
          <Dropdown
            value={addPlatform}
            options={PLATFORM_OPTIONS}
            onChange={(e) =>
              setAddPlatform((e.value as PublicationPlatform) ?? 'telegram')
            }
            aria-label="Платформа канала"
          />
          <InputText
            value={addExternalId}
            onChange={(e) => setAddExternalId(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void addChannel();
            }}
            placeholder={addPlaceholder}
            aria-label="Канал: username, id или ссылка"
            className="pub-channel-input"
          />
          <Button
            size="small"
            disabled={busy || !addExternalId.trim()}
            onClick={() => void addChannel()}
          >
            <AppIcon name="add" size={16} />
            <span>Добавить</span>
          </Button>
        </div>

        <div className="account-hint">
          {addPlatform === 'telegram' && (
            <>
              Добавь <b>@{channelsStatus?.telegramUsername || 'smthrun_bot'}</b>{' '}
              администратором канала с правом публикации — канал появится сам.
              Можно также указать <code>@username</code> или числовой id.
            </>
          )}
          {addPlatform === 'vk' &&
            (platforms?.vk ? (
              <>
                Укажи короткое имя или ID сообщества. Для публикаций на сервере
                должен быть задан <code>VK_COMMUNITY_TOKEN</code> с правами{' '}
                <code>wall</code> и <code>photos</code>.
              </>
            ) : (
              <>
                Не задан <code>VK_COMMUNITY_TOKEN</code>. Создай ключ в
                сообществе VK: Управление → Работа с API → Ключи доступа, права{' '}
                <code>wall</code>, <code>photos</code>. Затем добавь его в{' '}
                <code>.env</code> и перезапусти API.
              </>
            ))}
          {addPlatform === 'max' && (
            <>
              Укажи <code>chat_id</code> канала MAX (например{' '}
              <code>-77723597159136</code>) или подпиши вебхук и добавь бота
              администратором — канал появится сам.
            </>
          )}
        </div>

        {status?.configured && (
          <div className="account-actions">
            <Button
              size="small"
              text
              disabled={busy || !status.webhookSecretSet}
              onClick={() => void connectWebhook()}
            >
              <AppIcon name="webhook" size={16} />
              <span>Подписать вебхук MAX</span>
            </Button>
          </div>
        )}
      </div>

      {channels.length > 0 && (
        <div className="pub-compose">
          <label className="pub-field">
            <span>Каналы для публикации</span>
            <MultiSelect
              value={selectedChannelIds}
              options={channelOptions}
              onChange={(e) => setSelectedChannelIds(e.value ?? [])}
              placeholder="Выбери каналы"
              display="chip"
              aria-label="Каналы для публикации"
              className="w-full"
            />
          </label>

          <label className="pub-field">
            <span>Текст поста</span>
            <InputTextarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              autoResize
              maxLength={4000}
              placeholder="О чём пост…"
              aria-label="Текст поста"
              className="w-full"
            />
            <small className="pub-counter">{text.length} / 4000</small>
          </label>

          <div className="account-actions">
            <Button
              size="small"
              text
              disabled={busy || selectedChannels.length === 0}
              onClick={insertCta}
            >
              <AppIcon name="link" size={16} />
              <span>Добавить ссылку-призыв</span>
            </Button>
          </div>

          <label className="pub-field">
            <span>Видео-тизер (ссылка на MP4)</span>
            <InputText
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="Вставьте полную ссылку MP4 из вкладки «Видео» (кнопка «Скопировать ссылку»)"
              aria-label="Ссылка на видео"
              className="w-full"
            />
          </label>

          <label className="pub-field">
            <span>Ссылка на статью (кнопка под постом)</span>
            <InputText
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://smthrun.ru/learn/slug"
              aria-label="Ссылка на статью для кнопки"
              className="w-full"
            />
          </label>
          {linkUrl.trim() && (
            <label className="pub-field">
              <span>Текст кнопки</span>
              <InputText
                value={linkText}
                onChange={(e) => setLinkText(e.target.value)}
                maxLength={64}
                aria-label="Текст кнопки-ссылки"
                className="w-full"
              />
            </label>
          )}

          <label className="pub-field">
            <span>Картинки (по одной ссылке на строку)</span>
            <InputTextarea
              value={images}
              onChange={(e) => setImages(e.target.value)}
              rows={2}
              placeholder="https://…"
              aria-label="Ссылки на картинки"
              className="w-full"
            />
          </label>

          <label className="pub-field">
            <span>Когда (пусто — черновик)</span>
            <InputText
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              aria-label="Дата и время публикации"
              className="w-full"
            />
          </label>

          <div className="account-hint">
            Публикация сначала уходит на утверждение: видео/карточка и текст
            придут в Telegram-бот с кнопками «Одобрено» / «На доработку».
            В очередь рассылки пост попадёт только после одобрения в боте или
            здесь на сайте.
          </div>
          <div className="account-actions">
            <Button
              disabled={busy || !canPost}
              onClick={() => void create('approval')}
            >
              <AppIcon name="send" size={17} />
              <span>
                Отправить на утверждение
                {selectedChannels.length > 1
                  ? ` (${selectedChannels.length})`
                  : ''}
              </span>
            </Button>
            <Button
              text
              disabled={busy || !canPost}
              onClick={() => void create('draft')}
            >
              <span>В черновик</span>
            </Button>
          </div>
        </div>
      )}

      <div className="pub-list">
        {items.length === 0 && (
          <div className="account-hint">Публикаций пока нет.</div>
        )}
        {items.map((item) => (
          <article className="pub-row" key={item.id}>
            <div className="pub-row-main">
              <div className="pub-row-head">
                <span className={`pub-badge is-${item.status}`}>
                  {STATUS_LABELS[item.status]}
                </span>
                {item.channel_platform && (
                  <span
                    className={`pub-platform is-${item.channel_platform}`}
                  >
                    {PLATFORM_LABELS[item.channel_platform]}
                  </span>
                )}
                <span className="pub-row-channel">
                  {item.channel_title ??
                    (item.channel_username
                      ? `@${item.channel_username}`
                      : 'канал не выбран')}
                </span>
                <span className="pub-row-date">
                  {item.status === 'scheduled'
                    ? `на ${fmtDate(item.scheduled_at)}`
                    : item.published_at
                      ? fmtDate(item.published_at)
                      : fmtDate(item.created_at)}
                </span>
              </div>
              <div className="pub-row-text">
                {item.text || (item.attachments.length > 0 ? 'Без текста' : '—')}
              </div>
              {item.approval_comment && (
                <div className="pub-bad">
                  Комментарий: {item.approval_comment}
                </div>
              )}
              {item.error && (
                <div className="pub-bad">Ошибка: {item.error}</div>
              )}
            </div>
            <div className="pub-row-actions">
              {(item.status === 'pending_approval' ||
                item.status === 'revision') && (
                <>
                  <Button
                    size="small"
                    text
                    disabled={busy}
                    onClick={() => void approve(item)}
                  >
                    <AppIcon name="check" size={15} />
                    <span>Одобрить</span>
                  </Button>
                  <Button
                    size="small"
                    text
                    disabled={busy}
                    onClick={() => void requestApproval(item)}
                  >
                    <AppIcon name="send" size={15} />
                    <span>В бота</span>
                  </Button>
                </>
              )}
              {item.status === 'pending_approval' && (
                <Button
                  size="small"
                  text
                  disabled={busy}
                  onClick={() => void revise(item)}
                >
                  <AppIcon name="edit" size={15} />
                  <span>На доработку</span>
                </Button>
              )}
              {(item.status === 'draft' || item.status === 'failed') && (
                <Button
                  size="small"
                  text
                  disabled={busy}
                  onClick={() => void requestApproval(item)}
                >
                  <AppIcon name="send" size={15} />
                  <span>На утверждение</span>
                </Button>
              )}
              {item.status !== 'sent' &&
                item.status !== 'sending' &&
                item.status !== 'pending_approval' &&
                item.status !== 'revision' &&
                item.approval_status === 'approved' && (
                  <Button
                    size="small"
                    text
                    disabled={busy}
                    onClick={() => void publish(item)}
                  >
                    <AppIcon name="send" size={15} />
                    <span>Отправить</span>
                  </Button>
                )}
              {item.status !== 'sent' && item.status !== 'sending' && (
                <Button
                  size="small"
                  text
                  severity="danger"
                  disabled={busy}
                  onClick={() => void remove(item)}
                >
                  <AppIcon name="delete" size={15} />
                  <span>Удалить</span>
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
