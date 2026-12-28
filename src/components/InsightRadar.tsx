// src/components/InsightRadar.tsx
//
// Радар показателей формы и готовности — общий для «Анализа» и лендинга.

export function scoreColor(score: number, alpha = 1): string {
  const s = Math.max(0, Math.min(100, Number.isFinite(score) ? score : 0));
  const red = [255, 92, 92];
  const yellow = [241, 198, 117];
  const green = [74, 222, 128];
  const [from, to, t] =
    s <= 50 ? [red, yellow, s / 50] : [yellow, green, (s - 50) / 50];
  const ch = (index: number) =>
    Math.round(from[index] + (to[index] - from[index]) * t);
  return `rgba(${ch(0)}, ${ch(1)}, ${ch(2)}, ${alpha})`;
}

const SHORT_INSIGHT_LABELS: Record<string, string> = {
  aerobic: 'Аэробная база',
  long: 'Длинные',
  quality: 'Качество',
  volume: 'Объём',
  freshness: 'Свежесть',
  sleep: 'Сон',
  restingHr: 'Пульс покоя',
  tsb: 'TSB',
  acwr: 'ACWR',
  wellbeing: 'Самочувствие',
};

export default function InsightRadar({
  components,
}: {
  components: Array<{
    key: string;
    label: string;
    score: number;
    detail?: string;
  }>;
}) {
  const n = components.length;
  if (n < 3) return null;
  const W = 320;
  const H = 240;
  const cx = W / 2;
  const cy = 125;
  const R = 72;
  const labelR = 82;
  const point = (index: number, ratio: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / n;
    return {
      angle,
      x: cx + Math.cos(angle) * R * ratio,
      y: cy + Math.sin(angle) * R * ratio,
    };
  };
  const scorePoints = components.map((item, index) => {
    const ratio = Math.max(0, Math.min(100, item.score)) / 100;
    return point(index, ratio);
  });
  const smoothPath = (() => {
    const tension = 0.72;
    const p0 = scorePoints[0];
    let d = `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)}`;
    for (let i = 0; i < n; i += 1) {
      const prev = scorePoints[(i - 1 + n) % n];
      const cur = scorePoints[i];
      const next = scorePoints[(i + 1) % n];
      const after = scorePoints[(i + 2) % n];
      const c1x = cur.x + ((next.x - prev.x) * tension) / 6;
      const c1y = cur.y + ((next.y - prev.y) * tension) / 6;
      const c2x = next.x - ((after.x - cur.x) * tension) / 6;
      const c2y = next.y - ((after.y - cur.y) * tension) / 6;
      d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
    }
    return `${d} Z`;
  })();
  const avgScore =
    components.reduce(
      (sum, item) =>
        sum +
        Math.max(
          0,
          Math.min(100, Number.isFinite(item.score) ? item.score : 0)
        ),
      0
    ) / n;
  const avgColor = scoreColor(avgScore);
  const summary = components
    .map((item) => `${SHORT_INSIGHT_LABELS[item.key] ?? item.label}: ${item.score}`)
    .join(', ');

  return (
    <div className="insights-radar-wrap">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        className="insights-radar-svg"
        role="img"
        aria-label={`Радар показателей: ${summary}`}
        shapeRendering="geometricPrecision"
      >
        {components.map((item, index) => {
          const p = point(index, 1);
          return (
            <line
              key={item.key}
              x1={cx}
              y1={cy}
              x2={p.x}
              y2={p.y}
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="2.2"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
        {[0.25, 0.5, 0.75, 1].map((ratio) => (
          <circle
            key={ratio}
            cx={cx}
            cy={cy}
            r={R * ratio}
            fill="none"
            stroke={
              ratio === 1
                ? 'rgba(255,255,255,0.12)'
                : 'rgba(255,255,255,0.06)'
            }
            strokeWidth="4.5"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path
          d={smoothPath}
          fill={scoreColor(avgScore, 0.34)}
          stroke={avgColor}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {components.map((item, index) => {
          const ratio = Math.max(0, Math.min(100, item.score)) / 100;
          const p = point(index, ratio);
          const labelAngle = -Math.PI / 2 + (index * 2 * Math.PI) / n;
          const lx = cx + Math.cos(labelAngle) * labelR;
          const ly = cy + Math.sin(labelAngle) * labelR;
          const anchor =
            Math.cos(labelAngle) > 0.35
              ? 'start'
              : Math.cos(labelAngle) < -0.35
                ? 'end'
                : 'middle';
          const short = SHORT_INSIGHT_LABELS[item.key] ?? item.label;
          const scoreY =
            ly + (Math.sin(labelAngle) < -0.5 ? 14 : Math.sin(labelAngle) > 0.5 ? 15 : 14);
          return (
            <g key={item.key}>
              <circle
                cx={p.x}
                cy={p.y}
                r="2.6"
                fill={avgColor}
                stroke="#12161f"
                strokeWidth="0.8"
                vectorEffect="non-scaling-stroke"
              >
                <title>
                  {item.label}: {item.score}/100
                  {item.detail ? `. ${item.detail}` : ''}
                </title>
              </circle>
              <text
                x={lx}
                y={ly}
                textAnchor={anchor}
                className="insights-radar-label"
              >
                {short}
              </text>
              <text
                x={lx}
                y={scoreY}
                textAnchor={anchor}
                className="insights-radar-score"
                style={{ fill: avgColor }}
              >
                {item.score}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

