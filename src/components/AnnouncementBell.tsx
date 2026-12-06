// src/components/AnnouncementBell.tsx
//
// Бейдж сообщений проекта: мегафон с точкой и одноразовый диалог.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';

import { api, type Announcement } from '../api';
import AppIcon from './AppIcon';

export default function AnnouncementBell({
  showBell = true,
}: {
  showBell?: boolean;
}) {
  const [items, setItems] = useState<Announcement[]>([]);
  const [current, setCurrent] = useState<Announcement | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await api.announcementsUnread().catch(() => null);
    if (!res) return;
    setItems(res.items);
    if (res.items.length > 0) {
      setCurrent(res.items[0]);
      setOpen(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const close = async (read = true) => {
    if (current && read) {
      setBusy(true);
      await api.markAnnouncementRead(current.id).catch(() => null);
      setBusy(false);
      setItems((prev) => prev.filter((item) => item.id !== current.id));
    }
    setOpen(false);
    setCurrent(null);
  };

  return (
    <>
      {showBell && (
        <button
          type="button"
          className="announcement-bell"
          aria-label="Сообщения проекта"
          title="Сообщения проекта"
          onClick={() => {
            const next = items[0] ?? null;
            setCurrent(next);
            setOpen(next != null);
          }}
        >
          <AppIcon name="campaign" size={20} />
          {items.length > 0 && <span className="announcement-dot" />}
        </button>
      )}

      <Dialog
        visible={open}
        onHide={() => void close(true)}
        header={null}
        showHeader={false}
        closable={false}
        className="announcement-dialog"
        style={{ width: '380px', maxWidth: '92vw' }}
        modal
      >
        {current && (
          <div className="announcement-body">
            <button
              type="button"
              className="announcement-close"
              aria-label="Закрыть"
              onClick={() => void close(true)}
            >
              <AppIcon name="close" size={20} />
            </button>
            <span className={`announcement-kind is-${current.kind}`}>
              {current.kind === 'help'
                ? 'проекту нужна помощь'
                : current.kind === 'update'
                  ? 'обновление'
                  : 'сообщение'}
            </span>
            <h2>{current.title}</h2>
            <p>{current.body}</p>
            <div className="announcement-actions">
              {current.cta_label && current.cta_url && (
                <Button
                  size="small"
                  disabled={busy}
                  onClick={async () => {
                    await api.markAnnouncementRead(current.id).catch(() => null);
                    setItems((prev) =>
                      prev.filter((item) => item.id !== current.id)
                    );
                    window.location.href = current.cta_url as string;
                  }}
                >
                  {current.cta_label}
                </Button>
              )}
              <Button
                size="small"
                text
                disabled={busy}
                onClick={() => void close(true)}
              >
                Понятно
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
