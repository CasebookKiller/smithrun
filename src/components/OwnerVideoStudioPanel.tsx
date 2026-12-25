// src/components/OwnerVideoStudioPanel.tsx
//
// «Студия роликов» в ЛК владельца: шаблоны с автозаполнением из данных
// аккаунта, музыка из нашей библиотеки, озвучка Русланом с правкой текста
// и очередь динамической сборки видео. Сцена, шрифты, музыка и шаблоны те же,
// что в локальной студии, поэтому ролики совпадают.

import { useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Checkbox } from 'primereact/checkbox';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import {
  api,
  type OwnerStudioMusic,
  type OwnerStudioTemplate,
  type OwnerStudioVoiceItem,
} from '../api';
import AppIcon from './AppIcon';

const THEME_LABELS: Record<string, string> = {
  dark: 'тёмная',
  light: 'светлая',
  tiktok: 'TikTok',
};

const STATUS_LABELS: Record<string, string> = {
  queued: 'В очереди',
  rendering: 'Рендерится',
  done: 'Готово',
  failed: 'Ошибка',
};

const RUN_MODES: Array<{ value: string; label: string }> = [
  { value: 'last-run', label: 'Последняя пробежка (из моих данных)' },
  { value: 'plan-next', label: 'Ближайшая плановая тренировка (из плана)' },
  { value: 'plan-long', label: 'Самая длинная тренировка в плане' },
];

function substituteTemplate(text: string, values: Record<string, string>): string {
  return String(text || '')
    .replace(/\{([a-zA-Z0-9_]+)\}/g, (_m, key: string) => {
      const val = values[key];
      return val === undefined || val === null ? '' : String(val);
    })
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}

function fmtBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1).replace('.', ',')} ГБ`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} МБ`;
  }
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${Math.max(0, Math.round(bytes))} Б`;
}

function fmtDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function OwnerVideoStudioPanel({
  onOpenVideos,
}: {
  onOpenVideos?: () => void;
}) {
  const [templates, setTemplates] = useState<OwnerStudioTemplate[]>([]);
  const [music, setMusic] = useState<OwnerStudioMusic[]>([]);
  const [defaults, setDefaults] = useState<{
    musicGain: number;
    lengthScale: number;
    deep: boolean;
  }>({ musicGain: 0.36, lengthScale: 1.02, deep: true });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeId, setActiveId] = useState<string>('');
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [voicesCount, setVoicesCount] = useState(0);
  const [voicesBytes, setVoicesBytes] = useState(0);
  const [voicesActive, setVoicesActive] = useState(0);
  const [voicesBusy, setVoicesBusy] = useState(false);
  const [voicesStatus, setVoicesStatus] = useState('');
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [cleanupBusy, setCleanupBusy] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [textTemplate, setTextTemplate] = useState('');
  const [finalText, setFinalText] = useState('');
  const [runMode, setRunMode] = useState('last-run');
  const [musicSlug, setMusicSlug] = useState('none');
  const [musicGain, setMusicGain] = useState(0.36);
  const [lengthScale, setLengthScale] = useState(1.02);
  const [deep, setDeep] = useState(true);
  const [withVoice, setWithVoice] = useState(true);

  const [autofillBusy, setAutofillBusy] = useState(false);
  const [autofillStatus, setAutofillStatus] = useState('');
  const [dataMeta, setDataMeta] = useState('');

  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const [voiceAudio, setVoiceAudio] = useState<Record<string, OwnerStudioVoiceItem>>({});

  const [themes, setThemes] = useState<string[]>(['dark', 'light', 'tiktok']);
  const [videoTitle, setVideoTitle] = useState('');
  const [titleTouched, setTitleTouched] = useState(false);
  const [outputName, setOutputName] = useState('');
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoStatus, setVideoStatus] = useState('');

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === activeId) ?? null,
    [templates, activeId]
  );

  async function loadVoices() {
    try {
      const res = await api.adminOwnerStudioVoices();
      setVoicesCount(res.items.length);
      setVoicesBytes(res.totalBytes);
      setVoicesActive(res.items.filter((item) => item.active).length);
    } catch {
      /* список озвучек не критичен для студии */
    }
  }

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await api.adminOwnerStudioOptions();
        if (!alive) return;
        setTemplates(res.templates);
        setMusic(res.music);
        setDefaults({
          musicGain: res.defaults.musicGain,
          lengthScale: res.defaults.lengthScale,
          deep: res.defaults.deep,
        });
        if (res.templates.length) {
          const first = res.templates[0];
          setActiveId(first.id);
          applyTemplate(first, res.music, res.defaults);
        }
      } catch (err) {
        if (alive) {
          setLoadError(
            err instanceof Error ? err.message : 'Не удалось загрузить студию.'
          );
        }
      } finally {
        if (alive) setLoading(false);
      }
    };
    void load();
    void loadVoices();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyTemplate(
    tpl: OwnerStudioTemplate,
    musicList: OwnerStudioMusic[],
    defs: { musicGain: number; lengthScale: number; deep: boolean }
  ) {
    const nextValues: Record<string, string> = {};
    for (const field of tpl.fields ?? []) {
      nextValues[field.key] = field.default ?? '';
    }
    setValues(nextValues);
    const tplText = tpl.text ?? '';
    setTextTemplate(tplText);
    setFinalText(substituteTemplate(tplText, nextValues));
    const wantedMusic = tpl.music ?? 'none';
    setMusicSlug(
      wantedMusic === 'none' || musicList.some((m) => m.slug === wantedMusic)
        ? wantedMusic
        : 'none'
    );
    setMusicGain(tpl.musicGain ?? defs.musicGain);
    setLengthScale(tpl.voice?.lengthScale ?? defs.lengthScale);
    setDeep(tpl.voice?.deep !== false);
    setRunMode(tpl.kind === 'run' ? 'plan-next' : 'last-run');
    setAutofillStatus('');
    setVoiceStatus('');
    setVideoStatus('');
    setOutputName('');
    setVideoTitle(nextValues.run_name || nextValues.title || tpl.title || '');
    setTitleTouched(false);
    const metaParts = [];
    if (tpl.kind) metaParts.push(`тип: ${tpl.kind}`);
    if (tpl.autoFill === 'site-stats') metaParts.push('данные: контент сайта');
    else metaParts.push('данные: демо-примеры до автозаполнения');
    setDataMeta(metaParts.join(' · '));
  }

  const selectTemplate = (tpl: OwnerStudioTemplate) => {
    setActiveId(tpl.id);
    applyTemplate(tpl, music, defaults);
    if (tpl.autoFill === 'site-stats' || tpl.kind === 'content') {
      void autofillSiteStats(tpl);
    }
  };

  const updateField = (key: string, value: string) => {
    const next = { ...values, [key]: value };
    setValues(next);
    setFinalText(substituteTemplate(textTemplate, next));
    if ((key === 'run_name' || key === 'title') && !titleTouched) {
      setVideoTitle(value.trim() || activeTemplate?.title || '');
    }
    if (key === 'title' && activeTemplate?.layout === 'wide') {
      setVideoTitle(value.trim());
    }
  };

  const rebuildText = () => {
    setFinalText(substituteTemplate(textTemplate, values));
  };

  const autofillSiteStats = async (tplArg?: OwnerStudioTemplate) => {
    const tpl = tplArg ?? activeTemplate;
    if (!tpl) return;
    setAutofillBusy(true);
    setAutofillStatus('Обновляем данные сайта…');
    try {
      const res = await api.adminOwnerStudioAutofill({ templateId: tpl.id });
      const next: Record<string, string> = {};
      for (const field of tpl.fields ?? []) next[field.key] = field.default ?? '';
      let count = 0;
      for (const [key, value] of Object.entries(res.fields ?? {})) {
        if ((tpl.fields ?? []).some((f) => f.key === key)) {
          next[key] = String(value ?? '');
          count += 1;
        }
      }
      setValues(next);
      setFinalText(substituteTemplate(tpl.text ?? '', next));
      if (next.run_name && !titleTouched) setVideoTitle(next.run_name);
      setDataMeta(`контент сайта · обновлено ${fmtDate(res.asOf)}`);
      setAutofillStatus(`Данные сайта обновлены · полей: ${count}`);
    } catch (err) {
      setAutofillStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setAutofillBusy(false);
    }
  };

  const autofill = async () => {
    if (!activeTemplate) return;
    if (
      activeTemplate.kind === 'content' ||
      activeTemplate.autoFill === 'site-stats'
    ) {
      await autofillSiteStats();
      return;
    }
    setAutofillBusy(true);
    setAutofillStatus('Запрашиваем мои данные…');
    try {
      const res = await api.adminOwnerStudioAutofill({
        templateId: activeTemplate.id,
        mode: activeTemplate.kind === 'run' ? runMode : 'last-run',
      });
      const next = { ...values };
      let count = 0;
      for (const [key, value] of Object.entries(res.fields ?? {})) {
        if ((activeTemplate.fields ?? []).some((f) => f.key === key)) {
          next[key] = String(value ?? '');
          count += 1;
        }
      }
      setValues(next);
      setFinalText(substituteTemplate(textTemplate, next));
      if (next.run_name && !titleTouched) setVideoTitle(next.run_name);
      setDataMeta(
        `${activeTemplate.kind || 'шаблон'} · данные: мои данные СмитРан${
          res.summary ? ' · ' + res.summary : ''
        }`
      );
      setAutofillStatus(
        `Данные получены${res.summary ? ' · ' + res.summary : ''} · обновлено полей: ${count}`
      );
    } catch (err) {
      setAutofillStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setAutofillBusy(false);
    }
  };

  const generateVoice = async () => {
    if (!activeTemplate) return;
    const text = finalText.trim();
    if (!text) {
      setVoiceStatus('Пустой итоговый текст');
      return;
    }
    setVoiceBusy(true);
    setVoiceStatus('Рендерим озвучку… это может занять 10–30 секунд');
    try {
      const res = await api.adminOwnerStudioVoice({
        templateId: activeTemplate.id,
        text,
        music: musicSlug,
        deep,
        lengthScale,
        musicGain,
      });
      const item = res.item;
      setVoiceAudio((prev) => ({ ...prev, [activeTemplate.id]: item }));
      setVoiceStatus(
        `Готово · ${Number(item.duration || 0).toFixed(2)} с · ${item.file}`
      );
      setVoicesStatus('');
      void loadVoices();
    } catch (err) {
      setVoiceStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setVoiceBusy(false);
    }
  };

  const cleanupVoices = async () => {
    setCleanupBusy(true);
    setVoicesBusy(true);
    try {
      const res = await api.adminOwnerStudioCleanupVoices();
      setVoicesStatus(
        `Удалено файлов: ${res.deleted}${
          res.kept ? ` · оставлено в очереди: ${res.kept}` : ''
        } · освобождено ${fmtBytes(res.freedBytes)}`
      );
      setVoiceAudio({});
      setCleanupOpen(false);
      await loadVoices();
    } catch (err) {
      setVoicesStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setCleanupBusy(false);
      setVoicesBusy(false);
    }
  };

  const toggleTheme = (theme: string) => {
    setThemes((prev) =>
      prev.includes(theme)
        ? prev.length > 1
          ? prev.filter((t) => t !== theme)
          : prev
        : [...prev, theme]
    );
  };

  const buildVideo = async () => {
    if (!activeTemplate) return;
    const audioItem = voiceAudio[activeTemplate.id];
    if (withVoice && !audioItem) {
      setVideoStatus('Сначала сгенерируйте озвучку');
      return;
    }
    setVideoBusy(true);
    setVideoStatus('Ставим ролик в очередь…');
    try {
      const res = await api.adminOwnerStudioBuildVideo({
        templateId: activeTemplate.id,
        audioFile: withVoice && audioItem ? audioItem.file : '',
        withVoice,
        music: musicSlug,
        musicGain,
        fields: values,
        finalText: finalText.trim(),
        title: videoTitle.trim(),
        themes,
        outputName: outputName.trim(),
      });
      setVideoStatus(
        `Задача поставлена в очередь (${res.item.themes
          .map((t) => THEME_LABELS[t] ?? t)
          .join(', ')}). Рендер начнётся автоматически — готовые видео во вкладке «Видео».`
      );
    } catch (err) {
      setVideoStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setVideoBusy(false);
    }
  };

  if (loading) {
    return (
      <section className="account-card">
        <div className="account-hint">Загружаем студию роликов…</div>
      </section>
    );
  }
  if (loadError) {
    return (
      <section className="account-card">
        <div className="timeline-error">{loadError}</div>
      </section>
    );
  }

  const currentAudio = activeTemplate ? voiceAudio[activeTemplate.id] : null;
  const musicOptions = [
    { label: 'Без музыки', value: 'none' },
    ...music.map((track) => ({
      label: `${track.title}${track.bpm ? ` · ${track.bpm} BPM` : ''}`,
      value: track.slug,
    })),
  ];
  const groups: Array<{ group: string; items: OwnerStudioTemplate[] }> = [];
  for (const tpl of templates) {
    const group = tpl.group || 'Другие';
    let bucket = groups.find((g) => g.group === group);
    if (!bucket) {
      bucket = { group, items: [] };
      groups.push(bucket);
    }
    bucket.items.push(tpl);
  }

  return (
    <div className="owner-video-studio">
      <section className="account-card">
        <div className="account-card-head">
          <div>
            <b>
              <AppIcon name="mic" size={18} /> Студия роликов
            </b>
            <div className="account-hint">
              Динамическая сборка на сайте: шаблон → мои данные → правка
              текста → озвучка Русланом → ролик в очередь. Сцена, шрифты,
              музыка и тексты те же, что в локальной студии, поэтому ролики
              совпадают.
            </div>
          </div>
          {onOpenVideos && (
            <Button
              size="small"
              text
              icon="pi pi-video"
              label="Все видео"
              onClick={onOpenVideos}
            />
          )}
        </div>

        <div className="owner-studio-picker">
          <div style={{ minWidth: 0 }}>
            <div className="account-subtitle" style={{ marginTop: 0 }}>
              Шаблон ролика
            </div>
            <div className="owner-studio-picker-title">
              {activeTemplate?.title ?? '—'}
            </div>
            <div className="account-hint">
              {activeTemplate?.description ?? 'Выберите шаблон ролика'}
            </div>
          </div>
          <Button
            size="small"
            outlined
            icon="pi pi-list"
            label="Выбрать шаблон"
            onClick={() => setTemplateDialogOpen(true)}
          />
        </div>

        {activeTemplate && (
            <div style={{ marginTop: 12, minWidth: 0 }}>
              <div className="account-hint" style={{ marginBottom: 6 }}>
                {dataMeta}
              </div>

              <div
                className="account-hint"
                style={{
                  color: 'var(--gold-soft, #f1c675)',
                  marginBottom: 10,
                }}
              >
                Поля ниже — <b>демо-примеры из шаблона</b>. Нажмите
                «Подтянуть мои данные», чтобы подставить реальные цифры
                аккаунта.
              </div>

              {activeTemplate.kind === 'run' && (
                <label className="pub-field" style={{ marginBottom: 10 }}>
                  <span>Источник данных для шаблона пробежки</span>
                  <Dropdown
                    value={runMode}
                    options={RUN_MODES}
                    onChange={(e) =>
                      setRunMode(String(e.value ?? 'last-run'))
                    }
                    aria-label="Источник данных для шаблона пробежки"
                  />
                </label>
              )}

              <div style={{ marginBottom: 10 }}>
                <Button
                  size="small"
                  icon="pi pi-download"
                  label={
                    activeTemplate.autoFill === 'site-stats' ||
                    activeTemplate.kind === 'content'
                      ? 'Обновить данные сайта'
                      : 'Подтянуть мои данные'
                  }
                  loading={autofillBusy}
                  onClick={() => void autofill()}
                />
                {autofillStatus && (
                  <div className="account-hint" style={{ marginTop: 6 }}>
                    {autofillStatus}
                  </div>
                )}
              </div>

              <div className="account-subtitle" style={{ marginTop: 4 }}>
                Параметры
              </div>
              <div className="owner-studio-grid">
                {(activeTemplate.fields ?? []).map((field) => (
                  <label
                    key={field.key}
                    className="pub-field"
                    style={
                      field.multiline
                        ? { gridColumn: '1 / -1' }
                        : undefined
                    }
                  >
                    <span>{field.label ?? field.key}</span>
                    {field.multiline ? (
                      <InputTextarea
                        value={values[field.key] ?? ''}
                        rows={3}
                        onChange={(e) =>
                          updateField(field.key, e.target.value)
                        }
                        aria-label={field.label ?? field.key}
                      />
                    ) : (
                      <InputText
                        value={values[field.key] ?? ''}
                        onChange={(e) =>
                          updateField(field.key, e.target.value)
                        }
                        aria-label={field.label ?? field.key}
                      />
                    )}
                  </label>
                ))}
              </div>

              <label className="pub-field" style={{ marginTop: 10 }}>
                <span>
                  Шаблон текста (плейсхолдеры в {'{фигурных скобках}'})
                </span>
                <InputTextarea
                  value={textTemplate}
                  onChange={(e) => setTextTemplate(e.target.value)}
                  rows={4}
                  spellCheck={false}
                  aria-label="Шаблон текста"
                />
              </label>
              <div style={{ margin: '4px 0' }}>
                <Button
                  size="small"
                  text
                  icon="pi pi-file-edit"
                  label="Собрать текст из шаблона"
                  onClick={rebuildText}
                />
              </div>

              <label className="pub-field">
                <span>
                  Итоговый текст озвучки (можно править перед генерацией)
                </span>
                <InputTextarea
                  value={finalText}
                  onChange={(e) => setFinalText(e.target.value)}
                  rows={6}
                  spellCheck={false}
                  aria-label="Итоговый текст озвучки"
                />
              </label>

              <div className="owner-studio-row3">
                <label className="pub-field">
                  <span>Музыка из библиотеки</span>
                  <Dropdown
                    value={musicSlug}
                    options={musicOptions}
                    onChange={(e) =>
                      setMusicSlug(String(e.value ?? 'none'))
                    }
                    aria-label="Музыка из библиотеки"
                  />
                </label>
                <label className="pub-field">
                  <span>Громкость музыки</span>
                  <InputNumber
                    value={musicGain}
                    onValueChange={(e) =>
                      setMusicGain(Number(e.value ?? defaults.musicGain))
                    }
                    min={0.1}
                    max={0.8}
                    step={0.01}
                    minFractionDigits={2}
                    maxFractionDigits={2}
                    locale="ru-RU"
                    inputId="ownerStudioMusicGain"
                    aria-label="Громкость музыки"
                  />
                </label>
                <label className="pub-field">
                  <span>Темп речи</span>
                  <InputNumber
                    value={lengthScale}
                    onValueChange={(e) =>
                      setLengthScale(Number(e.value ?? defaults.lengthScale))
                    }
                    min={0.85}
                    max={1.3}
                    step={0.01}
                    minFractionDigits={2}
                    maxFractionDigits={2}
                    locale="ru-RU"
                    inputId="ownerStudioLengthScale"
                    aria-label="Темп речи"
                  />
                </label>
              </div>

              <label className="owner-studio-check">
                <Checkbox
                  checked={deep}
                  onChange={(e) => setDeep(Boolean(e.checked))}
                  inputId="ownerStudioDeep"
                />
                <span>deep-режим Руслана</span>
              </label>
              <label className="owner-studio-check">
                <Checkbox
                  checked={withVoice}
                  onChange={(e) => setWithVoice(Boolean(e.checked))}
                  inputId="ownerStudioWithVoice"
                />
                <span>
                  Добавлять озвучку в видео (если выключить — только
                  выбранная музыка или без звука)
                </span>
              </label>

              <div style={{ marginTop: 12 }}>
                <Button
                  size="small"
                  icon="pi pi-microphone"
                  label="Сгенерировать озвучку"
                  loading={voiceBusy}
                  disabled={voiceBusy || !withVoice}
                  onClick={() => void generateVoice()}
                />
                {voiceStatus && (
                  <div className="account-hint" style={{ marginTop: 6 }}>
                    {voiceStatus}
                  </div>
                )}
              </div>

              {withVoice && currentAudio && (
                <audio
                  key={`${currentAudio.id}`}
                  controls
                  preload="metadata"
                  src={currentAudio.url}
                  style={{ width: '100%', marginTop: 10 }}
                />
              )}

              <div className="account-subtitle" style={{ marginTop: 10 }}>
                Сборка видео
              </div>
              <div className="account-hint" style={{ marginBottom: 4 }}>
                <b>Динамическая сцена</b> берёт цифры и текст из полей выше —
                они совпадают с озвучкой. Если текста больше, чем ролика,
                длительность подстраивается под речь.
              </div>
              <label className="pub-field" style={{ marginBottom: 6 }}>
                <span>Заголовок на видео (можно изменить)</span>
                <InputText
                  value={videoTitle}
                  placeholder="например, 1118-ый забег"
                  onChange={(e) => {
                    setTitleTouched(true);
                    setVideoTitle(e.target.value);
                  }}
                  aria-label="Заголовок на видео"
                />
                <small className="account-hint">
                  По умолчанию подставляется название пробежки от
                  провайдера, а если его нет — название шаблона.
                </small>
              </label>
              <div className="owner-studio-row3">
                <div className="pub-field">
                  <span>Темы ролика</span>
                  <div className="prep-chips">
                    {(['dark', 'light', 'tiktok'] as const).map((theme) => (
                      <button
                        key={theme}
                        type="button"
                        className={`prep-chip${
                          themes.includes(theme) ? ' is-active' : ''
                        }`}
                        onClick={() => toggleTheme(theme)}
                      >
                        {THEME_LABELS[theme]}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="pub-field">
                  <span>Имя файла (необязательно)</span>
                  <InputText
                    value={outputName}
                    onChange={(e) => setOutputName(e.target.value)}
                    placeholder="например, week-2026-12-21"
                    aria-label="Имя файла"
                  />
                </label>
              </div>
              <div style={{ marginTop: 12 }}>
                <Button
                  size="small"
                  icon="pi pi-video"
                  label={withVoice ? 'Собрать видео с озвучкой' : 'Собрать видео'}
                  loading={videoBusy}
                  disabled={videoBusy || (withVoice && !currentAudio)}
                  onClick={() => void buildVideo()}
                />
                {onOpenVideos && (
                  <Button
                    size="small"
                    text
                    icon="pi pi-video"
                    label="Открыть вкладку «Видео»"
                    onClick={onOpenVideos}
                  />
                )}
                {videoStatus && (
                  <div className="account-hint" style={{ marginTop: 6 }}>
                    {videoStatus}
                  </div>
                )}
              </div>
            </div>
          )}
      </section>

      <section className="account-card" style={{ marginTop: 16 }}>
        <div className="account-card-head">
          <div>
            <b>
              <AppIcon name="graphic_eq" size={18} /> Озвучки на сервере
            </b>
            <div className="account-hint">
              {voicesCount > 0
                ? `${voicesCount} файлов · ${fmtBytes(voicesBytes)}${
                    voicesActive
                      ? ` · в очереди/рендере: ${voicesActive}`
                      : ''
                  }`
                : 'Файлов озвучек нет'}
            </div>
          </div>
          <Button
            size="small"
            outlined
            icon="pi pi-trash"
            label="Очистить озвучки"
            disabled={voicesBusy || cleanupBusy || voicesCount === 0}
            loading={cleanupBusy}
            onClick={() => setCleanupOpen(true)}
          />
        </div>
        <div className="account-hint">
          Озвучки хранятся отдельно от видео. Очистка удаляет все файлы
          озвучек, кроме тех, что используются задачами в очереди или в
          рендере; готовые видео остаются на месте.
        </div>
        {voicesStatus && (
          <div className="account-hint">{voicesStatus}</div>
        )}
      </section>

      <Dialog
        header="Очистить озвучки?"
        visible={cleanupOpen}
        onHide={() => setCleanupOpen(false)}
        modal
        dismissableMask
        style={{ width: '440px', maxWidth: '94vw' }}
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button
              size="small"
              text
              label="Отмена"
              disabled={cleanupBusy}
              onClick={() => setCleanupOpen(false)}
            />
            <Button
              size="small"
              severity="danger"
              icon="pi pi-trash"
              label="Очистить"
              loading={cleanupBusy}
              onClick={() => void cleanupVoices()}
            />
          </div>
        }
      >
        <div className="account-hint">
          Будет удалено файлов: {Math.max(0, voicesCount - voicesActive)}
          {voicesActive > 0
            ? ` (файлы для задач в очереди/рендере — ${voicesActive} — останутся)`
            : ''}
          . Готовые видео не пострадают — звук уже встроен в MP4.
        </div>
      </Dialog>

      <Dialog
        header="Шаблон ролика"
        visible={templateDialogOpen}
        onHide={() => setTemplateDialogOpen(false)}
        modal
        dismissableMask
        style={{ width: '560px', maxWidth: '94vw' }}
        contentStyle={{ maxHeight: '70vh', overflowY: 'auto' }}
      >
        <div className="owner-studio-templates">
          {groups.map((g) => (
            <div key={g.group}>
              <div className="owner-studio-group">{g.group}</div>
              {g.items.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  aria-pressed={tpl.id === activeId}
                  className={`owner-studio-template${
                    tpl.id === activeId ? ' is-active' : ''
                  }`}
                  onClick={() => {
                    selectTemplate(tpl);
                    setTemplateDialogOpen(false);
                  }}
                >
                  <b>{tpl.title ?? tpl.id}</b>
                  <span className="account-hint">
                    {tpl.description ?? ''}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </Dialog>
    </div>
  );
}
