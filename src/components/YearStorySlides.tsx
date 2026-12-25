// src/components/YearStorySlides.tsx
//
// Свайп-слайды «Итоги года» в формате сторис (9:16): листаются свайпом,
// стрелками и клавиатурой, текущий слайд сохраняется в PNG 1080×1920.

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Button } from 'primereact/button';

import QRCode from 'qrcode';

import { api, type ReferralInfo, type VideoRenderJob, type YearRecap } from '../api';
import AppIcon from './AppIcon';
import { fmtSec, fmtShort } from '../lib/format';
import {
  getTelegramShareCaps,
  shareCardToTelegramChat,
  shareCardToTelegramStory,
  telegramShareErrorMessage,
} from '../lib/shareCard';

const APP_URL = 'https://smthrun.ru';

interface Props {
  recap: YearRecap;
  isOwner?: boolean;
}

const PERSONA_ICONS: Record<string, string> = {
  ultra: 'military_tech',
  marathoner: 'emoji_events',
  half: 'emoji_events',
  iron: 'bolt',
  speedster: 'sprint',
  km_eater: 'directions_run',
  comeback: 'trending_up',
  morning: 'wb_sunny',
  steady: 'directions_run',
  rest: 'directions_run',
};

const WEEKDAY_FULL: Record<string, string> = {
  Пн: 'Понедельник',
  Вт: 'Вторник',
  Ср: 'Среда',
  Чт: 'Четверг',
  Пт: 'Пятница',
  Сб: 'Суббота',
  Вс: 'Воскресенье',
};

const TIME_TITLES: Record<string, string> = {
  morning: 'Утро',
  day: 'День',
  evening: 'Вечер',
  night: 'Ночь',
};

function fmtKmBig(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const [whole, frac] = (
    Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
  ).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return frac ? `${grouped},${frac}` : grouped;
}

function fmtKm(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace('.', ',');
}

function pluralRu(value: number, forms: [string, string, string]): string {
  const n = Math.abs(Math.round(Number(value) || 0));
  const mod100 = n % 100;
  const mod10 = n % 10;
  if (mod100 > 10 && mod100 < 20) return forms[2];
  if (mod10 === 1) return forms[0];
  if (mod10 >= 2 && mod10 <= 4) return forms[1];
  return forms[2];
}

function fmtLongDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 мин';
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return `${h} ч ${String(m).padStart(2, '0')} мин`;
  return `${m} мин`;
}

