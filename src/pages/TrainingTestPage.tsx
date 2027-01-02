// src/pages/TrainingTestPage.tsx
//
// Тестовая страница «Тренировки» (`#/training-test`). Текущая страница
// `#/training` не изменяется. Новый каркас: понятные вкладки, новая лента
// пробежек, блоки анализа и единый заголовок раздела.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputNumber } from 'primereact/inputnumber';
import { InputTextarea } from 'primereact/inputtextarea';

import {
  api,
  type Shoe,
  type TrainingRun,
  type TrainingRunDetail,
} from '../api';
import AppIcon from '../components/AppIcon';
import AnnouncementBell from '../components/AnnouncementBell';
import BrandHome from '../components/BrandHome';
import ForecastDataNote from '../components/ForecastDataNote';
import KnowledgeCard from '../components/KnowledgeCard';
import LogoSpinner from '../components/LogoSpinner';
import ShareCardDialog, {
  renderRunCardBlob,
} from '../components/ShareCardDialog';
import { blobToDataUrl } from '../lib/shareCard';
import RunQualityAsk from '../components/RunQualityAsk';
import { GlobalPlanView } from './GlobalPlanPage';
import MetricTree from '../components/MetricTree';
import PlanScenario from '../components/PlanScenario';
import TrainingParams from '../components/TrainingParams';
import OwnerDaily from '../components/OwnerDaily';
import StrengthPanel from '../components/StrengthPanel';
import AnalysisSummary from '../components/AnalysisSummary';
import FitnessPanel from '../components/FitnessPanel';
import InsightsPanel from '../components/InsightsPanel';
import BestEffortsPanel from '../components/BestEffortsPanel';
import TotalsPanel from '../components/TotalsPanel';
import PeriodCardDialog from '../components/PeriodCardDialog';
import RunsLoadSummary from '../components/RunsLoadSummary';
import { fmtDay, fmtShort, km } from '../lib/format';
import { learnPath } from '../lib/router';
import { haptic } from '../lib/haptics';

interface Props {
  isOwner: boolean;
  proAccess?: boolean;
  proPlansEnabled?: boolean;
  focusCurrentWeek?: boolean;
  onFocusCurrentWeekHandled?: () => void;
  initialRunTrackId?: string | null;
  onBack: () => void;
  onOpenAccount: () => void;
  onOpenImport: () => void;
  onOpenPrepare: () => void;
  onOpenRace: (raceId: string) => void;
  onHome: () => void;
}

type TestTab =
  | 'plan'
  | 'runs'
  | 'stats'
  | 'strength'
  | 'daily'
  | 'settings';

type AnalysisSection = 'summary' | 'load' | 'form' | 'efforts' | 'totals' | 'tree';

const EFFORT_LABELS: Record<string, string> = {
  recovery: 'восстановление',
  easy: 'лёгкая',
  tempo: 'темповая',
  intervals: 'интервалы',
  long: 'длинная',
  race: 'забег',
};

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
  const nums = values.map((value) => (value == null ? null : Number(value)));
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

function resolveInitialTab(
  requested: string | null,
  canSeeAnalytics: boolean,
  canUsePro: boolean
): TestTab {
  if (requested === 'runs') return 'runs';
  if (requested === 'settings') return 'settings';
  if (requested === 'strength' || requested === 'daily') {
    return canUsePro ? requested : 'plan';
  }
  if (
    requested === 'stats' ||
    requested === 'fitness' ||
    requested === 'best' ||
    requested === 'totals'
  ) {
    return canSeeAnalytics ? 'stats' : 'plan';
  }
  return 'plan';
}

function monthLabel(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('ru-RU', {
    month: 'long',
    year: 'numeric',
  });
}

function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

function dayParts(iso: string): { day: string; month: string } {
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return { day: iso.slice(8, 10), month: '' };
  return {
    day: String(date.getDate()),
    month: date.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', ''),
  };
}

