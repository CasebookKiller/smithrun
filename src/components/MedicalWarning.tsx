// src/components/MedicalWarning.tsx

import AppIcon from './AppIcon';
import {
  MEDICAL_WARNING_TEXT,
  formatMedicalAck,
} from '../lib/medicalWarning';

export default function MedicalWarning({
  acknowledgedAt = null,
  checked = false,
  onCheckedChange,
  title = 'Медицинское предупреждение',
}: {
  acknowledgedAt?: string | null;
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  title?: string;
}) {
  const hasAck = Boolean(acknowledgedAt);
  return (
    <div className="medical-warning-box" role="note">
      <div className="medical-warning-head">
        <AppIcon name="health_and_safety" size={18} />
        <b>{title}</b>
      </div>
      <p className="medical-warning-text">{MEDICAL_WARNING_TEXT}</p>
      {hasAck ? (
        <div className="medical-warning-ack">
          <AppIcon name="check_circle" size={16} />
          Ознакомлен(а): {formatMedicalAck(acknowledgedAt)}
        </div>
      ) : onCheckedChange ? (
        <label className="medical-warning-check">
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => onCheckedChange(event.target.checked)}
          />
          <span>
            Я ознакомлен(а) с предупреждением и буду сверяться с
            медицинскими показателями.
          </span>
        </label>
      ) : null}
    </div>
  );
}
