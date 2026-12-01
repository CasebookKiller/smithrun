// src/pages/OwnerPage.tsx

import { Button } from 'primereact/button';

import type { User } from '../api';
import AppIcon from '../components/AppIcon';
import OwnerPanel from '../components/OwnerPanel';

interface Props {
  user: User;
  onBack: () => void;
  onConfigChanged: () => void;
}

export default function OwnerPage({ user, onBack, onConfigChanged }: Props) {
  const isOwner = user.role === 'owner';

  return (
    <div className="timeline">
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <div className="brand">
          <AppIcon name="admin_panel_settings" size={22} />
          <span>Владельцу</span>
        </div>
        <div className="header-spacer" />
      </header>

      <main className="timeline-main">
        {isOwner ? (
          <OwnerPanel onConfigChanged={onConfigChanged} />
        ) : (
          <section className="account-card account-empty">
            <AppIcon name="lock" size={28} />
            <span>Доступ только для владельца.</span>
            <Button size="small" text onClick={onBack}>
              Назад
            </Button>
          </section>
        )}
      </main>
    </div>
  );
}
