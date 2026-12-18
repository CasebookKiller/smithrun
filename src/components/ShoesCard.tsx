// src/components/ShoesCard.tsx
//
// «Кроссовки»: учёт пробега и напоминание о замене.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';

import { api, type Shoe } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export default function ShoesCard() {
  const [shoes, setShoes] = useState<Shoe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [targetKm, setTargetKm] = useState<number | null>(700);
  const [initialKm, setInitialKm] = useState<number | null>(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.accountShoes();
      setShoes(res.items);
    } catch {
      setError('Не удалось загрузить кроссовки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.createShoe({
        name: name.trim(),
        brand: brand.trim() || null,
        targetKm: targetKm ?? 700,
        initialKm: initialKm ?? 0,
      });
      setShoes((prev) => [res.item, ...prev]);
      setName('');
      setBrand('');
      setTargetKm(700);
      setInitialKm(0);
      setFormOpen(false);
      setNotice('Кроссовки добавлены — теперь привязывай к ним пробежки.');
    } catch {
      setError('Не удалось добавить кроссовки');
    } finally {
      setBusy(false);
    }
  };

  const retire = async (shoe: Shoe) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.updateShoe(shoe.id, {
        retiredOn: shoe.retiredOn ? null : todayIso(),
      });
      setShoes((prev) =>
        prev.map((item) => (item.id === shoe.id ? res.item : item))
      );
      setNotice(shoe.retiredOn ? 'Возвращены в работу.' : 'Списаны.');
    } catch {
      setError('Не удалось обновить кроссовки');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (shoe: Shoe) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api.deleteShoe(shoe.id);
      setShoes((prev) => prev.filter((item) => item.id !== shoe.id));
      setNotice('Кроссовки удалены.');
    } catch {
      setError('Не удалось удалить кроссовки');
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="account-card account-fold shoes-card">
      <summary className="account-card-head">
        <span className="account-title">
          <AppIcon name="directions_run" size={20} /> Кроссовки
        </span>
        <AppIcon
          name="expand_more"
          size={18}
          className="account-fold-chevron"
        />
      </summary>
      <div className="account-fold-body">
        <div className="account-hint">
          Учитывай пробег кроссовок: привязывай обувь к пробежкам в деталях
          тренировки, а СмитРан напомнит о замене.
        </div>
        {(error || notice) && (
          <div className={error ? 'account-error' : 'account-hint'}>
            {error ?? notice}
          </div>
        )}

        {loading && shoes.length === 0 ? (
          <div className="api-loading">
            <LogoSpinner variant="dots" label="Загрузка кроссовок" />
          </div>
        ) : (
          <>
            {shoes.length > 0 && (
              <div className="shoes-list">
                {shoes.map((shoe) => {
                  const pct = Math.min(
                    100,
                    shoe.targetKm > 0
                      ? Math.round((shoe.totalKm / shoe.targetKm) * 100)
                      : 0
                  );
                  const warn = shoe.remainingKm <= 0;
                  return (
                    <div className="shoe-row" key={shoe.id}>
                      <div className="shoe-info">
                        <div className="shoe-title">
                          <b>{shoe.name}</b>
                          {shoe.brand && (
                            <span className="fitness-muted">{shoe.brand}</span>
                          )}
                          {shoe.retiredOn && (
                            <span className="shoe-badge">списаны</span>
                          )}
                          {!shoe.retiredOn && warn && (
                            <span className="shoe-badge shoe-badge--warn">
                              пора менять
                            </span>
                          )}
                        </div>
                        <div className="shoe-progress">
                          <span
                            className={warn ? 'is-warn' : ''}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="fitness-muted">
                          {shoe.totalKm.toFixed(1).replace('.', ',')} из{' '}
                          {Math.round(shoe.targetKm)} км ·{' '}
                          {shoe.remainingKm > 0
                            ? `осталось ${shoe.remainingKm
                                .toFixed(1)
                                .replace('.', ',')} км`
                            : `перепробег ${Math.abs(shoe.remainingKm)
                                .toFixed(1)
                                .replace('.', ',')} км`}
                          {shoe.runs > 0 ? ` · ${shoe.runs} пробежек` : ''}
                        </span>
                      </div>
                      <div className="shoe-actions">
                        <Button
                          size="small"
                          text
                          disabled={busy}
                          onClick={() => void retire(shoe)}
                        >
                          {shoe.retiredOn ? 'Вернуть' : 'Списать'}
                        </Button>
                        <Button
                          size="small"
                          text
                          severity="danger"
                          disabled={busy}
                          onClick={() => void remove(shoe)}
                        >
                          Удалить
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {formOpen ? (
              <div className="shoe-form">
                <InputText
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Название, например Pegasus 41"
                  maxLength={80}
                />
                <InputText
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Бренд (необязательно)"
                  maxLength={80}
                />
                <div className="shoe-form-row">
                  <label>
                    <span>Начальный пробег, км</span>
                    <InputNumber
                      value={initialKm}
                      onValueChange={(e) => setInitialKm(e.value ?? null)}
                      min={0}
                      max={5000}
                      maxFractionDigits={1}
                      locale="ru-RU"
                    />
                  </label>
                  <label>
                    <span>Ресурс, км</span>
                    <InputNumber
                      value={targetKm}
                      onValueChange={(e) => setTargetKm(e.value ?? null)}
                      min={100}
                      max={3000}
                      step={50}
                      locale="ru-RU"
                    />
                  </label>
                </div>
                <div className="account-actions">
                  <Button
                    size="small"
                    disabled={busy || !name.trim()}
                    onClick={() => void create()}
                  >
                    Добавить
                  </Button>
                  <Button
                    size="small"
                    text
                    onClick={() => setFormOpen(false)}
                  >
                    Отмена
                  </Button>
                </div>
              </div>
            ) : (
              <div className="account-actions">
                <Button
                  size="small"
                  outlined
                  onClick={() => setFormOpen(true)}
                >
                  <AppIcon name="add" size={16} />
                  <span>Добавить кроссовки</span>
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </details>
  );
}
