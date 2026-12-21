// src/components/ActivationCodeCard.tsx
//
// Активация кода «СмитРан Про» / пакета ИИ-действий в Аккаунте.
// Коды выдаются после покупки в «Товарах» сообщества ВКонтакте или поддержкой.

import { useState, type FormEvent } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';

import { api } from '../api';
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
    timeZone: 'Europe/Moscow',
  });
}

function redeemErrorText(code: string): string {
  switch (code) {
    case 'bad_code':
      return 'Проверьте код — он должен выглядеть как SR-XXXX-XXXX-XXXX.';
    case 'code_not_found':
      return 'Код не найден. Проверьте символы и попробуйте ещё раз.';
    case 'code_revoked':
      return 'Код отозван — обратитесь в поддержку.';
    case 'code_used':
      return 'Этот код уже использован.';
    case 'code_expired':
      return 'Срок действия кода истёк.';
    case 'already_founder':
      return 'У вас уже тариф «Основатель» — код Про не нужен.';
    default:
      return 'Не удалось активировать код. Попробуйте ещё раз.';
  }
}

export default function ActivationCodeCard() {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    const trimmed = code.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.billingRedeemCode(trimmed);
      if (res.kind === 'ai_pack') {
        setNotice(`Код активирован: +${res.aiActions} ИИ-действий.`);
      } else {
        setNotice(
          `«СмитРан Про» активирован${res.endsAt ? ` до ${fmtDate(res.endsAt)}` : ''}.`
        );
      }
      setCode('');
      window.dispatchEvent(new Event('smithrun:billing-changed'));
    } catch (err) {
      setError(redeemErrorText((err as Error).message));
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="account-card account-fold activation-code-card">
      <summary className="account-card-head">
        <span className="account-title">
          <AppIcon name="workspace_premium" size={20} /> Код активации
        </span>
        <AppIcon
          name="expand_more"
          size={18}
          className="account-fold-chevron"
        />
      </summary>
      <div className="account-fold-body">
        <div className="account-hint">
          Есть код от покупки «СмитРан Про» или пакета ИИ-действий? Введите
          его здесь — например, код из «Товаров» сообщества ВКонтакте или от
          поддержки.
        </div>
        <form className="activation-code-form" onSubmit={(e) => void submit(e)}>
          <InputText
            value={code}
            onChange={(event) => {
              setCode(event.target.value.toUpperCase());
              if (error) setError(null);
            }}
            placeholder="SR-XXXX-XXXX-XXXX"
            aria-label="Код активации"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            className="activation-code-input"
          />
          <Button type="submit" disabled={busy || !code.trim()}>
            {busy ? <LogoSpinner /> : <AppIcon name="key" size={17} />}
            <span>{busy ? 'Активируем…' : 'Активировать'}</span>
          </Button>
        </form>
        {notice && (
          <div className="account-notice" role="status">
            {notice}
          </div>
        )}
        {error && (
          <div className="account-error" role="alert">
            {error}
          </div>
        )}
      </div>
    </details>
  );
}