function fmtPace(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return '—';
  const total = Math.round(sec);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function fmtNumber(value: number): string {
  return Math.round(value).toLocaleString('ru-RU');
}

function fmtDelta(pct: number): string {
  const abs = Math.abs(pct);
  return `${pct > 0 ? '+' : '−'}${String(abs).replace('.', ',')}%`;
}

function fmtWeight(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace('.', ',');
}

function HealthTrendBars({
  points,
}: {
  points: Array<{
    month: number;
    label: string;
    avg: number | null;
    count: number;
  }>;
}) {
  const values = points
    .map((point) => point.avg)
    .filter((value): value is number => value != null);
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  return (
    <div className="ys-months ys-health-chart" aria-hidden="true">
      {points.map((point) => {
        const pct =
          point.avg == null
            ? 0
            : span > 0
              ? 32 + ((point.avg - min) / span) * 68
              : 68;
        return (
          <div className="ys-month" key={point.month}>
            <span className="ys-month-track">
              <span
                className="ys-month-bar"
                style={{ height: point.avg == null ? '0%' : `${pct}%` }}
              />
            </span>
            <span className="ys-month-label">{point.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function SlideShell({
  recap,
  theme,
  children,
}: {
  recap: YearRecap;
  theme: string;
  children: ReactNode;
}) {
  return (
    <>
      <div className="ys-slide-top">
        <span className="ys-slide-brand">smthrun</span>
        <span className="ys-slide-year">{recap.year}</span>
      </div>
      <div className="ys-slide-body">{children}</div>
      <div className="ys-slide-foot">
        <span>Итоги {recap.year}</span>
        <span>smthrun.ru</span>
      </div>
      <span className={`ys-glow ys-glow-${theme}`} aria-hidden="true" />
    </>
  );
}

export default function YearStorySlides({ recap, isOwner = false }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<Array<HTMLElement | null>>([]);
  const [active, setActive] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [referral, setReferral] = useState<ReferralInfo | null>(null);
  const [inviteQr, setInviteQr] = useState('');
  const [videoJobs, setVideoJobs] = useState<VideoRenderJob[]>([]);
  const [videoBusyKey, setVideoBusyKey] = useState<string | null>(null);
  const [videoDeleteKey, setVideoDeleteKey] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .referral()
      .then((res) => {
        if (alive) setReferral(res.referral);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const loadVideoJobs = useCallback(async () => {
    if (!isOwner) return;
    try {
      const res = await api.adminVideoJobs();
      setVideoJobs(res.items);
    } catch {
      /* очередь видео не критична для слайдов */
    }
  }, [isOwner]);

  useEffect(() => {
    if (!isOwner) return;
    void loadVideoJobs();
  }, [isOwner, loadVideoJobs]);

  const hasActiveVideo = useMemo(
    () =>
      videoJobs.some(
        (job) =>
          (job.status === 'queued' || job.status === 'rendering') &&
          job.kind === 'year' &&
          Number(job.params?.year) === recap.year
      ),
    [videoJobs, recap.year]
  );

  useEffect(() => {
    if (!isOwner || !hasActiveVideo) return;
    const timer = window.setInterval(() => {
      void loadVideoJobs();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isOwner, hasActiveVideo, loadVideoJobs]);

  const slideVideoJob = useCallback(
    (slideKey: string) =>
      videoJobs.find(
        (job) =>
          job.kind === 'year' &&
          String(job.params?.slide ?? '') === slideKey &&
          Number(job.params?.year) === recap.year
      ) ?? null,
    [videoJobs, recap.year]
  );

  const deleteSlideVideo = async (slideKey: string, jobId: string) => {
    if (!isOwner || videoDeleteKey) return;
    setVideoDeleteKey(slideKey);
    setNotice(null);
    setError(null);
    try {
      await api.adminVideoDelete(jobId);
      setNotice('Видео слайда удалено с сервера.');
      await loadVideoJobs();
    } catch {
      setError('Не удалось удалить видео (возможно, оно ещё рендерится).');
    } finally {
      setVideoDeleteKey(null);
    }
  };

  const createSlideVideo = async (slideKey: string, slideLabel: string) => {
    if (!isOwner || videoBusyKey) return;
    setVideoBusyKey(slideKey);
    setNotice(null);
    setError(null);
    try {
      await api.adminVideoCreate({
        kind: 'year',
        year: recap.year,
        slide: slideKey,
        themes: ['dark', 'light', 'tiktok'],
      });
      setNotice(
        `Видео для слайда «${slideLabel}» поставлено в очередь: тёмная, светлая и TikTok-версии.`
      );
      await loadVideoJobs();
    } catch {
      setError('Не удалось поставить видео слайда в очередь.');
    } finally {
      setVideoBusyKey(null);
    }
  };

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(referral?.link ?? APP_URL, {
      margin: 1,
      width: 720,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f131b', light: '#ffffff' },
    })
      .then((url) => {
        if (alive) setInviteQr(url);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [referral?.link]);

  const maxMonthKm = useMemo(
    () => Math.max(...recap.months.map((month) => month.km), 0),
    [recap.months]
  );

  const scale = useMemo(
    () => ({
      marathons: fmtKm(recap.km / 42.195),
      equator: fmtKm((recap.km / 40075) * 100),
      everests: fmtKm(recap.elevationGain / 8848),
      days: fmtKm(recap.seconds / 86400),
    }),
    [recap]
  );

  // Календарь-хитмэп: двенадцать мини-месяцев, дни недели с понедельника.
  const heatmap = useMemo(() => {
    const byDate = new Map(
      recap.daily.map((day) => [day.date, day.actualKm])
    );
    const maxDay = Math.max(
      ...recap.daily.map((day) => day.actualKm),
      0
    );
    return recap.months.map((month) => {
      const monthKey = month.start.slice(0, 7);
      const [year, monthNumber] = monthKey.split('-').map(Number);
      const daysInMonth = new Date(
        Date.UTC(year, monthNumber, 0)
      ).getUTCDate();
      const firstWeekday =
        (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
      const cells: Array<{
        date: string | null;
        km: number;
        level: number;
      }> = [];
      for (let i = 0; i < firstWeekday; i += 1) {
        cells.push({ date: null, km: 0, level: -1 });
      }
      for (let day = 1; day <= daysInMonth; day += 1) {
        const date = `${monthKey}-${String(day).padStart(2, '0')}`;
        const kmValue = byDate.get(date) ?? 0;
        let level = 0;
        if (kmValue > 0) {
          const ratio = maxDay > 0 ? kmValue / maxDay : 0;
          level =
            ratio > 0.65 ? 4 : ratio > 0.35 ? 3 : ratio > 0.15 ? 2 : 1;
        }
        cells.push({ date, km: kmValue, level });
      }
      return { month: month.month, label: month.label, cells };
    });
  }, [recap.daily, recap.months]);

  const slides = useMemo(() => {
    const makeHealthSlides = () => {
      const rhr = recap.restingHrTrend;
      const weight = recap.weightTrend;
      const rhrHasData = rhr.points.some((point) => point.avg != null);
      const weightHasData = weight.points.some((point) => point.avg != null);
      const rhrDeltaText =
        rhr.delta == null
          ? '—'
          : rhr.delta === 0
            ? 'без изменений'
            : `${rhr.delta > 0 ? '+' : '−'}${Math.abs(
                rhr.delta
              )} уд/мин`;
      const weightDeltaText =
        weight.delta == null
          ? '—'
          : weight.delta === 0
            ? 'без изменений'
            : `${weight.delta > 0 ? '+' : '−'}${fmtWeight(
                Math.abs(weight.delta)
              )} кг`;
      const rhrMonths = rhr.points.filter((point) => point.avg != null).length;
      const weightMonths = weight.points.filter(
        (point) => point.avg != null
      ).length;

      return [
        {
          key: 'resting-hr',
          theme: 'resting-hr',
          label: 'Пульс покоя',
          node: (
            <SlideShell recap={recap} theme="resting-hr">
              <span className="ys-eyebrow">Пульс покоя</span>
              {rhrHasData ? (
                <>
                  <div className="ys-big">
                    {rhr.average ?? '—'} <small>уд/мин</small>
                  </div>
                  <p className="ys-text ys-text-muted">
                    средний пульс покоя за {recap.year} год
                  </p>
                  <HealthTrendBars points={rhr.points} />
                  <div className="ys-grid">
                    <div className="ys-cell">
                      <span>В начале года</span>
                      <b>
                        {rhr.first ? `${rhr.first.avg} уд/мин` : '—'}
                      </b>
                    </div>
                    <div className="ys-cell">
                      <span>В конце года</span>
                      <b>{rhr.last ? `${rhr.last.avg} уд/мин` : '—'}</b>
                    </div>
                    <div className="ys-cell">
                      <span>Изменение</span>
                      <b>{rhrDeltaText}</b>
                    </div>
                    <div className="ys-cell">
                      <span>Дней с замером</span>
                      <b>{rhr.measurements}</b>
                    </div>
                  </div>
                  <p className="ys-text ys-text-muted">
                    {rhrMonths < 2
                      ? 'Пока мало данных: добавьте утренние замеры пульса покоя или подключите сон.'
                      : 'Снижение пульса покоя при том же объёме — хороший признак восстановления.'}
                  </p>
                </>
              ) : (
                <p className="ys-text">
                  Пока нет данных о пульсе покоя. Утренние замеры из дневника
                  или подключённые часы появятся здесь.
                </p>
              )}
            </SlideShell>
          ),
        },
        {
          key: 'weight',
          theme: 'weight',
          label: 'Вес',
          node: (
            <SlideShell recap={recap} theme="weight">
              <span className="ys-eyebrow">Вес</span>
              {weightHasData ? (
                <>
                  <div className="ys-big">
                    {weight.average == null
                      ? '—'
                      : fmtWeight(weight.average)}{' '}
                    <small>кг</small>
                  </div>
                  <p className="ys-text ys-text-muted">
                    средний вес за {recap.year} год
                  </p>
                  <HealthTrendBars points={weight.points} />
                  <div className="ys-grid">
                    <div className="ys-cell">
                      <span>В начале года</span>
                      <b>
                        {weight.first
                          ? `${fmtWeight(weight.first.avg)} кг`
                          : '—'}
                      </b>
                    </div>
                    <div className="ys-cell">
                      <span>В конце года</span>
                      <b>
                        {weight.last
                          ? `${fmtWeight(weight.last.avg)} кг`
                          : '—'}
                      </b>
                    </div>
                    <div className="ys-cell">
                      <span>Изменение</span>
                      <b>{weightDeltaText}</b>
                    </div>
                    <div className="ys-cell">
                      <span>Замеров</span>
                      <b>{weight.measurements}</b>
                    </div>
                  </div>
                  <p className="ys-text ys-text-muted">
                    {weight.measurements < 3 || weightMonths < 2
                      ? `Пока мало данных: ${weight.measurements} замер(а/ов). Добавляйте вес в «Метриках» на главной или в профиле — динамика станет точнее.`
                      : 'Динамика веса по средним значениям за месяц.'}
                  </p>
                </>
              ) : (
                <p className="ys-text">
                  Данные о весе появятся после первого замера в «Метриках» на
                  главной или в профиле.
                </p>
              )}
            </SlideShell>
          ),
        },
      ];
    };

    if (recap.runs === 0) {
      return [
        {
          key: 'empty',
          theme: 'empty',
          label: 'Год тишины',
          node: (
            <SlideShell recap={recap} theme="empty">
              <span className="ys-eyebrow">Беговой год</span>
              <div className="ys-big">
                0 <small>км</small>
              </div>
              <h2 className="ys-title">{recap.persona.title}</h2>
              <p className="ys-text">
                В {recap.year} году пробежек не было. В следующем году всё
                впереди — подключите часы или импортируйте тренировки.
              </p>
            </SlideShell>
          ),
        },
        ...makeHealthSlides(),
      ];
    }

    const list: Array<{
      key: string;
      theme: string;
      label: string;
      node: ReactNode;
    }> = [];

    // 1. Обложка
    list.push({
      key: 'cover',
      theme: 'cover',
      label: 'Обложка',
      node: (
        <SlideShell recap={recap} theme="cover">
          <span className="ys-eyebrow">Беговой год</span>
          <div className="ys-big ys-big-xl">
            {fmtKmBig(recap.km)} <small>км</small>
          </div>
          <p className="ys-text ys-text-strong">
            {recap.runs}{' '}
            {pluralRu(recap.runs, ['пробежка', 'пробежки', 'пробежек'])} ·{' '}
            {fmtLongDuration(recap.seconds)}
          </p>
          <p className="ys-text ys-text-muted">
            {recap.activeDays}{' '}
            {pluralRu(recap.activeDays, ['день', 'дня', 'дней'])} с бегом из{' '}
            {recap.daysTotal}
          </p>
        </SlideShell>
      ),
    });

    // 2. Тип года
    list.push({
      key: 'persona',
      theme: 'persona',
      label: 'Тип года',
      node: (
        <SlideShell recap={recap} theme="persona">
          <span className="ys-eyebrow">Тип года</span>
          <span className="ys-persona-icon">
            <AppIcon
              name={PERSONA_ICONS[recap.persona.key] ?? 'directions_run'}
              size={44}
            />
          </span>
          <h2 className="ys-title ys-title-lg">{recap.persona.title}</h2>
          <p className="ys-text">{recap.persona.subtitle}</p>
          <div className="ys-chip-row">
            <span className="ys-chip">
              {recap.runs}{' '}
              {pluralRu(recap.runs, ['пробежка', 'пробежки', 'пробежек'])}
            </span>
            <span className="ys-chip">{fmtKm(recap.km)} км</span>
          </div>
        </SlideShell>
      ),
    });

    // 3. Это как…
    list.push({
      key: 'scale',
      theme: 'scale',
      label: 'Это как…',
      node: (
        <SlideShell recap={recap} theme="scale">
          <span className="ys-eyebrow">Это как…</span>
          <h2 className="ys-title">{fmtKm(recap.km)} км — это</h2>
          <div className="ys-grid">
            <div className="ys-cell ys-cell-accent">
              <b>≈ {scale.marathons}</b>
              <span>марафонских дистанций по 42,195 км</span>
            </div>
            <div className="ys-cell ys-cell-accent">
              <b>{scale.equator}%</b>
              <span>длины экватора Земли</span>
            </div>
            {recap.elevationGain > 0 && (
              <div className="ys-cell ys-cell-accent">
                <b>≈ {scale.everests}×</b>
                <span>Эверест по набору высоты</span>
              </div>
            )}
            <div className="ys-cell ys-cell-accent">
              <b>{scale.days}</b>
              <span>суток чистого бега</span>
            </div>
          </div>
          <p className="ys-text ys-text-muted">
            Так выглядит год в масштабе.
          </p>
        </SlideShell>
      ),
    });

    // 4. Объём по месяцам
    list.push({
      key: 'months',
      theme: 'months',
      label: 'По месяцам',
      node: (
        <SlideShell recap={recap} theme="months">
          <span className="ys-eyebrow">По месяцам</span>
          <h2 className="ys-title">{fmtKmBig(recap.km)} км</h2>
          <div className="ys-months">
            {recap.months.map((month) => {
              const pct =
                maxMonthKm > 0 ? (month.km / maxMonthKm) * 100 : 0;
              const isBest = maxMonthKm > 0 && month.km === maxMonthKm;
              return (
                <div
                  className={`ys-month${isBest ? ' is-best' : ''}`}
                  key={month.month}
                >
                  <span className="ys-month-track">
                    <span
                      className="ys-month-bar"
                      style={{
                        height: month.km > 0 ? `${Math.max(pct, 4)}%` : '0%',
                      }}
                    />
                  </span>
                  <span className="ys-month-label">{month.label}</span>
                </div>
              );
            })}
          </div>
          {recap.bestMonth && (
            <p className="ys-text ys-text-muted">
              Лучший месяц — {recap.bestMonth.label},{' '}
              {fmtKm(recap.bestMonth.km)} км
            </p>
          )}
        </SlideShell>
      ),
    });

    // 5. Календарь-хитмэп
    list.push({
      key: 'heatmap',
      theme: 'heatmap',
      label: 'Календарь года',
      node: (
        <SlideShell recap={recap} theme="heatmap">
          <span className="ys-eyebrow">Календарь года</span>
          <h2 className="ys-title">
            {recap.activeDays}{' '}
            {pluralRu(recap.activeDays, ['день', 'дня', 'дней'])} с бегом
          </h2>
          <div className="ys-heatmap">
            {heatmap.map((month) => (
              <div className="ys-heat-month" key={month.month}>
                <span className="ys-heat-label">{month.label}</span>
                <div className="ys-heat-grid">
                  {month.cells.map((cell, index) => (
                    <span
                      key={`${month.month}-${index}`}
                      className={`ys-heat-cell${
                        cell.level < 0
                          ? ' is-empty'
                          : ` ys-heat-${cell.level}`
                      }`}
                      title={
                        cell.date
                          ? `${fmtShort(cell.date)}: ${fmtKm(cell.km)} км`
                          : undefined
                      }
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="ys-heat-legend">
            <span>меньше</span>
            <i className="ys-heat-cell ys-heat-1" />
            <i className="ys-heat-cell ys-heat-2" />
            <i className="ys-heat-cell ys-heat-3" />
            <i className="ys-heat-cell ys-heat-4" />
            <span>больше</span>
          </div>
          {recap.streak && recap.streak.days > 1 && (
            <p className="ys-text ys-text-muted">
              Лучшая серия — {recap.streak.days} дн. подряд
            </p>
          )}
        </SlideShell>
      ),
    });

    // 6. Ритм года
    list.push({
      key: 'rhythm',
      theme: 'rhythm',
      label: 'Ритм',
      node: (
        <SlideShell recap={recap} theme="rhythm">
          <span className="ys-eyebrow">Ритм года</span>
          <h2 className="ys-title">
            {recap.activeDays}{' '}
            {pluralRu(recap.activeDays, ['день', 'дня', 'дней'])} с бегом
          </h2>
          <p className="ys-text ys-text-muted">
            {recap.activeDays > 0
              ? (() => {
                  const every = Math.max(
                    1,
                    Math.round(recap.daysTotal / recap.activeDays)
                  );
                  return every <= 1
                    ? 'Каждый день года'
                    : `Примерно раз в ${every} ${pluralRu(every, [
                        'день',
                        'дня',
                        'дней',
                      ])}`;
                })()
              : ''}
          </p>
          <div className="ys-grid">
            <div className="ys-cell">
              <span>Пробежек</span>
              <b>{recap.runs}</b>
            </div>
            <div className="ys-cell">
              <span>Качественных</span>
              <b>{recap.qualityRuns}</b>
            </div>
            {recap.favoriteWeekday && (
              <div className="ys-cell">
                <span>Любимый день</span>
                <b>
                  {WEEKDAY_FULL[recap.favoriteWeekday.label] ??
                    recap.favoriteWeekday.label}
                </b>
              </div>
            )}
            {recap.timeOfDay && (
              <div className="ys-cell">
                <span>Любимое время</span>
                <b>
                  {TIME_TITLES[recap.timeOfDay.key] ?? recap.timeOfDay.label}
                </b>
              </div>
            )}
          </div>
        </SlideShell>
      ),
    });

    // 5. Рекорды
    list.push({
      key: 'records',
      theme: 'records',
      label: 'Рекорды',
      node: (
        <SlideShell recap={recap} theme="records">
          <span className="ys-eyebrow">Рекорды</span>
          <h2 className="ys-title">Личные вершины</h2>
          <div className="ys-rows">
            {recap.longest && (
              <div className="ys-row">
                <span>Самая длинная пробежка</span>
                <b>{fmtKm(recap.longest.km)} км</b>
                <small>
                  {[
                    recap.longest.date ? fmtShort(recap.longest.date) : null,
                    recap.longest.durationSec
                      ? fmtSec(recap.longest.durationSec)
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </div>
            )}
            {recap.bestWeek && (
              <div className="ys-row">
                <span>Лучшая неделя</span>
                <b>{fmtKm(recap.bestWeek.km)} км</b>
                <small>
                  {fmtShort(recap.bestWeek.start)} —{' '}
                  {fmtShort(recap.bestWeek.end)}
                </small>
              </div>
            )}
            {recap.streak && recap.streak.days > 1 && (
              <div className="ys-row">
                <span>Серия дней подряд</span>
                <b>{recap.streak.days} дн.</b>
                <small>
                  {fmtShort(recap.streak.start)} — {fmtShort(recap.streak.end)}
                </small>
              </div>
            )}
          </div>
        </SlideShell>
      ),
    });

    // 6. Скорость и сердце
    list.push({
      key: 'speed',
      theme: 'speed',
      label: 'Темп и пульс',
      node: (
        <SlideShell recap={recap} theme="speed">
          <span className="ys-eyebrow">Скорость и сердце</span>
          <div className="ys-big">
            {fmtPace(recap.avgPaceSec)} <small>/км</small>
          </div>
          <p className="ys-text ys-text-muted">средний темп</p>
          <div className="ys-grid">
            <div className="ys-cell">
              <span>Средний пульс</span>
              <b>
                {recap.avgHr != null ? `${recap.avgHr} уд/мин` : '—'}
              </b>
            </div>
            <div className="ys-cell">
              <span>Время в беге</span>
              <b>{fmtLongDuration(recap.seconds)}</b>
            </div>
            <div className="ys-cell">
              <span>Набор высоты</span>
              <b>{fmtNumber(recap.elevationGain)} м</b>
            </div>
            <div className="ys-cell">
              <span>Стартов</span>
              <b>{recap.races.length}</b>
            </div>
          </div>
        </SlideShell>
      ),
    });

    // 6b. Пульс покоя и вес
    list.push(...makeHealthSlides());

    // 7. Личные рекорды по дистанциям (по стартам)
    if (recap.records.length > 0) {
      list.push({
        key: 'pr',
        theme: 'pr',
        label: 'Личные рекорды',
        node: (
          <SlideShell recap={recap} theme="pr">
            <span className="ys-eyebrow">Личные рекорды</span>
            <h2 className="ys-title">Лучшее за год</h2>
            <div className="ys-rows">
              {recap.records.map((record) => (
                <div className="ys-row" key={record.label}>
                  <span>{record.label}</span>
                  <b>{fmtSec(record.timeSec)}</b>
                  <small>
                    {[
                      record.name ?? 'Старт',
                      fmtShort(record.date),
                      `${fmtPace(record.paceSec)} /км`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </div>
              ))}
            </div>
          </SlideShell>
        ),
      });
    }

    // 8. Старты года (если были)
    if (recap.races.length > 0) {
      list.push({
        key: 'races',
        theme: 'races',
        label: 'Старты',
        node: (
          <SlideShell recap={recap} theme="races">
            <span className="ys-eyebrow">Старты года</span>
            <h2 className="ys-title">
              {recap.races.length}{' '}
              {pluralRu(recap.races.length, ['старт', 'старта', 'стартов'])}
            </h2>
            <div className="ys-races">
              {recap.races.slice(0, 5).map((race) => (
                <div
                  className="ys-race"
                  key={`${race.date}-${race.name ?? ''}-${race.distanceKm}`}
                >
                  <div className="ys-race-main">
                    <b>{race.name ?? 'Старт'}</b>
                    <small>
                      {fmtShort(race.date)} · {fmtKm(race.distanceKm)} км
                    </small>
                  </div>
                  <div className="ys-race-result">
                    <b>{fmtSec(race.timeSec)}</b>
                    {race.paceSec != null && (
                      <small>{fmtPace(race.paceSec)} /км</small>
                    )}
                  </div>
                </div>
              ))}
              {recap.races.length > 5 && (
                <span className="ys-text ys-text-muted">
                  и ещё {recap.races.length - 5}{' '}
                  {pluralRu(recap.races.length - 5, [
                    'старт',
                    'старта',
                    'стартов',
                  ])}
                </span>
              )}
            </div>
          </SlideShell>
        ),
      });
    }

    // 9. Пригласить друга
    list.push({
      key: 'invite',
      theme: 'invite',
      label: 'Пригласить друга',
      node: (
        <SlideShell recap={recap} theme="invite">
          <span className="ys-eyebrow">Пригласить друга</span>
          <h2 className="ys-title">Бегать веселее вместе</h2>
          <div className="ys-invite-qr">
            {inviteQr ? (
              <img src={inviteQr} alt="QR-код приглашения" />
            ) : (
              <span>QR…</span>
            )}
          </div>
          {referral?.code ? (
            <div className="ys-invite-code">
              <span>Код приглашения</span>
              <b>{referral.code}</b>
            </div>
          ) : (
            <div className="ys-invite-code">
              <span>Сайт</span>
              <b>smthrun.ru</b>
            </div>
          )}
          <p className="ys-text ys-text-muted">
            Наведи камеру или введи код при регистрации в СмитРан.
          </p>
        </SlideShell>
      ),
    });

    // Финальный слайд
    list.push({
      key: 'final',
      theme: 'final',
      label: 'Итог',
      node: (
        <SlideShell recap={recap} theme="final">
          {recap.prevYearKm != null && recap.deltaPct != null ? (
            <>
              <span className="ys-eyebrow">К прошлому году</span>
              <div className="ys-big ys-big-xl">
                {fmtDelta(recap.deltaPct)}
              </div>
              <p className="ys-text ys-text-strong">
                {fmtKm(recap.prevYearKm)} км в {recap.year - 1} году →{' '}
                {fmtKm(recap.km)} км в {recap.year}
              </p>
              <p className="ys-text ys-text-muted">
                {recap.deltaPct > 0
                  ? 'Объём вырос — база стала прочнее.'
                  : recap.deltaPct < 0
                    ? 'Год на восстановление — тоже часть плана.'
                    : 'Объём остался на уровне прошлого года.'}
              </p>
            </>
          ) : (
            <>
              <span className="ys-eyebrow">Следующая глава</span>
              <h2 className="ys-title ys-title-lg">{recap.year + 1}</h2>
              <p className="ys-text">
                {fmtKmBig(recap.km)} км позади. Впереди — новые километры,
                старты и личные вершины.
              </p>
            </>
          )}
          <div className="ys-final-mark">
            <AppIcon name="emoji_events" size={26} />
            <span>Беговой год в СмитРан</span>
          </div>
        </SlideShell>
      ),
    });

    return list;
  }, [recap, maxMonthKm, scale, heatmap, inviteQr, referral]);

  const scrollToSlide = useCallback(
    (index: number, behavior: ScrollBehavior = 'smooth') => {
      const container = scrollRef.current;
      const el = slideRefs.current[index];
      if (!container || !el) return;
      const left =
        el.offsetLeft -
        container.offsetLeft -
        (container.clientWidth - el.clientWidth) / 2;
      container.scrollTo({ left: Math.max(0, left), behavior });
    },
    []
  );

  const go = useCallback(
    (delta: number) => {
      const next = Math.max(0, Math.min(slides.length - 1, active + delta));
      setActive(next);
      scrollToSlide(next);
    },
    [active, slides.length, scrollToSlide]
  );

  const onScroll = useCallback(() => {
    const container = scrollRef.current;
    if (!container) return;
    const center =
      container.scrollLeft +
      container.clientWidth / 2 -
      container.offsetLeft;
    let nearest = 0;
    let best = Number.POSITIVE_INFINITY;
    slideRefs.current.forEach((el, index) => {
      if (!el) return;
      const elCenter = el.offsetLeft + el.clientWidth / 2;
      const dist = Math.abs(elCenter - center);
      if (dist < best) {
        best = dist;
        nearest = index;
      }
    });
    setActive(nearest);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        go(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        go(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const renderSlide = useCallback(
    async (
      el: HTMLElement,
      mime: string,
      quality?: number
    ): Promise<{ blob: Blob; width: number; height: number } | null> => {
      await document.fonts.ready;
      const html2canvas = (await import('html2canvas')).default;
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      const scale = Math.max(2, 1080 / width);
      const canvas = await html2canvas(el, {
        scale,
        backgroundColor: '#12161f',
        useCORS: true,
        logging: false,
        width,
        height,
        // Важно: реальные размеры окна, а не слайда — иначе vw-единицы и
        // медиазапросы в клоне html2canvas пересчитываются под ширину слайда
        // и слайд выходит уменьшенным.
        windowWidth: window.innerWidth,
        windowHeight: window.innerHeight,
        scrollX: 0,
        scrollY: 0,
        onclone: (doc) => {
          const container = doc.querySelector<HTMLElement>(
            '.year-story-scroll'
          );
          if (container) container.scrollLeft = 0;
        },
      });
      const dims = { width: canvas.width, height: canvas.height };
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, mime, quality)
      );
      canvas.width = 0;
      canvas.height = 0;
      return blob ? { blob, ...dims } : null;
    },
    []
  );

  const slideInviteReady = () => {
    if (slides[active]?.key === 'invite' && !inviteQr) {
      setError('QR-код ещё готовится — попробуйте через секунду');
      return false;
    }
    return true;
  };

  const saveCurrent = async () => {
    const el = slideRefs.current[active];
    if (!el || !slideInviteReady()) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const shot = await renderSlide(el, 'image/png');
      if (!shot) throw new Error('no_blob');
      const url = URL.createObjectURL(shot.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `smthrun-itogi-${recap.year}-${String(active + 1).padStart(
        2,
        '0'
      )}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      setNotice('Слайд сохранён в загрузки');
    } catch {
      setError('Не удалось сохранить слайд');
    } finally {
      setSaving(false);
    }
  };

  const tgCaps = getTelegramShareCaps();
  const slideShareTitle = () => {
    const label = slides[active]?.label?.trim();
    return `Итоги ${recap.year}${label ? ` · ${label}` : ''}`;
  };
  const slideShareDescription = () =>
    `Итоги года ${recap.year}: ${fmtKmBig(recap.km)} км, ${recap.runs} ${pluralRu(
      recap.runs,
      ['пробежка', 'пробежки', 'пробежек']
    )}, ${recap.activeDays} ${pluralRu(
      recap.activeDays,
      ['день', 'дня', 'дней']
    )} с бегом.`;

  const makeChatFrame = async (
    story: { blob: Blob; width: number; height: number }
  ): Promise<{ blob: Blob; width: number; height: number }> => {
    const url = URL.createObjectURL(story.blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('image_load_failed'));
        image.src = url;
      });
      const W = 1080;
      const H = 1350;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return story;
      const cover = Math.max(W / img.width, H / img.height);
      ctx.save();
      try {
        ctx.filter = 'blur(26px)';
      } catch {
        /* фильтр не критичен */
      }
      ctx.drawImage(
        img,
        (W - img.width * cover) / 2,
        (H - img.height * cover) / 2,
        img.width * cover,
        img.height * cover
      );
      ctx.restore();
      ctx.fillStyle = 'rgba(10, 13, 19, 0.45)';
      ctx.fillRect(0, 0, W, H);
      const fit = Math.min(W / img.width, H / img.height) * 0.96;
      const dw = img.width * fit;
      const dh = img.height * fit;
      const dx = (W - dw) / 2;
      const dy = (H - dh) / 2;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 30;
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.9)
      );
      return blob ? { blob, width: W, height: H } : story;
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const shareSlideTelegramChat = async () => {
    const el = slideRefs.current[active];
    if (!el || !tgCaps.canChat || !slideInviteReady()) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const shot = await renderSlide(el, 'image/jpeg', 0.9);
      if (!shot) throw new Error('no_blob');
      const framed = await makeChatFrame(shot);
      await shareCardToTelegramChat({
        kind: 'year',
        title: slideShareTitle(),
        description: slideShareDescription(),
        blob: framed.blob,
        width: framed.width,
        height: framed.height,
        initData: tgCaps.initData,
        onShared: () => setNotice('Слайд отправлен в Telegram.'),
      });
    } catch (err) {
      setError(telegramShareErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const shareSlideTelegramStory = async () => {
    const el = slideRefs.current[active];
    if (!el || !tgCaps.canStory || !slideInviteReady()) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const shot = await renderSlide(el, 'image/jpeg', 0.9);
      if (!shot) throw new Error('no_blob');
      await shareCardToTelegramStory({
        kind: 'year',
        title: slideShareTitle(),
        description: slideShareDescription(),
        imageBlob: shot.blob,
        imageWidth: shot.width,
        imageHeight: shot.height,
        storyBlob: shot.blob,
        storyWidth: shot.width,
        storyHeight: shot.height,
        initData: tgCaps.initData,
      });
      setNotice('Открыли редактор истории — опубликуй её в Telegram.');
    } catch (err) {
      setError(telegramShareErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="year-story">
      <div className="year-story-bar">
        <div className="year-story-progress" aria-hidden="true">
          {slides.map((slide, index) => (
            <button
              key={slide.key}
              type="button"
              className={`year-story-seg${
                index < active ? ' is-done' : ''
              }${index === active ? ' is-active' : ''}`}
              tabIndex={-1}
              onClick={() => {
                setActive(index);
                scrollToSlide(index);
              }}
            />
          ))}
        </div>
        <span className="year-story-counter">
          {active + 1} / {slides.length}
        </span>
      </div>

      <div className="year-story-stage">
        <button
          type="button"
          className="year-story-arrow is-prev"
          aria-label="Предыдущий слайд"
          disabled={active === 0}
          onClick={() => go(-1)}
        >
          <AppIcon name="chevron_left" size={24} />
        </button>
        <div
          className="year-story-scroll"
          ref={scrollRef}
          onScroll={onScroll}
          aria-label="Слайды итогов года"
        >
          {slides.map((slide, index) => {
            const job = isOwner ? slideVideoJob(slide.key) : null;
            const jobBusy =
              job?.status === 'queued' || job?.status === 'rendering';
            const videos = job?.result?.videos ?? [];
            return (
              <div className="year-slide-item" key={slide.key}>
                <section
                  ref={(el) => {
                    slideRefs.current[index] = el;
                  }}
                  className={`year-slide ys-slide-${slide.theme}`}
                  aria-roledescription="slide"
                  aria-label={`${index + 1} из ${slides.length}: ${slide.label}`}
                >
                  {slide.node}
                </section>
                {isOwner && (
                  <div className="year-slide-video">
                    <Button
                      size="small"
                      outlined
                      loading={videoBusyKey === slide.key}
                      disabled={Boolean(videoBusyKey) || jobBusy}
                      onClick={() => void createSlideVideo(slide.key, slide.label)}
                    >
                      <AppIcon name="movie" size={15} />
                      <span>
                        {jobBusy
                          ? job?.status === 'rendering'
                            ? 'Рендерим видео…'
                            : 'Видео в очереди…'
                          : job?.status === 'done'
                            ? 'Создать видео ещё раз'
                            : 'Создать видео'}
                      </span>
                    </Button>
                    {job?.status === 'done' && videos.length > 0 && (
                      <div className="year-slide-video-links">
                        {videos.map((video) => (
                          <a
                            key={video.slug}
                            href={video.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {video.theme === 'light'
                              ? 'светлая'
                              : video.theme === 'tiktok'
                                ? 'TikTok'
                                : 'тёмная'}{' '}
                            MP4
                          </a>
                        ))}
                      </div>
                    )}
                    {job?.status === 'failed' && (
                      <span className="year-slide-video-err">
                        Ошибка рендера — можно повторить
                      </span>
                    )}
                    {job && job.status !== 'rendering' && (
                      <Button
                        size="small"
                        text
                        severity="danger"
                        icon="pi pi-trash"
                        loading={videoDeleteKey === slide.key}
                        disabled={videoDeleteKey != null}
                        onClick={() => void deleteSlideVideo(slide.key, job.id)}
                      >
                        Удалить видео
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <button
          type="button"
          className="year-story-arrow is-next"
          aria-label="Следующий слайд"
          disabled={active === slides.length - 1}
          onClick={() => go(1)}
        >
          <AppIcon name="chevron_right" size={24} />
        </button>
      </div>

      <div className="year-story-dots" aria-hidden="true">
        {slides.map((slide, index) => (
          <span
            key={slide.key}
            className={`year-story-dot${index === active ? ' is-active' : ''}`}
          />
        ))}
      </div>

      <div className="year-story-actions">
        <Button disabled={saving} onClick={() => void saveCurrent()}>
          <AppIcon name="download" size={17} />
          <span>{saving ? 'Сохраняем…' : 'Сохранить слайд'}</span>
        </Button>
        {tgCaps.canChat && (
          <Button
            outlined
            disabled={saving}
            onClick={() => void shareSlideTelegramChat()}
          >
            <AppIcon name="send" size={17} />
            <span>В чат Telegram</span>
          </Button>
        )}
        {tgCaps.canStory && (
          <Button
            outlined
            disabled={saving}
            onClick={() => void shareSlideTelegramStory()}
          >
            <AppIcon name="auto_awesome" size={17} />
            <span>В историю Telegram</span>
          </Button>
        )}
        <span className="year-story-hint">
          Листай свайпом, стрелками или клавишами ← →
        </span>
      </div>
      {(notice || error) && (
        <div className={error ? 'year-story-msg is-error' : 'year-story-msg'}>
          {error ?? notice}
        </div>
      )}
    </div>
  );
}
