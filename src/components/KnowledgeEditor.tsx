// src/components/KnowledgeEditor.tsx
//
// Owner-инструмент: редакционная галерея статей, терминов, личностей и
// событий с обложками, рубриками и отметкой «одобрено к публикации».

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import {
  api,
  type KnowledgeInput,
  type KnowledgeItem,
  type KnowledgeRubric,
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

const RUBRIC_LABELS: Record<KnowledgeRubric, string> = {
  training: 'Тренировки',
  beginner: 'Новичкам',
  analysis: 'Разбор',
  person: 'Личности',
  event: 'События',
  term: 'Энциклопедия',
  news: 'Новости',
  afisha: 'Афиша',
  other: 'Другое',
};

const RUBRIC_OPTIONS = Object.entries(RUBRIC_LABELS) as Array<
  [KnowledgeRubric, string]
>;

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

type GalleryPrefs = {
  typeFilter: 'all' | KnowledgeType;
  rubricFilter: 'all' | KnowledgeRubric;
  approvalFilter: 'all' | 'approved' | 'pending';
  sortBy: 'oldest' | 'newest' | 'title';
};

const GALLERY_PREFS_KEY = 'smithrun_knowledge_gallery_prefs_v1';
const DEFAULT_PREFS: GalleryPrefs = {
  typeFilter: 'all',
  rubricFilter: 'all',
  approvalFilter: 'all',
  sortBy: 'oldest',
};

function loadGalleryPrefs(): GalleryPrefs {
  try {
    const raw = localStorage.getItem(GALLERY_PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const data = JSON.parse(raw) as Partial<GalleryPrefs>;
    const types: Array<'all' | KnowledgeType> = [
      'all',
      ...(Object.keys(TYPE_LABELS) as KnowledgeType[]),
    ];
    const rubrics: Array<'all' | KnowledgeRubric> = [
      'all',
      ...(Object.keys(RUBRIC_LABELS) as KnowledgeRubric[]),
    ];
    const approvals: Array<'all' | 'approved' | 'pending'> = [
      'all',
      'approved',
      'pending',
    ];
    const sorts: Array<'oldest' | 'newest' | 'title'> = [
      'oldest',
      'newest',
      'title',
    ];
    return {
      typeFilter: types.includes(data.typeFilter as 'all' | KnowledgeType)
        ? (data.typeFilter as 'all' | KnowledgeType)
        : DEFAULT_PREFS.typeFilter,
      rubricFilter: rubrics.includes(data.rubricFilter as 'all' | KnowledgeRubric)
        ? (data.rubricFilter as 'all' | KnowledgeRubric)
        : DEFAULT_PREFS.rubricFilter,
      approvalFilter: approvals.includes(
        data.approvalFilter as 'all' | 'approved' | 'pending'
      )
        ? (data.approvalFilter as 'all' | 'approved' | 'pending')
        : DEFAULT_PREFS.approvalFilter,
      sortBy: sorts.includes(data.sortBy as 'oldest' | 'newest' | 'title')
        ? (data.sortBy as 'oldest' | 'newest' | 'title')
        : DEFAULT_PREFS.sortBy,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

const EMPTY: KnowledgeInput = {
  type: 'article',
  slug: '',
  title: '',
  excerpt: '',
  body: '',
  coverUrl: '',
  tags: '',
  rubric: 'training',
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
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSeo, setShowSeo] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);

  const [query, setQuery] = useState('');
  const [prefs, setPrefs] = useState<GalleryPrefs>(loadGalleryPrefs);
  const { typeFilter, rubricFilter, approvalFilter, sortBy } = prefs;

  useEffect(() => {
    try {
      localStorage.setItem(GALLERY_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      /* localStorage может быть недоступен */
    }
  }, [prefs]);

  const setTypeFilter = (value: 'all' | KnowledgeType) =>
    setPrefs((prev) => ({ ...prev, typeFilter: value }));
  const setRubricFilter = (value: 'all' | KnowledgeRubric) =>
    setPrefs((prev) => ({ ...prev, rubricFilter: value }));
  const setApprovalFilter = (value: 'all' | 'approved' | 'pending') =>
    setPrefs((prev) => ({ ...prev, approvalFilter: value }));
  const setSortBy = (value: 'oldest' | 'newest' | 'title') =>
    setPrefs((prev) => ({ ...prev, sortBy: value }));

  const resetFilters = () => {
    setPrefs({ ...DEFAULT_PREFS });
    setQuery('');
  };

  const load = useCallback(async () => {
    setError(null);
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (rubricFilter !== 'all' && item.rubric !== rubricFilter) return false;
      if (approvalFilter === 'approved' && !item.editorial_approved_at) {
        return false;
      }
      if (approvalFilter === 'pending' && item.editorial_approved_at) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.slug} ${item.excerpt ?? ''} ${item.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const stamp = (item: KnowledgeItem) =>
      item.created_at ?? item.updated_at ?? '';
    return [...list].sort((a, b) => {
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title, 'ru');
      }
      const diff = stamp(a).localeCompare(stamp(b));
      if (diff !== 0) return sortBy === 'oldest' ? diff : -diff;
      return a.id.localeCompare(b.id);
    });
  }, [items, query, typeFilter, rubricFilter, approvalFilter, sortBy]);

  const approvedCount = useMemo(
    () => items.filter((item) => Boolean(item.editorial_approved_at)).length,
    [items]
  );

  const openNew = () => {
    setEditingId(null);
    setForm({ ...EMPTY });
    setNotice(null);
    setError(null);
    setShowSeo(false);
    setEditorOpen(true);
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
        rubric: item.rubric ?? 'other',
        status: item.status,
        publishedAt: item.published_at ? item.published_at.slice(0, 16) : '',
        seoTitle: item.seo_title ?? '',
        seoDescription: item.seo_description ?? '',
        socialTitle: item.social_title ?? '',
        socialText: item.social_text ?? '',
      });
      setNotice(null);
      setShowSeo(false);
      setEditorOpen(true);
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
      const res = await api.knowledgeSave(editingId, { ...form, slug });
      setEditingId(res.item.id);
      setForm((prev) => ({ ...prev, slug, rubric: res.item.rubric }));
      setNotice(editingId ? 'Сохранено.' : 'Материал создан.');
      await load();
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'slug_exists' ? 'Такой slug уже занят.' : 'Не удалось сохранить.'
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
      setEditorOpen(false);
      setEditingId(null);
      await load();
      setNotice('Удалено.');
    } catch {
      setError('Не удалось удалить.');
    } finally {
      setBusy(false);
    }
  };

  const toggleApproval = async (item: KnowledgeItem) => {
    setApprovingId(item.id);
    setError(null);
    setNotice(null);
    try {
      const next = !item.editorial_approved_at;
      const res = await api.knowledgeSetApproval(item.id, next);
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? res.item : row))
      );
      setNotice(
        next ? `Отмечено «одобрено»: ${item.title}` : `Отметка снята: ${item.title}`
      );
    } catch {
      setError('Не удалось изменить отметку одобрения.');
    } finally {
      setApprovingId(null);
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
    <div className="knowledge-gallery-wrap">
      <div className="knowledge-gallery-head">
        <div>
          <b>Редакционная галерея</b>
          <div className="account-hint">
            Обложки, рубрики и отметка «одобрено к публикации». Одобрено:{' '}
            {approvedCount} из {items.length}.
          </div>
        </div>
        <div className="knowledge-gallery-head-actions">
          <Button size="small" text onClick={() => void load()} disabled={busy}>
            <AppIcon name="refresh" size={16} /> Обновить
          </Button>
          <Button size="small" onClick={openNew}>
            <AppIcon name="add" size={16} /> Новая запись
          </Button>
        </div>
      </div>

      <div className="knowledge-gallery-filters">
        <InputText
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск: название, slug, тег"
          aria-label="Поиск по материалам"
          className="knowledge-gallery-search"
        />
        <select
          value={typeFilter}
          onChange={(event) =>
            setTypeFilter(event.target.value as 'all' | KnowledgeType)
          }
          aria-label="Тип материала"
        >
          <option value="all">Все типы</option>
          {(Object.keys(TYPE_LABELS) as KnowledgeType[]).map((type) => (
            <option key={type} value={type}>
              {TYPE_LABELS[type]}
            </option>
          ))}
        </select>
        <select
          value={rubricFilter}
          onChange={(event) =>
            setRubricFilter(event.target.value as 'all' | KnowledgeRubric)
          }
          aria-label="Рубрика"
        >
          <option value="all">Все рубрики</option>
          {RUBRIC_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={approvalFilter}
          onChange={(event) =>
            setApprovalFilter(
              event.target.value as 'all' | 'approved' | 'pending'
            )
          }
          aria-label="Статус одобрения"
        >
          <option value="all">Все статусы</option>
          <option value="approved">Одобрены</option>
          <option value="pending">Не одобрены</option>
        </select>
        <select
          value={sortBy}
          onChange={(event) =>
            setSortBy(event.target.value as 'oldest' | 'newest' | 'title')
          }
          aria-label="Сортировка материалов"
        >
          <option value="oldest">Сначала добавленные раньше</option>
          <option value="newest">Сначала новые</option>
          <option value="title">По названию</option>
        </select>
        {((typeFilter !== 'all') ||
          (rubricFilter !== 'all') ||
          (approvalFilter !== 'all') ||
          sortBy !== DEFAULT_PREFS.sortBy) && (
          <button
            type="button"
            className="knowledge-gallery-reset"
            onClick={resetFilters}
          >
            Сбросить фильтры
          </button>
        )}
        <span className="knowledge-gallery-count">
          Показано: {filtered.length}
        </span>
      </div>

      {notice && <div className="prep-params-ok">{notice}</div>}
      {error && !editorOpen && <div className="prep-error">{error}</div>}

      {filtered.length === 0 ? (
        <div className="account-hint">По выбранным фильтрам материалов нет.</div>
      ) : (
        <div className="knowledge-gallery-grid">
          {filtered.map((item) => {
            const approved = Boolean(item.editorial_approved_at);
            return (
              <article className="knowledge-card" key={item.id}>
                <button
                  type="button"
                  className="knowledge-card-cover"
                  onClick={() => void openEdit(item.id)}
                  aria-label={`Редактировать: ${item.title}`}
                >
                  {item.cover_url ? (
                    <img
                      src={item.cover_url}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <span className="knowledge-card-no-cover">Без обложки</span>
                  )}
                  <span className="knowledge-card-type">
                    {TYPE_LABELS[item.type]}
                  </span>
                  {approved && (
                    <span className="knowledge-card-approved-mark">
                      Одобрено
                    </span>
                  )}
                </button>
                <div className="knowledge-card-body">
                  <div className="knowledge-card-meta">
                    <span className="knowledge-card-rubric">
                      {RUBRIC_LABELS[item.rubric] ?? item.rubric}
                    </span>
                    <span
                      className={`knowledge-card-status is-${item.status}`}
                    >
                      {item.status === 'published'
                        ? item.published_at
                          ? `На сайте · ${fmtDay(item.published_at)}`
                          : 'На сайте'
                        : 'Черновик'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="knowledge-card-title"
                    onClick={() => void openEdit(item.id)}
                  >
                    {item.title}
                  </button>
                  {item.excerpt && (
                    <p className="knowledge-card-excerpt">{item.excerpt}</p>
                  )}
                  {item.tags.length > 0 && (
                    <div className="knowledge-card-tags">
                      {item.tags.slice(0, 6).map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                  )}
                  <div className="knowledge-card-actions">
                    <button
                      type="button"
                      className={`knowledge-approve-btn${approved ? ' is-approved' : ''}`}
                      disabled={approvingId === item.id}
                      onClick={() => void toggleApproval(item)}
                    >
                      <AppIcon
                        name={approved ? 'verified' : 'check_circle'}
                        size={15}
                      />
                      {approved
                        ? 'Одобрено к публикации'
                        : 'Одобрить к публикации'}
                    </button>
                    <a
                      className="knowledge-card-link"
                      href={`#/learn/${item.slug}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Открыть
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Dialog
        visible={editorOpen}
        onHide={() => setEditorOpen(false)}
        header={editingId ? 'Редактирование материала' : 'Новый материал'}
        className="knowledge-editor-dialog"
        style={{ width: '760px', maxWidth: '96vw' }}
        modal
      >
        <div className="knowledge-editor-form">
          <div className="knowledge-editor-grid">
            <label>
              Тип
              <select
                value={form.type}
                onChange={(event) =>
                  set('type', event.target.value as KnowledgeType)
                }
              >
                {(Object.keys(TYPE_LABELS) as KnowledgeType[]).map((type) => (
                  <option value={type} key={type}>
                    {TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Рубрика / тема
              <select
                value={form.rubric}
                onChange={(event) =>
                  set('rubric', event.target.value as KnowledgeRubric)
                }
              >
                {RUBRIC_OPTIONS.map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="knowledge-editor-grid">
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
            <label>
              Дата публикации
              <InputText
                value={form.publishedAt}
                onChange={(event) => set('publishedAt', event.target.value)}
                placeholder="2026-12-05T10:00"
              />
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

          {form.coverUrl && (
            <div className="knowledge-editor-cover-preview">
              <img src={form.coverUrl} alt="Предпросмотр обложки" />
            </div>
          )}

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
          {error && editorOpen && <div className="prep-error">{error}</div>}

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
      </Dialog>
    </div>
  );
}
