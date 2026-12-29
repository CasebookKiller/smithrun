// src/pages/TrainingTestPage.tsx
//
// Тестовая страница «Тренировки» (`#/training-test`). Текущая страница
// `#/training` не изменяется. Новый каркас: понятные вкладки, новая лента
// пробежек, блоки анализа и единый заголовок раздела.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputTextarea } from 'primereact/inputtextarea';

import {
  api,
  type TrainingRun,
  type TrainingRunDetail,
} from '../api';
import AppIcon from '../components/AppIcon';
import AnnouncementBell from '../components/AnnouncementBell';
import BrandHome from '../components/BrandHome';
import ForecastDataNote from '../components/ForecastDataNote';
import KnowledgeCard from '../components/KnowledgeCard';
import LogoSpinner from '../components/LogoSpinner';
import ShareCardDialog from '../components/ShareCardDialog';
import { GlobalPlanView } from './GlobalPlanPage';
import TrainingParams from '../components/TrainingParams';
import OwnerDaily from '../components/OwnerDaily';
import StrengthPanel from '../components/StrengthPanel';
import AnalysisSummary from '../components/AnalysisSummary';
import FitnessPanel from '../components/FitnessPanel';
import InsightsPanel from '../components/InsightsPanel';
import BestEffortsPanel from '../components/BestEffortsPanel';
import TotalsPanel from '../components/TotalsPanel';
import RunsLoadSummary from '../components/RunsLoadSummary';
import { fmtDay, fmtShort, km } from '../lib/format';
import { learnPath } from '../lib/router';
import { haptic } from '../lib/haptics';

interface Props {
  isOwner: boolean;
  proAccess?: boolean;
  proPlansEnabled?: boolean;
  onOpenCurrent: () => void;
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

type AnalysisSection = 'summary' | 'load' | 'form' | 'efforts' | 'totals';

const EFFORT_LABELS: Record<string, string> = {
  recovery: 'восстановление',
  easy: 'лёгкая',
  tempo: 'темповая',
  intervals: 'интервалы',
  long: 'длинная',
  race: 'забег',
};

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
  onOpenCurrent,
  onBack,
  onOpenAccount,
  onOpenImport,
  onOpenPrepare,
  onOpenRace,
  onHome,
}: Props) {
  const canSeeAnalytics = !proPlansEnabled || isOwner || proAccess;
  const canUsePro = isOwner || proAccess;

  const initialQuery =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.hash.split('?')[1] ?? '')
      : new URLSearchParams();
  const requestedTab = initialQuery.get('tab');
  const requestedSection = initialQuery.get('section');

  const [tab, setTab] = useState<TestTab>(() =>
    resolveInitialTab(requestedTab, canSeeAnalytics, canUsePro)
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
    return 'summary';
  });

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
    const url = `${window.location.pathname}${window.location.search}#/training-test?tab=${key}`;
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
        <div className="tt-testbar">
          <span>
            <b>Новая страница «Тренировки» · прототип</b>
            <span className="tt-testbar-note">текущая версия не изменена</span>
          </span>
          <button
            type="button"
            className="tt-testbar-link"
            onClick={onOpenCurrent}
          >
            Текущие тренировки
          </button>
        </div>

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
            <ForecastDataNote onOpenAccount={onOpenImport} />
            <GlobalPlanView
              isOwner={isOwner}
              proAccess={proAccess}
              onOpenPrepare={onOpenPrepare}
              onOpenRace={onOpenRace}
            />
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
          />
        )}

        {tab === 'stats' && canSeeAnalytics && (
          <AnalysisTestSection
            section={analysisSection}
            onSectionChange={setAnalysisSection}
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
}: {
  section: AnalysisSection;
  onSectionChange: (section: AnalysisSection) => void;
}) {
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
      {section === 'totals' && <TotalsPanel />}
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
}: {
  canSeeAnalytics: boolean;
  isOwner: boolean;
  proAccess: boolean;
  onOpenAccount: () => void;
  onOpenAnalysis: (section: AnalysisSection) => void;
  onOpenImport: () => void;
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

  const [detailFor, setDetailFor] = useState<string | null>(null);
  const [detail, setDetail] = useState<TrainingRunDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);

  const applyFeedback = useCallback(
    (items: Array<{ externalId: string; rating: number | null; note: string | null }>) => {
      const nextRatings: Record<string, number> = {};
      const nextNotes: Record<string, string> = {};
      for (const item of items) {
        if (item.rating != null) nextRatings[item.externalId] = item.rating;
        if (item.note) nextNotes[item.externalId] = item.note;
      }
      setRatings(nextRatings);
      setNotes(nextNotes);
    },
    []
  );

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

  const openDetail = async (run: TrainingRun) => {
    setDetailFor(run.trackId);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const res = await api.trainingRunDetail(run.trackId);
      setDetail(res);
      if (res.error) {
        setDetailError('Детали пробежки временно недоступны.');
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
    setCardOpen(false);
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
                        <span className="tt-badge">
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

            {detail.analytics && (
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
                {detail.analytics.efficiencyFactor != null && (
                  <span className="run-analysis-chip">
                    EF <b>{detail.analytics.efficiencyFactor.toFixed(2)}</b>
                  </span>
                )}
                {detail.analytics.decouplingPct != null && (
                  <span className="run-analysis-chip">
                    Дрейф пульса{' '}
                    <b>
                      {detail.analytics.decouplingPct > 0 ? '+' : ''}
                      {detail.analytics.decouplingPct.toFixed(1)}%
                    </b>
                  </span>
                )}
              </div>
            )}

            {(detail.summary.elevationGain != null ||
              detail.summary.weather) && (
              <div className="run-conditions">
                {detail.summary.elevationGain != null && (
                  <div className="run-condition">
                    <AppIcon name="terrain" size={16} />
                    <span>Набор высоты {detail.summary.elevationGain} м</span>
                  </div>
                )}
                {detail.summary.weather && (
                  <div className="run-condition">
                    <AppIcon name="partly_cloudy_day" size={16} />
                    <span>
                      {detail.summary.weather.tempC != null
                        ? `${detail.summary.weather.tempC}°`
                        : 'погода'}
                      {detail.summary.weather.windKmh != null
                        ? ` · ветер ${detail.summary.weather.windKmh} км/ч`
                        : ''}
                    </span>
                  </div>
                )}
              </div>
            )}

            {detail.detail && (
              <div className="run-analysis">
                {detail.detail.hr.some((value) => value != null) && (
                  <RunChart
                    values={detail.detail.hr}
                    color="#ff7a7a"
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
                    <div className="run-splits-head">Сплиты по километрам</div>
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
            )}
          </div>
        )}
      </Dialog>

      <ShareCardDialog
        visible={cardOpen}
        onHide={() => setCardOpen(false)}
        run={detail}
        allowHideLogo={isOwner || proAccess}
        isOwner={isOwner}
      />
    </>
  );
}
