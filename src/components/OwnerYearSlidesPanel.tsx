// src/components/OwnerYearSlidesPanel.tsx
//
// «Итоги года» из слайдов на сайте (owner): выбор слайдов, правка текстов
// озвучки, синтез по слайдам и постановка единого ролика в очередь студии.

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Checkbox } from 'primereact/checkbox';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import { api, type OwnerStudioMusic, type OwnerYearSlidesPayload } from '../api';
import AppIcon from './AppIcon';

export default function OwnerYearSlidesPanel({
  onOpenVideos,
}: {
  onOpenVideos?: () => void;
}) {
  const [year, setYear] = useState(new Date().getFullYear());
  const [data, setData] = useState<OwnerYearSlidesPayload | null>(null);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [music, setMusic] = useState<OwnerStudioMusic[]>([]);
  const [theme, setTheme] = useState('dark');
  const [musicSlug, setMusicSlug] = useState('finish-story-40s');
  const [musicGain, setMusicGain] = useState(0.24);
  const [lengthScale, setLengthScale] = useState(1.02);
  const [deep, setDeep] = useState(true);
  const [withVoice, setWithVoice] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [voiceStatus, setVoiceStatus] = useState('');
  const [videoStatus, setVideoStatus] = useState('');
  const [voice, setVoice] = useState<OwnerYearSlidesPayload['voice']>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    void api
      .adminOwnerStudioOptions()
      .then((res) => setMusic(res.music))
      .catch(() => undefined);
    void load(year);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function load(y: number) {
    setBusy('load');
    setStatus('Загружаем итоги года…');
    try {
      const res = await api.adminOwnerStudioYearRecap(y);
      setData(res);
      const t: Record<string, string> = {};
      const sel: Record<string, boolean> = {};
      for (const s of res.slides) {
        t[s.key] = s.text;
        sel[s.key] = s.selected !== false;
      }
      setTexts(t);
      setSelected(sel);
      setVoice(res.voice ?? null);
      setDirty(Boolean(res.voiceDirty));
      const opts = res.options || {};
      if (typeof opts.theme === 'string') setTheme(opts.theme);
      if (typeof opts.music === 'string') setMusicSlug(opts.music);
      if (opts.musicGain != null) setMusicGain(Number(opts.musicGain));
      if (opts.lengthScale != null) setLengthScale(Number(opts.lengthScale));
      if (opts.deep != null) setDeep(Boolean(opts.deep));
      if (opts.withVoice != null) setWithVoice(Boolean(opts.withVoice));
      setStatus(`Итоги ${y} загружены · слайдов ${res.slides.length}`);
      setVoiceStatus(res.voice ? 'Озвучка восстановлена' : '');
      setVideoStatus('');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  const selectedKeys = data
    ? data.slides.filter((s) => selected[s.key]).map((s) => s.key)
    : [];

  async function saveDraft(show: boolean) {
    if (!data) return;
    try {
      await api.adminOwnerStudioYearDraft({
        year,
        selected,
        texts,
        options: { theme, music: musicSlug, musicGain, lengthScale, deep, withVoice },
      });
      if (show) setStatus('Тексты сохранены');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : String(err));
    }
  }

  async function generateVoice() {
    if (!data) return;
    const slides = selectedKeys.map((key) => ({
      key,
      text: String(texts[key] || '').trim(),
    }));
    if (!slides.length || slides.some((s) => !s.text)) {
      setVoiceStatus('Выберите слайды и заполните тексты');
      return;
    }
    setBusy('voice');
    setVoiceStatus('Генерируем озвучку по слайдам…');
    try {
      const res = await api.adminOwnerStudioYearVoice({
        year,
        slides,
        deep,
        lengthScale,
      });
      setVoice({
        sessionId: res.sessionId,
        totalDuration: res.totalDuration,
        previewUrl: res.previewUrl,
        slides: res.slides.map((s) => ({
          key: s.key,
          text: texts[s.key] || '',
          slideDuration: s.slideDuration,
        })),
      });
      setDirty(false);
      setVoiceStatus(
        `Озвучка готова: ${res.slides.length} слайдов · ${res.totalDuration.toFixed(1).replace('.', ',')} с`
      );
      await saveDraft(false);
    } catch (err) {
      setVoiceStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  async function buildVideo() {
    if (!data) return;
    if (withVoice && (!voice || dirty)) {
      setVideoStatus('Сначала сгенерируйте озвучку');
      return;
    }
    setBusy('build');
    setVideoStatus('Ставим ролик в очередь…');
    try {
      await api.adminOwnerStudioBuildVideo({
        templateId: 'year-slides',
        audioFile: '',
        withVoice,
        music: musicSlug,
        musicGain,
        fields: {},
        finalText: '',
        themes: [theme],
        year,
        sessionId: withVoice ? voice?.sessionId : '',
        slides: selectedKeys,
      });
      setVideoStatus(
        'Ролик поставлен в очередь — готовое видео появится во вкладке «Видео».'
      );
    } catch (err) {
      setVideoStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  const musicOptions = [
    { label: 'Без музыки', value: 'none' },
    ...music.map((m) => ({
      label: `${m.title}${m.bpm ? ` · ${m.bpm} BPM` : ''}`,
      value: m.slug,
    })),
  ];
  const themeOptions = [
    { label: 'Тёмная', value: 'dark' },
    { label: 'Светлая', value: 'light' },
    { label: 'TikTok', value: 'tiktok' },
  ];

  return (
    <div>
      <section className="account-card">
        <div className="account-card-head">
          <div>
            <b>
              <AppIcon name="auto_awesome" size={18} /> Итоги года из слайдов
            </b>
            <div className="account-hint">
              Выберите слайды, поправьте тексты озвучки и соберите один ролик:
              длительность каждого слайда подстраивается под его озвучку.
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

        <div className="owner-studio-row3" style={{ marginTop: 10 }}>
          <label className="pub-field">
            <span>Год</span>
            <InputNumber
              value={year}
              onValueChange={(e) => setYear(Number(e.value || new Date().getFullYear()))}
              min={2000}
              max={2100}
              useGrouping={false}
              locale="ru-RU"
            />
          </label>
          <div className="pub-field">
            <span>&nbsp;</span>
            <Button
              size="small"
              icon="pi pi-download"
              label="Загрузить итоги"
              loading={busy === 'load'}
              onClick={() => void load(year)}
            />
          </div>
        </div>
        {status && <div className="account-hint">{status}</div>}
      </section>

      {data && (
        <>
          <section className="account-card" style={{ marginTop: 12 }}>
            <div className="account-card-head">
              <b>Слайды и тексты озвучки</b>
              <Button
                size="small"
                text
                icon="pi pi-save"
                label="Сохранить тексты"
                onClick={() => void saveDraft(true)}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 6 }}>
              {data.slides.map((slide) => (
                <div
                  key={slide.key}
                  style={{
                    border: '1px solid rgba(255,255,255,.1)',
                    borderRadius: 12,
                    padding: 10,
                    opacity: selected[slide.key] ? 1 : 0.55,
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Checkbox
                      checked={Boolean(selected[slide.key])}
                      onChange={(e) => {
                        setSelected((prev) => ({ ...prev, [slide.key]: Boolean(e.checked) }));
                        if (voice) setDirty(true);
                      }}
                    />
                    <b>{slide.label}</b>
                    <Button
                      size="small"
                      text
                      label="↺ шаблон"
                      onClick={() => {
                        setTexts((prev) => ({
                          ...prev,
                          [slide.key]: slide.defaultText || slide.text,
                        }));
                        if (voice) setDirty(true);
                      }}
                    />
                  </label>
                  <InputTextarea
                    value={texts[slide.key] ?? ''}
                    rows={2}
                    style={{ width: '100%', marginTop: 6 }}
                    onChange={(e) => {
                      setTexts((prev) => ({ ...prev, [slide.key]: e.target.value }));
                      if (voice) setDirty(true);
                    }}
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="account-card" style={{ marginTop: 12 }}>
            <div className="owner-studio-row3">
              <label className="pub-field">
                <span>Тема</span>
                <Dropdown
                  value={theme}
                  options={themeOptions}
                  onChange={(e) => setTheme(String(e.value || 'dark'))}
                />
              </label>
              <label className="pub-field">
                <span>Музыка</span>
                <Dropdown
                  value={musicSlug}
                  options={musicOptions}
                  onChange={(e) => setMusicSlug(String(e.value || 'none'))}
                />
              </label>
              <label className="pub-field">
                <span>Громкость музыки</span>
                <InputNumber
                  value={musicGain}
                  onValueChange={(e) => setMusicGain(Number(e.value ?? 0.24))}
                  min={0.05}
                  max={0.8}
                  step={0.01}
                  minFractionDigits={2}
                  maxFractionDigits={2}
                  locale="ru-RU"
                />
              </label>
              <label className="pub-field">
                <span>Темп речи</span>
                <InputNumber
                  value={lengthScale}
                  onValueChange={(e) => setLengthScale(Number(e.value ?? 1.02))}
                  min={0.85}
                  max={1.3}
                  step={0.01}
                  minFractionDigits={2}
                  maxFractionDigits={2}
                  locale="ru-RU"
                />
              </label>
            </div>
            <div style={{ marginTop: 8 }}>
              <label className="owner-studio-check">
                <Checkbox
                  checked={withVoice}
                  onChange={(e) => setWithVoice(Boolean(e.checked))}
                />
                <span>Добавлять озвучку в видео</span>
              </label>
              <label className="owner-studio-check" style={{ marginLeft: 14 }}>
                <Checkbox
                  checked={deep}
                  onChange={(e) => setDeep(Boolean(e.checked))}
                />
                <span>deep-режим Руслана</span>
              </label>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              <Button
                size="small"
                icon="pi pi-microphone"
                label="Сгенерировать озвучку"
                loading={busy === 'voice'}
                disabled={!withVoice || busy != null || selectedKeys.length === 0}
                onClick={() => void generateVoice()}
              />
              <Button
                size="small"
                icon="pi pi-video"
                label="Собрать видео"
                loading={busy === 'build'}
                disabled={busy != null || selectedKeys.length === 0 || (withVoice && (!voice || dirty))}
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
            </div>
            {voiceStatus && <div className="account-hint">{voiceStatus}</div>}
            {videoStatus && <div className="account-hint">{videoStatus}</div>}
            {withVoice && voice && (
              <audio
                key={voice.sessionId}
                controls
                src={voice.previewUrl}
                style={{ width: '100%', marginTop: 8 }}
              />
            )}
            {data.videos.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <div className="account-hint">Сохранённые видео:</div>
                {data.videos.slice(0, 5).map((v) => (
                  <div key={v.file} style={{ marginTop: 6 }}>
                    <video
                      src={v.url}
                      controls
                      playsInline
                      preload="none"
                      style={{ width: '100%', maxWidth: 260, borderRadius: 10, background: '#000' }}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
