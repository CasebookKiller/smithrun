// ЛК владельца: возвраты платежей ЮKassa — поиск платежа, полный/частичный
// возврат, закрытие доступа, отмена чека НПД и история возвратов.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';

import {
  api,
  type AdminBillingPayment,
  type AdminBillingRefund,
} from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

const REFUND_STATUS_LABELS: Record<string, string> = {
  pending: 'В обработке',
  succeeded: 'Возвращён',
  canceled: 'Отменён',
};

const REFUND_ERRORS: Record<string, string> = {
  yookassa_not_configured: 'ЮKassa не настроена на сервере',
  payment_not_found: 'Платёж не найден',
  payment_not_succeeded: 'Возврат возможен только по успешному платежу',
  payment_provider_unsupported: 'Платёж создан не через ЮKassa',
  refund_pending: 'По этому платежу уже есть возврат в обработке — обновите его статус',
  nothing_to_refund: 'По платежу уже всё возвращено',
  refund_amount_invalid: 'Некорректная сумма возврата (минимум 1 ₽, остаток — 0 ₽ или от 1 ₽)',
  refund_amount_exceeds: 'Сумма возврата больше остатка платежа',
  refund_not_found: 'Возврат не найден',
  refund_not_created: 'Возврат ещё не создан в ЮKassa',
  verify_failed: 'Не удалось проверить статус в ЮKassa',
  refund_verify_pending: 'ЮKassa ещё не подтвердила возврат',
};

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

