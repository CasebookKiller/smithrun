// ЛК владельца: автоматические чеки НПД через API «Мой налог»,
// ручной fallback по ссылке и отмена чека при возврате.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputSwitch } from 'primereact/inputswitch';
import { InputText } from 'primereact/inputtext';

import { api, type AdminBillingReceipts, type AdminBillingReceiptEmailPreview } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

const STATUS_LABELS: Record<string, string> = {
  pending: 'Ожидает',
  processing: 'Создаётся',
  created: 'Создан, письмо не отправлено',
  sent: 'Отправлен',
  failed: 'Ошибка',
  canceled: 'Отменён',
  cancel_failed: 'Ошибка отмены',
};

const ACTIVE_STATUSES = new Set([
  'pending',
  'processing',
  'failed',
  'cancel_failed',
]);

function fmtDate(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtRub(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return rounded.toLocaleString('ru-RU', {
    maximumFractionDigits: 2,
  });
}

export default function BillingReceiptsCard() {
  const [data, setData] = useState<AdminBillingReceipts | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [uuids, setUuids] = useState<Record<string, string>>({});
  const [npdInn, setNpdInn] = useState('771872173102');
  const [npdPassword, setNpdPassword] = useState('');
  const [preview, setPreview] = useState<AdminBillingReceiptEmailPreview | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await api.adminBillingReceipts(100);
      setData(res);
    } catch {
      setError('Не удалось загрузить чеки НПД');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleEnabled = async (next: boolean) => {
    setBusy('enabled');
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSetBillingReceiptsEnabled(next);
      setData((prev) => (prev ? { ...prev, enabled: res.enabled } : prev));
      setNotice(
        res.enabled
          ? 'Автоматические чеки НПД включены — чеки и письма будут уходить после оплат.'
          : 'Автоматические чеки НПД выключены — новые чеки и письма не создаются.'
      );
    } catch {
      setError('Не удалось сохранить настройку чеков');
    } finally {
      setBusy(null);
    }
  };

  const showEmailPreview = async () => {
    setBusy('preview');
    setError(null);
    try {
      const res = await api.adminBillingReceiptEmailPreview();
      setPreview(res);
      setPreviewOpen(true);
    } catch {
      setError('Не удалось подготовить пример письма');
    } finally {
      setBusy(null);
    }
  };

  const connectNpd = async () => {
    if (!npdPassword.trim()) {
      setError('Введите пароль от ЛК ФНС');
      return;
    }
    setBusy('npd-auth');
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminNpdAuth(npdInn.trim(), npdPassword);
      setNpdPassword('');
      setNotice(`«Мой налог» подключён: ИНН ${res.inn}.`);
      await load(true);
    } catch (err) {
      setError(
        (err as Error).message === 'npd_auth_failed'
          ? 'Не удалось войти в «Мой налог». Проверьте ИНН и пароль от ЛК ФНС.'
          : 'Не удалось подключить «Мой налог»'
      );
    } finally {
      setBusy(null);
    }
  };

  const processQueue = async () => {
    setBusy('process');
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminProcessBillingReceipts();
      setNotice(
        `Очередь обработана: проверено ${res.processed}, создано ${res.created}, отправлено ${res.sent}, с ошибкой ${res.failed}.`
      );
      await load(true);
    } catch {
      setError('Не удалось обработать очередь чеков');
    } finally {
      setBusy(null);
    }
  };

  const attachManual = async (rowId: string) => {
    const url = (links[rowId] ?? '').trim();
    if (!url) {
      setError('Вставьте ссылку на чек');
      return;
    }
    setBusy(`manual-${rowId}`);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminManualBillingReceipt(rowId, {
        receiptUrl: url,
        receiptUuid: (uuids[rowId] ?? '').trim() || undefined,
      });
      setNotice(
        res.item?.emailSentAt
          ? 'Чек сохранён и отправлен клиенту.'
          : 'Чек сохранён. Письмо не отправлено (проверьте e-mail клиента).'
      );
      setLinks((prev) => ({ ...prev, [rowId]: '' }));
      setUuids((prev) => ({ ...prev, [rowId]: '' }));
      await load(true);
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'receipt_uuid_duplicate'
          ? 'Этот номер чека уже привязан к другому платежу.'
          : code === 'receipt_url_invalid' ||
              code === 'receipt_url_https_required'
            ? 'Нужна корректная https-ссылка на чек.'
            : 'Не удалось прикрепить чек'
      );
    } finally {
      setBusy(null);
    }
  };

  const cancelReceipt = async (rowId: string) => {
    if (!window.confirm('Отменить чек НПД? Это действие нельзя отменить.')) {
      return;
    }
    setBusy(`cancel-${rowId}`);
    setError(null);
    setNotice(null);
    try {
      await api.adminCancelBillingReceipt(rowId, 'Возврат средств');
      setNotice('Чек отменён.');
      await load(true);
    } catch {
      setError('Не удалось отменить чек. Проверьте ошибку в строке чека.');
      await load(true);
    } finally {
      setBusy(null);
    }
  };

  const rows = (data?.items ?? []).slice().sort((a, b) => {
    const aa = ACTIVE_STATUSES.has(a.status) ? 0 : 1;
    const bb = ACTIVE_STATUSES.has(b.status) ? 0 : 1;
    if (aa !== bb) return aa - bb;
    return b.createdAt.localeCompare(a.createdAt);
  });
  const counts = data?.counts ?? {};
  const npd = data?.npd;

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="receipt_long" size={20} /> Чеки НПД
        </span>
        <Button
          text
          size="small"
          disabled={loading || busy != null}
          onClick={() => void load(true)}
          aria-label="Обновить чеки НПД"
        >
          <AppIcon name="refresh" size={17} />
        </Button>
      </div>
      <div className="account-hint">
        Чеки создаются автоматически через «Мой налог» после успешной оплаты.
        Если API недоступен, прикрепите ссылку на чек вручную — письмо клиенту
        уйдёт автоматически.
      </div>

      {data && (
        <div className="account-row">
          <div className="owner-user-main" style={{ alignItems: 'flex-start' }}>
            <div className="owner-user-text">
              <span className="owner-user-name">Автоматические чеки НПД</span>
              <span className="owner-user-meta">
                Когда выключено, после оплат не создаются чеки в «Мой налоге»
                и не отправляются письма клиентам. Ручные действия ниже
                остаются доступны.
              </span>
            </div>
          </div>
          <InputSwitch
            checked={data.enabled !== false}
            disabled={busy != null}
            onChange={(event) => void toggleEnabled(Boolean(event.value))}
            aria-label="Включить автоматические чеки НПД"
          />
        </div>
      )}

      {npd && (
        <div className="account-row">
          <span className="account-label">«Мой налог»</span>
          <b>
            {npd.configured
              ? `подключён · ИНН ${npd.inn ?? '—'}`
              : 'не авторизован'}
          </b>
        </div>
      )}
      {npd && !npd.configured && (
        <>
          <div className="account-error">
            Автоматические чеки не работают, пока «Мой налог» не подключён.
            Введите пароль от ЛК ФНС (он не сохраняется) или выполните на
            сервере <code>npm run npd:auth</code>.
          </div>
          <div className="receipt-actions">
            <InputText
              value={npdInn}
              onChange={(event) => setNpdInn(event.target.value)}
              placeholder="ИНН"
              className="receipt-input receipt-input-short"
              aria-label="ИНН самозанятого"
            />
            <InputText
              type="password"
              value={npdPassword}
              onChange={(event) => setNpdPassword(event.target.value)}
              placeholder="Пароль от ЛК ФНС"
              className="receipt-input"
              aria-label="Пароль от ЛК ФНС"
            />
            <Button
              size="small"
              disabled={busy != null || !npdPassword.trim()}
              onClick={() => void connectNpd()}
            >
              <span>
                {busy === 'npd-auth'
                  ? 'Подключаем…'
                  : 'Подключить «Мой налог»'}
              </span>
            </Button>
          </div>
        </>
      )}

      {loading && !data ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем чеки…
        </div>
      ) : (
        <>
          <div className="receipt-summary">
            {[
              ['pending', 'ожидают'],
              ['created', 'созданы'],
              ['sent', 'отправлены'],
              ['failed', 'ошибки'],
              ['cancel_failed', 'ошибки отмены'],
            ].map(([key, label]) => (
              <span key={key} className={`receipt-summary-item is-${key}`}>
                {label}: <b>{counts[key] ?? 0}</b>
              </span>
            ))}
          </div>

          <div className="account-actions">
            <Button
              size="small"
              outlined
              disabled={busy != null || data?.enabled === false}
              onClick={() => void processQueue()}
            >
              <AppIcon name="sync" size={16} />
              <span>
                {busy === 'process' ? 'Обрабатываем…' : 'Обработать очередь'}
              </span>
            </Button>
            <Button
              size="small"
              text
              disabled={busy != null}
              onClick={() => void showEmailPreview()}
            >
              <AppIcon name="mail" size={16} />
              <span>
                {busy === 'preview' ? 'Готовим…' : 'Показать письмо'}
              </span>
            </Button>
          </div>

          {notice && <div className="account-notice">{notice}</div>}
          {error && <div className="account-error">{error}</div>}

          {rows.length === 0 ? (
            <div className="account-hint">Чеков пока нет.</div>
          ) : (
            <div className="receipt-list">
              {rows.slice(0, 40).map((row) => (
                <div className="receipt-row" key={row.id}>
                  <div className="receipt-head">
                    <b>
                      {fmtRub(row.amountRub)} ₽ · {row.serviceName}
                    </b>
                    <span className={`receipt-status is-${row.status}`}>
                      {STATUS_LABELS[row.status] ?? row.status}
                    </span>
                  </div>
                  <div className="receipt-meta">
                    {row.userName || row.userEmail || '—'}
                    {row.userEmail && row.userName && row.userEmail !== row.userName
                      ? ` · ${row.userEmail}`
                      : ''}
                    {' · '}
                    {fmtDate(row.paidAt ?? row.createdAt)}
                    {row.attempts > 0 ? ` · попыток: ${row.attempts}` : ''}
                    {row.receiptUuid ? ` · чек ${row.receiptUuid}` : ''}
                    {row.receiptUrl && (
                      <>
                        {' · '}
                        <a
                          href={row.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          ссылка на чек
                        </a>
                      </>
                    )}
                  </div>
                  {row.error && (
                    <div className="receipt-error">{row.error}</div>
                  )}
                  {row.cancellationComment && (
                    <div className="receipt-meta">
                      Комментарий отмены: {row.cancellationComment}
                    </div>
                  )}
                  {row.status !== 'canceled' && (
                    <div className="receipt-actions">
                      <InputText
                        value={links[row.id] ?? ''}
                        onChange={(event) =>
                          setLinks((prev) => ({
                            ...prev,
                            [row.id]: event.target.value,
                          }))
                        }
                        placeholder="Ссылка на чек (https://…)"
                        className="receipt-input"
                        aria-label={`Ссылка на чек для ${row.serviceName}`}
                      />
                      <InputText
                        value={uuids[row.id] ?? ''}
                        onChange={(event) =>
                          setUuids((prev) => ({
                            ...prev,
                            [row.id]: event.target.value,
                          }))
                        }
                        placeholder="UUID/номер (необязательно)"
                        className="receipt-input receipt-input-short"
                        aria-label={`UUID чека для ${row.serviceName}`}
                      />
                      <Button
                        size="small"
                        disabled={busy != null}
                        onClick={() => void attachManual(row.id)}
                      >
                        <span>
                          {busy === `manual-${row.id}`
                            ? 'Отправляем…'
                            : 'Прикрепить и отправить'}
                        </span>
                      </Button>
                      {(row.source === 'api' || row.receiptUuid) && (
                        <Button
                          size="small"
                          text
                          severity="danger"
                          disabled={busy != null}
                          onClick={() => void cancelReceipt(row.id)}
                        >
                          <span>
                            {busy === `cancel-${row.id}`
                              ? 'Отменяем…'
                              : 'Отменить чек'}
                          </span>
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <Dialog
        visible={previewOpen}
        onHide={() => setPreviewOpen(false)}
        header={
          preview?.sample
            ? 'Пример письма с чеком (демо-данные)'
            : 'Письмо с чеком (последний чек)'
        }
        modal
        style={{ width: 'min(760px, 94vw)' }}
        breakpoints={{ '960px': '94vw' }}
      >
        {preview && (
          <div className="receipt-preview">
            <div className="receipt-preview-subject">
              <b>Тема:</b> {preview.subject}
            </div>
            <iframe
              title="Предпросмотр письма с чеком"
              className="receipt-preview-frame"
              sandbox=""
              srcDoc={preview.html}
            />
            <details className="receipt-preview-text">
              <summary>Текстовая версия письма</summary>
              <pre>{preview.text}</pre>
            </details>
          </div>
        )}
      </Dialog>
    </section>
  );
}
