// src/components/RoutesVideoCard.tsx
//
// «Маршруты» в итогах года: сборка ролика из GPS-пробежек за год,
// статус рендера, готовое видео и удаление.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'primereact/button';

import {
  api,
  ApiError,
  type RoutesVideoJob,
  type RoutesVideoOptions,
} from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';
import { withBase } from '../lib/router';

function errorText(err: unknown): string {
  if (err instanceof ApiError) {
    const payload = err.payload as { message?: string; error?: string } | null;
    if (payload?.message) return payload.message;
    switch (err.message) {
      case 'no_routes':
        return 'За этот год нет GPS-маршрутов для сборки ролика.';
      case 'quota_exceeded':
        return 'Лимит роликов на этот период исчерпан.';
      case 'bad_music':
        return 'Выбранный трек недоступен. Попробуйте другой.';
      case 'season_closed':
        return 'Сборка Маршрутов года сейчас закрыта. Она откроется 1 декабря.';
      default:
        break;
    }
  }
  return 'Не удалось запустить сборку. Попробуйте ещё раз.';
}

function isActive(job: RoutesVideoJob): boolean {
  return job.status === 'queued' || job.status === 'rendering';
}

function jobStatusLabel(job: RoutesVideoJob): string {
  if (job.status === 'queued') return 'В очереди';
  if (job.status === 'rendering') return 'Собираем ролик…';
  if (job.status === 'failed') return 'Ошибка сборки';
  const tier = job.params?.tier === 'teaser' ? 'Тизер' : 'Полный ролик';
  return tier;
}

function fmtDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function fmtDuration(sec: number | undefined): string {
  const value = Number(sec) || 0;
  return value > 0 ? `${Math.round(value)} с` : '';
}

