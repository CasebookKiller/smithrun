// src/components/CommentsPanel.tsx
//
// Комментарии к постам канала: входящие, AI-разбор, ответы.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputTextarea } from 'primereact/inputtextarea';

import { api, type CommentStats, type PostComment } from '../api';
import AppIcon from './AppIcon';

const FILTERS = [
  { key: 'all', label: 'Все' },
  { key: 'unanswered', label: 'Без ответа' },
  { key: 'negative', label: 'Негатив' },
  { key: 'questions', label: 'Вопросы' },
];

const SENTIMENT_LABELS: Record<string, string> = {
  positive: 'позитив',
  neutral: 'нейтрально',
  negative: 'негатив',
};

const KIND_LABELS: Record<string, string> = {
  question: 'вопрос',
  complaint: 'жалоба',
  idea: 'идея',
  praise: 'похвала',
  other: 'другое',
};

function fmtDate(value: string): string {
  return new Date(value).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function CommentsPanel() {
  const [filter, setFilter] = useState('all');
  const [items, setItems] = useState<PostComment[]>([]);
  const [stats, setStats] = useState<CommentStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await api.adminComments(filter);
      setItems(res.items);
      setStats(res.stats);
    } catch {
      setError('Не удалось загрузить комментарии');
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const analyze = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.adminAnalyzeComments(20);
      setNotice(
        res.analyzed > 0
          ? `Разобрано комментариев: ${res.analyzed}`
          : 'Новых комментариев для разбора нет'
      );
      await load();
    } catch {
      setError('Не удалось разобрать комментарии');
    } finally {
      setBusy(false);
    }
  };

  const reply = async (comment: PostComment) => {
    if (!replyText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.adminReplyComment(comment.id, replyText.trim());
      setReplyFor(null);
      setReplyText('');
      setNotice('Ответ отправлен');
      await load();
    } catch {
      setError('Не удалось отправить ответ');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="forum" size={20} /> Комментарии
        </span>
        <span className="pub-status">
          {stats ? `${stats.total} всего` : ''}
        </span>
      </div>

      {(error || notice) && (
        <div className={error ? 'timeline-error' : 'account-notice'}>
          {error ?? notice}
        </div>
      )}

      {stats && (
        <div className="comment-stats">
          <span>
            <b>{stats.total}</b> всего
          </span>
          <span className={stats.unanswered > 0 ? 'is-warn' : ''}>
            <b>{stats.unanswered}</b> без ответа
          </span>
          <span className={stats.negative > 0 ? 'is-bad' : ''}>
            <b>{stats.negative}</b> негатив
          </span>
          <span>
            <b>{stats.questions}</b> вопросы
          </span>
        </div>
      )}

      <div className="account-actions">
        {FILTERS.map((item) => (
          <Button
            key={item.key}
            size="small"
            text
            severity={filter === item.key ? undefined : 'secondary'}
            outlined={filter === item.key}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </Button>
        ))}
        <Button size="small" text disabled={busy} onClick={() => void analyze()}>
          <AppIcon name="auto_awesome" size={16} />
          <span>Разобрать новые</span>
        </Button>
        <Button size="small" text disabled={busy} onClick={() => void load()}>
          <AppIcon name="refresh" size={16} />
          <span>Обновить</span>
        </Button>
      </div>

      <div className="comment-list">
        {items.length === 0 && (
          <div className="account-hint">
            Комментариев пока нет. Они появятся, когда подписчики начнут
            отвечать на посты.
          </div>
        )}
        {items.map((comment) => (
          <article className="comment-row" key={comment.id}>
            <div className="comment-head">
              <b>{comment.author_name ?? 'Подписчик'}</b>
              <span>{fmtDate(comment.created_at)}</span>
              {comment.sentiment && (
                <span className={`comment-badge is-${comment.sentiment}`}>
                  {SENTIMENT_LABELS[comment.sentiment] ?? comment.sentiment}
                </span>
              )}
              {comment.kind && (
                <span className="comment-badge">
                  {KIND_LABELS[comment.kind] ?? comment.kind}
                </span>
              )}
              {comment.needs_reply && !comment.replied_at && (
                <span className="comment-badge is-need">нужен ответ</span>
              )}
              {comment.replied_at && (
                <span className="comment-badge is-done">ответили</span>
              )}
            </div>
            <div className="comment-text">{comment.text}</div>
            {Array.isArray(comment.topics) && comment.topics.length > 0 && (
              <div className="comment-topics">
                {comment.topics.map((topic) => (
                  <span key={topic}>{topic}</span>
                ))}
              </div>
            )}
            {comment.publication_text && (
              <div className="comment-post">
                К посту: {comment.publication_text.slice(0, 90)}…
              </div>
            )}

            {replyFor === comment.id ? (
              <div className="comment-reply">
                <InputTextarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={3}
                  autoResize
                  maxLength={4000}
                  aria-label="Ответ на комментарий"
                  placeholder="Ответ от имени канала…"
                  className="w-full"
                />
                <div className="account-actions">
                  <Button
                    size="small"
                    disabled={busy || !replyText.trim()}
                    onClick={() => void reply(comment)}
                  >
                    <AppIcon name="send" size={15} />
                    <span>Отправить</span>
                  </Button>
                  <Button
                    size="small"
                    text
                    severity="secondary"
                    onClick={() => {
                      setReplyFor(null);
                      setReplyText('');
                    }}
                  >
                    Отмена
                  </Button>
                </div>
              </div>
            ) : (
              <div className="account-actions">
                <Button
                  size="small"
                  text
                  onClick={() => {
                    setReplyFor(comment.id);
                    setReplyText('');
                  }}
                >
                  <AppIcon name="reply" size={15} />
                  <span>Ответить</span>
                </Button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
