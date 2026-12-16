// src/components/ForecastDataNote.tsx
//
// Чего не хватает для прогноза: показываем в «Плане» и «Пробежках»,
// чтобы пользователь видел причину, а не просто «мало данных».

import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type Device, type FormSummary } from '../api';
import AppIcon from './AppIcon';

interface Props {
  onOpenAccount: () => void;
}

const QUALITY_LABEL: Record<string, string> = {
  ok: 'Достаточно',
  partial: 'Частично',
  insufficient: 'Мало',
};

const PROVIDER_LABELS: Record<string, string> = {
  'zepp-direct': 'Zepp',
  'intervals-icu': 'Intervals.icu',
  garmin: 'Garmin',
  coros: 'COROS',
  polar: 'Polar',
  suunto: 'Suunto',
};

function connectedDeviceNames(devices: Device[]): string[] {
  return devices
    .map((device) => {
      const meta = (device.meta ?? {}) as {
        deviceModel?: unknown;
        deviceName?: unknown;
      };
      if (device.provider === 'zepp-direct') {
        return String(
          meta.deviceModel || meta.deviceName || device.label || 'Zepp'
        );
      }
      return device.label || PROVIDER_LABELS[device.provider] || device.provider;
    })
    .filter((name) => Boolean(name && name.trim()));
}

export default function ForecastDataNote({ onOpenAccount }: Props) {
  const [summary, setSummary] = useState<FormSummary | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .trainingFormSummary()
      .then((res) => {
        if (alive) setSummary(res);
      })
      .catch(() => undefined);
    api
      .account()
      .then((res) => {
        if (alive) setDevices(res.devices ?? []);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!summary) return null;
  const checks = summary.checks ?? [];
  const missing = checks.filter((check) => !check.ok);
  const okCount = checks.length - missing.length;
  if (checks.length === 0 || missing.length === 0) return null;

  const deviceNames = connectedDeviceNames(devices);

  return (
    <div className={`data-note${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="data-note-head"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <AppIcon name="database" size={18} />
        <span className="data-note-title">Данные для прогноза</span>
        <span className={`data-note-badge is-${summary.dataQuality ?? 'partial'}`}>
          {QUALITY_LABEL[summary.dataQuality ?? 'partial'] ?? 'Частично'}
        </span>
        <span className="data-note-count">
          {okCount}/{checks.length}
        </span>
        <AppIcon name={open ? 'expand_less' : 'expand_more'} size={18} />
      </button>

      {open && (
        <div className="data-note-body">
          <ul className="data-needs">
            {missing.slice(0, 5).map((check) => (
              <li key={check.key}>
                <span className="data-needs-title">
                  {check.label}: {check.have} из {check.need}
                </span>
                <span className="data-needs-hint">{check.hint}</span>
              </li>
            ))}
          </ul>
          <div className="data-note-actions">
            {deviceNames.length > 0 && (
              <div className="data-note-connected">
                <AppIcon name="watch" size={16} />
                <span>
                  Подключено: <b>{deviceNames.join(', ')}</b>
                </span>
              </div>
            )}
            <Button size="small" text onClick={onOpenAccount}>
              <AppIcon name="upload_file" size={16} />
              <span>Загрузить пробежку из файла</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
