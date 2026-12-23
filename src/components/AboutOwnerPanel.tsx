// src/components/AboutOwnerPanel.tsx
//
// Редактор публичной страницы «Об авторе» в кабинете владельца.
// Пока свитчер выключен, страница доступна только владельцу как предпросмотр.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputSwitch } from 'primereact/inputswitch';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import { api, type AboutContent } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';
import { withBase } from '../lib/router';

export default function AboutOwnerPanel({
  onChanged,
}: {
  onChanged?: () => void;
}) {
  const [content, setContent] = useState<AboutContent | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminAboutPage();
      setEnabled(res.enabled);
      setContent(res.content);
    } catch {
      setError('Не удалось загрузить страницу «Об авторе».');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const patch = (next: Partial<AboutContent>) => {
    setContent((prev) => (prev ? { ...prev, ...next } : prev));
  };

  const toggleEnabled = async (next: boolean) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSaveAboutPage({ enabled: next });
      setEnabled(res.enabled);
      setContent(res.content);
      onChanged?.();
      setNotice(
        next
          ? 'Страница «Об авторе» теперь доступна всем по адресу /about.'
          : 'Страница «Об авторе» скрыта от всех. Владелец по-прежнему видит предпросмотр.'
      );
    } catch {
      setError('Не удалось переключить доступность страницы.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!content) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSaveAboutPage({ content });
      setContent(res.content);
      setNotice('Изменения сохранены.');
    } catch {
      setError('Не удалось сохранить изменения.');
    } finally {
      setSaving(false);
    }
  };

  const updateSection = (
    index: number,
    field: 'title' | 'body',
    value: string
  ) => {
    if (!content) return;
    const sections = content.sections.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    );
    patch({ sections });
  };

  const updateTimeline = (
    index: number,
    field: 'label' | 'text',
    value: string
  ) => {
    if (!content) return;
    const timeline = content.timeline.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    );
    patch({ timeline });
  };

  if (loading) {
    return (
      <section className="account-card">
        <div className="account-hint">
          <LogoSpinner /> Загружаем…
        </div>
      </section>
    );
  }

  if (!content) {
    return (
      <section className="account-card">
        <div className="account-error">
          {error ?? 'Не удалось загрузить страницу «Об авторе».'}
        </div>
        <div className="account-actions">
          <Button size="small" text onClick={() => void load()}>
            <AppIcon name="refresh" size={16} />
            <span>Повторить</span>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="about-owner-panel">
      <section className="account-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="person" size={20} /> Страница «Об авторе»
          </span>
          <span className={`survey-state${enabled ? ' is-on' : ''}`}>
            {enabled ? 'видна всем' : 'скрыта'}
          </span>
        </div>
        <div className="account-hint">
          Пока свитчер выключен, страницу видит только владелец в режиме
          предпросмотра. Включите — и ссылка появится в футере сайта, а
          страница станет доступна всем по адресу{' '}
          <a href={withBase('/about')} target="_blank" rel="noreferrer">
            /about
          </a>
          .
        </div>
        <div className="account-row">
          <div className="owner-user-main" style={{ alignItems: 'flex-start' }}>
            <div className="owner-user-text">
              <span className="owner-user-name">Показывать страницу всем</span>
              <span className="owner-user-meta">
                Публичная страница «Об авторе»: история, опыт, технологии.
                Выключено — доступна только владельцу для проверки.
              </span>
            </div>
          </div>
          <InputSwitch
            checked={enabled}
            disabled={busy}
            onChange={(e) => void toggleEnabled(Boolean(e.value))}
            aria-label="Показывать страницу «Об авторе» всем"
          />
        </div>
      </section>

      <section className="account-card about-owner-editor">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="edit_note" size={20} /> Текст страницы
          </span>
        </div>

        <div className="about-owner-grid">
          <label className="about-owner-field">
            <span>Надзаголовок</span>
            <InputText
              value={content.kicker}
              onChange={(e) => patch({ kicker: e.target.value })}
            />
          </label>
          <label className="about-owner-field">
            <span>Заголовок</span>
            <InputText
              value={content.title}
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          <label className="about-owner-field about-owner-field--wide">
            <span>Подзаголовок</span>
            <InputText
              value={content.subtitle}
              onChange={(e) => patch({ subtitle: e.target.value })}
            />
          </label>
          <label className="about-owner-field about-owner-field--wide">
            <span>Фото (URL, необязательно)</span>
            <InputText
              value={content.photoUrl ?? ''}
              onChange={(e) =>
                patch({ photoUrl: e.target.value.trim() || null })
              }
              placeholder="https://…"
            />
          </label>
          <label className="about-owner-field about-owner-field--wide">
            <span>Вступление</span>
            <InputTextarea
              value={content.lead}
              rows={5}
              autoResize
              onChange={(e) => patch({ lead: e.target.value })}
            />
          </label>
        </div>

        <div className="about-owner-block-head">
          <b>Разделы личной истории</b>
          <Button
            size="small"
            text
            onClick={() =>
              patch({
                sections: [
                  ...content.sections,
                  { title: 'Новый раздел', body: '' },
                ],
              })
            }
          >
            <AppIcon name="add" size={16} />
            <span>Добавить раздел</span>
          </Button>
        </div>
        {content.sections.map((section, index) => (
          <div className="about-owner-item" key={index}>
            <div className="about-owner-item-head">
              <InputText
                value={section.title}
                onChange={(e) => updateSection(index, 'title', e.target.value)}
                placeholder="Заголовок раздела"
              />
              <Button
                size="small"
                text
                severity="danger"
                aria-label="Удалить раздел"
                onClick={() =>
                  patch({
                    sections: content.sections.filter((_, i) => i !== index),
                  })
                }
              >
                <AppIcon name="delete" size={16} />
              </Button>
            </div>
            <InputTextarea
              value={section.body}
              rows={4}
              autoResize
              onChange={(e) => updateSection(index, 'body', e.target.value)}
              placeholder="Текст раздела"
            />
          </div>
        ))}

        <div className="about-owner-block-head">
          <b>Короткие вехи</b>
          <Button
            size="small"
            text
            onClick={() =>
              patch({
                timeline: [...content.timeline, { label: '', text: '' }],
              })
            }
          >
            <AppIcon name="add" size={16} />
            <span>Добавить веху</span>
          </Button>
        </div>
        {content.timeline.map((item, index) => (
          <div className="about-owner-timeline-row" key={index}>
            <InputText
              value={item.label}
              onChange={(e) => updateTimeline(index, 'label', e.target.value)}
              placeholder="12 лет"
            />
            <InputText
              value={item.text}
              onChange={(e) => updateTimeline(index, 'text', e.target.value)}
              placeholder="Что произошло"
            />
            <Button
              size="small"
              text
              severity="danger"
              aria-label="Удалить веху"
              onClick={() =>
                patch({
                  timeline: content.timeline.filter((_, i) => i !== index),
                })
              }
            >
              <AppIcon name="delete" size={16} />
            </Button>
          </div>
        ))}

        <div className="about-owner-grid">
          <label className="about-owner-field about-owner-field--wide">
            <span>Заголовок блока о технологиях</span>
            <InputText
              value={content.techTitle}
              onChange={(e) => patch({ techTitle: e.target.value })}
            />
          </label>
          <label className="about-owner-field about-owner-field--wide">
            <span>Текст о технологиях</span>
            <InputTextarea
              value={content.techText}
              rows={5}
              autoResize
              onChange={(e) => patch({ techText: e.target.value })}
            />
          </label>
          <label className="about-owner-field about-owner-field--wide">
            <span>Заключительная фраза</span>
            <InputTextarea
              value={content.closing}
              rows={3}
              autoResize
              onChange={(e) => patch({ closing: e.target.value })}
            />
          </label>
        </div>

        <div className="account-actions">
          <Button size="small" disabled={saving} onClick={() => void save()}>
            <AppIcon name="save" size={16} />
            <span>{saving ? 'Сохраняем…' : 'Сохранить'}</span>
          </Button>
          <Button
            size="small"
            text
            disabled={saving}
            onClick={() => void load()}
          >
            <AppIcon name="refresh" size={16} />
            <span>Обновить</span>
          </Button>
          <a
            className="about-owner-open"
            href={withBase('/about')}
            target="_blank"
            rel="noreferrer"
          >
            Открыть страницу ↗
          </a>
        </div>
        {notice && <div className="account-notice">{notice}</div>}
        {error && <div className="account-error">{error}</div>}
      </section>
    </div>
  );
}
