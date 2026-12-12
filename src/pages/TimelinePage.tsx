// src/pages/TimelinePage.tsx
//
// Главная: дашборд формы, ближайшего старта и текущей недели плана.

import { Button } from 'primereact/button';

import type { User } from '../api';
import AppIcon from '../components/AppIcon';
import AnnouncementBell from '../components/AnnouncementBell';
import BrandLogo from '../components/BrandLogo';
import Dashboard from '../components/Dashboard';
import KnowledgeCard from '../components/KnowledgeCard';

interface Props {
  user: User;
  brand: string;
  onOpenAccount: () => void;
  onOpenRace: () => void;
  onOpenPrepare: (raceId?: string) => void;
  onOpenTraining: () => void;
  onOpenPlan: () => void;
  onOpenNotes: () => void;
}

export default function TimelinePage({
  user,
  brand,
  onOpenAccount,
  onOpenRace,
  onOpenPrepare,
  onOpenTraining,
  onOpenPlan,
  onOpenNotes,
}: Props) {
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
        <Button rounded text aria-label="Записи" onClick={onOpenNotes}>
          <AppIcon name="edit_note" size={20} />
        </Button>
        <Button
          rounded
          text
          aria-label="Тренировки"
          onClick={onOpenTraining}
        >
          <AppIcon name="sprint" size={20} />
        </Button>
        <Button
          rounded
          text
          aria-label="Забеги"
          onClick={() => onOpenPrepare()}
        >
          <AppIcon name="emoji_events" size={20} />
        </Button>
        <Button rounded text aria-label="Забег" onClick={onOpenRace}>
          <AppIcon name="timer" size={20} />
        </Button>
        <Button rounded text aria-label="Аккаунт" onClick={onOpenAccount}>
          <AppIcon name="manage_accounts" size={20} />
        </Button>
      </header>

      <main className="timeline-main">
        <Dashboard
          onOpenPrepare={onOpenPrepare}
          onOpenRace={onOpenRace}
          onOpenPlan={onOpenPlan}
          onOpenNotes={onOpenNotes}
          onOpenAccount={onOpenAccount}
        />
        <KnowledgeCard />
      </main>
    </div>
  );
}
