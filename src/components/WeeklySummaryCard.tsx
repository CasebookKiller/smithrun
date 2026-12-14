// src/components/WeeklySummaryCard.tsx
//
// Тест недельной сводки на владельце: предпросмотр письма и отправка себе.

import { useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';

import { api } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

export default function WeeklySummaryCard() {
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [subject, setSubject] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const showPreview = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await api.adminWeeklySummaryPreview();
      setPreviewHtml(data.html);
      setSubject(data.subject);
    } catch (err) {
      const status = (err as { status?: number }).status;
      setError(
        status === 401
          ? 'Сессия истекла. Войдите заново.'
          : 'Не удалось собрать недельную сводку.'
      );
    } finally {
      setLoading(false);
    }
  };

  const sendToMe = async () => {
    setSending(true);
    setError(null);
    setResult(null);
    try {
      const data = await api.adminSendWeeklySummary();
      setResult(
        data.sent
          ? `Письмо отправлено на ${data.to}: «${data.subject}»`
          : `SMTP не настроен — письмо не ушло (${data.to}).`
      );
    } catch (err) {
      const status = (err as { status?: number }).status;
      setError(
        status === 401
          ? 'Сессия истекла. Войдите заново.'
          : 'Не удалось отправить недельную сводку.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="mark_email_unread" size={20} /> Недельная сводка
        </span>
      </div>
      <div className="account-hint">
        Письмо в стиле сайта: объём против плана по дням, длинная,
        качественные, сон, следующая неделя и главный старт. Пока
        тестируем на владельце — отправка идёт на ваш email.
      </div>
      <div className="account-actions">
        <Button disabled={loading} onClick={() => void showPreview()}>
          <AppIcon name="visibility" size={17} />
          <span>{loading ? 'Собираем…' : 'Показать письмо'}</span>
        </Button>
        <Button
          outlined
          disabled={sending}
          onClick={() => void sendToMe()}
        >
          <AppIcon name="send" size={17} />
          <span>{sending ? 'Отправляем…' : 'Отправить себе'}</span>
        </Button>
      </div>
      {loading && (
        <div className="account-hint">
          <LogoSpinner /> Собираем неделю…
        </div>
      )}
      {result && <div className="account-hint">{result}</div>}
      {error && <div className="account-error">{error}</div>}

      <Dialog
        visible={previewHtml != null}
        onHide={() => setPreviewHtml(null)}
        header={subject || 'Недельная сводка'}
        modal
        style={{ width: 'min(680px, 94vw)' }}
        pt={{ content: { style: { padding: '0.5rem' } } }}
      >
        {previewHtml && (
          <iframe
            title="Предпросмотр недельной сводки"
            srcDoc={previewHtml}
            style={{
              width: '100%',
              height: '68vh',
              border: 0,
              borderRadius: 10,
              background: '#12161f',
            }}
          />
        )}
      </Dialog>
    </section>
  );
}
