// src/pages/TrainingPage.tsx
//
// «Тренировки»: параметры атлета, общий план подготовки и пробежки из всех источников.
// Список листается из базы, детали пробежки (пульс, темп, сплиты) — по запросу.

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';

import StrengthPanel from '../components/StrengthPanel';

import {
  api,
  type TrainingRun,
  type TrainingRunDetail,
  type Shoe,
} from '../api';
import AppIcon from '../components/AppIcon';
import RunQualityAsk from '../components/RunQualityAsk';
import ShareCardDialog, {
  renderRunCardBlob,
} from '../components/ShareCardDialog';
import { blobToDataUrl } from '../lib/shareCard';
import PeriodCardDialog from '../components/PeriodCardDialog';
import AnnouncementBell from '../components/AnnouncementBell';
import BrandHome from '../components/BrandHome';
import { GlobalPlanView } from './GlobalPlanPage';
import TrainingParams from '../components/TrainingParams';
import OwnerDaily from '../components/OwnerDaily';
import KnowledgeCard from '../components/KnowledgeCard';
import ForecastDataNote from '../components/ForecastDataNote';
import FitnessPanel from '../components/FitnessPanel';
import RunsLoadSummary from '../components/RunsLoadSummary';
import BestEffortsPanel from '../components/BestEffortsPanel';
import InsightsPanel from '../components/InsightsPanel';
import AnalysisSummary from '../components/AnalysisSummary';
import TotalsPanel from '../components/TotalsPanel';
import { metrikaGoal } from '../lib/metrica';
import { fmtDay, fmtShort, km } from '../lib/format';
import { learnPath } from '../lib/router';
import { haptic } from '../lib/haptics';
import LogoSpinner from '../components/LogoSpinner';

async function fileToPhotoDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('image_load_failed'));
      el.src = url;
    });
    const maxSide = 2400;
    const scale = Math.min(
      1,
      maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
    );
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas_unavailable');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.9);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type TrainingTab =
  | 'plan'
  | 'runs'
  | 'fitness'
  | 'stats'
  | 'best'
  | 'totals'
  | 'strength'
  | 'daily'
  | 'settings';

interface Props {
  isOwner: boolean;
  proAccess?: boolean;
  proPlansEnabled?: boolean;
  focusCurrentWeek?: boolean;
  onFocusCurrentWeekHandled?: () => void;
  /** Вкладка, открытая по ссылке/кнопке с главной (например, fitness/totals). */
  initialTab?: TrainingTab | null;
  /** Пробежка, детали которой нужно открыть сразу (deep link из ЛК). */
  initialRunTrackId?: string | null;
  onBack: () => void;
  onOpenAccount: () => void;
  onOpenImport: () => void;
  onOpenPrepare: () => void;
  onOpenRace: (raceId: string) => void;
  onHome: () => void;
  noindex?: boolean;
}

const PAGE_SIZE = 20;

