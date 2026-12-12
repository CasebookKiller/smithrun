// src/pages/MethodologyPage.tsx
//
// Методика расчётов для владельца: как считаются сводка, динамика, прогноз,
// готовность и план. Данные отдаёт GET /training/methodology (только owner).

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type MethodologySection } from '../api';
import AppIcon from '../components/AppIcon';
import BrandHome from '../components/BrandHome';
import LogoSpinner from '../components/LogoSpinner';

interface Props {
  onBack: () => void;
  onHome: () => void;
  onOpenAccount: () => void;
}

export default function MethodologyPage({
  onBack,
  onHome,
  onOpenAccount,
}: Props) {
  const [sections, setSections] = useState<MethodologySection[]>([]);
  const [version, setVersion] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.trainingMethodology();
      setSections(res.sections);
      setVersion(res.version);
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'forbidden'
          ? 'Методика доступна только владельцу.'
          : 'Не удалось загрузить методику.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="timeline">
      <h1 className="sr-only">Методика</h1>
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <BrandHome icon="menu_book" label="Методика" onClick={onHome} />
        <div className="header-spacer" />
        <Button rounded text aria-label="Аккаунт" onClick={onOpenAccount}>
          <AppIcon name="manage_accounts" size={20} />
        </Button>
      </header>

      <main className="timeline-main">
        {loading && <div className="prep-hint"><LogoSpinner />Загружаем методику…</div>}
        {error && <div className="timeline-error">{error}</div>}

        {!loading && !error && (
          <>
            <section className="account-card">
              <div className="account-card-head">
                <span className="account-title">
                  <AppIcon name="menu_book" size={20} /> Методика расчётов
                </span>
                {version && <span className="account-hint">v{version}</span>}
              </div>
              <div className="account-hint">
                Как приложение считает сводку, динамику, прогноз, готовность
                и план подготовки.
              </div>
            </section>

            {sections.map((section) => (
              <section className="account-card method-card" key={section.title}>
                <div className="account-subtitle">{section.title}</div>
                {section.rows.map((row) => (
                  <div className="method-row" key={row.label}>
                    <span className="method-label">{row.label}</span>
                    <span className="method-value">{row.value}</span>
                  </div>
                ))}
              </section>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
