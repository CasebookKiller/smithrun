// src/components/TestAccessCard.tsx
//
// Свитчер тестового доступа и предпросмотр анкеты.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api } from '../api';
import AppIcon from './AppIcon';
import TesterSurveyDialog from './TesterSurveyDialog';
import LogoSpinner from './LogoSpinner';

export default function TestAccessCard() {
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [access, waitlist] = await Promise.all([
        api.adminTestAccess(),
        api.adminWaitlist().catch(() => null),
      ]);
      setOpen(access.open);
      setRequests(
        waitlist
          ? waitlist.items.filter((item) => item.requested_access).length
          : 0
      );
    } catch (err) {
      const status = (err as { status?: number }).status;
      setError(
        status === 401
          ? 'Сессия истекла. Войдите заново.'
          : 'Не удалось загрузить статус тестового доступа.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.adminSetTestAccess(!open);
      setOpen(res.open);
    } catch (err) {
      const status = (err as { status?: number }).status;
      setError(
        status === 401
          ? 'Сессия истекла. Войдите заново и повторите.'
          : 'Не удалось переключить тестовый доступ.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="key" size={20} /> Тестовый доступ
        </span>
        <span className={`survey-state${open ? ' is-on' : ''}`}>
          {open ? 'открыт' : 'закрыт'}
        </span>
      </div>
      <div className="account-hint">
        Когда доступ открыт, на лендинге вместо подписки появляется заявка:
        анкета, короткое сообщение и проверка «не робот». Заявки попадают в
        «Подписчиков».
      </div>
      {loading ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем…
        </div>
      ) : (
        <>
          <div className="account-row">
            <span className="account-label">Заявок на доступ</span>
            <b>{requests}</b>
          </div>
          <div className="account-actions">
            <Button disabled={busy} onClick={() => void toggle()}>
              <AppIcon name={open ? 'lock' : 'lock_open'} size={17} />
              <span>
                {busy
                  ? 'Сохраняем…'
                  : open
                    ? 'Закрыть тестовый доступ'
                    : 'Открыть тестовый доступ'}
              </span>
            </Button>
            <Button
              text
              onClick={() => setPreviewOpen(true)}
            >
              <AppIcon name="visibility" size={17} />
              <span>Посмотреть анкету</span>
            </Button>
          </div>
        </>
      )}
      {error && <div className="account-error">{error}</div>}
      <TesterSurveyDialog
        open={previewOpen}
        preview
        onClose={() => setPreviewOpen(false)}
      />
    </section>
  );
}
