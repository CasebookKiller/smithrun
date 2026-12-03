// src/components/EntryEditor.tsx

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import {
  ApiError,
  api,
  type Entry,
  type EntryInput,
  type EntryStep,
} from '../api';
import AppIcon from './AppIcon';

interface Props {
  visible: boolean;
  editing: Entry | null;
  onHide: () => void;
  onSaved: (entry: Entry) => void;
}

const KINDS = [
  { label: 'Заметка', value: 'note' },
  { label: 'Идея', value: 'idea' },
  { label: 'Динамика', value: 'progress' },
  { label: 'Здоровье', value: 'health' },
  { label: 'Задача', value: 'task' },
  { label: 'Питание', value: 'nutrition' },
];

const SUGGESTED_TAGS = [
  'сон',
  'восстановление',
  'мотивация',
  'погода',
  'трасса',
];

const SCALE = [
  { label: '—', value: null as number | null },
  { label: '1', value: 1 },
  { label: '2', value: 2 },
  { label: '3', value: 3 },
  { label: '4', value: 4 },
  { label: '5', value: 5 },
];

function readProgress(entry: Entry | null): number {
  const value = Number(entry?.metrics?.progress);
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function readDone(entry: Entry | null): boolean {
  return entry?.metrics?.done === true;
}

function readSteps(entry: Entry | null): EntryStep[] {
  const raw = entry?.metrics?.steps;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (step): step is EntryStep =>
        Boolean(step) &&
        typeof step === 'object' &&
        typeof (step as EntryStep).title === 'string'
    )
    .map((step) => ({
      id: String(step.id ?? ''),
      title: step.title,
      done: step.done === true,
    }));
}

