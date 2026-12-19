// src/components/InviteFriendCard.tsx
//
// Блок «Пригласить друга» в аккаунте: персональный код, ссылка, QR и
// статистика приглашённых. Работает для любого пользователя.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import QRCode from 'qrcode';

import { api, type ReferralInfo } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

function fmtDate(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function InviteFriendCard() {
  const [referral, setReferral] = useState<ReferralInfo | null>(null);
  const [qr, setQr] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.referral();
      setReferral(res.referral);
    } catch {
      setError('Не удалось получить код приглашения');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!referral?.link) {
      setQr('');
      return;
    }
    let alive = true;
    QRCode.toDataURL(referral.link, {
      margin: 1,
      width: 360,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f131b', light: '#ffffff' },
    })
      .then((url) => {
        if (alive) setQr(url);
      })
      .catch(() => {
        if (alive) setQr('');
      });
    return () => {
      alive = false;
    };
  }, [referral?.link]);

  const copy = async (value: string, message: string) => {
    setNotice(null);
    setError(null);
    try {
      await navigator.clipboard.writeText(value);
      setNotice(message);
    } catch {
      setError('Не удалось скопировать — выделите текст вручную');
    }
  };

  const share = async () => {
    if (!referral) return;
    setNotice(null);
    setError(null);
    const text = `Бегай со СмитРан — прогноз, план и разбор тренировок. Регистрируйся по моему коду ${referral.code}.`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'СмитРан',
          text,
          url: referral.link,
        });
        return;
      }
      await navigator.clipboard.writeText(referral.link);
      setNotice('Ссылка скопирована');
    } catch (err) {
      // Закрытие системного окна «Поделиться» — не ошибка.
      if ((err as { name?: string })?.name === 'AbortError') return;
      setError('Не удалось поделиться ссылкой');
    }
  };

  return (
    <>
      <details className="account-card account-fold invite-friend-card">
        <summary className="account-card-head">
          <span className="account-title">
            <AppIcon name="qr_code_2" size={20} /> Пригласить друга
          </span>
          <AppIcon
            name="expand_more"
            size={18}
            className="account-fold-chevron"
          />
        </summary>
        <div className="account-fold-body">
          <div className="account-actions">
            <Button
              size="small"
              text
              disabled={loading}
              onClick={() => void load()}
            >
              <AppIcon name="refresh" size={16} />
              <span>{loading ? 'Обновляем…' : 'Обновить'}</span>
            </Button>
          </div>

        {loading && !referral ? (
          <div className="account-hint">
            <LogoSpinner /> Получаем ваш код…
          </div>
        ) : error && !referral ? (
          <div className="account-error">{error}</div>
        ) : referral ? (
          <>
            <div className="account-hint invite-friend-hint">
              Поделитесь ссылкой или QR-кодом: когда друг зарегистрируется по
              вашему коду, счётчик приглашённых увеличится.
            </div>

            {referral.usable === false && (
              <div className="invite-friend-warning">
                Сейчас регистрация закрыта: доступ открывает только
                приглашение владельца. Ваш код заработает после открытия
                регистрации.
              </div>
            )}

            <div className="invite-friend-body">
              {qr && referral.usable !== false && (
                <div className="invite-friend-qr-wrap">
                  <button
                    type="button"
                    className="invite-friend-qr"
                    onClick={() => setQrOpen(true)}
                    aria-label="Открыть QR-код на весь экран"
                  >
                    <img
                      src={qr}
                      alt="QR-код приглашения"
                      width={170}
                      height={170}
                    />
                  </button>
                  <span className="invite-friend-qr-hint">
                    Нажми на QR, чтобы увеличить
                  </span>
                </div>
              )}
              <div className="invite-friend-info">
                <div className="invite-friend-code">
                  <span>Ваш код</span>
                  <b>{referral.code}</b>
                </div>
                <div className="invite-friend-link">
                  <code>{referral.link}</code>
                </div>
                <div className="account-row">
                  <span className="account-label">
                    Пришло по коду
                  </span>
                  <b>{referral.invitedCount}</b>
                </div>
                {referral.maxUses != null && (
                  <div className="account-row">
                    <span className="account-label">Использовано</span>
                    <b>
                      {referral.usedCount} из {referral.maxUses}
                    </b>
                  </div>
                )}
                {referral.expiresAt && (
                  <div className="account-row">
                    <span className="account-label">Действует до</span>
                    <b>{fmtDate(referral.expiresAt)}</b>
                  </div>
                )}
              </div>
            </div>

            <div className="account-actions">
              <Button
                disabled={referral.usable === false}
                onClick={() => void share()}
              >
                <AppIcon name="share" size={17} />
                <span>Поделиться</span>
              </Button>
              <Button
                outlined
                disabled={referral.usable === false}
                onClick={() => void copy(referral.link, 'Ссылка скопирована')}
              >
                <AppIcon name="content_copy" size={17} />
                <span>Ссылка</span>
              </Button>
              <Button
                outlined
                disabled={referral.usable === false}
                onClick={() => void copy(referral.code, 'Код скопирован')}
              >
                <AppIcon name="content_copy" size={17} />
                <span>Код</span>
              </Button>
            </div>
            {notice && <div className="account-notice">{notice}</div>}
            {error && <div className="account-error">{error}</div>}
          </>
        ) : null}
        </div>
      </details>

      <Dialog
        visible={qrOpen && Boolean(qr)}
        onHide={() => setQrOpen(false)}
        showHeader={false}
        closable={false}
        modal
        maximized
        className="invite-qr-dialog"
        aria-label="QR-код приглашения"
      >
        <div className="invite-qr-full">
          <button
            type="button"
            className="invite-qr-close"
            aria-label="Закрыть"
            onClick={() => setQrOpen(false)}
          >
            <AppIcon name="close" size={24} />
          </button>
          <img src={qr} alt="QR-код приглашения — увеличено" />
          <div className="invite-qr-full-caption">
            Наведи камеру телефона, чтобы открыть приглашение
          </div>
        </div>
      </Dialog>
    </>
  );
}