export default function BillingRefundsCard() {
  const [payments, setPayments] = useState<AdminBillingPayment[]>([]);
  const [refunds, setRefunds] = useState<AdminBillingRefund[]>([]);
  const [refundCounts, setRefundCounts] = useState<Record<string, number>>({});
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<AdminBillingPayment | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [revokeAccess, setRevokeAccess] = useState(true);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const load = useCallback(
    async (search = query, silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const [payRes, refundRes] = await Promise.all([
          api.adminBillingPayments(search, 50),
          api.adminBillingRefunds(100),
        ]);
        setPayments(payRes.items);
        setRefunds(refundRes.items);
        setRefundCounts(refundRes.counts);
      } catch {
        setError('Не удалось загрузить платежи и возвраты');
      } finally {
        setLoading(false);
      }
    },
    [query]
  );

  useEffect(() => {
    void load('', false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openRefund = (payment: AdminBillingPayment) => {
    setSelected(payment);
    setAmount(String(payment.remainingRub));
    setReason('');
    setRevokeAccess(true);
    setDialogError(null);
    setDialogOpen(true);
  };

  const submitRefund = async () => {
    if (!selected) return;
    const numeric = Number(amount.replace(',', '.'));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setDialogError('Введите корректную сумму возврата');
      return;
    }
    setBusy('refund');
    setDialogError(null);
    try {
      await api.adminCreateBillingRefund(selected.id, {
        amountRub: numeric,
        reason: reason.trim() || undefined,
        revokeAccess,
      });
      setDialogOpen(false);
      setNotice(
        `Возврат ${fmtRub(numeric)} ₽ по платежу #${selected.id} оформлен.`
      );
      setSelected(null);
      await load(query, true);
    } catch (err) {
      const code = (err as Error).message;
      setDialogError(
        REFUND_ERRORS[code] ??
          (code ? `Не удалось оформить возврат: ${code}` : 'Не удалось оформить возврат')
      );
    } finally {
      setBusy(null);
    }
  };

  const syncRefund = async (refund: AdminBillingRefund) => {
    setBusy(`sync-${refund.id}`);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminSyncBillingRefund(refund.id);
      setNotice(
        `Статус возврата #${refund.id}: ${
          REFUND_STATUS_LABELS[res.refund.status] ?? res.refund.status
        }.`
      );
      await load(query, true);
    } catch (err) {
      const code = (err as Error).message;
      setError(
        REFUND_ERRORS[code] ??
          'Не удалось обновить статус возврата в ЮKassa'
      );
    } finally {
      setBusy(null);
    }
  };

  const activeRefundCount = (refundCounts.pending ?? 0) + (refundCounts.succeeded ?? 0);

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="assignment_return" size={20} /> Возвраты платежей
        </span>
        <Button
          text
          size="small"
          disabled={loading || busy != null}
          onClick={() => void load(query, true)}
          aria-label="Обновить возвраты"
        >
          <AppIcon name="refresh" size={17} />
        </Button>
      </div>
      <div className="account-hint">
        Полный или частичный возврат через ЮKassa. При возврате чек НПД
        отменяется, автопродление выключается; доступ к Про закрывается, если
        не снять галочку «Закрыть доступ».
      </div>

      {loading && payments.length === 0 && refunds.length === 0 ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем платежи…
        </div>
      ) : (
        <>
          <div className="receipt-actions" style={{ marginTop: '0.7rem' }}>
            <InputText
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void load(query);
              }}
              placeholder="E-mail, логин, имя или номер платежа"
              className="receipt-input"
              aria-label="Поиск платежа для возврата"
            />
            <Button
              size="small"
              outlined
              disabled={loading || busy != null}
              onClick={() => void load(query)}
            >
              <AppIcon name="search" size={16} />
              <span>Найти</span>
            </Button>
          </div>

          {notice && <div className="account-notice">{notice}</div>}
          {error && <div className="account-error">{error}</div>}

          <div className="account-subtitle">Успешные платежи</div>
          {payments.length === 0 ? (
            <div className="account-hint">Платежи не найдены.</div>
          ) : (
            <div className="receipt-list">
              {payments.slice(0, 25).map((payment) => (
                <div className="receipt-row" key={payment.id}>
                  <div className="receipt-head">
                    <b>
                      {fmtRub(payment.amountRub)} ₽ ·{' '}
                      {payment.tariffTitle || payment.tariffCode}
                    </b>
                    <span
                      className={`receipt-status ${
                        payment.remainingRub < 1
                          ? 'is-canceled'
                          : payment.pendingRefundRub > 0
                            ? 'is-created'
                            : 'is-sent'
                      }`}
                    >
                      {payment.remainingRub < 1
                        ? 'Возвращён полностью'
                        : payment.pendingRefundRub > 0
                          ? 'Возврат в обработке'
                          : `К возврату ${fmtRub(payment.remainingRub)} ₽`}
                    </span>
                  </div>
                  <div className="receipt-meta">
                    {payment.userName || payment.userEmail || '—'}
                    {payment.userEmail &&
                    payment.userName &&
                    payment.userEmail !== payment.userName
                      ? ` · ${payment.userEmail}`
                      : ''}
                    {' · '}платёж #{payment.id}
                    {payment.providerPaymentId
                      ? ` · ${payment.providerPaymentId}`
                      : ''}
                    {' · '}
                    {fmtDate(payment.paidAt ?? payment.createdAt)}
                    {payment.refundedRub > 0
                      ? ` · возвращено ${fmtRub(payment.refundedRub)} ₽`
                      : ''}
                    {payment.test ? ' · тестовый' : ''}
                  </div>
                  {payment.remainingRub >= 1 && payment.pendingRefundRub === 0 && (
                    <div className="receipt-actions">
                      <Button
                        size="small"
                        outlined
                        severity="danger"
                        disabled={busy != null}
                        onClick={() => openRefund(payment)}
                      >
                        <AppIcon name="undo" size={15} />
                        <span>Оформить возврат</span>
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="account-subtitle">
            История возвратов{' '}
            {activeRefundCount > 0 ? `(${activeRefundCount})` : ''}
          </div>
          {refunds.length === 0 ? (
            <div className="account-hint">Возвратов пока не было.</div>
          ) : (
            <div className="receipt-list">
              {refunds.slice(0, 30).map((refund) => (
                <div className="receipt-row" key={refund.id}>
                  <div className="receipt-head">
                    <b>
                      {fmtRub(refund.amountRub)} ₽ · возврат #{refund.id}
                    </b>
                    <span className={`receipt-status is-${refund.status}`}>
                      {REFUND_STATUS_LABELS[refund.status] ?? refund.status}
                    </span>
                  </div>
                  <div className="receipt-meta">
                    {refund.userName || refund.userEmail || '—'}
                    {refund.userEmail &&
                    refund.userName &&
                    refund.userEmail !== refund.userName
                      ? ` · ${refund.userEmail}`
                      : ''}
                    {' · '}платёж #{refund.paymentId}
                    {refund.providerRefundId
                      ? ` · ${refund.providerRefundId}`
                      : ''}
                    {' · '}
                    {fmtDate(refund.createdAt)}
                    {refund.status === 'succeeded' && refund.succeededAt
                      ? ` · возвращён ${fmtDate(refund.succeededAt)}`
                      : ''}
                    {refund.reason ? ` · причина: ${refund.reason}` : ''}
                    {refund.revokeAccess
                      ? ' · доступ закрыт'
                      : ' · доступ сохранён'}
                  </div>
                  {refund.error && (
                    <div className="receipt-error">{refund.error}</div>
                  )}
                  {refund.status === 'pending' && (
                    <div className="receipt-actions">
                      <Button
                        size="small"
                        text
                        disabled={busy != null}
                        onClick={() => void syncRefund(refund)}
                      >
                        <AppIcon name="sync" size={15} />
                        <span>
                          {busy === `sync-${refund.id}`
                            ? 'Проверяем…'
                            : 'Обновить статус'}
                        </span>
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <Dialog
        visible={dialogOpen}
        onHide={() => {
          if (busy !== 'refund') setDialogOpen(false);
        }}
        header={`Возврат платежа #${selected?.id ?? ''}`}
        modal
        style={{ width: 'min(560px, 94vw)' }}
        breakpoints={{ '960px': '94vw' }}
      >
        {selected && (
          <div className="receipt-preview">
            <div className="receipt-meta" style={{ marginTop: 0 }}>
              {selected.userName || selected.userEmail || '—'}
              {selected.userEmail &&
              selected.userName &&
              selected.userEmail !== selected.userName
                ? ` · ${selected.userEmail}`
                : ''}
              {' · '}
              {selected.tariffTitle || selected.tariffCode}
              {' · '}
              оплачено {fmtRub(selected.amountRub)} ₽
              {selected.refundedRub > 0
                ? `, уже возвращено ${fmtRub(selected.refundedRub)} ₽`
                : ''}
              {' · '}
              к возврату {fmtRub(selected.remainingRub)} ₽
            </div>
            <div className="account-subtitle">Сумма возврата, ₽</div>
            <InputText
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              inputMode="decimal"
              className="w-full"
              aria-label="Сумма возврата"
            />
            <div className="account-hint">
              Полный возврат — оставьте всю сумму. Частичный — минимум 1 ₽;
              остаток платежа должен быть 0 ₽ или не меньше 1 ₽.
            </div>
            <div className="account-subtitle">Причина возврата</div>
            <InputText
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Например: возврат за неиспользованный период"
              className="w-full"
              aria-label="Причина возврата"
            />
            <label className="billing-consent" style={{ marginTop: '0.8rem' }}>
              <input
                type="checkbox"
                checked={revokeAccess}
                onChange={(event) => setRevokeAccess(event.target.checked)}
              />
              <span>
                Закрыть доступ и выключить автопродление
                {!revokeAccess
                  ? ' (снято — доступ и автопродление останутся как есть, если возврат не полный)'
                  : ''}
              </span>
            </label>
            <div className="receipt-actions" style={{ marginTop: '0.9rem' }}>
              <Button
                disabled={busy != null}
                onClick={() => void submitRefund()}
              >
                <AppIcon name="undo" size={16} />
                <span>
                  {busy === 'refund'
                    ? 'Оформляем возврат…'
                    : `Вернуть ${fmtRub(
                        Number(amount.replace(',', '.')) || 0
                      )} ₽`}
                </span>
              </Button>
              <Button
                text
                disabled={busy != null}
                onClick={() => setDialogOpen(false)}
              >
                <span>Отмена</span>
              </Button>
            </div>
            {dialogError && (
              <div className="account-error" style={{ marginTop: '0.7rem' }}>
                {dialogError}
              </div>
            )}
          </div>
        )}
      </Dialog>
    </section>
  );
}
