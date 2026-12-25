// src/components/CalendarPanel.tsx
//
// Календарь публикаций и банк тем: план по дням, темы, статусы.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { MultiSelect } from 'primereact/multiselect';

import {
  api,
  type CalendarPost,
  type ContentTopic,
  type PublicationChannelsStatus,
} from '../api';
import AppIcon from './AppIcon';

const RUBRIC_LABELS: Record<string, string> = {
  term: 'Термин',
  analysis: 'Разбор',
  afisha: 'Афиша',
  news: 'Новость',
  training: 'Тренировка',
  beginner: 'Новичкам',
  person: 'Личность',
  event: 'Событие',
  other: 'Другое',
};

const STATUS_LABELS: Record<string, string> = {
  draft: 'черновик',
  pending_approval: 'на утверждении',
  revision: 'на доработке',
  scheduled: 'в очереди',
  sending: 'отправляется',
  sent: 'опубликован',
  failed: 'ошибка',
  published: 'на сайте',
};

const PLATFORM_LABELS: Record<string, string> = {
  telegram: 'Telegram',
  max: 'MAX',
  vk: 'VK',
};

const SITE_LABELS: Record<string, string> = {
  article: 'Статья',
  term: 'Термин',
  event: 'Событие',
};

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const RUBRIC_OPTIONS = Object.entries(RUBRIC_LABELS).map(([value, label]) => ({
  value,
  label,
}));

function iso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function monthTitle(date: Date): string {
  return date.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
}

