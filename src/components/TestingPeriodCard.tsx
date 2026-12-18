// src/components/TestingPeriodCard.tsx
//
// ЛК владельца: глобальный тестовый период и выдача Про тестерам.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';

import { api } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

function fmtDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function TestingPeriodCard() {
  const [endsAt, setEndsAt] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [daysLeft, setDaysLeft] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminTestingPeriod();
      setEndsAt(res.endsAt);
      setValue(res.endsAt ?? '');
      setDaysLeft(res.daysLeft);
    } catch {
      setError('Не удалось загрузить тестовый период');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (next: string | null) => {
    setBusy(next ? 'save' : 'clear');
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSetTestingPeriod(next);
      setEndsAt(res.endsAt);
      setValue(res.endsAt ?? '');
      setDaysLeft(res.daysLeft);
      setNotice(
        res.endsAt
          ? `Тестовый период установлен до ${fmtDate(res.endsAt)}.`
          : 'Тестовый период снят.'
      );
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'bad_testing_period_date'
          ? 'Введите дату в формате ГГГГ-ММ-ДД.'
          : 'Не удалось сохранить тестовый период'
      );
    } finally {
      setBusy(null);
    }
  };

  const grantAll = async () => {
    setBusy('grant');
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminGrantTestingProAll();
      setNotice(
        `Выдан Про до ${fmtDate(res.endsAt ?? '')}: пользователей — ${res.granted}, пропущено — ${res.skipped}.`
      );
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'testing_period_not_set'
          ? 'Сначала установите дату окончания тестового периода.'
          : 'Не удалось выдать Про тестерам'
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="event_available" size={20} /> Тестовый период
        </span>
      </div>
      <div className="account-hint">
        Дата окончания тестового периода для тестеров. Только владелец решает,
        когда тест заканчивается; после этого можно выдать или продлить Про
        конкретным тестировщикам в разделе «Люди».
      </div>
      {loading ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем…
        </div>
      ) : (
        <>
          <div className="account-row">
            <span className="account-label">Сейчас</span>
            <b>
              {endsAt
                ? `до ${fmtDate(endsAt)}${
                    daysLeft != null ? ` · осталось ${daysLeft} дн.` : ''
                  }`
                : 'не установлен'}
            </b>
          </div>
          <div className="account-subtitle">Дата окончания</div>
          <InputText
            type="date"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className="w-full"
          />
          <div className="account-actions">
            <Button
              size="small"
              disabled={busy != null || !value}
              onClick={() => void save(value)}
            >
              <AppIcon name="save" size={16} />
              <span>{busy === 'save' ? 'Сохраняем…' : 'Сохранить дату'}</span>
            </Button>
            {endsAt && (
              <Button
                size="small"
                text
                disabled={busy != null}
                onClick={() => void save(null)}
              >
                <span>{busy === 'clear' ? 'Снимаем…' : 'Снять период'}</span>
              </Button>
            )}
            <Button
              size="small"
              outlined
              disabled={busy != null || !endsAt}
              onClick={() => void grantAll()}
            >
              <AppIcon name="workspace_premium" size={16} />
              <span>
                {busy === 'grant'
                  ? 'Выдаём Про…'
                  : 'Выдать Про всем тестерам до конца периода'}
              </span>
            </Button>
          </div>
          {notice && <div className="account-notice">{notice}</div>}
          {error && <div className="account-error">{error}</div>}
        </>
      )}
    </section>
  );
}
