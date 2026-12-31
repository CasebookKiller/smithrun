// ИИ-квота, подписка, пробный период и управление автопродлением.
// Показывается, когда включён свитчер pro_plans_enabled (или у пользователя
// уже есть подписка).

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type BillingState, type BillingTariff } from '../api';
import { isMaxMiniApp, openMaxExternalLink } from '../lib/miniApp';
import { withBase } from '../lib/router';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

const PENDING_PAYMENT_KEY = 'smithrun_billing_payment';

function fmtDate(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Moscow',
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

function tariffLabel(code: string | null, tariffs: BillingTariff[]): string {
  const found = tariffs.find((item) => item.code === code);
  if (!found) return code === 'year' ? 'годовой тариф' : 'месячный тариф';
  return `${found.code === 'year' ? 'годовой тариф' : 'месячный тариф'} ${fmtRub(
    found.amountRub
  )} ₽${found.periodDays != null && found.code === 'month' ? ' / мес' : ''}`;
}

export default function LocalSubscriptionCard({
  proPlansEnabled,
}: {
  proPlansEnabled: boolean;
}) {
  const [state, setState] = useState<BillingState | null>(null);
  const [tariffs, setTariffs] = useState<BillingTariff[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [waitingId, setWaitingId] = useState<string | null>(null);
  const [pendingPayment, setPendingPayment] = useState<{
    providerPaymentId: string;
    confirmationUrl: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);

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

  useEffect(() => {
    const refresh = () => {
      void load(true);
    };
    window.addEventListener('smithrun:billing-changed', refresh);
    return () => window.removeEventListener('smithrun:billing-changed', refresh);
  }, [load]);

  // После возврата со страницы подтверждения ЮKassa сначала синхронизируем
  // конкретный платёж, затем ждём, пока billing/me покажет активный доступ.
  useEffect(() => {
    if (!window.location.hash.includes('billing=return')) return;
    let alive = true;
    let attempts = 0;
    let synced = false;
    const pendingId = window.sessionStorage.getItem(PENDING_PAYMENT_KEY);
    setWaiting(true);
    const tick = async () => {
      if (!alive) return;
      attempts += 1;
      try {
        if (pendingId && !synced) {
          synced = true;
          await api.billingSyncPayment(pendingId).catch(() => null);
        }
        const me = await api.billingMe();
        if (!alive) return;
        setState(me);
        if (me.isPro || attempts >= 10) {
          setWaiting(false);
          cleanReturnHash();
          window.sessionStorage.removeItem(PENDING_PAYMENT_KEY);
          if (me.isTrial) {
            setNotice(
              'Пробный период активирован — карта сохранена. Можно отменить продление в любой момент.'
            );
          } else if (me.plan === 'founder') {
            setNotice('Оплата получена — тариф «Основатель» активирован.');
          } else if (me.isPro) {
            setNotice('Оплата получена — «СмитРан Про» активирован.');
          } else {
            setError(
              'Оплата пока не подтверждена. Если вы оплатили — обновите статус через минуту.'
            );
          }
          return;
        }
      } catch {
        if (attempts >= 10) {
          setWaiting(false);
          cleanReturnHash();
          window.sessionStorage.removeItem(PENDING_PAYMENT_KEY);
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

  const billingErrorText = (code: string): string => {
    switch (code) {
      case 'yookassa_not_configured':
        return 'ЮKassa ещё не настроена на сервере';
      case 'founder_sold_out':
        return 'Места «Основателя» закончились';
      case 'trial_disabled':
        return 'Пробный период сейчас недоступен.';
      case 'trial_used':
        return 'Пробный период уже был использован.';
      case 'trial_attempts_exceeded':
        return 'Слишком много попыток запуска пробного периода. Попробуйте позже.';
      case 'trial_card_used':
        return 'Эта карта уже использовалась для пробного периода.';
      case 'already_active':
        return 'Подписка уже активна — измените тариф в разделе управления.';
      case 'already_founder':
        return 'У вас уже тариф «Основатель».';
      case 'use_subscription_change':
        return 'Тариф активной подписки меняется в разделе управления подпиской.';
      case 'payment_method_required':
        return 'Нет сохранённой карты — оформите подписку заново.';
      case 'no_active_subscription':
        return 'Активной подписки нет.';
      default:
        return 'Не удалось выполнить действие — попробуйте ещё раз';
    }
  };

  // В MAX Mini App не уходим из webview: показываем кнопку оплаты через
  // MAX Bridge и ждём подтверждения платежа опросом billing/me.
  useEffect(() => {
    if (!isMaxMiniApp()) return;
    const pending = window.localStorage.getItem(PENDING_PAYMENT_KEY);
    if (pending) setWaitingId(pending);
  }, []);

  useEffect(() => {
    if (!waitingId) return;
    let alive = true;
    let attempts = 0;
    let synced = false;
    setWaiting(true);
    const finish = (me: BillingState | null) => {
      if (!alive) return;
      setWaiting(false);
      setWaitingId(null);
      setPendingPayment(null);
      window.sessionStorage.removeItem(PENDING_PAYMENT_KEY);
      window.localStorage.removeItem(PENDING_PAYMENT_KEY);
      if (!me?.isPro) {
        setError(
          'Оплата пока не подтверждена. Если вы оплатили — откройте раздел подписки ещё раз через минуту.'
        );
        return;
      }
      if (me.isTrial) {
        setNotice(
          'Пробный период активирован — карта сохранена. Можно отменить продление в любой момент.'
        );
      } else if (me.plan === 'founder') {
        setNotice('Оплата получена — тариф «Основатель» активирован.');
      } else {
        setNotice('Оплата получена — «СмитРан Про» активирован.');
      }
    };
    const tick = async () => {
      if (!alive) return;
      attempts += 1;
      try {
        if (!synced) {
          synced = true;
          await api.billingSyncPayment(waitingId).catch(() => null);
        }
        const me = await api.billingMe();
        if (!alive) return;
        setState(me);
        if (me.isPro || attempts >= 120) {
          finish(me);
          return;
        }
      } catch {
        if (attempts >= 120) {
          finish(null);
          return;
        }
      }
      if (alive) window.setTimeout(tick, 2500);
    };
    const timer = window.setTimeout(tick, 1500);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [waitingId]);

  const startPayment = async (
    actionKey: string,
    create: () => Promise<{
      providerPaymentId: string;
      confirmationUrl: string;
    }>
  ) => {
    setBusy(actionKey);
    setError(null);
    setNotice(null);
    try {
      const res = await create();
      window.sessionStorage.setItem(
        PENDING_PAYMENT_KEY,
        res.providerPaymentId
      );
      if (isMaxMiniApp()) {
        window.localStorage.setItem(
          PENDING_PAYMENT_KEY,
          res.providerPaymentId
        );
        setPendingPayment({
          providerPaymentId: res.providerPaymentId,
          confirmationUrl: res.confirmationUrl,
        });
        setWaitingId(res.providerPaymentId);
        setBusy(null);
        return;
      }
      window.location.assign(res.confirmationUrl);
    } catch (err) {
      setError(billingErrorText((err as Error).message));
      setBusy(null);
    }
  };

  const pay = (tariffCode: string) =>
    startPayment(`pay-${tariffCode}`, () =>
      api.billingCreatePayment(tariffCode, isMaxMiniApp() ? 'max' : undefined)
    );

  const startTrial = (tariffCode: string) =>
    startPayment(`trial-${tariffCode}`, () =>
      api.billingCreateTrial(tariffCode, isMaxMiniApp() ? 'max' : undefined)
    );

  const changeTariff = async (tariffCode: string) => {
    setBusy(`change-${tariffCode}`);
    setError(null);
    setNotice(null);
    try {
      const next = await api.billingChangeSubscription(tariffCode);
      setState(next);
      setNotice('Тариф изменён — новый тариф начнётся со следующего периода.');
    } catch (err) {
      setError(billingErrorText((err as Error).message));
    } finally {
      setBusy(null);
    }
  };

  const cancelAutoRenew = async () => {
    setBusy('cancel');
    setError(null);
    setNotice(null);
    try {
      const next = await api.billingCancelAutoRenew();
      setState(next);
      setNotice(
        next.isTrial
          ? 'Продление пробного периода отключено — доступ останется до конца пробного периода.'
          : 'Автопродление отключено — доступ останется до конца периода.'
      );
    } catch (err) {
      setError(billingErrorText((err as Error).message));
    } finally {
      setBusy(null);
    }
  };

  const detachCard = async () => {
    setBusy('detach');
    setError(null);
    setNotice(null);
    try {
      const next = await api.billingDetachCard();
      setState(next);
      setNotice(
        'Карта отвязана — автопродление отключено. Доступ сохранится до конца оплаченного периода.'
      );
    } catch (err) {
      setError(billingErrorText((err as Error).message));
    } finally {
      setBusy(null);
    }
  };

  const resumeAutoRenew = async () => {
    setBusy('resume');
    setError(null);
    setNotice(null);
    try {
      const next = await api.billingResumeAutoRenew();
      setState(next);
      setNotice('Автопродление снова включено.');
    } catch (err) {
      setError(billingErrorText((err as Error).message));
    } finally {
      setBusy(null);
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
  if (!proPlansEnabled && !isPro && !state?.paymentMethodSaved) return null;

  const month = tariffs.find((t) => t.code === 'month');
  const year = tariffs.find((t) => t.code === 'year');
  const founder = tariffs.find((t) => t.code === 'founder');
  const aiPack = tariffs.find((t) => t.code === 'ai_pack');
  const activePro = state?.plan === 'pro';
  const isFounder = state?.plan === 'founder';
  const isTrial = state?.isTrial === true;
  const effectiveTariff = state?.nextTariffCode ?? state?.tariffCode ?? null;
  const canChangeTariff =
    activePro && !isFounder && state?.paymentMethodSaved === true;

  const monthButton = (onClick: () => void, busyKey: string, suffix = '') =>
    month ? (
      <Button
        outlined={effectiveTariff === 'month'}
        disabled={busy != null || !consent}
        onClick={onClick}
      >
        <span>
          {fmtRub(month.amountRub)} ₽ / мес{suffix}
        </span>
        {busy === busyKey ? <LogoSpinner /> : null}
      </Button>
    ) : null;

  const yearButton = (onClick: () => void, busyKey: string, suffix = '') =>
    year ? (
      <Button
        outlined={false}
        disabled={busy != null || !consent}
        onClick={onClick}
      >
        <span>
          {fmtRub(year.amountRub)} ₽ / год
          {month
            ? ` — выгоднее на ${fmtRub(
                month.amountRub * 12 - year.amountRub
              )} ₽`
            : ''}
          {suffix}
        </span>
        {busy === busyKey ? <LogoSpinner /> : null}
      </Button>
    ) : null;

  return (
    <details className="account-card account-fold billing-card">
      <summary className="account-card-head">
        <span className="account-title">
          <AppIcon name="military_tech" size={20} /> СмитРан Про
        </span>
        <span className="billing-head-right">
          <span className={`survey-state${isPro ? ' is-on' : ''}`}>
            {isFounder
              ? 'Основатель'
              : isTrial
                ? 'Пробный период'
                : activePro
                  ? 'Про активен'
                  : 'Старт'}
          </span>
          <AppIcon
            name="expand_more"
            size={18}
            className="account-fold-chevron"
          />
        </span>
      </summary>
      <div className="account-fold-body">

      {state?.testMode && (
        <div className="billing-test-note">
          Тестовый режим ЮKassa: платежи проходят без списания реальных денег.
        </div>
      )}

      {pendingPayment && isMaxMiniApp() && (
        <div className="billing-max-pay">
          <div className="account-hint">
            Платёж создан. Открой страницу ЮKassa в браузере и оплати —
            подписка включится автоматически после подтверждения.
          </div>
          <Button
            disabled={busy != null}
            onClick={() => {
              openMaxExternalLink(pendingPayment.confirmationUrl);
            }}
          >
            <AppIcon name="credit_card" size={18} />
            <span>Оплатить в ЮKassa</span>
          </Button>
        </div>
      )}

      {waiting && (
        <div className="account-hint">
          <LogoSpinner /> Ждём подтверждение оплаты…
        </div>
      )}

      {state && (
        <>
          {isFounder ? (
            <div className="account-hint">
              Тариф «Основатель» активен навсегда.
            </div>
          ) : activePro ? (
            <div className="account-hint">
              {isTrial ? (
                <>
                  <b>Пробный период</b> до {fmtDate(state.currentPeriodEnd)}
                  {state.trialDaysLeft != null
                    ? ` — осталось ${state.trialDaysLeft} дн`
                    : ''}
                  . После окончания —{' '}
                  {tariffLabel(state.nextTariffCode ?? state.tariffCode, tariffs)}{' '}
                  с сохранённой карты.
                  {state.cancelAtPeriodEnd || !state.autoRenew
                    ? ' Продление отключено — списания не будет.'
                    : ''}
                </>
              ) : (
                <>
                  {state.source === 'tester'
                    ? 'Тестовый доступ «СмитРан Про»'
                    : state.source === 'gift'
                      ? 'Подарок: «СмитРан Про»'
                      : state.source === 'code'
                        ? '«СмитРан Про» по коду активации'
                        : state.source === 'bonus'
                          ? 'Бонус: «СмитРан Про» за Telegram'
                          : 'Подписка активна'}{' '}
                  до {fmtDate(state.currentPeriodEnd)}.
                  {state.cancelAtPeriodEnd
                    ? ' Автопродление отключено — доступ сохранится до конца периода.'
                    : state.autoRenew
                      ? ` Автопродление включено (${tariffLabel(
                          state.nextTariffCode ?? state.tariffCode,
                          tariffs
                        )}).`
                      : state.source === 'tester' || state.source === 'gift'
                        ? ' Автопродления нет.'
                        : ' Автопродление отключено.'}
                </>
              )}
            </div>
          ) : (
            <div className="account-hint">
              Бесплатный «Старт»: 5 км без лимита, один план на полумарафон или
              марафон, до трёх планов на 10 км. «Про» открывает больше планов,
              ИИ-тренера, аналитику и PDF-отчёт. Состав и лимиты «Старта» могут
              меняться — актуальные условия на странице «Тарифы».
            </div>
          )}

          {state.renewalError && (
            <div className="billing-renewal-error">
              Не удалось продлить подписку автоматически: {state.renewalError}.
              Проверьте карту или оформите подписку заново.
            </div>
          )}

          {isTrial && state.nextTariffCode && state.nextTariffCode !== state.tariffCode && (
            <div className="account-hint">
              Со следующего периода выбран тариф:{' '}
              <b>{tariffLabel(state.nextTariffCode, tariffs)}</b>.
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

          <label className="billing-consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span>
              Я согласен с{' '}
              <a href={withBase('/offer')} target="_blank" rel="noreferrer">
                офертой
              </a>{' '}
              и{' '}
              <a href={withBase('/tariffs')} target="_blank" rel="noreferrer">
                тарифами
              </a>
              . Понимаю, что подписка продлевается автоматически с сохранённой
              карты; отменить можно в Аккаунте до окончания периода.
            </span>
          </label>

          {!isPro && state.trialEligible && state.yookassaConfigured && (
            <div className="billing-trial">
              <div className="billing-trial-head">
                <b>{state.trialDays} дней бесплатно</b>
                <span>«СмитРан Про»</span>
              </div>
              <p>
                Карта сохраняется через ЮKassa. Для проверки карты может
                временно удерживаться 1 ₽, списание не происходит. После
                пробного периода — выбранный тариф; отменить продление можно в
                любой момент.
              </p>
              <div className="billing-plans">
                {month && (
                  <Button
                    disabled={busy != null || !consent}
                    onClick={() => void startTrial('month')}
                  >
                    <span>
                      {state.trialDays} дней бесплатно →{' '}
                      {fmtRub(month.amountRub)} ₽ / мес
                    </span>
                    {busy === 'trial-month' ? <LogoSpinner /> : null}
                  </Button>
                )}
                {year && (
                  <Button
                    outlined
                    disabled={busy != null || !consent}
                    onClick={() => void startTrial('year')}
                  >
                    <span>
                      {state.trialDays} дней бесплатно →{' '}
                      {fmtRub(year.amountRub)} ₽ / год
                    </span>
                    {busy === 'trial-year' ? <LogoSpinner /> : null}
                  </Button>
                )}
              </div>
              <div className="account-hint">
                Или оплатить сразу:{' '}
                {month ? (
                  <button
                    type="button"
                    className="billing-link"
                    disabled={busy != null || !consent}
                    onClick={() => void pay('month')}
                  >
                    {fmtRub(month.amountRub)} ₽ / мес
                  </button>
                ) : null}
                {month && year ? ' · ' : ''}
                {year ? (
                  <button
                    type="button"
                    className="billing-link"
                    disabled={busy != null || !consent}
                    onClick={() => void pay('year')}
                  >
                    {fmtRub(year.amountRub)} ₽ / год
                  </button>
                ) : null}
              </div>
            </div>
          )}

          {!isPro && !state.trialEligible && (
            <>
              <div className="account-subtitle">Оформить подписку</div>
              {state.trialUsed && (
                <div className="account-hint">
                  Пробный период уже был использован.
                </div>
              )}
              <div className="billing-plans">
                {monthButton(() => void pay('month'), 'pay-month')}
                {yearButton(() => void pay('year'), 'pay-year')}
              </div>
            </>
          )}

          {activePro && !isFounder && (
            <>
              <div className="account-subtitle">Управление подпиской</div>
              {state.nextTariffCode &&
                state.nextTariffCode !== state.tariffCode && (
                  <div className="account-hint">
                    Со следующего периода:{' '}
                    <b>{tariffLabel(state.nextTariffCode, tariffs)}</b>.
                  </div>
                )}
              {canChangeTariff ? (
                <div className="billing-plans">
                  {month && effectiveTariff !== 'month' && (
                    <Button
                      outlined
                      disabled={busy != null || !consent}
                      onClick={() => void changeTariff('month')}
                    >
                      <span>
                        {isTrial
                          ? 'После пробного'
                          : 'Перейти на месячный'}{' '}
                        — {fmtRub(month.amountRub)} ₽ / мес
                      </span>
                      {busy === 'change-month' ? <LogoSpinner /> : null}
                    </Button>
                  )}
                  {year && effectiveTariff !== 'year' && (
                    <Button
                      disabled={busy != null || !consent}
                      onClick={() => void changeTariff('year')}
                    >
                      <span>
                        {isTrial
                          ? 'После пробного'
                          : 'Перейти на годовой'}{' '}
                        — {fmtRub(year.amountRub)} ₽ / год
                        {month
                          ? ` · выгоднее на ${fmtRub(
                              month.amountRub * 12 - year.amountRub
                            )} ₽`
                          : ''}
                      </span>
                      {busy === 'change-year' ? <LogoSpinner /> : null}
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  <div className="account-hint">
                    Сохранённой карты нет — автопродление недоступно. Можно
                    продлить подписку вручную:
                  </div>
                  <div className="billing-plans">
                    {monthButton(() => void pay('month'), 'pay-month')}
                    {yearButton(() => void pay('year'), 'pay-year')}
                  </div>
                </>
              )}
            </>
          )}

          {(founder || aiPack) && (
            <>
              <div className="account-subtitle">
                {isFounder ? 'Дополнительно' : 'Другие тарифы и пакеты'}
              </div>
              <div className="billing-plans">
                {founder && !isFounder && (
                  <Button
                    outlined
                    disabled={busy != null || !consent}
                    onClick={() => void pay(founder.code)}
                  >
                    <span>
                      {fmtRub(founder.amountRub)} ₽ — Основатель навсегда
                    </span>
                    {busy === 'pay-founder' ? <LogoSpinner /> : null}
                  </Button>
                )}
                {aiPack && (
                  <Button
                    outlined
                    disabled={busy != null || !consent}
                    onClick={() => void pay(aiPack.code)}
                  >
                    <span>
                      +{aiPack.aiActions} ИИ-действий —{' '}
                      {fmtRub(aiPack.amountRub)} ₽
                    </span>
                    {busy === 'pay-ai_pack' ? <LogoSpinner /> : null}
                  </Button>
                )}
              </div>
            </>
          )}

          {state.paymentMethodSaved && (
            <div className="account-hint">
              Карту можно отвязать в любой момент — автопродление отключится,
              доступ сохранится до конца оплаченного периода.
            </div>
          )}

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
            {activePro && !isFounder && state.autoRenew && !state.cancelAtPeriodEnd && (
              <Button
                size="small"
                text
                severity="danger"
                disabled={busy != null}
                onClick={() => void cancelAutoRenew()}
              >
                <span>
                  {busy === 'cancel'
                    ? 'Отключаем…'
                    : isTrial
                      ? 'Отменить продление пробного'
                      : 'Отключить автопродление'}
                </span>
              </Button>
            )}
            {activePro &&
              !isFounder &&
              (state.cancelAtPeriodEnd || !state.autoRenew) &&
              state.paymentMethodSaved && (
                <Button
                  size="small"
                  text
                  disabled={busy != null || !consent}
                  onClick={() => void resumeAutoRenew()}
                >
                  <span>
                    {busy === 'resume'
                      ? 'Включаем…'
                      : 'Возобновить автопродление'}
                  </span>
                </Button>
              )}
            {state.paymentMethodSaved && (
              <Button
                size="small"
                text
                severity="danger"
                disabled={busy != null}
                onClick={() => void detachCard()}
              >
                <AppIcon name="credit_card_off" size={16} />
                <span>
                  {busy === 'detach' ? 'Отвязываем…' : 'Отвязать карту'}
                </span>
              </Button>
            )}
          </div>
          {notice && <div className="account-notice">{notice}</div>}
          {error && <div className="account-error">{error}</div>}
        </>
      )}
      </div>
    </details>
  );
}
