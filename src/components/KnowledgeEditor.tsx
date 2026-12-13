// src/components/KnowledgeEditor.tsx
//
// Owner-инструмент: статьи, термины, личности и события для раздела «Знания».

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import {
  api,
  type KnowledgeInput,
  type KnowledgeItem,
  type KnowledgeStatus,
  type KnowledgeType,
} from '../api';
import AppIcon from './AppIcon';
import { fmtDay } from '../lib/format';

const TYPE_LABELS: Record<KnowledgeType, string> = {
  article: 'Статья',
  term: 'Термин',
  person: 'Личность',
  event: 'Событие',
};

const TRANSLIT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh',
  з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu',
  я: 'ya',
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .split('')
    .map((char) => TRANSLIT[char] ?? char)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

const EMPTY: KnowledgeInput = {
  type: 'article',
  slug: '',
  title: '',
  excerpt: '',
  body: '',
  coverUrl: '',
  tags: '',
  status: 'draft',
  publishedAt: '',
  seoTitle: '',
  seoDescription: '',
  socialTitle: '',
  socialText: '',
};

export default function KnowledgeEditor() {
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<KnowledgeInput>({ ...EMPTY });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSeo, setShowSeo] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.knowledgeAdminList();
      setItems(res.items);
    } catch {
      setError('Не удалось загрузить материалы.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openNew = () => {
    setEditingId(null);
    setForm({ ...EMPTY });
    setNotice(null);
    setError(null);
  };

  const openEdit = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.knowledgeAdminGet(id);
      const item = res.item;
      setEditingId(id);
      setForm({
        type: item.type,
        slug: item.slug,
        title: item.title,
        excerpt: item.excerpt ?? '',
        body: item.body ?? '',
        coverUrl: item.cover_url ?? '',
        tags: item.tags.join(', '),
        status: item.status,
        publishedAt: item.published_at
          ? item.published_at.slice(0, 16)
          : '',
        seoTitle: item.seo_title ?? '',
        seoDescription: item.seo_description ?? '',
        socialTitle: item.social_title ?? '',
        socialText: item.social_text ?? '',
      });
      setNotice(null);
    } catch {
      setError('Не удалось открыть материал.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!form.title.trim()) {
      setError('Нужен заголовок.');
      return;
    }
    const slug = form.slug.trim() || slugify(form.title);
    setBusy(true);
    setError(null);
    try {
      const res = await api.knowledgeSave(editingId, {
        ...form,
        slug,
      });
      setEditingId(res.item.id);
      setForm((prev) => ({ ...prev, slug }));
      setNotice(editingId ? 'Сохранено.' : 'Материал создан.');
      await load();
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'slug_exists'
          ? 'Такой slug уже занят.'
          : 'Не удалось сохранить.'
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!editingId) return;
    setBusy(true);
    setError(null);
    try {
      await api.knowledgeDelete(editingId);
      openNew();
      await load();
      setNotice('Удалено.');
    } catch {
      setError('Не удалось удалить.');
    } finally {
      setBusy(false);
    }
  };

  const set = <K extends keyof KnowledgeInput>(
    key: K,
    value: KnowledgeInput[K]
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  const input = (key: keyof KnowledgeInput) => ({
    value: String(form[key] ?? ''),
    onChange: (event: { target: { value: string } }) =>
      set(key, event.target.value as never),
  });

  return (
    <div className="knowledge-editor">
      <div className="knowledge-editor-list">
        <div className="knowledge-editor-actions">
          <Button size="small" onClick={openNew}>
            <AppIcon name="add" size={16} /> Новая запись
          </Button>
        </div>
        {items.length === 0 && (
          <div className="account-hint">Материалов пока нет.</div>
        )}
        {items.map((item) => (
          <button
            type="button"
            key={item.id}
            className={`knowledge-editor-item${
              editingId === item.id ? ' is-active' : ''
            }`}
            onClick={() => void openEdit(item.id)}
          >
            <span className="knowledge-editor-type">
              {TYPE_LABELS[item.type]}
            </span>
            <b>{item.title}</b>
            <span>
              {item.slug} ·{' '}
              {item.status === 'published'
                ? item.published_at
                  ? fmtDay(item.published_at)
                  : 'опубликовано'
                : 'черновик'}
            </span>
          </button>
        ))}
      </div>

      <div className="knowledge-editor-form">
        <div className="knowledge-editor-head">
          <b>
            {editingId ? 'Редактирование' : 'Новый материал'}
          </b>
          <a
            href={form.slug ? `#/learn/${form.slug}` : '#/learn'}
            className="knowledge-editor-preview"
          >
            Предпросмотр
          </a>
        </div>

        <div className="knowledge-editor-grid">
          <label>
            Тип
            <select
              value={form.type}
              onChange={(event) =>
                set('type', event.target.value as KnowledgeType)
              }
            >
              {(['article', 'term', 'person', 'event'] as KnowledgeType[]).map((type) => (
                <option value={type} key={type}>
                  {TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Статус
            <select
              value={form.status}
              onChange={(event) =>
                set('status', event.target.value as KnowledgeStatus)
              }
            >
              <option value="draft">Черновик</option>
              <option value="published">Опубликовано</option>
            </select>
          </label>
        </div>

        <label>
          Заголовок
          <InputText
            value={form.title}
            onChange={(event) => {
              const title = event.target.value;
              set('title', title);
              if (!editingId) set('slug', slugify(title));
            }}
          />
        </label>

        <label>
          Slug
          <InputText {...input('slug')} placeholder="kak-bezhat-5-km" />
        </label>

        <label>
          Краткое описание
          <InputTextarea
            value={form.excerpt}
            onChange={(event) => set('excerpt', event.target.value)}
            rows={2}
            autoResize
          />
        </label>

        <label>
          Текст
          <InputTextarea
            value={form.body}
            onChange={(event) => set('body', event.target.value)}
            rows={12}
            autoResize
          />
        </label>

        <div className="knowledge-editor-grid">
          <label>
            Обложка (URL)
            <InputText {...input('coverUrl')} />
          </label>
          <label>
            Теги через запятую
            <InputText {...input('tags')} />
          </label>
        </div>

        <label>
          Дата публикации
          <InputText
            value={form.publishedAt}
            onChange={(event) => set('publishedAt', event.target.value)}
            placeholder="2026-12-05T10:00"
          />
        </label>

        <button
          type="button"
          className="knowledge-editor-toggle"
          onClick={() => setShowSeo((value) => !value)}
        >
          {showSeo ? 'Скрыть SEO и соцсети' : 'SEO и соцсети'}
        </button>

        {showSeo && (
          <>
            <label>
              SEO-заголовок
              <InputText {...input('seoTitle')} />
            </label>
            <label>
              SEO-описание
              <InputTextarea
                value={form.seoDescription}
                onChange={(event) => set('seoDescription', event.target.value)}
                rows={2}
                autoResize
              />
            </label>
            <label>
              Заголовок для соцсетей
              <InputText {...input('socialTitle')} />
            </label>
            <label>
              Текст для соцсетей
              <InputTextarea
                value={form.socialText}
                onChange={(event) => set('socialText', event.target.value)}
                rows={3}
                autoResize
              />
            </label>
          </>
        )}

        {notice && <div className="prep-params-ok">{notice}</div>}
        {error && <div className="prep-error">{error}</div>}

        <div className="knowledge-editor-actions">
          <Button size="small" disabled={busy} onClick={() => void save()}>
            {busy ? 'Сохраняем…' : 'Сохранить'}
          </Button>
          {editingId && (
            <Button
              size="small"
              text
              severity="danger"
              disabled={busy}
              onClick={() => void remove()}
            >
              Удалить
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
