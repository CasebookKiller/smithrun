// src/components/OwnerDiskWidget.tsx
//
// Виджет для обзора ЛК владельца: диаграмма распределения места на диске
// сервера (сайт, видео, API, данные, база, прочее и свободное место).

import { Button } from 'primereact/button';

import type { AdminSystem } from '../api';
import AppIcon from './AppIcon';

const GB = 1024 * 1024 * 1024;
const MB = 1024 * 1024;

const PART_COLORS: Record<string, string> = {
  site: '#e8a838',
  videos: '#6fa8d6',
  api: '#6fbf8f',
  data: '#a98ce0',
  db: '#e08b5a',
  other: '#8b93a7',
  used: '#e8a838',
  free: '#2f3a4a',
};

const FALLBACK_COLORS = [
  '#e8a838',
  '#6fa8d6',
  '#6fbf8f',
  '#a98ce0',
  '#e08b5a',
  '#8b93a7',
];

function fmtGb(bytes: number): string {
  return `${(bytes / GB).toFixed(1).replace('.', ',')} ГБ`;
}

function fmtSize(bytes: number): string {
  if (bytes >= GB) return fmtGb(bytes);
  if (bytes >= MB) return `${Math.round(bytes / MB)} МБ`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${Math.max(0, Math.round(bytes))} Б`;
}

interface Segment {
  key: string;
  label: string;
  bytes: number;
  color: string;
  percent: number;
}

interface Props {
  system: AdminSystem | null;
  busy?: boolean;
  onRefresh: () => void;
}

export default function OwnerDiskWidget({ system, busy, onRefresh }: Props) {
  const total = system?.diskTotalBytes ?? 0;
  const free = system?.diskFreeBytes ?? 0;
  const used = Math.max(0, system?.diskUsedBytes ?? total - free);
  const usedPct = total > 0 ? Math.round((used / total) * 100) : 0;

  const breakdown = system?.diskBreakdown?.filter(
    (part) => part.bytes > 0
  ) ?? [];

  const rawParts: Array<{ key: string; label: string; bytes: number }> =
    breakdown.length > 0
      ? [...breakdown, { key: 'free', label: 'Свободно', bytes: free }]
      : [
          { key: 'used', label: 'Занято', bytes: used },
          { key: 'free', label: 'Свободно', bytes: free },
        ];
  const parts = rawParts.filter((part) => part.bytes > 0);
  const sum = parts.reduce((acc, part) => acc + part.bytes, 0);
  const segments: Segment[] = parts.map((part, index) => ({
    ...part,
    color: PART_COLORS[part.key] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length],
    percent: sum > 0 ? (part.bytes / sum) * 100 : 0,
  }));

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;

  return (
    <section className="account-card owner-disk-card">
      <div className="account-card-head">
        <div>
          <span className="account-title">
            <AppIcon name="storage" size={20} /> Диск сервера
          </span>
          <div className="account-hint">
            {system && total > 0
              ? `${fmtGb(used)} занято из ${fmtGb(total)} · свободно ${fmtGb(free)}`
              : 'Нет данных о диске — обнови или проверь API.'}
          </div>
        </div>
        <Button
          size="small"
          text
          loading={busy}
          onClick={onRefresh}
        >
          <AppIcon name="refresh" size={17} />
          <span>{busy ? 'Проверяем…' : 'Обновить'}</span>
        </Button>
      </div>

      {system && total > 0 && (
        <div className="owner-disk-body">
          <svg
            className="owner-disk-chart"
            viewBox="0 0 140 140"
            role="img"
            aria-label={`Диск сервера: занято ${usedPct}%, свободно ${fmtSize(free)}`}
          >
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,.08)"
              strokeWidth="16"
            />
            {segments.map((segment) => {
              const dash = (segment.percent / 100) * circumference;
              const offset = -(accumulated / 100) * circumference;
              accumulated += segment.percent;
              if (dash <= 0) return null;
              return (
                <circle
                  key={segment.key}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth="16"
                  strokeDasharray={`${dash} ${Math.max(0, circumference - dash)}`}
                  strokeDashoffset={offset}
                  transform="rotate(-90 70 70)"
                />
              );
            })}
            <text
              x="70"
              y="68"
              textAnchor="middle"
              fill="#f2f4f8"
              fontSize="26"
              fontWeight="700"
            >
              {usedPct}%
            </text>
            <text
              x="70"
              y="87"
              textAnchor="middle"
              fill="#8b93a7"
              fontSize="10"
            >
              занято
            </text>
          </svg>

          <div className="owner-disk-legend">
            {segments.map((segment) => (
              <div className="owner-disk-legend-row" key={segment.key}>
                <span
                  className="owner-disk-dot"
                  style={{ background: segment.color }}
                  aria-hidden="true"
                />
                <span className="owner-disk-legend-label">
                  {segment.label}
                </span>
                <span className="owner-disk-legend-val">
                  {fmtSize(segment.bytes)} ·{' '}
                  {segment.percent >= 10
                    ? Math.round(segment.percent)
                    : segment.percent.toFixed(1).replace('.', ',')}
                  %
                </span>
              </div>
            ))}
            {breakdown.length > 0 && (
              <div className="owner-disk-total">
                Распределение по каталогам сервера — оценка, «Прочее» —
                остальное занятое место.
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
