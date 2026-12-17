// src/components/LocalSubscriptionCard.tsx
//
// Подписка «СмитРан Про» в аккаунте: статус, кнопки оплаты через ЮKassa,
// ИИ-квота и управление автопродлением. Показывается, когда включён
// свитчер pro_plans_enabled (или у пользователя уже есть подписка).

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type BillingState, type BillingTariff } from '../api';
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

function fmtRub(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded)
    ? rounded.toLocaleString('ru-RU')
    : rounded.toLocaleString('ru-RU', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
}

function cleanReturnHash(): void {
  if (!window.location.hash.includes('billing=return')) return;
  window.history.replaceState(null, '', `${window.location.pathname}#/account`);
}

export default function LocalSubscriptionCard({
  proPlansEnabled,
}: {
  proPlansEnabled: boolean;
}) {
  const [state, setState] = useState<BillingState | null>(null);
  const [tariffs, setTariffs] = useState<BillingTariff[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [me, list] = await Promise.all([
        api.billingMe(),
        api.billingTariffs(),
      ]);
      setState(me);
      setTariffs(list.items);
    } catch {
      setError('Не удалось загрузить данные подписки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // После возврата со страницы оплаты ЮKassa ждём подтверждения webhook.
  useEffect(() => {
    if (!window.location.hash.includes('billing=return')) return;
    let alive = true;
    let attempts = 0;
    setWaiting(true);
    const tick = async () => {
      if (!alive) return;
      attempts += 1;
      try {
        const me = await api.billingMe();
        if (!alive) return;
        setState(me);
        if (me.isPro || attempts >= 8) {
          setWaiting(false);
          cleanReturnHash();
          if (me.isPro) setNotice('Оплата получена — «СмитРан Про» активирован.');
          else setError('Оплата пока не подтверждена. Если вы оплатили — обновите через минуту.');
          return;
        }
      } catch {
        if (attempts >= 8) {
          setWaiting(false);
          cleanReturnHash();
          return;
        }
      }
      if (alive) window.setTimeout(tick, 1500);
    };
    void tick();
    return () => {
      alive = false;
    };
  }, []);

  const pay = async (tariffCode: string) => {
    setBusyCode(tariffCode);
    setError(null);
    setNotice(null);
    try {
      const res = await api.billingCreatePayment(tariffCode);
      window.location.assign(res.confirmationUrl);
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'yookassa_not_configured'
          ? 'ЮKassa ещё не настроена на сервере'
          : code === 'founder_sold_out'
            ? 'Места «Основателя» закончились'
            : 'Не удалось создать платёж — попробуйте ещё раз'
      );
      setBusyCode(null);
    }
  };

  const cancelAutoRenew = async () => {
    setCancelBusy(true);
    setError(null);
    try {
      const next = await api.billingCancelAutoRenew();
      setState(next);
      setNotice('Автопродление отключено — доступ останется до конца периода.');
    } catch {
      setError('Не удалось отключить автопродление');
    } finally {
      setCancelBusy(false);
    }
  };

  if (loading && !state) {
    return (
      <section className="account-card">
        <div className="account-hint">
          <LogoSpinner /> Загружаем подписку…
        </div>
      </section>
    );
  }

  const isPro = state?.isPro === true;
  if (!proPlansEnabled && !isPro) return null;

  const month = tariffs.find((t) => t.code === 'month');
  const year = tariffs.find((t) => t.code === 'year');
  const founder = tariffs.find((t) => t.code === 'founder');
  const aiPack = tariffs.find((t) => t.code === 'ai_pack');

  return (
    <section className="account-card billing-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="military_tech" size={20} /> СмитРан Про
        </span>
        <span className={`survey-state${isPro ? ' is-on' : ''}`}>
          {state?.plan === 'founder'
            ? 'Основатель'
            : state?.plan === 'pro'
              ? 'Про активен'
              : 'Старт'}
        </span>
      </div>

      {state?.testMode && (
        <div className="billing-test-note">
          Тестовый режим ЮKassa: платежи проходят без списания реальных денег.
        </div>
      )}

      {waiting && (
        <div className="account-hint">
          <LogoSpinner /> Ждём подтверждение оплаты…
        </div>
      )}

      {state && (
        <>
          {state.plan === 'founder' ? (
            <div className="account-hint">
              Тариф «Основатель» активен навсегда.
            </div>
          ) : state.plan === 'pro' ? (
            <div className="account-hint">
              Подписка активна до {fmtDate(state.currentPeriodEnd)}
              {state.cancelAtPeriodEnd
                ? '. Автопродление отключено.'
                : state.autoRenew
                  ? '. Автопродление включено.'
                  : ''}
            </div>
          ) : (
            <div className="account-hint">
              Бесплатный «Старт»: 5 км без лимита, один план на полумарафон или
              марафон, до трёх планов на 10 км. «Про» открывает больше планов,
              ИИ-тренера, аналитику и PDF-отчёт.
            </div>
          )}

          <div className="billing-ai-row">
            <span>ИИ-действия</span>
            <b>
              {state.ai.monthlyUsed} / {state.ai.monthlyLimit} в этом месяце
              {state.ai.extraLeft > 0
                ? ` · ещё ${state.ai.extraLeft} из пакетов`
                : ''}
            </b>
          </div>

          <div className="account-subtitle">
            {isPro ? 'Продлить или сменить тариф' : 'Оформить подписку'}
          </div>
          <div className="billing-plans">
            {month && (
              <Button
                outlined
                disabled={busyCode != null}
                onClick={() => void pay(month.code)}
              >
                <span>{fmtRub(month.amountRub)} ₽ / мес</span>
              </Button>
            )}
            {year && (
              <Button
                disabled={busyCode != null}
                onClick={() => void pay(year.code)}
              >
                <span>
                  {fmtRub(year.amountRub)} ₽ / год
                  {month
                    ? ` — выгоднее на ${fmtRub(month.amountRub * 12 - year.amountRub)} ₽`
                    : ''}
                </span>
              </Button>
            )}
            {founder && (
              <Button
                outlined
                disabled={busyCode != null || state.plan === 'founder'}
                onClick={() => void pay(founder.code)}
              >
                <span>{fmtRub(founder.amountRub)} ₽ — Основатель навсегда</span>
              </Button>
            )}
            {aiPack && (
              <Button
                outlined
                disabled={busyCode != null}
                onClick={() => void pay(aiPack.code)}
              >
                <span>
                  +{aiPack.aiActions} ИИ-действий — {fmtRub(aiPack.amountRub)} ₽
                </span>
              </Button>
            )}
          </div>

          <div className="account-actions">
            <Button
              size="small"
              text
              disabled={loading}
              onClick={() => void load()}
            >
              <AppIcon name="refresh" size={16} />
              <span>Обновить статус</span>
            </Button>
            {state.plan === 'pro' && state.autoRenew && (
              <Button
                size="small"
                text
                severity="danger"
                disabled={cancelBusy}
                onClick={() => void cancelAutoRenew()}
              >
                <span>
                  {cancelBusy ? 'Отключаем…' : 'Отключить автопродление'}
                </span>
              </Button>
            )}
          </div>
          {notice && <div className="account-notice">{notice}</div>}
          {error && <div className="account-error">{error}</div>}
        </>
      )}
    </section>
  );
}
