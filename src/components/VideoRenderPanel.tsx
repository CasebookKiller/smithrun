// src/components/VideoRenderPanel.tsx
//
// Общий архив всех готовых и рендерящихся видео владельца: задачи старого
// генератора (video_render_jobs) и ролики «Студии роликов» (studio_video_jobs).
// Создание новых видео — в «Студии роликов» и в диалогах карточек.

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

type UnifiedVideoJob = VideoRenderJob & {
  source: 'generator' | 'studio';
  displayTitle: string;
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

function aspectForJob(job: UnifiedVideoJob): string {
  if (job.source === 'studio') {
    return job.params?.layout === 'wide' ? '1200 / 630' : '9 / 16';
  }
  const format = String(job.params?.format ?? 'story');
  if (format === 'portrait') return '4 / 5';
  if (format === 'square') return '1 / 1';
  if (format === 'landscape') return '1080 / 566';
  return '9 / 16';
}

export default function VideoRenderPanel() {
  const [jobs, setJobs] = useState<UnifiedVideoJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [queueBusy, setQueueBusy] = useState<string | null>(null);
  const [queueNotice, setQueueNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [genRes, studioRes] = await Promise.all([
        api.adminVideoJobs(),
        api
          .adminOwnerStudioVideos()
          .catch(() => ({ ok: true as const, items: [] })),
      ]);
      const generated: UnifiedVideoJob[] = genRes.items.map((job) => ({
        ...job,
        source: 'generator',
        displayTitle: KIND_LABELS[job.kind] ?? job.kind,
      }));
      const studio: UnifiedVideoJob[] = studioRes.items.map((job) => {
        const videos = (job.result?.videos ?? []).map((video) => ({
          slug: `${job.id}-${video.theme}`,
          title: job.templateTitle ?? job.template_id,
          theme: video.theme,
          file: video.file,
          poster: '',
          url: video.url,
          posterUrl: '',
          durationSec: video.duration,
        }));
        const customTitle = String(job.params?.title ?? '').trim();
        return {
          id: job.id,
          kind: 'studio' as unknown as VideoRenderJob['kind'],
          renderer: 'cloud',
          params: { ...job.params, templateId: job.template_id },
          themes: job.themes,
          status: job.status,
          progress: job.progress,
          result: job.result
            ? { baseUrl: job.result.baseUrl, videos }
            : null,
          error: job.error,
          worker: 'studio',
          created_at: job.created_at,
          started_at: job.started_at,
          finished_at: job.finished_at,
          source: 'studio',
          displayTitle:
            customTitle || job.templateTitle || job.template_id || 'Видео',
        };
      });
      const all = [...generated, ...studio].sort(
        (a, b) =>
          (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0)
      );
      setJobs(all);
      setError(null);
    } catch {
      setError('Не удалось загрузить список видео.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const hasActive = useMemo(
    () =>
      jobs.some((job) => job.status === 'queued' || job.status === 'rendering'),
    [jobs]
  );

  useEffect(() => {
    if (!hasActive) return;
    const timer = window.setInterval(() => {
      void load();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [hasActive, load]);

  const copyVideoUrl = async (url: string) => {
    const absolute = new URL(url, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(absolute);
      setCopied(absolute);
      window.setTimeout(() => {
        setCopied((prev) => (prev === absolute ? null : prev));
      }, 2000);
    } catch {
      window.prompt('Скопируйте ссылку на видео:', absolute);
    }
  };

  const queuePublication = async (
    job: UnifiedVideoJob,
    videoUrl: string
  ) => {
    if (job.source !== 'studio') return;
    setQueueBusy(`${job.id}:${videoUrl}`);
    setQueueNotice(null);
    setError(null);
    try {
      const res = await api.adminOwnerStudioQueuePublication(job.id, {
        videoUrl,
      });
      const okCount = res.items.filter((item) => item.approvalSent).length;
      setQueueNotice(
        `Поставлено на согласование: ${res.items.length} канал(ов), уведомлений отправлено: ${okCount}. Проверьте календарь и Telegram-бот.`
      );
    } catch (err) {
      setError(
        'Не удалось поставить ролик в очередь: ' +
          ((err as Error).message || 'ошибка')
      );
    } finally {
      setQueueBusy(null);
    }
  };

  const deleteJob = async (job: UnifiedVideoJob) => {
    setBusy(job.id);
    setError(null);
    try {
      if (job.source === 'studio') {
        await api.adminOwnerStudioDeleteVideo(job.id);
      } else {
        await api.adminVideoDelete(job.id);
      }
      await load();
    } catch {
      setError('Не удалось удалить видео (возможно, оно уже рендерится).');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="video-panel">
      {error && <div className="timeline-error">{error}</div>}
      {queueNotice && <div className="prep-hint">{queueNotice}</div>}

      <section className="account-card">
        <div className="account-card-head">
          <div>
            <b>
              <AppIcon name="movie" size={18} /> Все видео
            </b>
            <div className="account-hint">
              Здесь собраны все ролики: из «Студии роликов» и из карточек для
              соцсетей (пробежки, итоги периодов и года). Новые видео
              создаются в «Студии роликов» и в диалогах карточек.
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

        {loading ? (
          <div className="account-hint">Загружаем видео…</div>
        ) : jobs.length === 0 ? (
          <div className="account-hint">
            Пока нет видео. Соберите ролик в «Студии роликов» или создайте
            видео из карточки для соцсетей.
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              marginTop: 4,
            }}
          >
            <span className="account-hint">{jobs.length} задач</span>
            {jobs.map((job) => {
              const videos = job.result?.videos ?? [];
              return (
                <article
                  key={`${job.source}-${job.id}`}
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
                      <b>{job.displayTitle}</b>
                      <span className="account-hint">
                        {' '}
                        · {job.themes.map((t) => THEME_LABELS[t] ?? t).join(', ')} ·{' '}
                        {RENDERER_LABELS[job.renderer ?? 'cloud'] ?? job.renderer} ·{' '}
                        {fmtDate(job.created_at)}
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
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
                        {job.status === 'rendering'
                          ? ` · ${job.progress}%`
                          : ''}
                      </span>
                      {job.status !== 'rendering' && (
                        <Button
                          size="small"
                          text
                          severity="danger"
                          icon="pi pi-trash"
                          disabled={busy === job.id}
                          onClick={() => void deleteJob(job)}
                        />
                      )}
                    </div>
                  </div>
                  {job.error && (
                    <div
                      className="account-hint"
                      style={{ color: '#ef8a7a', marginTop: 8 }}
                    >
                      {job.error}
                    </div>
                  )}
                  {job.status === 'done' && videos.length > 0 && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns:
                          'repeat(auto-fill, minmax(150px, 1fr))',
                        gap: 12,
                        marginTop: 12,
                      }}
                    >
                      {videos.map((video) => (
                        <div key={video.slug}>
                          <video
                            src={video.url}
                            poster={video.posterUrl || undefined}
                            controls
                            playsInline
                            preload="none"
                            style={{
                              width: '100%',
                              aspectRatio: aspectForJob(job),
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
                          <div
                            style={{
                              display: 'flex',
                              gap: 8,
                              marginTop: 2,
                              flexWrap: 'wrap',
                            }}
                          >
                            <a
                              href={video.url}
                              target="_blank"
                              rel="noreferrer"
                              download
                              style={{ fontSize: 12 }}
                            >
                              MP4
                            </a>
                            <Button
                              size="small"
                              text
                              icon={
                                copied ===
                                new URL(video.url, window.location.origin).href
                                  ? 'pi pi-check'
                                  : 'pi pi-copy'
                              }
                              label={
                                copied ===
                                new URL(video.url, window.location.origin).href
                                  ? 'Ссылка скопирована'
                                  : 'Скопировать ссылку'
                              }
                              onClick={() => void copyVideoUrl(video.url)}
                            />
                            {job.source === 'studio' && (
                              <Button
                                size="small"
                                outlined
                                icon="pi pi-send"
                                label="В очередь на согласование"
                                loading={
                                  queueBusy === `${job.id}:${video.url}`
                                }
                                disabled={queueBusy != null}
                                onClick={() =>
                                  void queuePublication(job, video.url)
                                }
                              />
                            )}
                            {video.posterUrl && (
                              <a
                                href={video.posterUrl}
                                target="_blank"
                                rel="noreferrer"
                                style={{ fontSize: 12 }}
                              >
                                постер
                              </a>
                            )}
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
