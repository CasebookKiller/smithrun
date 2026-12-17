// src/components/MethodologyVersionsPanel.tsx
//
// Журнал версий методики и PDF-документов в кабинете владельца.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import { api, type AdminMethodologyVersions } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

function fmtDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function MethodologyVersionsPanel() {
  const [data, setData] = useState<AdminMethodologyVersions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filterScope, setFilterScope] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [scope, setScope] = useState('report');
  const [version, setVersion] = useState('');
  const [title, setTitle] = useState('');
  const [changes, setChanges] = useState('');
  const [affects, setAffects] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminMethodologyVersions();
      setData(res);
    } catch {
      setError('Не удалось загрузить журнал версий');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (!version.trim() || !changes.trim()) {
      setError('Укажите версию и что изменилось');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await api.adminAddMethodologyVersion({
        scope,
        version: version.trim(),
        title: title.trim() || undefined,
        changes: changes.trim(),
        affects: affects.trim() || undefined,
      });
      setVersion('');
      setTitle('');
      setChanges('');
      setAffects('');
      setFormOpen(false);
      setNotice('Запись добавлена в журнал');
      await load();
    } catch {
      setError('Не удалось сохранить запись');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    setError(null);
    setNotice(null);
    try {
      await api.adminDeleteMethodologyVersion(id);
      setNotice('Запись удалена');
      await load();
    } catch {
      setError('Не удалось удалить запись');
    }
  };

  const scopeOptions = [
    { label: 'Все разделы', value: 'all' },
    ...(data?.scopes ?? []),
  ];
  const items = (data?.items ?? []).filter(
    (item) => filterScope === 'all' || item.scope === filterScope
  );

  return (
    <>
      {(error || notice) && (
        <div className={error ? 'timeline-error' : 'account-notice'}>
          {error ?? notice}
        </div>
      )}

      <section className="account-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="menu_book" size={20} /> Текущие версии
          </span>
          <Button size="small" text disabled={loading} onClick={() => void load()}>
            <AppIcon name="refresh" size={16} />
            <span>{loading ? 'Обновляем…' : 'Обновить'}</span>
          </Button>
        </div>
        <div className="account-hint">
          Когда меняется методика расчётов или структура PDF-отчёта и дневника,
          поднимите версию в коде и добавьте запись в журнал ниже.
        </div>
        {loading && !data ? (
          <div className="account-hint">
            <LogoSpinner /> Загружаем…
          </div>
        ) : (
          <div className="method-ver-grid">
            {(data?.current ?? []).map((item) => (
              <div className="method-ver-card" key={item.key}>
                <span className="method-ver-label">{item.label}</span>
                <span className="method-ver-badge">{item.version}</span>
                <span className="method-ver-hint">{item.hint}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="account-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="edit_note" size={20} /> Журнал изменений
          </span>
          <Button
            size="small"
            onClick={() => {
              setFormOpen(!formOpen);
              setError(null);
            }}
          >
            <AppIcon name={formOpen ? 'close' : 'add'} size={16} />
            <span>{formOpen ? 'Свернуть' : 'Добавить запись'}</span>
          </Button>
        </div>

        {formOpen && (
          <div className="method-ver-form">
            <div className="account-subtitle">Что изменилось</div>
            <Dropdown
              value={scope}
              options={data?.scopes ?? []}
              onChange={(e) => setScope(e.value)}
              placeholder="Раздел"
              className="w-full"
            />
            <InputText
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="Версия, например 1.1"
              className="w-full"
            />
            <InputText
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Заголовок (необязательно)"
              className="w-full"
            />
            <InputTextarea
              value={changes}
              onChange={(e) => setChanges(e.target.value)}
              placeholder="Что изменилось"
              rows={3}
              className="w-full"
              autoResize
            />
            <InputText
              value={affects}
              onChange={(e) => setAffects(e.target.value)}
              placeholder="Что затронуло (необязательно)"
              className="w-full"
            />
            <div className="account-actions">
              <Button disabled={saving} onClick={() => void submit()}>
                <AppIcon name="save" size={16} />
                <span>{saving ? 'Сохраняем…' : 'Сохранить в журнал'}</span>
              </Button>
              <Button
                text
                disabled={saving}
                onClick={() => setFormOpen(false)}
              >
                Отмена
              </Button>
            </div>
          </div>
        )}

        <Dropdown
          value={filterScope}
          options={scopeOptions}
          onChange={(e) => setFilterScope(e.value)}
          aria-label="Фильтр по разделу"
          className="method-ver-filter"
        />

        {items.length === 0 ? (
          <div className="account-hint">
            {loading ? 'Загружаем журнал…' : 'В журнале пока нет записей.'}
          </div>
        ) : (
          <div className="method-log">
            {items.map((item) => (
              <div className="method-log-item" key={item.id}>
                <div className="method-log-head">
                  <span className="method-log-scope">{item.scopeLabel}</span>
                  <span className="method-ver-badge">{item.version}</span>
                  <span className="method-log-date">
                    {fmtDateTime(item.createdAt)}
                  </span>
                  <button
                    type="button"
                    className="method-log-delete"
                    aria-label={`Удалить запись ${item.version}`}
                    title="Удалить запись"
                    onClick={() => void remove(item.id)}
                  >
                    <AppIcon name="delete" size={15} />
                  </button>
                </div>
                <b className="method-log-title">{item.title}</b>
                <p className="method-log-changes">{item.changes}</p>
                {item.affects && (
                  <span className="method-log-affects">
                    Затронуло: {item.affects}
                  </span>
                )}
                {item.author && (
                  <span className="method-log-author">{item.author}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
