// src/components/EcgBackdrop.tsx
//
// Фон загрузки: три «кардиограммы» на разной глубине.
// Ближняя — крупнее, ярче и медленнее; дальняя — мельче, бледнее и быстрее.

const WIDTH = 1440;
const BASELINE = 90;

function ecgPath(beats = 8): string {
  const parts = [`M0 ${BASELINE}`];
  for (let i = 0; i < beats; i += 1) {
    parts.push(
      'h45',
      'c12 -7 22 -7 32 0', // P
      'h22',
      'l10 14 l8 -52 l9 74 l8 -36', // QRS
      'h16',
      'c14 -12 28 -10 40 0', // T
      'h26'
    );
  }
  parts.push(`H${WIDTH}`);
  return parts.join(' ');
}

const PATH = ecgPath();

function EcgLine({
  className,
  duration,
  dash,
}: {
  className: string;
  duration: string;
  dash: string;
}) {
  return (
    <svg
      className={`ecg-line ${className}`}
      viewBox={`0 0 ${WIDTH} 180`}
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ animationDuration: duration }}
    >
      <path className="ecg-base" d={PATH} />
      <path
        className="ecg-pulse"
        d={PATH}
        strokeDasharray={dash}
        style={{ animationDuration: duration }}
      />
    </svg>
  );
}

export default function EcgBackdrop() {
  return (
    <div className="ecg-backdrop" aria-hidden="true">
      <EcgLine className="ecg-line--far" duration="7s" dash="70 1360" />
      <EcgLine className="ecg-line--mid" duration="5s" dash="120 1320" />
      <EcgLine className="ecg-line--near" duration="3.6s" dash="190 1250" />
    </div>
  );
}
