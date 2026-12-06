// src/pages/OwnerPage.tsx

import { Button } from 'primereact/button';

import type { User } from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import OwnerPanel from '../components/OwnerPanel';

interface Props {
  user: User;
  onBack: () => void;
  onConfigChanged: () => void;
  onHome: () => void;
  onOpenMethodology: () => void;
}

export default function OwnerPage({
  user,
  onBack,
  onConfigChanged,
  onHome,
  onOpenMethodology,
}: Props) {
  const isOwner = user.role === 'owner';

  return (
    <div className="timeline">
      <h1 className="sr-only">Кабинет владельца</h1>
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="admin_panel_settings" label="Владелец" onClick={onHome} />
        <div className="header-spacer" />
      </header>

      <main className="timeline-main">
        {isOwner ? (
          <OwnerPanel
            onConfigChanged={onConfigChanged}
            onOpenMethodology={onOpenMethodology}
          />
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
