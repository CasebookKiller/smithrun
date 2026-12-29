// src/pages/TimelinePage.tsx
//
// Главная: дашборд формы, ближайшего старта и текущей недели плана.

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type User } from '../api';
import AppIcon from '../components/AppIcon';
import AnnouncementBell from '../components/AnnouncementBell';
import BrandLogo from '../components/BrandLogo';
import Dashboard from '../components/Dashboard';
import KnowledgeCard from '../components/KnowledgeCard';
import RpePromptDialog from '../components/RpePromptDialog';
import TesterSurveyDialog from '../components/TesterSurveyDialog';
import TelegramOnboardingBanner from '../components/TelegramOnboardingBanner';

interface Props {
  user: User;
  brand: string;
  telegramBonusEnabled?: boolean;
  onOpenAccount: () => void;
  onOpenRace: () => void;
  onOpenPrepare: (raceId?: string) => void;
  onOpenTraining: () => void;
  onOpenFitness?: () => void;
  onOpenTotals?: () => void;
  onOpenPlan: () => void;
  onOpenNotes: () => void;
  onOpenYear: (year: number) => void;
  noindex?: boolean;
}

export default function TimelinePage({
  user,
  brand,
  telegramBonusEnabled = true,
  onOpenAccount,
  onOpenRace,
  onOpenPrepare,
  onOpenTraining,
  onOpenFitness,
  onOpenTotals,
  onOpenPlan,
  onOpenNotes,
  onOpenYear,
  noindex = false,
}: Props) {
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
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [surveyPrefill, setSurveyPrefill] = useState<
    Awaited<ReturnType<typeof api.accountSurvey>>['prefill'] | null
  >(null);
  // Баннер «Итоги года» живёт только в декабре и январе: в январе
  // показываем итоги прошлого года. Его можно закрыть крестиком.
  const now = new Date();
  const bannerYear =
    now.getMonth() === 11
      ? now.getFullYear()
      : now.getMonth() === 0
        ? now.getFullYear() - 1
        : null;
  const [dismissedYear, setDismissedYear] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem('smithrun_year_banner_dismissed');
      return raw ? Number(raw) : null;
    } catch {
      return null;
    }
  });
  const showYearBanner = bannerYear != null && dismissedYear !== bannerYear;
  const dismissYearBanner = () => {
    if (bannerYear == null) return;
    setDismissedYear(bannerYear);
    try {
      localStorage.setItem('smithrun_year_banner_dismissed', String(bannerYear));
    } catch {
      // localStorage может быть недоступен — не критично.
    }
  };

  useEffect(() => {
    let alive = true;
    api
      .accountSurvey()
      .then((res) => {
        if (alive && res.enabled && !res.completed) {
          setSurveyPrefill(res.prefill);
          setSurveyOpen(true);
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [user.id]);

  return (
    <div className="timeline">
      <h1 className="sr-only">Дневник</h1>
      <header className="timeline-header">
        <div className="brand">
          <BrandLogo label={brand} compact />
        </div>
        <div className="header-spacer" />
        <span className="header-user">
          {user.displayName ?? user.username ?? user.email}
        </span>
        <AnnouncementBell showBell={false} />
        <Button
          rounded
          text
          aria-label="Записи и заметки"
          title="Записи и заметки"
          className="header-nav-btn"
          onClick={onOpenNotes}
        >
          <AppIcon name="edit_note" size={20} />
          <span className="header-nav-label">Записи</span>
        </Button>
        <Button
          rounded
          text
          aria-label="Тренировки и план"
          title="Тренировки и план"
          className="header-nav-btn"
          onClick={onOpenTraining}
        >
          <AppIcon name="sprint" size={20} />
          <span className="header-nav-label">Тренировки</span>
        </Button>
        <Button
          rounded
          text
          aria-label="Забеги: старты и результаты"
          title="Забеги: старты и результаты"
          className="header-nav-btn"
          onClick={() => onOpenPrepare()}
        >
          <AppIcon name="emoji_events" size={20} />
          <span className="header-nav-label">Забеги</span>
        </Button>
        <Button
          rounded
          text
          aria-label="Штурман: помощник на дистанции"
          title="Штурман: помощник на дистанции"
          className="header-nav-btn"
          onClick={onOpenRace}
        >
          <AppIcon name="explore" size={20} />
          <span className="header-nav-label">Штурман</span>
        </Button>
        <Button
          rounded
          text
          aria-label="Аккаунт и устройства"
          title="Аккаунт и устройства"
          className="header-nav-btn"
          onClick={onOpenAccount}
        >
          <AppIcon name="manage_accounts" size={20} />
          <span className="header-nav-label">Аккаунт</span>
        </Button>
      </header>

      <main className="timeline-main">
        <TelegramOnboardingBanner bonusEnabled={telegramBonusEnabled} />
        {showYearBanner && bannerYear != null && (
          <div className="year-recap-banner">
            <button
              type="button"
              className="year-recap-banner-main"
              onClick={() => onOpenYear(bannerYear)}
            >
              <span className="year-recap-banner-icon">
                <AppIcon name="emoji_events" size={22} />
              </span>
              <span className="year-recap-banner-text">
                <b>Итоги {bannerYear} года</b>
                <span>Свайп-слайды: километры, рекорды, старты и тип года</span>
              </span>
              <AppIcon name="chevron_right" size={20} />
            </button>
            <button
              type="button"
              className="year-recap-banner-close"
              aria-label="Скрыть баннер «Итоги года»"
              title="Скрыть"
              onClick={dismissYearBanner}
            >
              <AppIcon name="close" size={18} />
            </button>
          </div>
        )}
        <Dashboard
          userId={user.id}
          onOpenPrepare={onOpenPrepare}
          onOpenRace={onOpenRace}
          onOpenPlan={onOpenPlan}
          onOpenNotes={onOpenNotes}
          onOpenAccount={onOpenAccount}
          onOpenFitness={onOpenFitness}
          onOpenTotals={onOpenTotals}
        />
        <KnowledgeCard />
      </main>
      <TesterSurveyDialog
        open={surveyOpen}
        prefill={surveyPrefill}
        onClose={() => setSurveyOpen(false)}
      />
      <RpePromptDialog
        userId={user.id}
        onOpenTraining={() => onOpenTraining()}
      />
    </div>
  );
}
