// src/components/VideoRenderPanel.tsx
//
// Owner-only генератор видео: создаёт задачу в API. По умолчанию её рендерит
// облачный рендер на сервере; для задач со звуком можно выбрать локальный
// render-worker на ноутбуке владельца.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type VideoRenderJob } from '../api';
import AppIcon from './AppIcon';

const THEME_LABELS: Record<string, string> = {
  dark: 'тёмная',
  light: 'светлая',
  tiktok: 'TikTok',
};

const KIND_LABELS: Record<string, string> = {
  year: 'Итоги года',
  half: 'Итоги полугодия',
  quarter: 'Итоги квартала',
  month: 'Итоги месяца',
  week: 'Итоги недели',
  run: 'Пробежка',
};

const RENDERER_LABELS: Record<string, string> = {
  cloud: 'облако',
  local: 'ноутбук',
};

const STATUS_LABELS: Record<string, string> = {
  queued: 'В очереди',
  rendering: 'Рендерится',
  done: 'Готово',
  failed: 'Ошибка',
};

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  return d.toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function VideoRenderPanel() {
  const [jobs, setJobs] = useState<VideoRenderJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [themes, setThemes] = useState<string[]>(['dark', 'light', 'tiktok']);
  const [renderer, setRenderer] = useState<'cloud' | 'local'>('cloud');

  const load = useCallback(async () => {
    try {
      const res = await api.adminVideoJobs();
      setJobs(res.items);
    } catch {
      setError('Не удалось загрузить очередь видео.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const hasActive = useMemo(
    () => jobs.some((job) => job.status === 'queued' || job.status === 'rendering'),
    [jobs]
  );

  useEffect(() => {
    if (!hasActive) return;
    const timer = window.setInterval(() => {
      void load();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [hasActive, load]);

  const toggleTheme = (theme: string) => {
    setThemes((prev) =>
      prev.includes(theme)
        ? prev.length > 1
          ? prev.filter((t) => t !== theme)
          : prev
        : [...prev, theme]
    );
  };

  const createJob = async (
    kind: 'year' | 'half' | 'quarter' | 'week' | 'month' | 'run'
  ) => {
    setBusy(kind);
    setError(null);
    setNotice(null);
    try {
      const year = new Date().getFullYear();
      const res = await api.adminVideoCreate({
        kind,
        renderer,
        themes: themes as Array<'dark' | 'light' | 'tiktok'>,
        ...(kind === 'year' ? { year } : {}),
      });
      setNotice(
        `Задача создана: ${KIND_LABELS[kind]} (${res.item.themes
          .map((t) => THEME_LABELS[t] ?? t)
          .join(', ')}). ${
          (res.item.renderer ?? renderer) === 'local'
            ? 'Локальный worker заберёт её при следующем опросе.'
            : 'Рендер начнётся в облаке на сервере автоматически.'
        }`
      );
      await load();
    } catch (err) {
      const code = (err as { message?: string }).message ?? '';
      setError(
        code === 'bad_kind'
          ? 'Неизвестный тип видео.'
          : 'Не удалось создать задачу рендера.'
      );
    } finally {
      setBusy(null);
    }
  };

  const deleteJob = async (id: string) => {
    setBusy(id);
    setError(null);
    try {
      await api.adminVideoDelete(id);
      await load();
    } catch {
      setError('Не удалось удалить задачу (возможно, она уже рендерится).');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="video-panel">
      {error && <div className="timeline-error">{error}</div>}
      {notice && <div className="account-notice">{notice}</div>}

      <section className="account-card">
        <div className="account-card-head">
          <div>
            <b>
              <AppIcon name="movie" size={18} /> Генератор видео
            </b>
            <div className="account-hint">
              По умолчанию ролик рендерится в облаке на сервере (Chrome +
              ffmpeg) — без запущенного ноутбука. Для задач со звуковым рядом
              выберите ноутбук: тогда нужен запущенный <code>worker.mjs</code>.
            </div>
          </div>
          <Button
            size="small"
            text
            icon="pi pi-refresh"
            label="Обновить"
            onClick={() => void load()}
          />
        </div>

        <div style={{ marginTop: 14 }}>
          <div className="account-hint" style={{ marginBottom: 8 }}>
            Версии ролика:
          </div>
          <div className="prep-chips">
            {(['dark', 'light', 'tiktok'] as const).map((theme) => (
              <button
                key={theme}
                type="button"
                className={`prep-chip${themes.includes(theme) ? ' is-active' : ''}`}
                onClick={() => toggleTheme(theme)}
              >
                {THEME_LABELS[theme]}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <div className="account-hint" style={{ marginBottom: 8 }}>
            Где рендерить:
          </div>
          <div className="prep-chips">
            {(
              [
                ['cloud', 'Облако (сайт)'],
                ['local', 'Ноутбук (со звуком)'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`prep-chip${renderer === value ? ' is-active' : ''}`}
                onClick={() => setRenderer(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
          <Button
            size="small"
            icon="pi pi-calendar"
            label="Итоги года"
            loading={busy === 'year'}
            disabled={busy != null}
            onClick={() => void createJob('year')}
          />
          <Button
            size="small"
            outlined
            icon="pi pi-calendar-minus"
            label="Итоги полугодия"
            loading={busy === 'half'}
            disabled={busy != null}
            onClick={() => void createJob('half')}
          />
          <Button
            size="small"
            outlined
            icon="pi pi-calendar-minus"
            label="Итоги квартала"
            loading={busy === 'quarter'}
            disabled={busy != null}
            onClick={() => void createJob('quarter')}
          />
          <Button
            size="small"
            outlined
            icon="pi pi-calendar-minus"
            label="Итоги месяца"
            loading={busy === 'month'}
            disabled={busy != null}
            onClick={() => void createJob('month')}
          />
          <Button
            size="small"
            outlined
            icon="pi pi-calendar-times"
            label="Итоги недели"
            loading={busy === 'week'}
            disabled={busy != null}
            onClick={() => void createJob('week')}
          />
          <Button
            size="small"
            outlined
            icon="pi pi-directions-run"
            label="Последняя пробежка"
            loading={busy === 'run'}
            disabled={busy != null}
            onClick={() => void createJob('run')}
          />
        </div>
        <div className="account-hint" style={{ marginTop: 10 }}>
          Год — текущий, неделя, месяц, квартал и полугодие — последние
          завершённые, пробежка — последняя с фото и данными из дневника. Задача появится в списке ниже; после рендера видео
          можно смотреть и скачивать отсюда.
        </div>
      </section>

      <section className="account-card" style={{ marginTop: 16 }}>
        <div className="account-card-head">
          <b>Очередь и готовые ролики</b>
          <span className="account-hint">{jobs.length} задач</span>
        </div>
        {loading ? (
          <div className="account-hint" style={{ marginTop: 12 }}>
            Загружаем очередь…
          </div>
        ) : jobs.length === 0 ? (
          <div className="account-hint" style={{ marginTop: 12 }}>
            Пока нет задач. Нажмите «Итоги года», чтобы запустить серию.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 14 }}>
            {jobs.map((job) => {
              const videos = job.result?.videos ?? [];
              return (
                <article
                  key={job.id}
                  style={{
                    border: '1px solid var(--line, rgba(255,255,255,.1))',
                    borderRadius: 16,
                    padding: 14,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <b>{KIND_LABELS[job.kind] ?? job.kind}</b>
                      <span className="account-hint">
                        {' '}
                        · {job.themes.map((t) => THEME_LABELS[t] ?? t).join(', ')} ·{' '}
                        {RENDERER_LABELS[job.renderer ?? 'cloud'] ?? job.renderer} ·{' '}
                        {fmtDate(job.created_at)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderRadius: 999,
                          border: '1px solid rgba(232,168,56,.35)',
                          color:
                            job.status === 'failed'
                              ? '#ef8a7a'
                              : job.status === 'done'
                                ? '#f1c675'
                                : '#aab1c0',
                        }}
                      >
                        {STATUS_LABELS[job.status] ?? job.status}
                        {job.status === 'rendering' ? ` · ${job.progress}%` : ''}
                      </span>
                      {job.status !== 'rendering' && (
                        <Button
                          size="small"
                          text
                          severity="danger"
                          icon="pi pi-trash"
                          disabled={busy === job.id}
                          onClick={() => void deleteJob(job.id)}
                        />
                      )}
                    </div>
                  </div>
                  {job.error && (
                    <div className="account-hint" style={{ color: '#ef8a7a', marginTop: 8 }}>
                      {job.error}
                    </div>
                  )}
                  {job.status === 'done' && videos.length > 0 && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                        gap: 12,
                        marginTop: 12,
                      }}
                    >
                      {videos.map((video) => (
                        <div key={video.slug}>
                          <video
                            src={video.url}
                            poster={video.posterUrl}
                            controls
                            playsInline
                            preload="none"
                            style={{
                              width: '100%',
                              aspectRatio: '9 / 16',
                              borderRadius: 10,
                              background: '#000',
                              display: 'block',
                            }}
                          />
                          <div className="account-hint" style={{ marginTop: 4 }}>
                            {video.theme === 'light'
                              ? 'светлая'
                              : video.theme === 'tiktok'
                                ? 'TikTok'
                                : 'тёмная'}
                          </div>
                          <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
                            <a
                              href={video.url}
                              target="_blank"
                              rel="noreferrer"
                              style={{ fontSize: 12 }}
                            >
                              MP4
                            </a>
                            <a
                              href={video.posterUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{ fontSize: 12 }}
                            >
                              постер
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