export default function RoutesVideoCard({ year }: { year: number }) {
  const [options, setOptions] = useState<RoutesVideoOptions | null>(null);
  const [jobs, setJobs] = useState<RoutesVideoJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [music, setMusic] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const prevActive = useRef(0);

  const refreshJobs = useCallback(async () => {
    try {
      const res = await api.routesVideoList();
      setJobs(res.items);
    } catch {
      /* следующий тик опроса повторит */
    }
  }, []);

  const refreshOptions = useCallback(async () => {
    try {
      const res = await api.routesVideoOptions();
      setOptions(res);
    } catch {
      /* оставляем прежние данные */
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [opts, list] = await Promise.all([
        api.routesVideoOptions(),
        api.routesVideoList(),
      ]);
      setOptions(opts);
      setJobs(list.items);
      setMusic((prev) => prev || opts.defaultMusic);
    } catch {
      setLoadError('Не удалось загрузить «Маршруты». Попробуйте обновить позже.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const season = options?.season ?? null;
  const seasonActive = Boolean(season?.active && season.year);
  const seasonYear = season?.year ?? year;
  const hasRoutesForYear = Boolean(options?.years.includes(seasonYear));

  const jobsForYear = useMemo(
    () =>
      jobs
        .filter((job) => Number(job.params?.year) === seasonYear)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [jobs, seasonYear]
  );
  const activeJob = jobsForYear.find(isActive) ?? null;

  useEffect(() => {
    if (!activeJob) return;
    const timer = window.setInterval(() => void refreshJobs(), 4000);
    return () => window.clearInterval(timer);
  }, [activeJob, refreshJobs]);

  const activeCount = jobs.filter(isActive).length;
  useEffect(() => {
    if (prevActive.current > 0 && activeCount === 0) {
      void refreshOptions();
    }
    prevActive.current = activeCount;
  }, [activeCount, refreshOptions]);

  const createJob = async () => {
    if (!options || busy || activeJob) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const tier = options.quota.canFull ? 'full' : 'teaser';
      const res = await api.routesVideoCreate({
        tier,
        year: seasonYear,
        music: music || options.defaultMusic,
      });
      setJobs((prev) => [
        res.item,
        ...prev.filter((item) => item.id !== res.item.id),
      ]);
      setOptions((prev) =>
        prev ? { ...prev, quota: res.quota } : prev
      );
      const actual = res.item.params?.tier === 'teaser' ? 'teaser' : 'full';
      setNotice(
        actual === 'teaser'
          ? 'Собираем бесплатный тизер — обычно около минуты. Готовый ролик появится здесь и придёт в Telegram, если он привязан.'
          : 'Собираем полный ролик — обычно 1–2 минуты. Готовый ролик появится здесь и придёт в Telegram, если он привязан.'
      );
    } catch (err) {
      setActionError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const deleteJob = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    setActionError(null);
    setNotice(null);
    try {
      await api.routesVideoDelete(id);
      setJobs((prev) => prev.filter((item) => item.id !== id));
      setNotice('Ролик удалён.');
      await refreshOptions();
    } catch {
      setActionError('Не удалось удалить ролик. Попробуйте ещё раз.');
    } finally {
      setDeletingId(null);
    }
  };

  const quota = options?.quota;
  const quotaText = (() => {
    if (!quota || quota.unlimited) return '';
    if (quota.isPro) {
      return `Полных роликов Маршрутов года осталось: ${Math.max(0, 4 - quota.fullUsed)} из 4`;
    }
    if (quota.canTeaser) return 'Доступен один бесплатный тизер 10 секунд';
    return 'Бесплатный тизер уже использован — полный ролик доступен в «СмитРан Про»';
  })();

  return (
    <section className="account-card routes-video-card" id="routes-video">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="movie" size={20} /> Маршруты года
        </span>
        {quota && (quota.isPro || quota.canTeaser) && (
          <span className="survey-state is-on">
            {quota.isPro ? 'Про' : 'Тизер'}
          </span>
        )}
      </div>
      <div className="account-hint">
        Твои пробежки за {seasonActive ? seasonYear : year} год — на 3D-карте
        и глобусе: города, районы, любимые маршруты и самая длинная пробежка.
        Готовый ролик можно скачать или получить в Telegram; на сервере он
        хранится ограниченное время.
      </div>

      {loading ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем «Маршруты»…
        </div>
      ) : loadError ? (
        <div className="account-error">{loadError}</div>
      ) : options ? (
        <>
          {!seasonActive ? (
            <div className="routes-video-closed">
              <b>
                Сборка Маршрутов года завершена. Маршруты{' '}
                {season?.nextYear ?? new Date().getFullYear() + 1} откроются
                1 декабря.
              </b>
              <span>
                В следующем году — больше сцен и анимаций. А пока можно
                подготовить историю пробежек.
              </span>
              <a
                href={withBase('/learn/kak-perenesti-istoriyu-iz-strava')}
              >
                Как перенести историю из Strava
                <AppIcon name="arrow_forward" size={14} />
              </a>
            </div>
          ) : seasonYear !== year ? (
            <div className="routes-video-closed">
              <b>
                Маршруты {seasonYear} года собираются в итогах {seasonYear} года.
              </b>
              <span>
                Сборка открыта до 31 января. Бегать в январе не обязательно —
                ролик собирается по всем пробежкам за год.
              </span>
              <a href={`#/year/${seasonYear}`}>
                Открыть итоги {seasonYear} года
                <AppIcon name="arrow_forward" size={14} />
              </a>
            </div>
          ) : (
            <>
          <div className="routes-video-season-note">
            Сборка Маршрутов {seasonYear} года открыта с 1 декабря по 31 января.
            Бегать в январе не обязательно — ролик собирается по вашим
            пробежкам за весь год.
          </div>
          {!hasRoutesForYear ? (
            <div className="routes-video-empty">
              За {year} год нет GPS-маршрутов — ролик пока собрать не из чего.
              Импортируйте пробежки с GPS или выберите другой год в итогах.
            </div>
          ) : (
            <div className="routes-video-controls">
              <label className="routes-video-music">
                <span>Музыка</span>
                <select
                  value={music || options.defaultMusic}
                  onChange={(event) => setMusic(event.target.value)}
                  disabled={busy || Boolean(activeJob)}
                  aria-label="Музыка для ролика"
                >
                  {options.music.map((track) => (
                    <option key={track.slug} value={track.slug}>
                      {track.label}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                onClick={() => void createJob()}
                disabled={
                  busy ||
                  Boolean(activeJob) ||
                  (!options.quota.canFull && !options.quota.canTeaser)
                }
              >
                <AppIcon name="movie" size={17} />
                <span>
                  {busy
                    ? 'Ставим в очередь…'
                    : activeJob
                      ? 'Собираем…'
                      : 'Собрать Маршруты'}
                </span>
              </Button>
            </div>
          )}
          {quotaText && <div className="routes-video-quota">{quotaText}</div>}
          {quota && !quota.isPro && !quota.unlimited && !quota.canTeaser && hasRoutesForYear && (
            <div className="routes-video-upgrade">
              <a href={withBase('/tariffs')}>
                Полный ролик 28 секунд — в «СмитРан Про»
                <AppIcon name="arrow_forward" size={14} />
              </a>
            </div>
          )}
          {notice && <div className="account-notice">{notice}</div>}
          {actionError && <div className="account-error">{actionError}</div>}

          {jobsForYear.length > 0 && (
            <div className="routes-video-jobs">
              {jobsForYear.slice(0, 3).map((job) => {
                const tier = job.params?.tier === 'teaser' ? 'teaser' : 'full';
                const duration =
                  Number(job.result?.durationSec ?? job.params?.duration) || 0;
                const active = isActive(job);
                return (
                  <article
                    className={`routes-video-job${
                      active ? ' is-active' : ''
                    }${job.status === 'failed' ? ' is-failed' : ''}`}
                    key={job.id}
                  >
                    <div className="routes-video-job-head">
                      <b>
                        {seasonYear} · {tier === 'teaser' ? 'Тизер 10 с' : 'Полный ролик 28 с'}
                      </b>
                      <span className="routes-video-status">
                        {active && <LogoSpinner />}
                        {jobStatusLabel(job)}
                      </span>
                    </div>

                    {active && (
                      <div className="routes-video-progress" aria-hidden="true">
                        <span />
                      </div>
                    )}

                    {job.status === 'done' && job.asset && job.asset.status === 'active' && job.asset.url && (
                      <div className="routes-video-result">
                        <video
                          className="routes-video-player"
                          src={job.asset.url}
                          controls
                          playsInline
                          preload="metadata"
                        />
                        <div className="routes-video-meta">
                          <span>
                            {fmtDuration(duration)}
                            {job.asset.sizeBytes
                              ? ` · ${(job.asset.sizeBytes / 1024 / 1024).toFixed(1)} МБ`
                              : ''}
                          </span>
                          <span>
                            {job.asset.expiresAt
                              ? `Доступно до ${fmtDate(job.asset.expiresAt)}`
                              : ''}
                          </span>
                          <span>
                            {job.asset.telegramDelivered
                              ? 'Отправлено в Telegram'
                              : 'Файл на сервере — скачайте или привяжите Telegram'}
                          </span>
                        </div>
                        <div className="routes-video-actions">
                          <a
                            className="p-button p-component p-button-outlined p-button-sm routes-video-download"
                            href={job.asset.url}
                            download={`marshruty-${year}-${tier}.mp4`}
                          >
                            <AppIcon name="download" size={16} />
                            <span>Скачать</span>
                          </a>
                          <Button
                            text
                            size="small"
                            severity="secondary"
                            disabled={deletingId === job.id}
                            onClick={() => void deleteJob(job.id)}
                          >
                            <AppIcon name="delete" size={16} />
                            <span>
                              {deletingId === job.id ? 'Удаляем…' : 'Удалить'}
                            </span>
                          </Button>
                        </div>
                      </div>
                    )}

                    {job.status === 'failed' && (
                      <div className="routes-video-error">
                        <span>
                          {job.error
                            ? `Сборка не удалась: ${job.error}`
                            : 'Сборка не удалась. Попробуйте ещё раз.'}
                        </span>
                        <Button
                          text
                          size="small"
                          severity="secondary"
                          disabled={deletingId === job.id}
                          onClick={() => void deleteJob(job.id)}
                        >
                          Убрать
                        </Button>
                      </div>
                    )}

                    {!active && job.status !== 'failed' && !(job.status === 'done' && job.asset) && (
                      <div className="routes-video-meta">
                        <span>Ролик готовится…</span>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
            </>
          )}
        </>
      ) : null}
    </section>
  );
}
