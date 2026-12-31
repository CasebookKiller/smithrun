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
  invited_email_at?: string | null;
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
  const [bulkBusy, setBulkBusy] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [filter, setFilter] = useState<
    'all' | 'survey' | 'no-survey' | 'invited' | 'unsubscribed'
  >('all');
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [testAccessOpen, setTestAccessOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, invitesRes, accessRes] = await Promise.allSettled([
        api.adminWaitlist(),
        api.adminInvites(),
        api.adminTestAccess(),
      ]);
      if (res.status !== 'fulfilled') throw new Error('waitlist_failed');
      setItems(res.value.items);
      setCounts({
        total: Number(res.value.counts.total ?? 0),
        test: Number(res.value.counts.test ?? 0),
        launch: Number(res.value.counts.launch ?? 0),
        unsubscribed: Number(res.value.counts.unsubscribed ?? 0),
      });
      if (invitesRes.status === 'fulfilled') {
        setRegistrationOpen(invitesRes.value.registrationOpen === true);
      }
      if (accessRes.status === 'fulfilled') {
        setTestAccessOpen(accessRes.value.open === true);
      }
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

  const canInvite = (item: WaitlistItem) =>
    !item.unsubscribed_at && !item.invited_at;

  const filteredItems = items.filter((item) => {
    if (filter === 'survey') return Boolean(item.requested_access);
    if (filter === 'no-survey') return !item.requested_access;
    if (filter === 'invited') return Boolean(item.invited_at);
    if (filter === 'unsubscribed') return Boolean(item.unsubscribed_at);
    return true;
  });
  const selectableVisible = filteredItems.filter(canInvite);
  const allSelected =
    selectableVisible.length > 0 &&
    selectableVisible.every((item) => selected.has(item.email));

  const toggleSelect = (email: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const item of selectableVisible) next.delete(item.email);
      } else {
        for (const item of selectableVisible) next.add(item.email);
      }
      return next;
    });
  };

  const inviteSelected = async () => {
    const emails = items
      .filter((item) => canInvite(item) && selected.has(item.email))
      .map((item) => item.email);
    if (emails.length === 0) return;
    const confirmed = window.confirm(
      `Отправить персональные приглашения (${emails.length})? Ссылка одноразовая, на 14 дней.`
    );
    if (!confirmed) return;
    setBulkBusy(true);
    setError(null);
    setNotice(null);
    let sent = 0;
    let already = 0;
    let failed = 0;
    for (const email of emails) {
      try {
        const res = await api.adminInviteWaitlist(email);
        if (res.alreadyInvited) already += 1;
        else if (res.sent || res.telegramSent || res.maxSent) sent += 1;
        else failed += 1;
      } catch {
        failed += 1;
      }
    }
    setNotice(
      `Приглашения: отправлено ${sent}${
        already ? `, уже были приглашены ${already}` : ''
      }${failed ? `, ошибок ${failed}` : ''}.`
    );
    setSelected(new Set());
    await load();
    setBulkBusy(false);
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
      <div className="waitlist-mode">
        <span className={`waitlist-mode-pill${registrationOpen ? ' is-open' : ''}`}>
          Регистрация: {registrationOpen ? 'открыта для всех' : 'только по приглашению'}
        </span>
        <span className={`waitlist-mode-pill${testAccessOpen ? ' is-open' : ''}`}>
          Приём анкет: {testAccessOpen ? 'открыт' : 'закрыт'}
        </span>
      </div>
      <div className="account-hint">
        <b>«Пригласить»</b> — персональная одноразовая ссылка на регистрацию
        (действует 14 дней), уходит на email, а также в Telegram/MAX, если
        аккаунт привязан. <b>«Уведомление»</b> ниже — просто рассылка, доступ
        она не выдаёт. Анкета появляется, когда на лендинге включён приём
        заявок в ранний доступ.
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
          <span>Приглашены</span>
          <b>{items.filter((item) => item.invited_at).length}</b>
        </div>
        <div>
          <span>Отписались</span>
          <b>{counts.unsubscribed}</b>
        </div>
      </div>

      <div className="waitlist-notify">
        <div className="waitlist-notify-head">
          <b>Рассылка подписчикам</b>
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

      {!loading && items.length > 0 && (
        <div className="waitlist-filters">
          <div className="waitlist-filter-pills">
            {[
              { key: 'all', label: `Все (${items.length})` },
              {
                key: 'survey',
                label: `С анкетой (${items.filter((i) => i.requested_access).length})`,
              },
              {
                key: 'no-survey',
                label: `Без анкеты (${items.filter((i) => !i.requested_access).length})`,
              },
              {
                key: 'invited',
                label: `Приглашены (${items.filter((i) => i.invited_at).length})`,
              },
              {
                key: 'unsubscribed',
                label: `Отписаны (${counts.unsubscribed})`,
              },
            ].map((chip) => (
              <button
                key={chip.key}
                type="button"
                className={`prep-chip${filter === chip.key ? ' is-active' : ''}`}
                onClick={() =>
                  setFilter(
                    chip.key as
                      | 'all'
                      | 'survey'
                      | 'no-survey'
                      | 'invited'
                      | 'unsubscribed'
                  )
                }
              >
                {chip.label}
              </button>
            ))}
          </div>
          <div className="waitlist-bulk">
            <label className="waitlist-select-all">
              <input
                type="checkbox"
                checked={allSelected}
                disabled={selectableVisible.length === 0}
                onChange={toggleSelectAll}
              />
              <span>Выбрать подходящих</span>
            </label>
            <Button
              size="small"
              disabled={bulkBusy || selected.size === 0}
              onClick={() => void inviteSelected()}
            >
              <AppIcon name="person_add" size={15} />
              <span>
                {bulkBusy
                  ? 'Отправляем…'
                  : `Пригласить выбранных (${selected.size})`}
              </span>
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем подписчиков…
        </div>
      ) : items.length === 0 ? (
        <div className="account-hint">Пока никто не подписался.</div>
      ) : filteredItems.length === 0 ? (
        <div className="account-hint">По этому фильтру подписчиков нет.</div>
      ) : (
        <div className="waitlist-list">
          {filteredItems.map((item) => (
            <div
              className={`waitlist-row${
                item.unsubscribed_at ? ' is-off' : ''
              }`}
              key={item.email}
            >
              <div className="waitlist-row-main">
                <input
                  type="checkbox"
                  className="waitlist-row-check"
                  checked={selected.has(item.email)}
                  disabled={!canInvite(item)}
                  aria-label={`Выбрать ${item.email}`}
                  onChange={() => toggleSelect(item.email)}
                />
                <span className="waitlist-email">{item.email}</span>
                <span className="waitlist-badges">
                  {item.requested_access && (
                    <i className="is-request">анкета</i>
                  )}
                  {!item.requested_access && !item.unsubscribed_at && (
                    <i className="is-launch">без анкеты</i>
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
                  {item.invited_email_at && (
                    <i className="is-test">Email-приглашение</i>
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
              {canInvite(item) && (
                <div className="waitlist-request-action">
                  <Button
                    size="small"
                    text
                    disabled={inviting === item.email || bulkBusy}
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