export default function CalendarPanel() {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [posts, setPosts] = useState<CalendarPost[]>([]);
  const [topics, setTopics] = useState<ContentTopic[]>([]);
  const [channelsStatus, setChannelsStatus] =
    useState<PublicationChannelsStatus | null>(null);
  const [selectedChannelIds, setSelectedChannelIds] = useState<string[]>([]);
  const [channelsInitialized, setChannelsInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [day, setDay] = useState<string | null>(null);
  const [topicId, setTopicId] = useState<string | null>(null);
  const [rubric, setRubric] = useState<string>('other');
  const [text, setText] = useState('');
  const [time, setTime] = useState('');

  const [newTopic, setNewTopic] = useState('');
  const [newTopicRubric, setNewTopicRubric] = useState('other');

  const range = useMemo(() => {
    const first = new Date(month);
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const start = new Date(first);
    const offset = (first.getDay() + 6) % 7;
    start.setDate(first.getDate() - offset);
    const end = new Date(last);
    const tail = (7 - ((last.getDay() + 6) % 7) - 1) % 7;
    end.setDate(last.getDate() + tail);
    return { start, end };
  }, [month]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [cal, topicList, chStatus] = await Promise.all([
        api.adminCalendar(iso(range.start), iso(range.end)),
        api.adminTopics(),
        api.adminPublicationChannels().catch(() => null),
      ]);
      setPosts(cal.items);
      setTopics(topicList.items);
      if (chStatus) setChannelsStatus(chStatus);
    } catch {
      setError('Не удалось загрузить календарь');
    }
  }, [range.start, range.end]);

  useEffect(() => {
    void load();
  }, [load]);

  const days = useMemo(() => {
    const list: Array<{ date: Date; key: string; inMonth: boolean }> = [];
    const cursor = new Date(range.start);
    while (cursor <= range.end) {
      list.push({
        date: new Date(cursor),
        key: iso(cursor),
        inMonth: cursor.getMonth() === month.getMonth(),
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return list;
  }, [range, month]);

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarPost[]>();
    for (const post of posts) {
      const key =
        post.planned_date ??
        (post.scheduled_at ? post.scheduled_at.slice(0, 10) : null);
      if (!key) continue;
      const list = map.get(key) ?? [];
      list.push(post);
      map.set(key, list);
    }
    return map;
  }, [posts]);

  const channels = useMemo(
    () => (channelsStatus?.channels ?? []).filter((c) => !c.removed_at),
    [channelsStatus]
  );
  const channelOptions = channels.map((channel) => ({
    label: `${PLATFORM_LABELS[channel.platform] ?? channel.platform} · ${
      channel.title ?? (channel.username ? `@${channel.username}` : channel.external_id)
    }`,
    value: channel.id,
  }));
  useEffect(() => {
    if (!channelsStatus || channelsInitialized) return;
    setSelectedChannelIds(channels.map((c) => c.id));
    setChannelsInitialized(true);
  }, [channelsStatus, channels, channelsInitialized]);

  const openDay = (key: string) => {
    setDay(key);
    setText('');
    setTime('');
    setTopicId(null);
    setRubric('other');
    setError(null);
    setNotice(null);
  };

  const createPost = async (mode: 'draft' | 'approval') => {
    if (!day) return;
    const targets = channels.filter((c) => selectedChannelIds.includes(c.id));
    if (targets.length === 0) {
      setError('Сначала подключи и выбери каналы в разделе «Публикации».');
      return;
    }
    if (!text.trim()) {
      setError('Текст поста пуст.');
      return;
    }
    setBusy(true);
    setError(null);
    const chosenTopic = topics.find((t) => t.id === topicId);
    const scheduledAt = time ? new Date(`${day}T${time}`).toISOString() : null;
    let saved = 0;
    let failed = 0;
    for (const channel of targets) {
      try {
        const res = await api.adminCreatePublication({
          channelId: Number(channel.id),
          topicId,
          rubric: chosenTopic?.rubric ?? rubric,
          plannedDate: day,
          text: text.trim(),
          scheduledAt,
          forApproval: mode === 'approval',
        });
        saved += 1;
        if (mode === 'approval' && res.approvalSent === false) failed += 1;
      } catch {
        failed += 1;
      }
    }
    if (saved > 0) {
      setNotice(
        mode === 'approval'
          ? `Отправлено на утверждение: ${saved - failed} из ${targets.length} каналов${failed ? ` (${failed} с ошибкой)` : ''}`
          : `Черновики сохранены: ${saved} из ${targets.length} каналов`
      );
    } else {
      setError('Не удалось сохранить пост');
    }
    if (saved > 0) setDay(null);
    await load();
    setBusy(false);
  };

  const publishPost = async (post: CalendarPost) => {
    setBusy(true);
    try {
      await api.adminPublishPublication(post.id);
      setNotice('Опубликовано');
      await load();
    } catch {
      setError('Не удалось опубликовать');
    } finally {
      setBusy(false);
    }
  };

  const approvePost = async (post: CalendarPost) => {
    setBusy(true);
    try {
      await api.adminApprovePublication(post.id);
      setNotice('Одобрено — в очереди рассылки');
      await load();
    } catch {
      setError('Не удалось одобрить');
    } finally {
      setBusy(false);
    }
  };

  const revisePost = async (post: CalendarPost) => {
    setBusy(true);
    try {
      await api.adminRevisePublication(post.id, '');
      setNotice('Возвращено на доработку');
      await load();
    } catch {
      setError('Не удалось вернуть на доработку');
    } finally {
      setBusy(false);
    }
  };

  const requestApprovalPost = async (post: CalendarPost) => {
    setBusy(true);
    try {
      const res = await api.adminRequestPublicationApproval(post.id);
      setNotice(
        res.error
          ? `Отправлено, но Telegram: ${res.error}`
          : 'Отправлено на утверждение в Telegram-бот'
      );
      await load();
    } catch {
      setError('Не удалось отправить на утверждение');
    } finally {
      setBusy(false);
    }
  };

  const removePost = async (post: CalendarPost) => {
    setBusy(true);
    try {
      await api.adminDeletePublication(post.id);
      await load();
    } catch {
      setError('Не удалось удалить пост');
    } finally {
      setBusy(false);
    }
  };

  const addTopic = async () => {
    if (!newTopic.trim()) return;
    setBusy(true);
    try {
      await api.adminCreateTopic({
        title: newTopic.trim(),
        rubric: newTopicRubric,
      });
      setNewTopic('');
      await load();
    } catch {
      setError('Не удалось добавить тему');
    } finally {
      setBusy(false);
    }
  };

  const setTopicStatus = async (topic: ContentTopic, status: string) => {
    try {
      await api.adminUpdateTopic(topic.id, { status });
      await load();
    } catch {
      setError('Не удалось изменить статус темы');
    }
  };

  const dayPosts = day ? byDate.get(day) ?? [] : [];
  const topicOptions = [
    { label: 'Без темы', value: null },
    ...topics
      .filter((t) => t.status !== 'used' && t.status !== 'archived')
      .map((t) => ({
        label: `[${RUBRIC_LABELS[t.rubric] ?? t.rubric}] ${t.title}`,
        value: t.id,
      })),
  ];

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="calendar_month" size={20} /> Календарь публикаций
        </span>
        <div className="cal-nav">
          <Button
            size="small"
            text
            aria-label="Предыдущий месяц"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
            }
          >
            <AppIcon name="chevron_left" size={18} />
          </Button>
          <b>{monthTitle(month)}</b>
          <Button
            size="small"
            text
            aria-label="Следующий месяц"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
            }
          >
            <AppIcon name="chevron_right" size={18} />
          </Button>
        </div>
      </div>

      {(error || notice) && (
        <div className={error ? 'timeline-error' : 'account-notice'}>
          {error ?? notice}
        </div>
      )}

      {channels.length === 0 && (
        <div className="account-hint">
          Каналы ещё не подключены. Это можно сделать в разделе «Публикации».
        </div>
      )}

      <div className="cal-grid" role="grid" aria-label="Календарь публикаций">
        {WEEKDAYS.map((label) => (
          <div className="cal-weekday" key={label}>
            {label}
          </div>
        ))}
        {days.map(({ key, date, inMonth }) => {
          const items = byDate.get(key) ?? [];
          const isToday = key === iso(new Date());
          return (
            <button
              type="button"
              key={key}
              className={`cal-day${inMonth ? '' : ' is-out'}${
                isToday ? ' is-today' : ''
              }`}
              onClick={() => openDay(key)}
              aria-label={`${date.toLocaleDateString('ru-RU')}, постов: ${
                items.length
              }`}
            >
              <span className="cal-day-num">{date.getDate()}</span>
              <span className="cal-day-posts">
                {items.slice(0, 3).map((post) => (
                  <span
                    key={post.id}
                    className={`cal-post is-${
                      post.origin === 'site' ? 'site' : post.status
                    }`}
                    title={post.text.slice(0, 120)}
                  >
                    {post.origin === 'site'
                      ? SITE_LABELS[post.rubric ?? ''] ??
                        post.rubric ??
                        'Сайт'
                      : post.rubric
                        ? RUBRIC_LABELS[post.rubric] ?? post.rubric
                        : 'Пост'}
                  </span>
                ))}
                {items.length > 3 && (
                  <span className="cal-more">+{items.length - 3}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="cal-legend">
        <span className="cal-post is-draft">черновик</span>
        <span className="cal-post is-scheduled">в очереди</span>
        <span className="cal-post is-sent">опубликован</span>
        <span className="cal-post is-failed">ошибка</span>
        <span className="cal-post is-site">сайт</span>
      </div>

      <div className="cal-topics">
        <div className="account-subtitle">Банк тем</div>
        <div className="cal-topic-form">
          <InputText
            value={newTopic}
            onChange={(e) => setNewTopic(e.target.value)}
            placeholder="Тема: например, «лактатный порог без формул»"
            aria-label="Новая тема"
            className="w-full"
            onKeyDown={(e) => {
              if (e.key === 'Enter') void addTopic();
            }}
          />
          <Dropdown
            value={newTopicRubric}
            options={RUBRIC_OPTIONS}
            onChange={(e) => setNewTopicRubric(e.value)}
            aria-label="Рубрика темы"
          />
          <Button
            size="small"
            disabled={busy || !newTopic.trim()}
            onClick={() => void addTopic()}
          >
            <AppIcon name="add" size={16} />
            <span>В банк</span>
          </Button>
        </div>

        <div className="cal-topic-list">
          {topics.length === 0 && (
            <div className="account-hint">Тем пока нет — добавь первую.</div>
          )}
          {topics.map((topic) => (
            <div className="cal-topic" key={topic.id}>
              <div className="cal-topic-main">
                <span className={`cal-rubric is-${topic.rubric}`}>
                  {RUBRIC_LABELS[topic.rubric] ?? topic.rubric}
                </span>
                <span className="cal-topic-title">{topic.title}</span>
              </div>
              <div className="cal-topic-actions">
                {topic.status === 'used' || topic.status === 'archived' ? (
                  <span className="cal-topic-status">
                    {topic.status === 'used' ? 'использована' : 'в архиве'}
                  </span>
                ) : (
                  <>
                    {topic.status !== 'in_work' && (
                      <Button
                        size="small"
                        text
                        onClick={() => void setTopicStatus(topic, 'in_work')}
                      >
                        В работу
                      </Button>
                    )}
                    <Button
                      size="small"
                      text
                      onClick={() => void setTopicStatus(topic, 'used')}
                    >
                      Использована
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <Dialog
        visible={day != null}
        onHide={() => setDay(null)}
        header={
          day
            ? new Date(`${day}T12:00`).toLocaleDateString('ru-RU', {
                day: 'numeric',
                month: 'long',
                weekday: 'long',
              })
            : ''
        }
        className="cal-dialog mobile-compact-dialog"
        style={{ width: '560px', maxWidth: '96vw' }}
        modal
      >
        <div className="cal-dialog-body">
          {dayPosts.length > 0 && (
            <div className="cal-day-existing">
              {dayPosts.map((post) => (
                <div className="cal-day-post" key={post.id}>
                  <div>
                    <span
                      className={`cal-post is-${
                        post.origin === 'site' ? 'site' : post.status
                      }`}
                    >
                      {post.origin === 'site'
                        ? post.status === 'published'
                          ? 'на сайте'
                          : 'черновик сайта'
                        : STATUS_LABELS[post.status]}
                    </span>
                    <span className="cal-topic-title">
                      {post.origin === 'site'
                        ? SITE_LABELS[post.rubric ?? ''] ?? post.rubric
                        : post.topic_title ?? post.text.slice(0, 60)}
                    </span>
                  </div>
                  <div className="cal-day-post-actions">
                    {post.origin === 'site' ? (
                      post.url ? (
                        <a className="cal-site-link" href={post.url}>
                          Открыть
                        </a>
                      ) : (
                        <span className="cal-site-link">в редакторе</span>
                      )
                    ) : (
                      <>
                        {post.status === 'pending_approval' && (
                          <>
                            <Button
                              size="small"
                              text
                              disabled={busy}
                              onClick={() => void approvePost(post)}
                            >
                              Одобрить
                            </Button>
                            <Button
                              size="small"
                              text
                              disabled={busy}
                              onClick={() => void revisePost(post)}
                            >
                              На доработку
                            </Button>
                          </>
                        )}
                        {(post.status === 'revision' ||
                          post.status === 'draft' ||
                          post.status === 'failed') && (
                          <Button
                            size="small"
                            text
                            disabled={busy}
                            onClick={() => void requestApprovalPost(post)}
                          >
                            На утверждение
                          </Button>
                        )}
                        {post.status === 'scheduled' && (
                          <Button
                            size="small"
                            text
                            disabled={busy}
                            onClick={() => void publishPost(post)}
                          >
                            Отправить
                          </Button>
                        )}
                        {post.status !== 'sent' && post.status !== 'sending' && (
                          <Button
                            size="small"
                            text
                            severity="danger"
                            disabled={busy}
                            onClick={() => void removePost(post)}
                          >
                            Удалить
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <label className="pub-field">
            <span>Тема</span>
            <Dropdown
              value={topicId}
              options={topicOptions}
              onChange={(e) => {
                setTopicId(e.value);
                const topic = topics.find((t) => t.id === e.value);
                if (topic) setRubric(topic.rubric);
              }}
              aria-label="Тема публикации"
              className="w-full"
            />
          </label>

          <label className="pub-field">
            <span>Рубрика</span>
            <Dropdown
              value={rubric}
              options={RUBRIC_OPTIONS}
              onChange={(e) => setRubric(e.value)}
              aria-label="Рубрика публикации"
              className="w-full"
            />
          </label>

          <label className="pub-field">
            <span>Текст</span>
            <InputTextarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              autoResize
              maxLength={4000}
              aria-label="Текст поста"
              placeholder="О чём пост…"
              className="w-full"
            />
            <small className="pub-counter">{text.length} / 4000</small>
          </label>

          <label className="pub-field">
            <span>Каналы (Telegram / MAX / VK — одна публикация в каждый)</span>
            <MultiSelect
              value={selectedChannelIds}
              options={channelOptions}
              onChange={(e) => setSelectedChannelIds(e.value ?? [])}
              display="chip"
              placeholder="Выбери каналы"
              aria-label="Каналы публикации"
              className="w-full"
            />
          </label>

          <label className="pub-field">
            <span>Время (пусто — отправить сразу после одобрения)</span>
            <InputText
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              aria-label="Время публикации"
            />
          </label>

          <div className="account-hint">
            Пост уйдёт на утверждение в Telegram-бот с кнопками «Одобрено /
            На доработку». В очередь рассылки попадёт только после одобрения в
            боте или здесь. Для всех выбранных каналов время публикации одно.
          </div>
          <div className="account-actions">
            <Button
              disabled={busy || !text.trim() || selectedChannelIds.length === 0}
              onClick={() => void createPost('approval')}
            >
              <AppIcon name="send" size={16} />
              <span>Отправить на утверждение</span>
            </Button>
            <Button
              text
              disabled={busy || !text.trim() || selectedChannelIds.length === 0}
              onClick={() => void createPost('draft')}
            >
              <span>В черновик</span>
            </Button>
          </div>
        </div>
      </Dialog>
    </section>
  );
}
