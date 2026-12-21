// src/components/WaitlistPanel.tsx
//
// Подписчики с лендинга: кто ждёт ранний доступ, кто запуск, рассылка писем.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import { api } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

type Stage = 'test' | 'launch';

interface WaitlistItem {
  email: string;
  wants_test: boolean;
  wants_launch: boolean;
  source: string | null;
  requested_access?: boolean;
  platform?: string | null;
  platform_user_id?: string | null;
  platform_username?: string | null;
  platform_display_name?: string | null;
  watch_brand?: string | null;
  watch_model?: string | null;
  experience?: string | null;
  race_distances?: string[] | null;
  weekly_sessions?: string | null;
  help_message?: string | null;
  requested_at?: string | null;
  invited_at?: string | null;
  invited_telegram_at?: string | null;
  invited_max_at?: string | null;
  created_at: string;
  test_notified_at: string | null;
  launch_notified_at: string | null;
  test_telegram_notified_at?: string | null;
  launch_telegram_notified_at?: string | null;
  test_max_notified_at?: string | null;
  launch_max_notified_at?: string | null;
  unsubscribed_at: string | null;
}

export default function WaitlistPanel() {
  const [items, setItems] = useState<WaitlistItem[]>([]);
  const [counts, setCounts] = useState({
    total: 0,
    test: 0,
    launch: 0,
    unsubscribed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [stage, setStage] = useState<Stage>('test');
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [inviting, setInviting] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminWaitlist();
      setItems(res.items);
      setCounts({
        total: Number(res.counts.total ?? 0),
        test: Number(res.counts.test ?? 0),
        launch: Number(res.counts.launch ?? 0),
        unsubscribed: Number(res.counts.unsubscribed ?? 0),
      });
    } catch {
      setError('Не удалось загрузить подписчиков.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const notify = async (dryRun: boolean) => {
    if (!subject.trim() || !text.trim()) {
      setError('Заполните тему и текст письма.');
      return;
    }
    if (!dryRun) {
      const confirmed = window.confirm(
        `Отправить письмо «${subject.trim()}» подписчикам (${
          stage === 'test' ? 'ранний доступ' : 'запуск'
        })?`
      );
      if (!confirmed) return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminWaitlistNotify({
        stage,
        subject: subject.trim(),
        text: text.trim(),
        dryRun,
      });
      if (dryRun) {
        setNotice(`Получателей: ${res.total ?? 0}.`);
      } else {
        const tgPart =
          res.telegramSent != null
            ? ` · Telegram: ${res.telegramSent}${
                res.telegramFailed ? ` (ошибок ${res.telegramFailed})` : ''
              }`
            : '';
        const maxPart =
          res.maxSent != null
            ? ` · MAX: ${res.maxSent}${
                res.maxFailed ? ` (ошибок ${res.maxFailed})` : ''
              }`
            : '';
        setNotice(
          `Отправлено: ${res.sent ?? 0}, ошибок: ${res.failed ?? 0}${tgPart}${maxPart}.`
        );
        await load();
      }
    } catch {
      setError('Не удалось отправить письма.');
    } finally {
      setBusy(false);
    }
  };

  const copyEmails = () => {
    const emails = items
      .filter(
        (item) =>
          !item.unsubscribed_at &&
          (stage === 'test' ? item.wants_test : item.wants_launch)
      )
      .map((item) => item.email)
      .join('\n');
    void navigator.clipboard
      .writeText(emails)
      .then(() => setNotice(`Скопировано адресов: ${emails ? emails.split('\n').length : 0}.`))
      .catch(() => setError('Не удалось скопировать.'));
  };

  const invite = async (email: string) => {
    setInviting(email);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminInviteWaitlist(email);
      const channels: string[] = [];
      if (res.sent) channels.push('email');
      if (res.telegramSent) channels.push('Telegram');
      if (res.maxSent) channels.push('MAX');
      if (res.alreadyInvited) {
        setNotice(`Приглашение уже отправлялось на ${email}.`);
      } else if (channels.length > 0) {
        setNotice(
          `Приглашение отправлено на ${email}: ${channels.join(' + ')}.`
        );
      } else {
        setNotice(
          `Приглашение создано для ${email}, но доставка не удалась — проверьте почту и Telegram.`
        );
      }
      await load();
    } catch {
      setError('Не удалось отправить приглашение.');
    } finally {
      setInviting(null);
    }
  };

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="mark_email_unread" size={20} /> Подписчики
        </span>
        <span className="waitlist-total">{counts.total}</span>
      </div>
      <div className="account-hint">
        Люди, которые оставили email на лендинге. Письма уходят только тем,
        кто выбрал нужное уведомление и не отписался.
      </div>

      <div className="waitlist-counts">
        <div>
          <span>Ждут доступ</span>
          <b>{counts.test}</b>
        </div>
        <div>
          <span>Ждут запуск</span>
          <b>{counts.launch}</b>
        </div>
        <div>
          <span>Отписались</span>
          <b>{counts.unsubscribed}</b>
        </div>
      </div>

      <div className="waitlist-notify">
        <div className="waitlist-notify-head">
          <b>Уведомление</b>
          <Button size="small" text disabled={busy} onClick={() => void load()}>
            <AppIcon name="refresh" size={16} />
            <span>Обновить</span>
          </Button>
        </div>
        <div className="waitlist-form">
          <label className="waitlist-field">
            <span>Кому</span>
            <Dropdown
              value={stage}
              options={[
                { value: 'test', label: 'Открытие раннего доступа' },
                { value: 'launch', label: 'Запуск приложения' },
              ]}
              onChange={(event) => setStage(event.value as Stage)}
            />
          </label>
          <label className="waitlist-field">
            <span>Тема</span>
            <InputText
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="Например: «СмитРан» открывает ранний доступ"
            />
          </label>
          <label className="waitlist-field waitlist-field--wide">
            <span>Текст письма</span>
            <InputTextarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={5}
              autoResize
              placeholder="Коротко: что открылось, что сделать, сколько это займёт."
            />
          </label>
        </div>
        <div className="account-actions">
          <Button
            size="small"
            disabled={busy}
            onClick={() => void notify(true)}
          >
            <AppIcon name="groups" size={16} />
            <span>Проверить получателей</span>
          </Button>
          <Button
            size="small"
            outlined
            disabled={busy}
            onClick={() => void notify(false)}
          >
            <AppIcon name="send" size={16} />
            <span>{busy ? 'Отправляем…' : 'Отправить письма'}</span>
          </Button>
          <Button size="small" text onClick={copyEmails}>
            <AppIcon name="content_copy" size={16} />
            <span>Скопировать email</span>
          </Button>
        </div>
        <div className="waitlist-hint">
          Письмо уходит с ссылкой отписки. Повторно тем же людям не
          отправится: отметка хранится в базе.
        </div>
        {notice && <div className="account-hint">{notice}</div>}
        {error && <div className="account-error">{error}</div>}
      </div>

      {loading ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем подписчиков…
        </div>
      ) : items.length === 0 ? (
        <div className="account-hint">Пока никто не подписался.</div>
      ) : (
        <div className="waitlist-list">
          {items.map((item) => (
            <div
              className={`waitlist-row${
                item.unsubscribed_at ? ' is-off' : ''
              }`}
              key={item.email}
            >
              <div className="waitlist-row-main">
                <span className="waitlist-email">{item.email}</span>
                <span className="waitlist-badges">
                  {item.requested_access && (
                    <i className="is-request">анкета</i>
                  )}
                  {item.platform && (
                    <i className="is-test">
                      {item.platform === 'telegram'
                        ? 'Telegram'
                        : item.platform === 'max'
                          ? 'MAX'
                          : item.platform === 'vk'
                            ? 'VK'
                            : item.platform}
                    </i>
                  )}
                  {item.invited_at && (
                    <i className="is-launch">приглашён</i>
                  )}
                  {item.invited_telegram_at && (
                    <i className="is-test">TG-приглашение</i>
                  )}
                  {item.invited_max_at && (
                    <i className="is-test">MAX-приглашение</i>
                  )}
                  {item.wants_test && <i className="is-test">доступ</i>}
                  {item.wants_launch && <i className="is-launch">запуск</i>}
                  {item.unsubscribed_at && <i className="is-off">отписан</i>}
                </span>
                <span className="waitlist-date">
                  {new Date(item.created_at).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </span>
              </div>
              {item.requested_access && (
                <div className="waitlist-request-details">
                  {[
                    item.platform_display_name ||
                      (item.platform_username
                        ? `@${item.platform_username}`
                        : null),
                    item.platform_user_id
                      ? `ID ${item.platform}: ${item.platform_user_id}`
                      : null,
                    item.watch_brand,
                    item.watch_model,
                    item.experience,
                    item.race_distances?.length
                      ? `старты: ${item.race_distances.join(', ')}`
                      : null,
                    item.weekly_sessions
                      ? `тренировок: ${item.weekly_sessions}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  {item.help_message && (
                    <span>«{item.help_message}»</span>
                  )}
                </div>
              )}
              {item.requested_access && !item.invited_at && (
                <div className="waitlist-request-action">
                  <Button
                    size="small"
                    text
                    disabled={inviting === item.email}
                    onClick={() => void invite(item.email)}
                  >
                    <AppIcon name="person_add" size={15} />
                    <span>
                      {inviting === item.email
                        ? 'Отправляем…'
                        : 'Пригласить'}
                    </span>
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