function fmt(sec: number | null): string {
  if (sec == null) return '—';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

function RunChart({
  values,
  color,
  label,
  unit,
}: {
  values: (number | null)[];
  color: string;
  label: string;
  unit?: string;
}) {
  const nums = values.map((value) =>
    value == null ? null : Number(value)
  );
  const valid = nums.filter((value): value is number => value != null);
  if (valid.length < 2) return null;

  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const range = max - min || 1;
  const width = 600;
  const height = 80;
  const points = nums
    .map((value, index) => {
      if (value == null) return null;
      const x = (index / (nums.length - 1)) * width;
      const y = height - ((value - min) / range) * (height - 8) - 4;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .filter(Boolean)
    .join(' ');

  return (
    <div className="run-chart">
      <div className="run-chart-head">
        <span>{label}</span>
        <span>
          {Math.round(min)}–{Math.round(max)} {unit ?? ''}
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

const EFFORT_LABELS: Record<string, string> = {
  recovery: 'восстановление',
  easy: 'лёгкая',
  tempo: 'темповая',
  intervals: 'интервалы',
  long: 'длинная',
  race: 'забег',
};

function strideLength(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '~100 м';
  if (meters >= 1000) {
    return `~${(meters / 1000).toFixed(1).replace('.0', '')} км`;
  }
  return `~${Math.round(meters / 10) * 10} м`;
}

function stridePace(secPer100m: number): string {
  const pace = Math.round(secPer100m * 10);
  return `${Math.floor(pace / 60)}:${String(pace % 60).padStart(2, '0')}/км`;
}

export default function TrainingPage({
  isOwner,
  proAccess = false,
  proPlansEnabled = false,
  focusCurrentWeek = false,
  onFocusCurrentWeekHandled,
  initialTab = null,
  initialRunTrackId = null,
  noindex = false,
  onBack,
  onOpenAccount,
  onOpenImport,
  onOpenPrepare,
  onOpenRace,
  onHome,
}: Props) {
  const canSeeAnalytics = !proPlansEnabled || isOwner || proAccess;
  useEffect(() => {
    if (!noindex) return;
    let meta = document.head.querySelector<HTMLMetaElement>(
      'meta[name="robots"]'
    );
    const created = !meta;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      meta.content = 'noindex,nofollow';
      document.head.appendChild(meta);
    } else {
      meta.content = 'noindex,nofollow';
    }
    return () => {
      if (created && meta) meta.remove();
    };
  }, [noindex]);

  const [runs, setRuns] = useState<TrainingRun[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [runsError, setRunsError] = useState<string | null>(null);  // Ошибка «нет устройства» — показываем не текст, а действие.
  const [runsDeviceError, setRunsDeviceError] = useState(false);
  const [rpeWhyOpen, setRpeWhyOpen] = useState(false);

  const [loadingRuns, setLoadingRuns] = useState(false);

  // Оценки и заметки по trackId записи тренировки.
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [rpeFor, setRpeFor] = useState<string | null>(null);
  const [runFilter, setRunFilter] = useState<'all' | 'unrated' | 'noted'>(
    'all'
  );
  const resolveTab = (requested: TrainingTab | null): TrainingTab => {
    if (!requested) return 'plan';
    // «Нагрузка», «Лучшие»/«Итоги» открываются в «Анализе».
    if (requested === 'fitness') return canSeeAnalytics ? 'stats' : 'plan';
    if (requested === 'best' || requested === 'totals') {
      return canSeeAnalytics ? 'stats' : 'plan';
    }
    if (requested === 'stats' && !canSeeAnalytics) return 'plan';
    if (
      (requested === 'strength' || requested === 'daily') &&
      !(isOwner || proAccess)
    ) {
      return 'plan';
    }
    return requested;
  };
  const [tab, setTab] = useState<TrainingTab>(() =>
    resolveTab(initialTab)
  );

  useEffect(() => {
    metrikaGoal('training_open');
  }, []);

  useEffect(() => {
    if (initialTab) {
      setTab(resolveTab(initialTab));
      if (initialTab === 'totals') setAnalysisSection('totals');
      else if (initialTab === 'best') setAnalysisSection('efforts');
      else if (initialTab === 'fitness') setAnalysisSection('load');
      else if (initialTab === 'stats') setAnalysisSection('summary');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTab, canSeeAnalytics]);

  const [analysisSection, setAnalysisSection] = useState<
    'summary' | 'load' | 'totals' | 'form' | 'efforts'
  >(() =>
    initialTab === 'totals'
      ? 'totals'
      : initialTab === 'best'
        ? 'efforts'
        : initialTab === 'fitness'
          ? 'load'
          : 'summary'
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  useEffect(() => {
    api
      .accountShoes()
      .then((res) => setShoes(res.items))
      .catch(() => undefined);
  }, []);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  // Питание и вода: только для длинных, если включено в параметрах.
  const [nutritionEnabled, setNutritionEnabled] = useState(false);
  const [nutrition, setNutrition] = useState<
    Record<string, { carbs: number | null; fluid: number | null; sodium: number | null; gi: boolean }>
  >({});
  const [nutritionFor, setNutritionFor] = useState<string | null>(null);
  const [nutritionDraft, setNutritionDraft] = useState<{
    carbs: number | null;
    fluid: number | null;
    sodium: number | null;
    gi: boolean;
  }>({ carbs: null, fluid: null, sodium: null, gi: false });

  // Детали пробежки.
  const [detailFor, setDetailFor] = useState<string | null>(null);
  const [detail, setDetail] = useState<TrainingRunDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [shoes, setShoes] = useState<Shoe[]>([]);
  const [shoeBusy, setShoeBusy] = useState(false);
  const [shoeNotice, setShoeNotice] = useState<string | null>(null);
  const [fitnessRefresh, setFitnessRefresh] = useState(0);
  const [streamSyncBusy, setStreamSyncBusy] = useState(false);
  const streamQueueRef = useRef<Set<string>>(new Set());
  const streamRunningRef = useRef(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [periodCardOpen, setPeriodCardOpen] = useState(false);
  const autoOpenedRunRef = useRef<string | null>(null);
  const [runPhotoUrl, setRunPhotoUrl] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const ratedCount = Object.values(ratings).filter((value) => value > 0).length;
  const unratedCount = runs.filter(
    (run) => !(ratings[run.trackId] > 0)
  ).length;
  const notedCount = runs.filter((run) => Boolean(notes[run.trackId])).length;
  const nextUnratedRun =
    runs.find((run) => !(ratings[run.trackId] > 0)) ?? null;
  const visibleRuns =
    runFilter === 'unrated'
      ? runs.filter((run) => !(ratings[run.trackId] > 0))
      : runFilter === 'noted'
        ? runs.filter((run) => Boolean(notes[run.trackId]))
        : runs;
  const rpeRun = rpeFor
    ? runs.find((item) => item.trackId === rpeFor) ?? null
    : null;
  const rpeValue = rpeRun ? ratings[rpeRun.trackId] ?? 0 : 0;
  const noteRun = noteFor
    ? runs.find((item) => item.trackId === noteFor) ?? null
    : null;
  const noteExists = noteRun ? Boolean(notes[noteRun.trackId]) : false;

  const flushStreamQueue = useCallback(async () => {
    if (streamRunningRef.current) return;
    streamRunningRef.current = true;
    setStreamSyncBusy(true);
    try {
      while (streamQueueRef.current.size > 0) {
        const batch = Array.from(streamQueueRef.current).slice(0, 10);
        for (const id of batch) streamQueueRef.current.delete(id);
        try {
          const res = await api.trainingAnalyticsSync({ trackIds: batch });
          const synced = new Set(res.syncedTrackIds ?? []);
          if (synced.size > 0) {
            setRuns((prev) =>
              prev.map((run) =>
                synced.has(run.trackId)
                  ? { ...run, hasStreams: true }
                  : run
              )
            );
            setFitnessRefresh((value) => value + 1);
          }
        } catch {
          // Не зацикливаемся: следующая порция или обновление списка повторит.
        }
      }
    } finally {
      streamRunningRef.current = false;
      setStreamSyncBusy(false);
    }
  }, []);

  const queueStreamSync = useCallback(
    (items: TrainingRun[]) => {
      const missing = items
        .filter((run) => run.hasStreams === false)
        .map((run) => run.trackId);
      if (missing.length === 0) return;
      for (const id of missing) streamQueueRef.current.add(id);
      void flushStreamQueue();
    },
    [flushStreamQueue]
  );

  const loadPage = useCallback(async (before: string | null) => {
    setLoadingRuns(true);
    setRunsError(null);
    try {
      const [page, feedback] = await Promise.all([
        api.trainingRuns({ limit: PAGE_SIZE, before }),
        before
          ? Promise.resolve(null)
          : api.trainingFeedback().catch(() => null),
      ]);
      setRuns((prev) => (before ? [...prev, ...page.items] : page.items));
      setNextBefore(page.nextBefore);
      queueStreamSync(page.items);
      if (feedback) {
        const nextRatings: Record<string, number> = {};
        const nextNotes: Record<string, string> = {};
        const nextNutrition: Record<
          string,
          { carbs: number | null; fluid: number | null; sodium: number | null; gi: boolean }
        > = {};
        for (const item of feedback.items) {
          if (item.rating != null) nextRatings[item.externalId] = item.rating;
          if (item.note) nextNotes[item.externalId] = item.note;
          if (item.nutrition && Object.keys(item.nutrition).length > 0) {
            nextNutrition[item.externalId] = {
              carbs: item.nutrition.carbs ?? null,
              fluid: item.nutrition.fluid ?? null,
              sodium: item.nutrition.sodium ?? null,
              gi: item.nutrition.gi === true,
            };
          }
        }
        setRatings(nextRatings);
        setNotes(nextNotes);
        setNutrition(nextNutrition);
      }
    } catch (err) {
      const code = (err as { message?: string }).message ?? '';
      const needsDevice =
        code === 'zepp_not_linked' ||
        code === 'zepp_not_configured' ||
        code === 'zepp_meta_incomplete';
      setRunsDeviceError(needsDevice);
      setRunsError(
        needsDevice
          ? null
          : before
            ? 'Не удалось загрузить ещё.'
            : 'Не удалось загрузить пробежки. Проверь связь.'
      );
    } finally {
      setLoadingRuns(false);
    }
  }, [queueStreamSync]);

  useEffect(() => {
    void loadPage(null);
  }, [loadPage]);

  useEffect(() => {
    api
      .trainingSettings()
      .then((res) => setNutritionEnabled(res.settings.nutritionEnabled))
      .catch(() => undefined);
  }, []);

  const rateRun = async (run: TrainingRun, value: number) => {
    const current = ratings[run.trackId] ?? 0;
    const next = current === value ? 0 : value;
    const snapshot = ratings;
    setRatings((prev) => {
      const copy = { ...prev };
      if (next > 0) copy[run.trackId] = next;
      else delete copy[run.trackId];
      return copy;
    });
    haptic(6);
    try {
      await api.saveRunFeedback(run.trackId, {
        rating: next > 0 ? next : null,
        runDate: run.date,
        note: notes[run.trackId] ?? null,
      });
    } catch {
      setRatings(snapshot);
      setRunsError('Не удалось сохранить оценку');
    }
  };

  const openNote = (run: TrainingRun) => {
    setNoteFor(run.trackId);
    setNoteDraft(notes[run.trackId] ?? '');
  };

  const saveNote = async (run: TrainingRun) => {
    const text = noteDraft.trim();
    const prevNotes = notes;
    setNotes((prev) => {
      const copy = { ...prev };
      if (text) copy[run.trackId] = text;
      else delete copy[run.trackId];
      return copy;
    });
    setNoteFor(null);
    setNoteBusy(true);
    try {
      await api.saveRunFeedback(run.trackId, {
        rating: ratings[run.trackId] ?? null,
        runDate: run.date,
        note: text || null,
      });
    } catch {
      setNotes(prevNotes);
      setRunsError('Не удалось сохранить заметку');
    } finally {
      setNoteBusy(false);
    }
  };

  const clearNote = async (run: TrainingRun) => {
    setNoteBusy(true);
    try {
      await api.saveRunFeedback(run.trackId, {
        rating: ratings[run.trackId] ?? null,
        runDate: run.date,
        note: null,
      });
      setNotes((prev) => {
        const copy = { ...prev };
        delete copy[run.trackId];
        return copy;
      });
      setNoteFor(null);
    } catch {
      setRunsError('Не удалось удалить заметку');
    } finally {
      setNoteBusy(false);
    }
  };

  const openNutrition = (run: TrainingRun) => {
    const saved = nutrition[run.trackId];
    setNutritionDraft(
      saved ?? { carbs: null, fluid: null, sodium: null, gi: false }
    );
    setNutritionFor(run.trackId);
  };

  const saveNutrition = async (run: TrainingRun) => {
    const value = { ...nutritionDraft };
    setNutrition((prev) => ({ ...prev, [run.trackId]: value }));
    setNutritionFor(null);
    try {
      await api.saveRunFeedback(run.trackId, {
        rating: ratings[run.trackId] ?? null,
        runDate: run.date,
        note: notes[run.trackId] ?? null,
        nutrition: value,
      });
    } catch {
      setRunsError('Не удалось сохранить питание');
    }
  };

  const openDetail = async (run: TrainingRun) => {
    setDetailFor(run.trackId);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    setPhotoNotice(null);
    setPhotoError(null);
    setRunPhotoUrl((prev) => {
      if (prev?.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
    try {
      const res = await api.trainingRunDetail(run.trackId);
      setDetail(res);
      if (res.error) {
        setDetailError('Детали пробежки временно недоступны.');
      }
      if (isOwner) {
        void api
          .trainingRunPhoto(run.trackId)
          .then((blob) => {
            const url = URL.createObjectURL(blob);
            setRunPhotoUrl((prev) => {
              if (prev?.startsWith('blob:')) URL.revokeObjectURL(prev);
              return url;
            });
          })
          .catch(() => undefined);
      }
    } catch {
      setDetailError('Не удалось загрузить детали пробежки.');
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setDetailFor(null);
    setDetail(null);
    setDetailError(null);
    setShoeNotice(null);
    setCardOpen(false);
    setPhotoNotice(null);
    setPhotoError(null);
    setRunPhotoUrl((prev) => {
      if (prev?.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
  };

  useEffect(() => {
    if (!initialRunTrackId || autoOpenedRunRef.current === initialRunTrackId) {
      return;
    }
    autoOpenedRunRef.current = initialRunTrackId;
    void openDetail({ trackId: initialRunTrackId } as TrainingRun);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRunTrackId]);

  const handleRunPhotoFile = async (file: File) => {
    if (!file || !detail) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Нужен файл изображения (JPG или PNG).');
      return;
    }
    setPhotoBusy(true);
    setPhotoError(null);
    setPhotoNotice(null);
    try {
      const dataUrl = await fileToPhotoDataUrl(file);
      const trackId = detail.summary.trackId;
      const cards: { post: string[]; story: string[] } = {
        post: [],
        story: [],
      };
      try {
        for (const template of ['stats', 'chart', 'track'] as const) {
          for (const variant of [
            { format: 'portrait' as const, minimalInfo: false, target: 'post' as const },
            { format: 'story' as const, minimalInfo: true, target: 'story' as const },
          ]) {
            const blob = await renderRunCardBlob({
              run: detail,
              format: variant.format,
              template,
              photoSrc: dataUrl,
              minimalInfo: variant.minimalInfo,
            });
            if (blob) cards[variant.target].push(await blobToDataUrl(blob));
          }
        }
      } catch {
        /* если браузер не смог нарисовать карточки — сервер соберёт запасной вариант */
      }
      const hasCards = cards.post.length > 0 || cards.story.length > 0;
      const res = await api.uploadTrainingRunPhoto(
        trackId,
        dataUrl,
        new Date(file.lastModified || Date.now()).toISOString(),
        hasCards ? cards : undefined
      );
      setRunPhotoUrl((prev) => {
        if (prev?.startsWith('blob:')) URL.revokeObjectURL(prev);
        return dataUrl;
      });
      const pub = res.publication;
      if (res.publishError) {
        setPhotoError(
          `Фото добавлено, но карточки в VK не поставлены в очередь: ${res.publishError}`
        );
      } else if (pub?.status === 'queued') {
        const mins = pub.scheduledAt
          ? Math.max(
              0,
              Math.round((Date.parse(pub.scheduledAt) - Date.now()) / 60000)
            )
          : null;
        setPhotoNotice(
          `Фото добавлено. В VK уйдут набором: пост 4:5 — цифры, график, трек; истории 9:16 — тот же набор${
            mins ? ` — через ${mins} мин.` : '.'
          }`
        );
      } else if (pub?.status === 'already_published') {
        setPhotoNotice(
          'Фото добавлено. Пробежка уже опубликована в VK — повторно не отправляю.'
        );
      } else if (pub?.status === 'skipped' && pub.reason === 'autopost_disabled') {
        setPhotoNotice(
          'Фото добавлено. Автопубликация в VK выключена в ЛК → Соцсети.'
        );
      } else {
        setPhotoNotice('Фото добавлено.');
      }
    } catch (err) {
      const code = (err as { message?: string }).message;
      setPhotoError(
        code === 'bad_photo'
          ? 'Не удалось обработать фото (слишком большое или неподдерживаемый формат).'
          : 'Не удалось загрузить фото пробежки.'
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const changeDetailShoe = async (shoeId: string) => {
    if (!detail || shoeBusy) return;
    setShoeBusy(true);
    setShoeNotice(null);
    const value = shoeId || null;
    try {
      await api.trainingRunShoe(detail.summary.trackId, value);
      const shoeName =
        shoes.find((item) => item.id === value)?.name ?? null;
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              summary: { ...prev.summary, shoeId: value, shoeName },
            }
          : prev
      );
      setShoeNotice('Сохранено');
    } catch {
      setShoeNotice('Не удалось сохранить');
    } finally {
      setShoeBusy(false);
    }
  };

  return (
    <div className="timeline">
      <h1 className="sr-only">Тренировки</h1>
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="sprint" label="Тренировки" onClick={onHome} />
        <div className="header-spacer" />
        <AnnouncementBell showBell={false} />
        <Button rounded text aria-label="Забеги" onClick={onOpenPrepare}>
          <AppIcon name="emoji_events" size={20} />
        </Button>
        <Button rounded text aria-label="Аккаунт" onClick={onOpenAccount}>
          <AppIcon name="manage_accounts" size={20} />
        </Button>
      </header>

      <main className="timeline-main prep-main">
        <div className="prep-tabs training-tabs" role="tablist" aria-label="Разделы тренировок">
          {[
            { key: 'plan' as const, label: 'План' },
            { key: 'runs' as const, label: 'Пробежки' },
            ...(canSeeAnalytics
              ? [{ key: 'stats' as const, label: 'Анализ' }]
              : []),
            ...(isOwner || proAccess
              ? [
                  { key: 'strength' as const, label: 'Силовые' },
                  { key: 'daily' as const, label: 'Питание' },
                ]
              : []),
            { key: 'settings' as const, label: 'Настройки' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              className={`prep-tab${tab === item.key ? ' is-active' : ''}`}
              onClick={(event) => {
                setTab(item.key);
                // прокручиваем вкладку в видимую зону при переполнении
                event.currentTarget.scrollIntoView({
                  inline: 'center',
                  block: 'nearest',
                  behavior: 'smooth',
                });
              }}
            >
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {tab === 'plan' && (
          <>
            <ForecastDataNote onOpenAccount={onOpenImport} />
            <GlobalPlanView
              isOwner={isOwner}
              proAccess={proAccess}
              onOpenPrepare={onOpenPrepare}
              onOpenRace={onOpenRace}
              focusCurrentWeek={focusCurrentWeek}
              onFocusCurrentWeekHandled={onFocusCurrentWeekHandled}
            />
            <KnowledgeCard />
          </>
        )}

        {tab === 'stats' && canSeeAnalytics && (
          <div className="stats-stack">
            <div
              className="prep-tabs analysis-tabs"
              role="tablist"
              aria-label="Разделы анализа"
            >
              {(
                [
                  ['summary', 'Сводка'],
                  ['load', 'Нагрузка'],
                  ['form', 'Форма'],
                  ['efforts', 'Отрезки и темпы'],
                  ['totals', 'Итоги'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={analysisSection === key}
                  className={`prep-tab${
                    analysisSection === key ? ' is-active' : ''
                  }`}
                  onClick={() => setAnalysisSection(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            {analysisSection === 'summary' && (
              <AnalysisSummary
                onOpenForm={() => setAnalysisSection('form')}
                onOpenLoad={() => setAnalysisSection('load')}
                onOpenTotals={() => setAnalysisSection('totals')}
              />
            )}
            {analysisSection === 'load' && (
              <FitnessPanel refreshKey={fitnessRefresh} />
            )}
            {analysisSection === 'totals' && (
              <TotalsPanel
                headerAction={
                  isOwner ? (
                    <>
                      <span className="fitness-muted">
                        Итоги периода: сторис и лента
                      </span>
                      <Button
                        size="small"
                        outlined
                        onClick={() => setPeriodCardOpen(true)}
                      >
                        <AppIcon name="share" size={16} />
                        Карточка для соцсетей
                      </Button>
                    </>
                  ) : undefined
                }
              />
            )}
            {analysisSection === 'form' && (
              <InsightsPanel refreshKey={fitnessRefresh} />
            )}
            {analysisSection === 'efforts' && <BestEffortsPanel />}
          </div>
        )}

        {tab === 'daily' && (isOwner || proAccess) && <OwnerDaily />}

        {tab === 'settings' && <TrainingParams isOwner={isOwner} />}

        {tab === 'strength' && (isOwner || proAccess) && <StrengthPanel />}

        {tab === 'runs' && (
        <>
        <ForecastDataNote onOpenAccount={onOpenImport} />
        {canSeeAnalytics && (
          <RunsLoadSummary
            refreshKey={fitnessRefresh}
            onOpenLoad={() => {
              setTab('stats');
              setAnalysisSection('load');
            }}
          />
        )}
        <section className="prep-panel prep-panel-static">
          <div className="prep-panel-body">
            {streamSyncBusy && (
              <div className="run-streams-sync">
                <LogoSpinner variant="dots" label="Загрузка потоков" />
                <span>
                  Догружаем секундные потоки для показанных пробежек…
                </span>
              </div>
            )}
            {runs.length > 0 && (
              <div className="rpe-compact">
                <div className="rpe-compact-row">
                  <span
                    className="rpe-counter"
                    title="RPE помогает модели отличать усилие от лёгкого бега"
                  >
                    RPE {Math.min(ratedCount, 5)}/5
                  </span>
                  <span className="rpe-compact-text">
                    Оценено {ratedCount} из {runs.length}
                    {unratedCount > 0 ? ` · без оценки ${unratedCount}` : ''}
                    {notedCount > 0 ? ` · с заметкой ${notedCount}` : ''}.
                    {ratedCount < 5
                      ? ' Пять оценок — модель точнее поймёт темп и зоны.'
                      : ' Оценок достаточно — модель учитывает усилие.'}
                  </span>
                  {nextUnratedRun && (
                    <Button
                      size="small"
                      outlined
                      onClick={() => setRpeFor(nextUnratedRun.trackId)}
                    >
                      Оценить следующую
                    </Button>
                  )}
                  <button
                    type="button"
                    className="rpe-why-toggle"
                    aria-expanded={rpeWhyOpen}
                    aria-controls="rpe-why-body"
                    onClick={() => setRpeWhyOpen((value) => !value)}
                  >
                    <span>Зачем RPE?</span>
                    <AppIcon
                      name={rpeWhyOpen ? 'expand_less' : 'expand_more'}
                      size={18}
                    />
                  </button>
                </div>
                {rpeWhyOpen && (
                  <div className="rpe-why-body" id="rpe-why-body">
                    <p>
                      Пульс не отличает усилие от жары, горок и усталости —
                      RPE показывает, насколько тяжело было на самом деле.
                    </p>
                    <p>
                      С RPE модель калибрует зоны и точнее прогнозирует темп.
                      Без оценки пробежка считается лёгкой по умолчанию.
                    </p>
                    <p className="rpe-why-more">
                      <a className="term-link" href={learnPath('rpe')}>
                        Подробнее о RPE в энциклопедии →
                      </a>
                    </p>
                    <p className="rpe-why-more">
                      <a
                        className="term-link"
                        href={learnPath('dnevnik-posle-probezhki')}
                      >
                        Как заметки помогают видеть динамику →
                      </a>
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="runs-list-head">
              <div className="runs-list-head-text">
                <h2 className="fitness-title">Пробежки</h2>
                <p className="fitness-sub">
                  Нажми на пробежку — пульс, темп и сплиты.
                </p>
              </div>
              <Button
                size="small"
                text
                className="runs-refresh-btn"
                disabled={loadingRuns}
                onClick={() => void loadPage(null)}
              >
                <AppIcon name="refresh" size={16} />
                <span>{loadingRuns ? 'Обновляем…' : 'Обновить'}</span>
              </Button>
            </div>

            {runs.length > 0 && (
              <div
                className="runs-filter-row"
                role="group"
                aria-label="Фильтр пробежек"
              >
                {(
                  [
                    ['all', 'Все', runs.length],
                    ['unrated', 'Без оценки', unratedCount],
                    ['noted', 'С заметкой', notedCount],
                  ] as const
                ).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    className={`prep-chip${
                      runFilter === key ? ' is-active' : ''
                    }`}
                    onClick={() => setRunFilter(key)}
                  >
                    {label} {count}
                  </button>
                ))}
              </div>
            )}

            <div className="runs-list-card">
            {runsError && (
              <div className="prep-hint">
                {runsError}
                <Button
                  size="small"
                  text
                  onClick={() => void loadPage(null)}
                >
                  <AppIcon name="refresh" size={16} />
                  <span>Повторить</span>
                </Button>
              </div>
            )}

            {runs.length === 0 && !loadingRuns && !runsError ? (
              <div className="empty-state empty-state--inline">
                <AppIcon name="watch" size={36} />
                <div>
                  {runsDeviceError
                    ? 'Пробежек пока нет — подключи устройство (Zepp, Intervals.icu, Garmin, COROS, Polar, Suunto) или загрузи Strava-архив / FIT, GPX, TCX в аккаунте.'
                    : 'Пробежек пока нет. Загляни позже или обнови список.'}
                </div>
                <Button size="small" onClick={onOpenAccount}>
                  <AppIcon name="link" size={16} />
                  <span>Открыть аккаунт</span>
                </Button>
              </div>
            ) : visibleRuns.length === 0 ? (
              <div className="prep-hint">
                {runFilter === 'unrated'
                  ? 'Все загруженные пробежки уже оценены.'
                  : 'Заметок пока нет — добавьте к пробежке.'}
              </div>
            ) : (
              visibleRuns.map((run) => {
                const rating = ratings[run.trackId] ?? 0;
                return (
                  <div className="prep-run-block" key={run.trackId}>
                    <div className="prep-run-row">
                      <button
                        type="button"
                        className="prep-run prep-run--clickable"
                        aria-label={`Открыть пробежку: ${fmtShort(
                          run.date
                        )}, ${km(run.distanceKm)} км`}
                        onClick={() => void openDetail(run)}
                      >
                      <span className="prep-run-date">
                        {fmtShort(run.date)}
                      </span>
                      <span className="prep-run-km-wrap">
                        <span className="prep-run-km">{km(run.distanceKm)}</span>
                        {run.effort && (
                          <span
                            className={`run-effort run-effort--${run.effort}`}
                          >
                            {EFFORT_LABELS[run.effort] ?? run.effort}
                          </span>
                        )}
                        {(run.stridesCount ?? 0) >= 3 && (
                          <span
                            className="run-strides-badge"
                            title={`Найдены ускорения: ${run.stridesCount}×${strideLength(
                              run.stridesAvgM ?? 0
                            )}`}
                          >
                            с ускорениями
                          </span>
                        )}
                      </span>
                      <span>
                        {run.paceSecPerKm != null
                          ? `${fmt(run.paceSecPerKm)}/км`
                          : '—'}
                      </span>
                      <span className="prep-run-hr">
                        {run.avgHr != null ? `${run.avgHr} ♥` : '—'}
                      </span>
                      </button>
                      <button
                        type="button"
                        className={`prep-run-rpe-value${
                          rating > 0 ? ' is-set' : ''
                        }`}
                        aria-label={
                          rating > 0
                            ? `RPE ${rating}, изменить`
                            : 'Поставить RPE'
                        }
                        onClick={() => {
                          setRpeFor((prev) =>
                            prev === run.trackId ? null : run.trackId
                          );
                        }}
                      >
                        {rating > 0 ? `RPE ${rating}` : 'RPE'}
                      </button>
                    </div>

                    <div className="prep-run-meta">
                      {canSeeAnalytics &&
                        (run.trainingLoad != null ||
                          run.intensity != null ||
                          run.gapPaceSec != null) && (
                          <div
                            className="prep-run-metrics"
                            aria-label="Нагрузка пробежки"
                          >
                            {run.trainingLoad != null && (
                              <span
                                className="prep-run-metric"
                                title="Нагрузка HRSS/TRIMP за пробежку"
                              >
                                <small>Нагрузка</small>
                                <b>
                                  {Number.isInteger(run.trainingLoad)
                                    ? run.trainingLoad
                                    : run.trainingLoad
                                        .toFixed(1)
                                        .replace('.', ',')}
                                </b>
                              </span>
                            )}
                            {run.intensity != null && (
                              <span
                                className="prep-run-metric"
                                title="Интенсивность пробежки"
                              >
                                <small>Интенсивность</small>
                                <b>{Math.round(run.intensity)}%</b>
                              </span>
                            )}
                            {run.gapPaceSec != null && (
                              <span
                                className="prep-run-metric"
                                title="GAP — темп с учётом рельефа"
                              >
                                <small>GAP</small>
                                <b>{fmt(run.gapPaceSec)}/км</b>
                              </span>
                            )}
                          </div>
                        )}
                    {nutritionEnabled && run.durationSec >= 90 * 60 && (
                      <button
                        type="button"
                        className={`prep-run-nutrition-btn${
                          nutrition[run.trackId] ? ' is-filled' : ''
                        }`}
                        aria-label="Питание и вода"
                        onClick={() => openNutrition(run)}
                      >
                        <AppIcon name="water_drop" size={15} />
                        <span>Питание</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className={`prep-run-note-btn${
                        notes[run.trackId] ? ' is-filled' : ''
                      }`}
                      aria-label={
                        notes[run.trackId]
                          ? 'Изменить заметку'
                          : 'Добавить заметку'
                      }
                      onClick={() => openNote(run)}
                    >
                      <AppIcon
                        name={notes[run.trackId] ? 'edit_note' : 'add_comment'}
                        size={18}
                      />
                    </button>
                    </div>
                  </div>
                );
              })
            )}

            {nextBefore && (
              <div className="runs-load-more">
                <Button
                  size="small"
                  text
                  disabled={loadingRuns}
                  onClick={() => void loadPage(nextBefore)}
                >
                  <AppIcon name="expand_more" size={16} />
                  <span>{loadingRuns ? <><LogoSpinner />Загружаем…</> : 'Показать ещё'}</span>
                </Button>
              </div>
            )}
            </div>
          </div>
        </section>
        </>
        )}
      </main>

      <Dialog
        visible={detailFor != null && !cardOpen}
        onHide={closeDetail}
        header={
          detail
            ? `${detail.summary.name ?? 'Пробежка'} · ${fmtDay(
                detail.summary.date
              )}`
            : 'Пробежка'
        }
        className="run-detail-dialog"
        style={{ width: '720px', maxWidth: '96vw' }}
        modal
      >
        {detailLoading && <div className="prep-hint"><LogoSpinner />Загружаем детали…</div>}
        {detailError && <div className="prep-hint">{detailError}</div>}
        {detail && (
          <div className="run-detail">
            {isOwner && (
              <div className="run-detail-share">
                <Button
                  size="small"
                  onClick={() => setCardOpen(true)}
                >
                  <AppIcon name="share" size={16} />
                  Карточка для соцсетей
                </Button>
              </div>
            )}
            <div className="run-detail-stats">
              <div>
                <b>{km(detail.summary.distanceKm)}</b>
                <span>дистанция</span>
              </div>
              <div>
                <b>{fmt(detail.summary.durationSec)}</b>
                <span>время</span>
              </div>
              <div>
                <b>
                  {detail.summary.paceSecPerKm != null
                    ? `${fmt(detail.summary.paceSecPerKm)}/км`
                    : '—'}
                </b>
                <span>темп</span>
              </div>
              <div>
                <b>
                  {detail.summary.avgHr != null ? detail.summary.avgHr : '—'}
                </b>
                <span>средний пульс</span>
              </div>
              <div>
                <b>
                  {detail.summary.maxHr != null ? detail.summary.maxHr : '—'}
                </b>
                <span>максимальный пульс</span>
              </div>
              {detail.summary.gapPace != null &&
                detail.summary.gapPace !== detail.summary.paceSecPerKm && (
                  <div>
                    <b>{fmt(detail.summary.gapPace)}/км</b>
                    <span>
                      <a className="term-link" href={learnPath('gap')}>
                        GAP
                      </a>{' '}
                      с рельефом
                    </span>
                  </div>
                )}
            </div>

            {(detail.summary.elevationGain != null ||
              detail.summary.weather) && (
              <div className="run-conditions">
                {detail.summary.elevationGain != null && (
                  <div className="run-condition">
                    <AppIcon name="terrain" size={16} />
                    <span>
                      Набор высоты {detail.summary.elevationGain} м
                    </span>
                    <span className="run-source">
                      {detail.summary.source === 'file'
                        ? detail.summary.trackId.startsWith('strava-')
                          ? 'Strava'
                          : 'Файл'
                        : detail.summary.source === 'intervals'
                          ? 'Intervals.icu'
                          : detail.summary.source === 'garmin'
                            ? 'Garmin'
                            : detail.summary.source === 'coros'
                              ? 'COROS'
                              : detail.summary.source === 'polar'
                                ? 'Polar'
                                : detail.summary.source === 'suunto'
                                  ? 'Suunto'
                                  : detail.summary.source === 'zepp'
                                    ? 'Zepp'
                                    : detail.summary.source}
                    </span>
                  </div>
                )}
                {detail.summary.weather && (
                  <div className="run-condition">
                    <AppIcon name="partly_cloudy_day" size={16} />
                    <span>
                      {detail.summary.weather.tempC != null
                        ? `${detail.summary.weather.tempC}°`
                        : '—'}
                      {detail.summary.weather.windKmh != null
                        ? ` · ветер ${Math.round(
                            detail.summary.weather.windKmh
                          )} км/ч`
                        : ''}
                      {detail.summary.weather.humidity != null
                        ? ` · влажность ${detail.summary.weather.humidity}%`
                        : ''}
                      {detail.summary.weather.precipMm
                        ? ` · осадки ${detail.summary.weather.precipMm} мм`
                        : ''}
                    </span>
                    <span className="run-source">Open-Meteo</span>
                  </div>
                )}
              </div>
            )}

            <RunQualityAsk
              trackId={detail.summary.trackId}
              effort={detail.summary.effort}
              patterns={detail.summary.qualityPatterns}
              qualityKind={detail.summary.qualityKind}
              qualityParams={detail.summary.qualityParams}
              qualityConfirmedAt={detail.summary.qualityConfirmedAt}
              onConfirmed={(kind) => {
                setDetail((prev) =>
                  prev
                    ? {
                        ...prev,
                        summary: {
                          ...prev.summary,
                          qualityKind: kind,
                          qualityConfirmedAt: kind
                            ? new Date().toISOString()
                            : null,
                          effort:
                            kind === 'intervals' || kind === 'hills'
                              ? 'intervals'
                              : kind
                                ? 'tempo'
                                : 'easy',
                        },
                      }
                    : prev
                );
                setRuns((prev) =>
                  prev.map((run) =>
                    run.trackId === detail.summary.trackId
                      ? {
                          ...run,
                          qualityKind: kind,
                          effort:
                            kind === 'intervals' || kind === 'hills'
                              ? 'intervals'
                              : kind
                                ? 'tempo'
                                : 'easy',
                        }
                      : run
                  )
                );
              }}
            />

            {shoes.length > 0 && (
              <div className="run-shoe-row">
                <AppIcon name="directions_run" size={16} />
                <span>Кроссовки</span>
                <select
                  className="totals-select"
                  value={detail.summary.shoeId ?? ''}
                  disabled={shoeBusy}
                  onChange={(event) =>
                    void changeDetailShoe(event.target.value)
                  }
                >
                  <option value="">Не привязаны</option>
                  {shoes.map((shoe) => (
                    <option key={shoe.id} value={shoe.id}>
                      {shoe.name}
                      {shoe.retiredOn ? ' (списаны)' : ''} ·{' '}
                      {shoe.totalKm.toFixed(1).replace('.', ',')} км
                    </option>
                  ))}
                </select>
                {shoeNotice && (
                  <span className="fitness-muted">{shoeNotice}</span>
                )}
              </div>
            )}

            {canSeeAnalytics && detail.analytics && (
              <div className="run-analysis">
                <div className="run-analysis-chips">
                  {detail.analytics.trainingLoad != null && (
                    <span className="run-analysis-chip">
                      Нагрузка <b>{detail.analytics.trainingLoad}</b>
                    </span>
                  )}
                  {detail.analytics.intensity != null && (
                    <span className="run-analysis-chip">
                      Интенсивность <b>{detail.analytics.intensity}%</b>
                    </span>
                  )}
                  {detail.analytics.trimp != null && (
                    <span className="run-analysis-chip">
                      TRIMP <b>{detail.analytics.trimp}</b>
                    </span>
                  )}
                  {detail.analytics.gapPaceSec != null && (
                    <span className="run-analysis-chip">
                      GAP <b>{fmt(detail.analytics.gapPaceSec)}/км</b>
                    </span>
                  )}
                  {detail.analytics.paceLoad != null && (
                    <span className="run-analysis-chip">
                      Pace load <b>{detail.analytics.paceLoad}</b>
                    </span>
                  )}
                  {detail.analytics.efficiencyFactor != null && (
                    <span
                      className="run-analysis-chip"
                      title="Эффективность: GAP-скорость, м/мин на удар пульса"
                    >
                      EF <b>{detail.analytics.efficiencyFactor.toFixed(2)}</b>
                    </span>
                  )}
                  {detail.analytics.decouplingPct != null && (
                    <span
                      className="run-analysis-chip"
                      title="Просадка эффективности во второй половине (кардиальный дрейф)"
                    >
                      Decoupling{' '}
                      <b>
                        {detail.analytics.decouplingPct > 0 ? '+' : ''}
                        {detail.analytics.decouplingPct.toFixed(1)}%
                      </b>
                    </span>
                  )}
                  {detail.analytics.weatherGapPaceSec != null &&
                    detail.analytics.weatherGapPaceSec !==
                      detail.analytics.gapPaceSec && (
                      <span
                        className="run-analysis-chip"
                        title={`Погодная поправка: ${detail.analytics.weatherPenaltyPct ?? 0}%`}
                      >
                        GAP с погодой{' '}
                        <b>{fmt(detail.analytics.weatherGapPaceSec)}/км</b>
                      </span>
                    )}
                  {detail.analytics.hrSpikesFixed > 0 && (
                    <span
                      className="run-analysis-chip"
                      title="Одиночные выбросы пульса сглажены при расчёте аналитики; сырые данные не изменены"
                    >
                      Пульс: исправлено выбросов{' '}
                      <b>{detail.analytics.hrSpikesFixed}</b>
                    </span>
                  )}
                </div>

                {detail.intervalGrade && (
                  <div
                    className={`run-grade is-${detail.intervalGrade.status}`}
                  >
                    <AppIcon name="flag" size={16} />
                    <span>
                      План: цель{' '}
                      <b>
                        {fmt(detail.intervalGrade.targetPaceSecPerKm)}/км
                      </b>{' '}
                      · факт{' '}
                      <b>
                        {fmt(detail.intervalGrade.actualPaceSecPerKm)}/км
                      </b>
                    </span>
                    <b className="run-grade-status">
                      {detail.intervalGrade.status === 'faster'
                        ? 'быстрее плана'
                        : detail.intervalGrade.status === 'on_target'
                          ? 'в целевом темпе'
                          : 'медленнее плана'}
                    </b>
                    <span className="fitness-muted">
                      {detail.intervalGrade.deltaPct > 0 ? '+' : ''}
                      {detail.intervalGrade.deltaPct.toFixed(1)}% ·{' '}
                      {detail.intervalGrade.basis === 'intervals'
                        ? 'по интервалам'
                        : 'по средней пробежке'}
                    </span>
                  </div>
                )}

                {detail.analytics.intervals &&
                  detail.analytics.intervals.kind !== 'none' &&
                  detail.analytics.intervals.groups.length > 0 && (
                    <div className="run-intervals">
                      <div className="run-intervals-head">
                        <AppIcon name="repeat" size={16} />
                        <b>
                          {detail.analytics.intervals.kind === 'intervals'
                            ? 'Интервалы'
                            : detail.analytics.intervals.kind === 'tempo'
                              ? 'Темповая работа'
                              : 'Работа с ускорениями'}
                        </b>
                        <span className="fitness-muted">
                          рабочая / восстановительная части
                        </span>
                      </div>
                      {detail.analytics.intervals.groups.map((group, idx) => (
                        <div className="run-interval-row" key={idx}>
                          <b>{group.repeat}×</b>{' '}
                          <span>
                            {fmt(group.work.durationSec)} ·{' '}
                            {Math.round(group.work.distanceM)} м ·{' '}
                            {fmt(group.work.paceSecPerKm)}/км
                            {group.work.avgHr != null
                              ? ` · ${group.work.avgHr} ♥`
                              : ''}
                          </span>
                          {group.recovery && (
                            <span className="fitness-muted">
                              отдых {fmt(group.recovery.durationSec)} ·{' '}
                              {fmt(group.recovery.paceSecPerKm)}/км
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                {detail.analytics.paceZoneTimes &&
                  detail.analytics.paceZoneDefs.length > 0 &&
                  detail.analytics.paceZoneTimes.some((v) => v > 0) && (
                    <div className="run-pace-zones">
                      <div className="run-splits-head">
                        Pace-зоны
                        {detail.analytics.thresholdPaceSec != null
                          ? ` · порог ${fmt(
                              detail.analytics.thresholdPaceSec
                            )}/км`
                          : ''}
                      </div>
                      <div className="run-pace-zone-bar">
                        {detail.analytics.paceZoneTimes.map((seconds, idx) => {
                          const total = detail.analytics!.paceZoneTimes!.reduce(
                            (sum, v) => sum + v,
                            0
                          );
                          if (seconds <= 0 || total <= 0) return null;
                          return (
                            <span
                              key={idx}
                              className={`run-pace-zone-seg run-pace-zone-seg--${idx}`}
                              style={{
                                flexGrow: seconds,
                              }}
                              title={`${
                                detail.analytics!.paceZoneDefs[idx]?.label ??
                                `Зона ${idx + 1}`
                              }: ${Math.round((seconds / total) * 100)}%`}
                            />
                          );
                        })}
                      </div>
                      <div className="run-pace-zone-legend">
                        {detail.analytics.paceZoneDefs.map((zone, idx) => {
                          const seconds =
                            detail.analytics?.paceZoneTimes?.[idx] ?? 0;
                          const total =
                            detail.analytics?.paceZoneTimes?.reduce(
                              (sum, v) => sum + v,
                              0
                            ) ?? 0;
                          if (seconds <= 0 || total <= 0) return null;
                          return (
                            <span key={zone.key}>
                              <i
                                className={`run-pace-zone-dot run-pace-zone-dot--${idx}`}
                              />
                              {zone.label}{' '}
                              {Math.round((seconds / total) * 100)}%
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
              </div>
            )}

            {canSeeAnalytics &&
              detail.summary.strides &&
              detail.summary.strides.count >= 3 && (
                <div className="run-strides">
                  <div className="run-strides-head">
                    <AppIcon name="speed" size={16} />
                    <b>
                      Ускорения: {detail.summary.strides.count}×
                      {strideLength(detail.summary.stridesAvgM ?? 0)}
                    </b>
                    <span>
                      медиана 100 м —{' '}
                      {detail.summary.strides.medianSec.toFixed(1)} с · шаг
                      данных {Math.round(detail.summary.strides.sampleSec)} с
                    </span>
                  </div>
                  <div className="run-strides-list">
                    {detail.summary.strides.segments.map((segment) => (
                      <span
                        className="run-stride-row"
                        key={segment.m}
                      >
                        {(segment.m / 1000)
                          .toFixed(1)
                          .replace('.0', '')}{' '}
                        км — {segment.sec.toFixed(1)} с ·{' '}
                        {stridePace(segment.sec)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

            {!canSeeAnalytics ? (
              <div className="run-analytics-locked">
                <AppIcon name="lock" size={18} />
                <b>Расширенная аналитика — в «СмитРан Про»</b>
                <span>
                  Графики пульса, темпа и высоты по секундам, сплиты по
                  километрам и список ускорений.
                </span>
                <Button size="small" text onClick={onOpenAccount}>
                  Открыть Аккаунт
                </Button>
              </div>
            ) : detail.detail ? (
              <>
                {detail.detail.hr.some((v) => v != null) && (
                  <RunChart
                    values={detail.detail.hr}
                    color="#e05a5a"
                    label="Пульс"
                    unit="уд/мин"
                  />
                )}
                {detail.detail.speedKmh.some((v) => v != null) && (
                  <RunChart
                    values={detail.detail.speedKmh}
                    color="#e8a838"
                    label="Скорость"
                    unit="км/ч"
                  />
                )}
                {detail.detail.elevationM.some((v) => v != null) && (
                  <RunChart
                    values={detail.detail.elevationM}
                    color="#6c7cff"
                    label="Высота"
                    unit="м"
                  />
                )}
                {detail.analytics?.splits &&
                detail.analytics.splits.length > 0 ? (
                  <div className="run-splits run-splits--rich">
                    <div className="run-splits-head">
                      Сплиты по километрам
                      {detail.analytics.intervals?.autoLaps
                        ? ' · авто-лапы'
                        : ''}
                    </div>
                    <div className="run-split-row run-split-row--head">
                      <span>км</span>
                      <span>время</span>
                      <span>темп</span>
                      <span>GAP</span>
                      <span>пульс</span>
                    </div>
                    {detail.analytics.splits.map((split, idx) => (
                      <div className="run-split-row" key={idx}>
                        <span>{split.km} км</span>
                        <b>{fmt(split.durationSec)}</b>
                        <span>{fmt(split.paceSecPerKm)}/км</span>
                        <span>
                          {split.gapPaceSecPerKm != null
                            ? `${fmt(split.gapPaceSecPerKm)}/км`
                            : '—'}
                        </span>
                        <span>
                          {split.avgHr != null ? `${split.avgHr} ♥` : '—'}
                          {split.elevationGain > 0
                            ? ` · +${split.elevationGain} м`
                            : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : detail.detail.splits.length > 0 ? (
                  <div className="run-splits">
                    <div className="run-splits-head">Сплиты по километрам</div>
                    {detail.detail.splits.map((split) => (
                      <div className="run-split-row" key={split.km}>
                        <span>{split.km} км</span>
                        <b>{fmt(split.durationSec)}</b>
                      </div>
                    ))}
                  </div>
                ) : null}
              </>
            ) : (
              !detailLoading && (
                <div className="prep-hint">
                  Секундные данные сейчас недоступны.
                </div>
              )
            )}
          </div>
        )}
      </Dialog>

      <Dialog
        visible={rpeRun != null}
        onHide={() => setRpeFor(null)}
        header="RPE — усилие тренировки"
        className="rpe-dialog mobile-compact-dialog"
        style={{ width: '360px', maxWidth: '92vw' }}
        modal
      >
        <div className="rpe-dialog-body">
          <div className="rpe-dialog-hint">
            Насколько тяжело было? Шкала 1–10, как в Strava и Intervals.icu.
          </div>
          <div className="rpe-dialog-scale">
            <div className="rpe-row">
              <span className="rpe-stars">1–2</span>
              <span>очень легко — восстановление, можно петь</span>
            </div>
            <div className="rpe-row">
              <span className="rpe-stars">3–4</span>
              <span>легко — разговорный темп</span>
            </div>
            <div className="rpe-row">
              <span className="rpe-stars">5–6</span>
              <span>умеренно — темповая, говорить короткими фразами</span>
            </div>
            <div className="rpe-row">
              <span className="rpe-stars">7–8</span>
              <span>тяжело — порог и интервалы, только слова</span>
            </div>
            <div className="rpe-row">
              <span className="rpe-stars">9–10</span>
              <span>максимум — забег, говорить нельзя</span>
            </div>
          </div>
          <div className="rpe-grid">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => (
              <button
                key={value}
                type="button"
                className={`rpe-choice${value === rpeValue ? ' is-on' : ''}`}
                aria-pressed={value === rpeValue}
                onClick={() => {
                  if (!rpeRun) return;
                  void rateRun(rpeRun, value);
                  setRpeFor(null);
                }}
              >
                {value}
              </button>
            ))}
          </div>
          <div className="rpe-dialog-actions">
            {rpeValue > 0 && (
              <Button
                size="small"
                text
                severity="danger"
                onClick={() => {
                  if (!rpeRun) return;
                  void rateRun(rpeRun, rpeValue);
                  setRpeFor(null);
                }}
              >
                Сбросить оценку
              </Button>
            )}
            <Button size="small" text onClick={() => setRpeFor(null)}>
              Отмена
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        visible={noteRun != null}
        onHide={() => setNoteFor(null)}
        header="Заметка к тренировке"
        className="note-dialog mobile-compact-dialog"
        style={{ width: '420px', maxWidth: '92vw' }}
        modal
      >
        <div className="note-dialog-body">
          <InputTextarea
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Как прошла тренировка"
            rows={5}
            autoResize
            maxLength={500}
            className="w-full"
          />
          <div className="note-dialog-actions">
            <Button
              disabled={noteBusy}
              onClick={() => {
                if (noteRun) void saveNote(noteRun);
              }}
            >
              Сохранить
            </Button>
            <Button text onClick={() => setNoteFor(null)}>
              Отмена
            </Button>
            {noteExists && (
              <Button
                text
                severity="danger"
                disabled={noteBusy}
                onClick={() => {
                  if (noteRun) void clearNote(noteRun);
                }}
              >
                Удалить
              </Button>
            )}
          </div>
        </div>
      </Dialog>

      <Dialog
        visible={nutritionFor != null}
        onHide={() => setNutritionFor(null)}
        header="Питание и вода"
        className="nutrition-dialog mobile-compact-dialog"
        style={{ width: '420px', maxWidth: '92vw' }}
        modal
      >
        <div className="nutrition-dialog-body">
          <div className="rpe-dialog-hint">
            Сколько брал на этой длинной. Необязательно, но помогает понять,
            где теряется темп.
          </div>
          <div className="nutrition-row">
            <span>Углеводы</span>
            <InputNumber
              value={nutritionDraft.carbs}
              onValueChange={(e) =>
                setNutritionDraft((prev) => ({
                  ...prev,
                  carbs: e.value ?? null,
                }))
              }
              min={0}
              max={200}
              suffix=" г/ч"
              locale="ru-RU"
              useGrouping={false}
            />
          </div>
          <div className="nutrition-row">
            <span>Жидкость</span>
            <InputNumber
              value={nutritionDraft.fluid}
              onValueChange={(e) =>
                setNutritionDraft((prev) => ({
                  ...prev,
                  fluid: e.value ?? null,
                }))
              }
              min={0}
              max={2000}
              suffix=" мл/ч"
              locale="ru-RU"
              useGrouping={false}
            />
          </div>
          <div className="nutrition-row">
            <span>Соль</span>
            <InputNumber
              value={nutritionDraft.sodium}
              onValueChange={(e) =>
                setNutritionDraft((prev) => ({
                  ...prev,
                  sodium: e.value ?? null,
                }))
              }
              min={0}
              max={2000}
              suffix=" мг/ч"
              locale="ru-RU"
              useGrouping={false}
            />
          </div>
          <button
            type="button"
            className={`prep-chip${
              nutritionDraft.gi ? ' is-active' : ''
            }`}
            onClick={() =>
              setNutritionDraft((prev) => ({ ...prev, gi: !prev.gi }))
            }
          >
            Были проблемы с ЖКТ
          </button>
          <div className="nutrition-dialog-actions">
            <Button
              onClick={() => {
                const run = runs.find((item) => item.trackId === nutritionFor);
                if (run) void saveNutrition(run);
              }}
            >
              Сохранить
            </Button>
            <Button text onClick={() => setNutritionFor(null)}>
              Отмена
            </Button>
          </div>
        </div>
      </Dialog>

      <ShareCardDialog
        visible={cardOpen && detail != null}
        onHide={() => setCardOpen(false)}
        run={detail}
        initialPhotoSrc={runPhotoUrl}
        allowHideLogo={isOwner || proAccess || !proPlansEnabled}
        isOwner={isOwner}
        runPhotoBusy={photoBusy}
        runPhotoNotice={photoNotice}
        runPhotoError={photoError}
        onRunPhotoFile={(file) => void handleRunPhotoFile(file)}
      />

      {isOwner && (
        <PeriodCardDialog
          visible={periodCardOpen}
          onHide={() => setPeriodCardOpen(false)}
          allowHideLogo={isOwner || proAccess || !proPlansEnabled}
          isOwner={isOwner}
        />
      )}
    </div>
  );
}