function newStepId(): string {
  return Math.random().toString(36).slice(2, 10);
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function EntryEditor({
  visible,
  editing,
  onHide,
  onSaved,
}: Props) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [kind, setKind] = useState('note');
  const [mood, setMood] = useState<number | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);
  const [tags, setTags] = useState('');
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const [steps, setSteps] = useState<EntryStep[]>([]);
  const [stepDraft, setStepDraft] = useState('');
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState('');

  const tagList = tags
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const toggleTag = (tag: string) => {
    const exists = tagList.some(
      (item) => item.toLowerCase() === tag.toLowerCase()
    );
    const next = exists
      ? tagList.filter((item) => item.toLowerCase() !== tag.toLowerCase())
      : [...tagList, tag];
    setTags(next.join(', '));
  };
  const [occurredAt, setOccurredAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (editing) {
      setTitle(editing.title ?? '');
      setBody(editing.body ?? '');
      setKind(editing.kind);
      setMood(editing.mood);
      setEnergy(editing.energy);
      setTags(editing.tags.map((t) => t.name).join(', '));
      setProgress(readProgress(editing));
      setDone(readDone(editing));
      setSteps(readSteps(editing));
      setStepDraft('');
      setValue(
        editing.metrics?.value == null ? '' : String(editing.metrics.value)
      );
      setUnit(
        typeof editing.metrics?.unit === 'string' ? editing.metrics.unit : ''
      );
      setOccurredAt(toLocalInput(editing.occurredAt));
    } else {
      setTitle('');
      setBody('');
      setKind('note');
      setMood(null);
      setEnergy(null);
      setTags('');
      setProgress(0);
      setDone(false);
      setSteps([]);
      setStepDraft('');
      setValue('');
      setUnit('');
      setOccurredAt(toLocalInput(new Date().toISOString()));
    }
  }, [visible, editing]);

  const addStep = () => {
    const title = stepDraft.trim();
    if (!title) return;
    setSteps((prev) => [...prev, { id: newStepId(), title, done: false }]);
    setStepDraft('');
  };

  const toggleStep = (index: number) => {
    setSteps((prev) =>
      prev.map((step, i) =>
        i === index ? { ...step, done: !step.done } : step
      )
    );
  };

  const removeStep = (index: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  };

  const save = async () => {
    if (!title.trim() && !body.trim()) {
      setError('Нужен заголовок или текст');
      return;
    }
    if (kind === 'progress') {
      if (!title.trim()) {
        setError('Название нужно для динамики, например «Вес»');
        return;
      }
      if (!Number.isFinite(Number(value.replace(',', '.')))) {
        setError('Для динамики нужно числовое значение');
        return;
      }
    }
    setBusy(true);
    setError(null);

    const tagList = tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const metrics: Record<string, unknown> = {
      ...(editing?.metrics ?? {}),
    };
    if (kind === 'idea') {
      metrics.progress = progress;
    } else {
      delete metrics.progress;
    }
    if (kind === 'task') {
      metrics.done = done;
      if (done) metrics.doneAt = new Date().toISOString();
      else delete metrics.doneAt;
      metrics.steps = steps;
    } else {
      delete metrics.done;
      delete metrics.doneAt;
      delete metrics.steps;
    }
    if (kind === 'progress') {
      metrics.value = Number(value.replace(',', '.'));
      if (unit.trim()) metrics.unit = unit.trim();
      else delete metrics.unit;
    } else {
      delete metrics.value;
      delete metrics.unit;
    }

    const payload: EntryInput = {
      title: title.trim() || null,
      body,
      kind,
      mood,
      energy,
      tags: tagList,
      metrics,
      occurredAt: occurredAt
        ? new Date(occurredAt).toISOString()
        : new Date().toISOString(),
    };

    try {
      const res = editing
        ? await api.updateEntry(editing.id, editing.rev, payload)
        : await api.createEntry(payload);
      if (res.item) onSaved(res.item);
      onHide();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError('Запись изменилась в другом месте. Закрой и открой заново.');
      } else {
        setError('Не удалось сохранить. Попробуй ещё раз.');
      }
    } finally {
      setBusy(false);
    }
  };

  const showWellbeing =
    editing != null &&
    (editing.kind === 'training' || editing.kind === 'race');

  return (
    <Dialog
      visible={visible}
      onHide={onHide}
      className="entry-dialog"
      header={
        <span className="dialog-title">
          <AppIcon name="edit_note" size={20} />
          {editing ? 'Правка записи' : 'Новая запись'}
        </span>
      }
      style={{ width: '640px', maxWidth: '96vw' }}
      modal
    >
      <div className="editor-form">
        <InputText
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Заголовок (необязательно)"
          className="w-full"
        />
        <div className="editor-kinds">
          {KINDS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`prep-chip${kind === option.value ? ' is-active' : ''}`}
              onClick={() => setKind(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <InputTextarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Что происходит?"
          rows={6}
          autoResize
          className="w-full"
        />
        {showWellbeing && (
          <div className="editor-row flex flex-wrap gap-2">
            <Dropdown
              value={mood}
              options={SCALE}
              onChange={(e) => setMood(e.value)}
              placeholder="Настроение"
              className="editor-scale"
            />
            <Dropdown
              value={energy}
              options={SCALE}
              onChange={(e) => setEnergy(e.value)}
              placeholder="Энергия"
              className="editor-scale"
            />
          </div>
        )}
        {showWellbeing && (
          <div className="editor-hint">
            Самочувствие после этой тренировки/забега: настроение — эмоции,
            энергия — запас сил (1–5). Идёт в анализ ИИ.
          </div>
        )}
        {kind === 'idea' && (
          <div className="entry-progress-field">
            <span className="editor-tags-label">Процент выполнения</span>
            <div className="entry-progress-row">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="entry-progress-range"
              />
              <span className="entry-progress-text">{progress}%</span>
            </div>
            <div className="editor-hint">
              Сколько уже сделано по идее — видно в списке и доступно агенту
              через бэклог.
            </div>
          </div>
        )}

        {kind === 'progress' && (
          <div className="entry-progress-value-field">
            <span className="editor-tags-label">Значение</span>
            <div className="entry-value-row">
              <InputText
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="72.4"
                inputMode="decimal"
                className="entry-value-input"
              />
              <InputText
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="кг"
                className="entry-unit-input"
              />
            </div>
            <div className="editor-hint">
              Что измеряем — в заголовке: «Вес», «Пульс покоя», «Объём за
              неделю». Значения одного названия складываются в график.
            </div>
          </div>
        )}

        {kind === 'task' && (
          <div className="entry-task-field">
            <span className="editor-tags-label">Выполнение</span>
            <button
              type="button"
              className={`task-done-pill${done ? ' is-done' : ''}`}
              onClick={() => setDone((prev) => !prev)}
            >
              <AppIcon name="check_circle" size={18} />
              {done ? 'Выполнено' : 'Отметить выполненной'}
            </button>
          </div>
        )}

        {kind === 'task' && (
          <div className="entry-steps-field">
            <span className="editor-tags-label">Шаги выполнения</span>
            {steps.length > 0 && (
              <ul className="entry-steps-editor">
                {steps.map((step, index) => (
                  <li key={step.id}>
                    <button
                      type="button"
                      className={`step-check${step.done ? ' is-done' : ''}`}
                      aria-label={
                        step.done
                          ? 'Снять отметку шага'
                          : 'Отметить шаг выполненным'
                      }
                      onClick={() => toggleStep(index)}
                    >
                      <AppIcon
                        name={
                          step.done ? 'check_circle' : 'radio_button_unchecked'
                        }
                        size={18}
                      />
                    </button>
                    <span className={step.done ? 'is-done' : ''}>
                      {step.title}
                    </span>
                    <button
                      type="button"
                      className="step-remove"
                      aria-label="Удалить шаг"
                      onClick={() => removeStep(index)}
                    >
                      <AppIcon name="close" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="entry-step-add">
              <InputText
                value={stepDraft}
                onChange={(e) => setStepDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addStep();
                  }
                }}
                placeholder="Новый шаг"
                className="w-full"
              />
              <Button size="small" text onClick={addStep}>
                <AppIcon name="add" size={16} />
                <span>Шаг</span>
              </Button>
            </div>
            <div className="editor-hint">
              Разбей большую задачу на шаги — отмечай их по мере готовности.
            </div>
          </div>
        )}

        <div className="editor-tags">
          <span className="editor-tags-label">Быстрые теги</span>
          <div className="editor-tags-chips">
            {SUGGESTED_TAGS.map((tag) => {
              const active = tagList.some(
                (item) => item.toLowerCase() === tag.toLowerCase()
              );
              return (
                <button
                  key={tag}
                  type="button"
                  className={`prep-chip${active ? ' is-active' : ''}`}
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                </button>
              );
            })}
          </div>
          <InputText
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Свои теги на русском через запятую"
            className="w-full"
          />
          <div className="editor-hint">
            Свои теги — по-русски, сохраняются строчными.
          </div>
        </div>
        <input
          type="datetime-local"
          value={occurredAt}
          onChange={(e) => setOccurredAt(e.target.value)}
          className="editor-datetime w-full"
        />

        {error && <div className="editor-error">{error}</div>}

        <div className="editor-actions">
          <Button onClick={() => void save()} disabled={busy}>
            <AppIcon name="check" size={18} />
            <span>{busy ? 'Сохраняем…' : 'Сохранить'}</span>
          </Button>
          <Button
            severity="secondary"
            text
            onClick={onHide}
            disabled={busy}
          >
            Отмена
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