export default function TrainingTestPage({
  isOwner,
  proAccess = false,
  proPlansEnabled = false,
  focusCurrentWeek = false,
  onFocusCurrentWeekHandled,
  initialRunTrackId = null,
  onBack,
  onOpenAccount,
  onOpenImport,
  onOpenPrepare,
  onOpenRace,
  onHome,
}: Props) {
  const canSeeAnalytics = !proPlansEnabled || isOwner || proAccess;
  const canUsePro = isOwner || proAccess;
  const [manualEditorAccess, setManualEditorAccess] = useState(false);
  const [planMode, setPlanMode] = useState<'auto' | 'manual'>('auto');
  useEffect(() => {
    let alive = true;
    void api
      .manualEditorAccess()
      .then((res) => {
        if (alive) setManualEditorAccess(res.canUse === true);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const initialQuery =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.hash.split('?')[1] ?? '')
      : new URLSearchParams();
  const requestedTab = initialQuery.get('tab');
  const requestedSection = initialQuery.get('section');

  const [tab, setTab] = useState<TestTab>(() =>
    resolveInitialTab(requestedTab, canSeeAnalytics, canUsePro)
  );
  const [treeFocusNode, setTreeFocusNode] = useState<string | null>(() =>
    initialQuery.get('node')
  );
  const [analysisSection, setAnalysisSection] = useState<AnalysisSection>(() => {
    if (requestedSection === 'load' || requestedTab === 'fitness') return 'load';
    if (requestedSection === 'form') return 'form';
    if (requestedSection === 'efforts' || requestedTab === 'best') {
      return 'efforts';
    }
    if (requestedSection === 'totals' || requestedTab === 'totals') {
      return 'totals';
    }
    if (requestedSection === 'tree' && isOwner) return 'tree';
    return 'summary';
  });

  useEffect(() => {
    const onHash = () => {
      const query = new URLSearchParams(
        window.location.hash.split('?')[1] ?? ''
      );
      const requestedTab = query.get('tab');
      if (requestedTab) {
        setTab(resolveInitialTab(requestedTab, canSeeAnalytics, canUsePro));
      }
      const section = query.get('section');
      if (
        section === 'load' ||
        section === 'form' ||
        section === 'efforts' ||
        section === 'totals' ||
        (section === 'tree' && isOwner)
      ) {
        setAnalysisSection(section);
      } else if (section === 'tree' && !isOwner) {
        setAnalysisSection('summary');
      }
      const node = query.get('node');
      if (node) setTreeFocusNode(node);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [canSeeAnalytics, canUsePro, isOwner]);

  const tabs = useMemo(
    () =>
      [
        { key: 'plan' as const, label: 'План', icon: 'event_note' },
        { key: 'runs' as const, label: 'Пробежки', icon: 'directions_run' },
        ...(canSeeAnalytics
          ? [{ key: 'stats' as const, label: 'Анализ', icon: 'insights' }]
          : []),
        ...(canUsePro
          ? [
              {
                key: 'strength' as const,
                label: 'Силовые',
                icon: 'fitness_center',
              },
              {
                key: 'daily' as const,
                label: 'Питание',
                icon: 'restaurant',
              },
            ]
          : []),
        { key: 'settings' as const, label: 'Настройки', icon: 'tune' },
      ] as const,
    [canSeeAnalytics, canUsePro]
  );

  const selectTab = (key: TestTab) => {
    setTab(key);
    const url = `${window.location.pathname}${window.location.search}#/training?tab=${key}`;
    window.history.replaceState(null, '', url);
  };

  const openAnalysis = (section: AnalysisSection) => {
    setAnalysisSection(section);
    selectTab('stats');
  };

  return (
    <div className="timeline tt-page">
      <h1 className="sr-only">Тренировки — тестовая версия</h1>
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

      <main className="timeline-main tt-main">
        <div className="tt-tabs" role="tablist" aria-label="Разделы тренировок">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              className={`tt-tab${tab === item.key ? ' is-active' : ''}`}
              onClick={() => selectTab(item.key)}
            >
              <AppIcon name={item.icon} size={17} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {tab === 'plan' && (
          <>
            {manualEditorAccess && (
              <div className="tt-plan-mode">
                <button
                  type="button"
                  className={`prep-chip${planMode === 'auto' ? ' is-active' : ''}`}
                  onClick={() => setPlanMode('auto')}
                >
                  Авто-план
                </button>
                <button
                  type="button"
                  className={`prep-chip${planMode === 'manual' ? ' is-active' : ''}`}
                  onClick={() => setPlanMode('manual')}
                >
                  Редактор плана
                </button>
              </div>
            )}
            {manualEditorAccess && planMode === 'manual' ? (
              <PlanScenario isOwner={isOwner} />
            ) : (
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
              </>
            )}
            <KnowledgeCard />
          </>
        )}

        {tab === 'runs' && (
          <RunsTestSection
            canSeeAnalytics={canSeeAnalytics}
            isOwner={isOwner}
            proAccess={proAccess}
            onOpenAccount={onOpenImport}
            onOpenAnalysis={openAnalysis}
            onOpenImport={onOpenImport}
            initialRunTrackId={initialRunTrackId}
          />
        )}

        {tab === 'stats' && canSeeAnalytics && (
          <AnalysisTestSection
            section={analysisSection}
            onSectionChange={setAnalysisSection}
            focusNode={treeFocusNode}
            isOwner={isOwner}
          />
        )}

        {tab === 'strength' && canUsePro && <StrengthPanel />}

        {tab === 'daily' && canUsePro && <OwnerDaily />}

        {tab === 'settings' && <TrainingParams isOwner={isOwner} />}
      </main>
    </div>
  );
}

function AnalysisTestSection({
  section,
  onSectionChange,
  focusNode,
  isOwner,
}: {
  section: AnalysisSection;
  onSectionChange: (section: AnalysisSection) => void;
  focusNode?: string | null;
  isOwner: boolean;
}) {
  const [periodCardOpen, setPeriodCardOpen] = useState(false);
  const items: Array<{
    key: AnalysisSection;
    label: string;
    icon: string;
    hint: string;
  }> = [
    {
      key: 'summary',
      label: 'Сводка',
      icon: 'dashboard',
      hint: 'главное о форме',
    },
    ...(isOwner
      ? [
          {
            key: 'tree' as const,
            label: 'Дерево показателей',
            icon: 'science',
            hint: 'как считается прогноз и готовность',
          },
        ]
      : []),
    {
      key: 'load',
      label: 'Нагрузка',
      icon: 'battery_charging_full',
      hint: 'CTL, ATL, TSB',
    },
    {
      key: 'form',
      label: 'Форма',
      icon: 'insights',
      hint: 'готовность и VDOT',
    },
    {
      key: 'efforts',
      label: 'Отрезки и темпы',
      icon: 'timeline',
      hint: 'CS, D′ и рекорды',
    },
    {
      key: 'totals',
      label: 'Итоги',
      icon: 'bar_chart',
      hint: 'объёмы и сравнение',
    },
  ];

  return (
    <div className="stats-stack tt-analysis">
      <div
        className="tt-analysis-nav"
        role="tablist"
        aria-label="Разделы анализа"
      >
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={section === item.key}
            className={`tt-analysis-item${
              section === item.key ? ' is-active' : ''
            }`}
            onClick={() => onSectionChange(item.key)}
          >
            <span className="tt-analysis-icon">
              <AppIcon name={item.icon} size={18} />
            </span>
            <span className="tt-analysis-text">
              <b>{item.label}</b>
              <small>{item.hint}</small>
            </span>
          </button>
        ))}
      </div>

      {section === 'summary' && (
        <AnalysisSummary
          onOpenForm={() => onSectionChange('form')}
          onOpenLoad={() => onSectionChange('load')}
          onOpenTotals={() => onSectionChange('totals')}
        />
      )}
      {section === 'load' && <FitnessPanel />}
      {section === 'form' && <InsightsPanel />}
      {section === 'efforts' && <BestEffortsPanel />}
      {section === 'totals' && (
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
      {section === 'tree' && isOwner && <MetricTree focusNode={focusNode} />}
      {isOwner && (
        <PeriodCardDialog
          visible={periodCardOpen}
          onHide={() => setPeriodCardOpen(false)}
          allowHideLogo={isOwner}
          isOwner={isOwner}
        />
      )}
    </div>
  );
}

function RunsTestSection({
  canSeeAnalytics,
  isOwner,
  proAccess,
  onOpenAccount,
  onOpenAnalysis,
  onOpenImport,
  initialRunTrackId = null,
}: {
  canSeeAnalytics: boolean;
  isOwner: boolean;
  proAccess: boolean;
  onOpenAccount: () => void;
  onOpenAnalysis: (section: AnalysisSection) => void;
  onOpenImport: () => void;
  initialRunTrackId?: string | null;
}) {
  const [runs, setRuns] = useState<TrainingRun[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deviceError, setDeviceError] = useState(false);
  const [runFilter, setRunFilter] = useState<'all' | 'unrated' | 'noted'>(
    'all'
  );
  const [search, setSearch] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);

  const [rpeFor, setRpeFor] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  // Питание и вода: только для длинных, если включено в параметрах.
  const [nutritionEnabled, setNutritionEnabled] = useState(false);
  const [nutrition, setNutrition] = useState<
    Record<
      string,
      { carbs: number | null; fluid: number | null; sodium: number | null; gi: boolean }
    >
  >({});
  const [nutritionFor, setNutritionFor] = useState<string | null>(null);
  const [nutritionDraft, setNutritionDraft] = useState<{
    carbs: number | null;
    fluid: number | null;
    sodium: number | null;
    gi: boolean;
  }>({ carbs: null, fluid: null, sodium: null, gi: false });

  const [detailFor, setDetailFor] = useState<string | null>(null);
  const [detail, setDetail] = useState<TrainingRunDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [shoes, setShoes] = useState<Shoe[]>([]);
  const [shoeBusy, setShoeBusy] = useState(false);
  const [shoeNotice, setShoeNotice] = useState<string | null>(null);
  const [runPhotoUrl, setRunPhotoUrl] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const applyFeedback = useCallback(
    (
      items: Array<{
        externalId: string;
        rating: number | null;
        note: string | null;
        nutrition?: {
          carbs?: number | null;
          fluid?: number | null;
          sodium?: number | null;
          gi?: boolean;
        } | null;
      }>
    ) => {
      const nextRatings: Record<string, number> = {};
      const nextNotes: Record<string, string> = {};
      const nextNutrition: Record<
        string,
        { carbs: number | null; fluid: number | null; sodium: number | null; gi: boolean }
      > = {};
      for (const item of items) {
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
    },
    []
  );

  useEffect(() => {
    api
      .trainingSettings()
      .then((res) => setNutritionEnabled(res.settings.nutritionEnabled))
      .catch(() => undefined);
  }, []);

  const loadRuns = useCallback(
    async (reset: boolean, before: string | null = null) => {
      if (reset) {
        setLoading(true);
        setError(null);
      } else {
        setLoadingMore(true);
      }
      try {
        const [page, feedback] = await Promise.all([
          api.trainingRuns({ limit: PAGE_SIZE, before: reset ? null : before }),
          reset ? api.trainingFeedback().catch(() => null) : Promise.resolve(null),
        ]);
        setRuns((prev) => (reset ? page.items : [...prev, ...page.items]));
        setNextBefore(page.nextBefore);
        if (feedback) {
          applyFeedback(
            feedback.items.map((item) => ({
              externalId: item.externalId,
              rating: item.rating,
              note: item.note,
              nutrition: item.nutrition,
            }))
          );
        }
        if (reset) {
          const missing = page.items
            .filter((run) => run.hasStreams === false)
            .map((run) => run.trackId);
          if (missing.length > 0) {
            setSyncBusy(true);
            void api
              .trainingAnalyticsSync({ trackIds: missing.slice(0, 10) })
              .then((res) => {
                const synced = new Set(res.syncedTrackIds ?? []);
                if (synced.size > 0) {
                  setRuns((prev) =>
                    prev.map((run) =>
                      synced.has(run.trackId) ? { ...run, hasStreams: true } : run
                    )
                  );
                }
              })
              .catch(() => undefined)
              .finally(() => setSyncBusy(false));
          }
        }
        setDeviceError(false);
      } catch (err) {
        const code = (err as Error).message ?? '';
        const needsDevice =
          code === 'zepp_not_linked' ||
          code === 'zepp_not_configured' ||
          code === 'zepp_meta_incomplete';
        setDeviceError(needsDevice);
        setError(
          needsDevice
            ? null
            : reset
              ? 'Не удалось загрузить пробежки. Проверь связь.'
              : 'Не удалось загрузить ещё.'
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [applyFeedback]
  );

  useEffect(() => {
    void loadRuns(true);
  }, [loadRuns]);

  useEffect(() => {
    api
      .accountShoes()
      .then((res) => setShoes(res.items))
      .catch(() => undefined);
  }, []);

  const rpeRun = rpeFor
    ? runs.find((run) => run.trackId === rpeFor) ?? null
    : null;
  const rpeValue = rpeRun ? ratings[rpeRun.trackId] ?? 0 : 0;
  const noteRun = noteFor
    ? runs.find((run) => run.trackId === noteFor) ?? null
    : null;
  const noteExists = noteRun ? Boolean(notes[noteRun.trackId]) : false;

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
      setError('Не удалось сохранить оценку');
    }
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
      setError('Не удалось сохранить заметку');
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
      setError('Не удалось удалить заметку');
    } finally {
      setNoteBusy(false);
    }
  };

  const openNutrition = (run: Pick<TrainingRun, 'trackId'>) => {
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
      setError('Не удалось сохранить питание');
    }
  };

  const openDetail = async (run: TrainingRun) => {
    setDetailFor(run.trackId);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    setShoeNotice(null);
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

  const autoOpenedRunRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialRunTrackId || autoOpenedRunRef.current === initialRunTrackId) {
      return;
    }
    autoOpenedRunRef.current = initialRunTrackId;
    void openDetail({ trackId: initialRunTrackId } as TrainingRun);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRunTrackId]);

  const closeDetail = () => {
    setDetailFor(null);
    setDetail(null);
    setDetailError(null);
    setCardOpen(false);
    setShoeNotice(null);
    setPhotoNotice(null);
    setPhotoError(null);
    setRunPhotoUrl((prev) => {
      if (prev?.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
  };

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
      const shoeName = shoes.find((item) => item.id === value)?.name ?? null;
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

  const filteredRuns = useMemo(() => {
    let list = runs;
    if (runFilter === 'unrated') {
      list = list.filter((run) => !(ratings[run.trackId] > 0));
    } else if (runFilter === 'noted') {
      list = list.filter((run) => Boolean(notes[run.trackId]));
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((run) =>
        [run.name ?? '', run.date, EFFORT_LABELS[run.effort ?? ''] ?? '']
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }
    return list;
  }, [runs, runFilter, ratings, notes, search]);

  const grouped = useMemo(() => {
    const groups: Array<{ key: string; label: string; items: TrainingRun[] }> =
      [];
    const byKey = new Map<
      string,
      { key: string; label: string; items: TrainingRun[] }
    >();
    for (const run of filteredRuns) {
      const key = monthKey(run.date);
      let group = byKey.get(key);
      if (!group) {
        group = { key, label: monthLabel(run.date), items: [] };
        byKey.set(key, group);
        groups.push(group);
      }
      group.items.push(run);
    }
    return groups;
  }, [filteredRuns]);

  const rpeRated = runs.filter((run) => (ratings[run.trackId] ?? 0) > 0).length;
  const unratedCount = runs.length - rpeRated;
  const notedCount = runs.filter((run) => Boolean(notes[run.trackId])).length;
  const detailSplits =
    detail?.analytics?.splits && detail.analytics.splits.length > 0
      ? detail.analytics.splits
      : null;

  return (
    <>
      <ForecastDataNote onOpenAccount={onOpenImport} />
      {canSeeAnalytics && (
        <RunsLoadSummary
          refreshKey={0}
          onOpenLoad={() => onOpenAnalysis('load')}
        />
      )}

      <div className="tt-runs-head">
        <div>
          <h2 className="tt-section-title">Пробежки</h2>
          <p className="tt-section-sub">
            {runs.length > 0
              ? `загружено ${runs.length}${nextBefore ? ' · есть ещё' : ''} · RPE ${rpeRated}/${runs.length}`
              : 'История пробежек из подключённых устройств'}
            {syncBusy ? ' · догружаем потоки…' : ''}
          </p>
        </div>
        <button
          type="button"
          className="tt-icon-btn"
          aria-label="Обновить пробежки"
          title="Обновить"
          onClick={() => void loadRuns(true)}
        >
          <AppIcon name="refresh" size={18} />
        </button>
      </div>

      <div className="tt-run-toolbar">
        <div className="tt-run-search">
          <AppIcon name="search" size={17} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Поиск по названию или дате"
            aria-label="Поиск по пробежкам"
          />
          {search && (
            <button
              type="button"
              aria-label="Очистить поиск"
              onClick={() => setSearch('')}
            >
              <AppIcon name="close" size={15} />
            </button>
          )}
        </div>
        <div className="tt-run-filters" role="group" aria-label="Фильтр пробежек">
          {(
            [
              ['all', 'Все', runs.length],
              ['unrated', 'Без RPE', unratedCount],
              ['noted', 'С заметкой', notedCount],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              className={`tt-filter-chip${
                runFilter === key ? ' is-active' : ''
              }`}
              onClick={() => setRunFilter(key)}
            >
              {label} <span>{count}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="tt-error">
          <span>{error}</span>
          <button
            type="button"
            className="tt-link"
            onClick={() => void loadRuns(true)}
          >
            Повторить
          </button>
        </div>
      )}

      {deviceError && !loading && (
        <div className="tt-empty">
          <span className="tt-empty-icon">
            <AppIcon name="watch_off" size={30} />
          </span>
          <b>Нет подключённого устройства</b>
          <span>
            Подключи часы или импортируй историю — здесь появится список
            пробежек, RPE, заметки и разбор.
          </span>
          <Button size="small" onClick={onOpenAccount}>
            <AppIcon name="link" size={16} />
            <span>Открыть аккаунт</span>
          </Button>
        </div>
      )}

      {loading && runs.length === 0 && (
        <div className="tt-loading">
          <LogoSpinner variant="dots" label="Загрузка пробежек" />
          <span>Загружаем пробежки…</span>
        </div>
      )}

      {!loading && !deviceError && runs.length === 0 && !error && (
        <div className="tt-empty">
          <span className="tt-empty-icon">
            <AppIcon name="directions_run" size={30} />
          </span>
          <b>Пробежек пока нет</b>
          <span>
            Как только появится первая тренировка, она окажется здесь.
          </span>
          <Button size="small" onClick={onOpenAccount}>
            <AppIcon name="link" size={16} />
            <span>Подключить устройство</span>
          </Button>
        </div>
      )}

      {!loading && runs.length > 0 && filteredRuns.length === 0 && (
        <div className="tt-empty tt-empty--compact">
          <b>Ничего не найдено</b>
          <span>Измени поиск или сбрось фильтр.</span>
          <button
            type="button"
            className="tt-link"
            onClick={() => {
              setSearch('');
              setRunFilter('all');
            }}
          >
            Сбросить фильтры
          </button>
        </div>
      )}

      {grouped.map((group) => (
        <section className="tt-month" key={group.key}>
          <div className="tt-month-head">
            <h3>{group.label}</h3>
            <span>{group.items.length}</span>
          </div>
          <div className="tt-run-list">
            {group.items.map((run) => {
              const rating = ratings[run.trackId] ?? 0;
              const note = notes[run.trackId] ?? '';
              const dp = dayParts(run.date);
              return (
                <article className="tt-run-card" key={run.trackId}>
                  <div className="tt-run-date" aria-hidden="true">
                    <b>{dp.day}</b>
                    <span>{dp.month}</span>
                  </div>
                  <button
                    type="button"
                    className="tt-run-main"
                    onClick={() => void openDetail(run)}
                  >
                    <div className="tt-run-title-row">
                      <b>
                        {run.name ||
                          (run.effort && EFFORT_LABELS[run.effort]) ||
                          'Пробежка'}
                      </b>
                      {run.effort && (
                        <span
                          className={`tt-badge is-effort tt-effort--${run.effort}`}
                        >
                          {EFFORT_LABELS[run.effort] ?? run.effort}
                        </span>
                      )}
                      {(run.stridesCount ?? 0) >= 3 && (
                        <span className="tt-badge is-gold">
                          ускорения {run.stridesCount}
                        </span>
                      )}
                    </div>
                    <div className="tt-run-metrics">
                      <span>
                        <b>{km(run.distanceKm)}</b>
                      </span>
                      <span>
                        <small>темп</small>
                        <b>
                          {run.paceSecPerKm != null
                            ? `${fmt(run.paceSecPerKm)}/км`
                            : '—'}
                        </b>
                      </span>
                      <span>
                        <small>время</small>
                        <b>{fmt(run.durationSec)}</b>
                      </span>
                      {run.avgHr != null && (
                        <span>
                          <small>пульс</small>
                          <b>{run.avgHr}</b>
                        </span>
                      )}
                      {canSeeAnalytics && run.trainingLoad != null && (
                        <span>
                          <small>нагрузка</small>
                          <b>{Math.round(run.trainingLoad)}</b>
                        </span>
                      )}
                    </div>
                    {note && (
                      <span className="tt-run-note-preview">
                        <AppIcon name="edit_note" size={14} />
                        {note}
                      </span>
                    )}
                  </button>
                  <div className="tt-run-actions">
                    <button
                      type="button"
                      className={`tt-run-action${rating > 0 ? ' is-set' : ''}`}
                      onClick={() => setRpeFor(run.trackId)}
                      aria-label={
                        rating > 0 ? `RPE ${rating}, изменить` : 'Поставить RPE'
                      }
                      title={rating > 0 ? `RPE ${rating}` : 'Поставить RPE'}
                    >
                      <AppIcon name="speed" size={15} />
                      <span>{rating > 0 ? `RPE ${rating}` : 'RPE'}</span>
                    </button>
                    {nutritionEnabled && run.durationSec >= 90 * 60 && (
                      <button
                        type="button"
                        className={`tt-run-action${
                          nutrition[run.trackId] ? ' is-set' : ''
                        }`}
                        onClick={() => openNutrition(run)}
                        aria-label="Питание и вода"
                        title="Питание и вода"
                      >
                        <AppIcon name="water_drop" size={15} />
                        <span>Питание</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className={`tt-run-action${note ? ' is-set' : ''}`}
                      onClick={() => {
                        setNoteFor(run.trackId);
                        setNoteDraft(note);
                      }}
                      aria-label={note ? 'Изменить заметку' : 'Добавить заметку'}
                      title={note ? 'Изменить заметку' : 'Добавить заметку'}
                    >
                      <AppIcon name={note ? 'edit_note' : 'add_comment'} size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}

      {nextBefore && (
        <div className="tt-load-more">
          <Button
            label={loadingMore ? 'Загрузка…' : 'Показать ещё'}
            severity="secondary"
            outlined
            disabled={loadingMore}
            onClick={() => void loadRuns(false, nextBefore)}
          />
        </div>
      )}

      <KnowledgeCard />

      <Dialog
        visible={rpeFor != null}
        onHide={() => setRpeFor(null)}
        header="RPE — усилие тренировки"
        className="rpe-dialog mobile-compact-dialog"
        style={{ width: '360px', maxWidth: '92vw' }}
        modal
      >
        <div className="rpe-dialog-body">
          {rpeRun && (
            <div className="rpe-dialog-hint">
              {fmtShort(rpeRun.date)} · {km(rpeRun.distanceKm)}
              {rpeRun.name ? ` · ${rpeRun.name}` : ''}. Оцени по шкале 1–10:
              {rpeValue > 0 ? ` сейчас RPE ${rpeValue}.` : ' оценка не задана.'}
            </div>
          )}
          <div className="rpe-grid">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => (
              <button
                key={value}
                type="button"
                className={`rpe-choice${rpeValue === value ? ' is-on' : ''}`}
                disabled={!rpeRun}
                onClick={() => rpeRun && void rateRun(rpeRun, value)}
              >
                {value}
              </button>
            ))}
          </div>
          <div className="rpe-dialog-actions">
            {rpeValue > 0 && rpeRun && (
              <Button
                size="small"
                text
                onClick={() => void rateRun(rpeRun, rpeValue)}
              >
                Сбросить оценку
              </Button>
            )}
            <Button size="small" text onClick={() => setRpeFor(null)}>
              Закрыть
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
              onClick={() => noteRun && void saveNote(noteRun)}
            >
              Сохранить
            </Button>
            <Button text onClick={() => setNoteFor(null)}>
              Отмена
            </Button>
            {noteExists && noteRun && (
              <Button
                text
                severity="danger"
                disabled={noteBusy}
                onClick={() => void clearNote(noteRun)}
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
            className={`prep-chip${nutritionDraft.gi ? ' is-active' : ''}`}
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

      <Dialog
        visible={detailFor != null}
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
        {detailLoading && (
          <div className="prep-hint">
            <LogoSpinner /> Загружаем детали…
          </div>
        )}
        {detailError && <div className="prep-hint">{detailError}</div>}
        {detail && (
          <div className="run-detail">
            <div className="run-detail-share">
              <Button size="small" onClick={() => setCardOpen(true)}>
                <AppIcon name="share" size={16} />
                Карточка для соцсетей
              </Button>
              {nutritionEnabled && detail.summary.durationSec >= 90 * 60 && (
                <Button
                  size="small"
                  outlined
                  onClick={() => openNutrition(detail.summary)}
                >
                  <AppIcon name="water_drop" size={16} />
                  Питание и вода
                </Button>
              )}
            </div>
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
                <b>{detail.summary.avgHr ?? '—'}</b>
                <span>средний пульс</span>
              </div>
              <div>
                <b>{detail.summary.maxHr ?? '—'}</b>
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
                    <span>Набор высоты {detail.summary.elevationGain} м</span>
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
                              style={{ flexGrow: seconds }}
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
                      <span className="run-stride-row" key={segment.m}>
                        {(segment.m / 1000).toFixed(1).replace('.0', '')}{' '}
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
              <div className="run-analysis">
                {detail.detail.hr.some((value) => value != null) && (
                  <RunChart
                    values={detail.detail.hr}
                    color="#e05a5a"
                    label="Пульс"
                    unit="уд/мин"
                  />
                )}
                {detail.detail.speedKmh.some((value) => value != null) && (
                  <RunChart
                    values={detail.detail.speedKmh}
                    color="#e8a838"
                    label="Скорость"
                    unit="км/ч"
                  />
                )}
                {detail.detail.elevationM.some((value) => value != null) && (
                  <RunChart
                    values={detail.detail.elevationM}
                    color="#6c7cff"
                    label="Высота"
                    unit="м"
                  />
                )}

                {detailSplits ? (
                  <div className="run-splits run-splits--rich">
                    <div className="run-splits-head">
                      Сплиты по километрам
                      {detail.analytics?.intervals?.autoLaps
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
                    {detailSplits.map((split, index) => (
                      <div className="run-split-row" key={index}>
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
              </div>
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

      <ShareCardDialog
        visible={cardOpen && detail != null}
        onHide={() => setCardOpen(false)}
        run={detail}
        initialPhotoSrc={runPhotoUrl}
        allowHideLogo={isOwner || proAccess}
        isOwner={isOwner}
        runPhotoBusy={photoBusy}
        runPhotoNotice={photoNotice}
        runPhotoError={photoError}
        onRunPhotoFile={(file) => void handleRunPhotoFile(file)}
      />
    </>
  );
}
