// src/components/ActivationCodesPanel.tsx
//
// Кабинет владельца → «Коды»: генерация партий кодов активации,
// список, копирование и отзыв неиспользованных кодов.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';

import { api, type ActivationCodeKindInfo, type ActivationCodeView } from '../api';
import AppIcon from './AppIcon';
import LogoSpinner from './LogoSpinner';

function fmtDate(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

const STATUS_LABELS: Record<ActivationCodeView['status'], string> = {
  unused: 'не использован',
  used: 'использован',
  revoked: 'отозван',
  expired: 'истёк',
};

export default function ActivationCodesPanel() {
  const [items, setItems] = useState<ActivationCodeView[]>([]);
  const [kinds, setKinds] = useState<ActivationCodeKindInfo[]>([]);
  const [kind, setKind] = useState('pro_month');
  const [count, setCount] = useState('1');
  const [batch, setBatch] = useState('');
  const [expiresDays, setExpiresDays] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [created, setCreated] = useState<ActivationCodeView[]>([]);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await api.adminActivationCodes();
      setItems(res.items);
      setKinds(res.kinds);
      setKind((current) =>
        res.kinds.some((item) => item.kind === current)
          ? current
          : res.kinds[0]?.kind ?? 'pro_month'
      );
    } catch {
      setError('Не удалось загрузить коды активации');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const kindOptions = kinds.map((item) => ({
    value: item.kind,
    label: `${item.title}${
      item.days
        ? ` · ${item.days} дн`
        : item.aiActions
          ? ` · ${item.aiActions} действий`
          : ''
    }`,
  }));

  const create = async () => {
    const numericCount = Number(count);
    if (
      !Number.isInteger(numericCount) ||
      numericCount < 1 ||
      numericCount > 100
    ) {
      setError('Количество — целое число от 1 до 100');
      return;
    }
    const expiresRaw = expiresDays.trim();
    const expiresValue = expiresRaw ? Number(expiresRaw) : null;
    if (
      expiresValue != null &&
      (!Number.isInteger(expiresValue) ||
        expiresValue < 1 ||
        expiresValue > 3650)
    ) {
      setError('Срок действия — целое число дней от 1 до 3650 или пусто');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminCreateActivationCodes({
        kind,
        count: numericCount,
        batch: batch.trim() || null,
        expiresInDays: expiresValue,
      });
      setCreated(res.items);
      setNotice(
        res.items.length === 1
          ? 'Код создан'
          : `Создано кодов: ${res.items.length}`
      );
      await load(true);
    } catch {
      setError('Не удалось создать коды — попробуйте ещё раз');
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api.adminRevokeActivationCode(id);
      setCreated((prev) => prev.filter((item) => item.id !== id));
      await load(true);
      setNotice('Код отозван');
    } catch {
      setError('Не удалось отозвать код');
    } finally {
      setBusy(false);
    }
  };

  const copy = (text: string, message: string) => {
    setError(null);
    setNotice(null);
    void navigator.clipboard
      .writeText(text)
      .then(() => setNotice(message))
      .catch(() => setError('Не удалось скопировать — выделите текст вручную'));
  };

  const unusedCount = items.filter((item) => item.status === 'unused').length;
  const usedCount = items.filter((item) => item.status === 'used').length;
  const createdCodes = created
    .map((item) => item.code)
    .filter((value): value is string => Boolean(value));

  return (
    <section className="account-card">
      <div className="account-card-head">
        <span className="account-title">
          <AppIcon name="key" size={20} /> Коды активации
        </span>
        <span className="invite-status">
          свободно {unusedCount} · использовано {usedCount}
        </span>
      </div>
      <div className="account-hint">
        Коды для продажи в «Товарах» сообщества ВКонтакте и ручных продаж:
        покупатель вводит код в Аккаунте → «Код активации» и сразу получает
        «СмитРан Про» или пакет ИИ-действий.
      </div>

      <div className="invite-form activation-codes-form">
        <label className="invite-field">
          <span>Что активирует</span>
          <Dropdown
            value={kind}
            options={kindOptions}
            onChange={(event) => setKind(event.value)}
          />
        </label>
        <label className="invite-field invite-field--short">
          <span>Количество</span>
          <InputText
            value={count}
            onChange={(event) => setCount(event.target.value.replace(/[^0-9]/g, ''))}
            inputMode="numeric"
            placeholder="1"
            aria-label="Количество кодов"
          />
        </label>
        <label className="invite-field">
          <span>Партия / пометка</span>
          <InputText
            value={batch}
            onChange={(event) => setBatch(event.target.value)}
            placeholder="например, VK Товары"
            aria-label="Партия"
          />
        </label>
        <label className="invite-field invite-field--short">
          <span>Срок действия, дней</span>
          <InputText
            value={expiresDays}
            onChange={(event) =>
              setExpiresDays(event.target.value.replace(/[^0-9]/g, ''))
            }
            inputMode="numeric"
            placeholder="пусто — бессрочно"
            aria-label="Срок действия в днях"
          />
        </label>
        <Button disabled={busy} onClick={() => void create()}>
          <AppIcon name="add" size={17} />
          <span>{busy ? 'Создаём…' : 'Создать коды'}</span>
        </Button>
      </div>

      {created.length > 0 && (
        <div className="invite-created activation-codes-created">
          <div className="invite-created-head">
            {created.length === 1
              ? 'Код готов — скопируй и передай покупателю'
              : `Коды готовы (${created.length}) — скопируй и передай покупателям`}
          </div>
          <div className="activation-codes-output">
            {created.map((item) => (
              <code key={item.id}>{item.code ?? `…${item.hint}`}</code>
            ))}
          </div>
          <div className="account-actions">
            {createdCodes.length > 0 && (
              <Button
                size="small"
                text
                onClick={() =>
                  copy(createdCodes.join('\n'), 'Коды скопированы')
                }
              >
                <AppIcon name="content_copy" size={16} />
                <span>Скопировать все</span>
              </Button>
            )}
            <Button
              size="small"
              text
              onClick={() => setCreated([])}
            >
              <AppIcon name="close" size={16} />
              <span>Скрыть</span>
            </Button>
          </div>
        </div>
      )}

      {(error || notice) && (
        <div className={error ? 'account-error' : 'account-notice'}>
          {error ?? notice}
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="account-hint">
          <LogoSpinner /> Загружаем коды…
        </div>
      ) : items.length === 0 ? (
        <div className="account-hint">Кодов пока нет.</div>
      ) : (
        <div className="invite-list activation-codes-list">
          {items.map((item) => {
            const usedLabel = item.usedByEmail || item.usedByName;
            return (
              <div className="invite-row" key={item.id}>
                <div className="invite-row-main">
                  <b>
                    {item.code ?? `…${item.hint}`} · {item.title}
                  </b>
                  <span>
                    {STATUS_LABELS[item.status]}
                    {item.batch ? ` · ${item.batch}` : ''}
                    {item.expiresAt
                      ? ` · до ${fmtDate(item.expiresAt)}`
                      : ''}
                    {` · создан ${fmtDate(item.createdAt)}`}
                  </span>
                  {item.status === 'used' && (
                    <span>
                      {usedLabel ?? 'пользователь'}
                      {item.usedAt ? ` · ${fmtDate(item.usedAt)}` : ''}
                    </span>
                  )}
                </div>
                <div className="invite-row-actions">
                  {item.code && (
                    <Button
                      size="small"
                      text
                      onClick={() => copy(item.code ?? '', 'Код скопирован')}
                    >
                      <AppIcon name="content_copy" size={16} />
                      <span>Код</span>
                    </Button>
                  )}
                  {item.status === 'unused' ? (
                    <Button
                      size="small"
                      severity="danger"
                      outlined
                      disabled={busy}
                      onClick={() => void revoke(item.id)}
                    >
                      <AppIcon name="link_off" size={16} />
                      <span>Отозвать</span>
                    </Button>
                  ) : (
                    <span className="invite-badge">
                      {STATUS_LABELS[item.status]}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
