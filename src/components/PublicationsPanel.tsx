// src/components/PublicationsPanel.tsx
//
// Публикации в канал MAX: каналы, черновики, отложенные посты.
// Отправка идёт от бота, добавленного админом канала.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import {
  api,
  type MaxStatus,
  type Publication,
  type PublicationAttachment,
} from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

const STATUS_LABELS: Record<Publication['status'], string> = {
  draft: 'черновик',
  scheduled: 'по расписанию',
  sending: 'отправляется',
  sent: 'опубликовано',
  failed: 'ошибка',
};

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

function toAttachments(raw: string): PublicationAttachment[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^https?:\/\//i.test(line))
    .slice(0, 12)
    .map((url) => ({ type: 'image', payload: { url } }));
}

export default function PublicationsPanel() {
  const [status, setStatus] = useState<MaxStatus | null>(null);
  const [items, setItems] = useState<Publication[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [channelId, setChannelId] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [images, setImages] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');

  const load = useCallback(async () => {
    setError(null);
    try {
      const [maxStatus, list] = await Promise.all([
        api.adminMaxStatus(),
        api.adminPublications(),
      ]);
      setStatus(maxStatus);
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
    () => (status?.channels ?? []).filter((channel) => !channel.removed_at),
    [status]
  );

  useEffect(() => {
    if (channelId == null && channels.length > 0) {
      setChannelId(Number(channels[0].chat_id));
    }
  }, [channelId, channels]);

  const channelOptions = channels.map((channel) => ({
    label:
      channel.title ??
      (channel.username ? `@${channel.username}` : channel.chat_id),
    value: Number(channel.chat_id),
  }));

  const canPost =
    channelId != null && (text.trim().length > 0 || toAttachments(images).length > 0);

  const create = async (mode: 'draft' | 'schedule' | 'now') => {
    if (!canPost || channelId == null) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.adminCreatePublication({
        channelId,
        text: text.trim(),
        attachments: toAttachments(images),
        scheduledAt:
          mode === 'schedule' && scheduledAt
            ? new Date(scheduledAt).toISOString()
            : null,
      });
      if (mode === 'now') {
        const published = await api.adminPublishPublication(result.item.id);
        if (!published.ok) {
          setError('Пост сохранён, но отправить не удалось — проверь статус.');
        } else {
          setNotice('Пост опубликован');
        }
      } else if (mode === 'schedule') {
        setNotice('Пост запланирован');
      } else {
        setNotice('Черновик сохранён');
      }
      setText('');
      setImages('');
      setScheduledAt('');
      await load();
    } catch {
      setError('Не удалось сохранить публикацию');
    } finally {
      setBusy(false);
    }
  };

  const publish = async (item: Publication) => {
    setBusy(true);
    setError(null);
    try {
      await api.adminPublishPublication(item.id);
      setNotice('Пост опубликован');
      await load();
    } catch {
      setError('Не удалось опубликовать');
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

  const connectWebhook = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.adminMaxSubscribe();
      setNotice(`Вебхук подписан: ${res.url}`);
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
        <div className="dash-loading"><LogoSpinner />Загружаем публикации…</div>
      </section>
    );
  }

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="campaign" size={20} /> Публикации в MAX
        </span>
        <span className={`pub-status${status?.configured ? ' is-on' : ''}`}>
          {status?.configured ? 'бот подключён' : 'бот не настроен'}
        </span>
      </div>

      {(error || notice) && (
        <div className={error ? 'timeline-error' : 'account-notice'}>
          {error ?? notice}
        </div>
      )}

      {!status?.configured ? (
        <div className="account-hint">
          На сервере не задан <code>MAX_BOT_TOKEN</code>. Добавь токен бота и
          <code> MAX_WEBHOOK_SECRET</code> в <code>.env</code>, перезапусти API
          — здесь появятся каналы и форма поста.
        </div>
      ) : (
        <>
          <div className="pub-bot">
            <span>
              Бот: <b>{status.bot?.name ?? '—'}</b>
              {status.bot?.username ? ` @${status.bot.username}` : ''}
            </span>
            {status.botError && (
              <span className="pub-bad">ошибка: {status.botError}</span>
            )}
          </div>

          <div className="account-actions">
            <Button
              size="small"
              text
              disabled={busy || !status.webhookSecretSet}
              onClick={() => void connectWebhook()}
            >
              <AppIcon name="webhook" size={16} />
              <span>Подписать вебхук</span>
            </Button>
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

          {!status.webhookSecretSet && (
            <div className="account-hint">
              Без <code>MAX_WEBHOOK_SECRET</code> вебхук не подписать. Секрет
              нужен, чтобы принимать события канала безопасно.
            </div>
          )}

          {channels.length === 0 ? (
            <div className="account-hint">
              Каналов пока нет. Порядок: подпиши вебхук, затем добавь бота
              администратором в канал — <code>chat_id</code> придёт в событии
              <code> bot_added</code>.
            </div>
          ) : (
            <div className="pub-compose">
              <label className="pub-field">
                <span>Канал</span>
                <Dropdown
                  value={channelId}
                  options={channelOptions}
                  onChange={(e) => setChannelId(e.value)}
                  aria-label="Канал для публикации"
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

              <div className="account-actions">
                <Button
                  disabled={busy || !canPost}
                  onClick={() => void create('now')}
                >
                  <AppIcon name="send" size={17} />
                  <span>Опубликовать сейчас</span>
                </Button>
                <Button
                  severity="secondary"
                  outlined
                  disabled={busy || !canPost || !scheduledAt}
                  onClick={() => void create('schedule')}
                >
                  <AppIcon name="schedule" size={17} />
                  <span>Запланировать</span>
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
        </>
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
                <span className="pub-row-channel">
                  {item.channel_title ?? 'канал не выбран'}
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
              {item.error && (
                <div className="pub-bad">Ошибка: {item.error}</div>
              )}
            </div>
            <div className="pub-row-actions">
              {item.status !== 'sent' && item.status !== 'sending' && (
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
