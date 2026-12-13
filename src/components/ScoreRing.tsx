type Props = { percent: number; size?: number };

// SVG donut; stroke-dasharray draws the arc, no chart library needed.
export function ScoreRing({ percent, size = 140 }: Props) {
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const tone = clamped >= 80 ? "good" : clamped >= 50 ? "ok" : "low";
  return (
    <svg className={`ring ring--${tone}`} width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Score ${clamped} percent`}>
      <circle className="ring__track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
      <circle
        className="ring__value"
        cx={size / 2}
        cy={size / 2}
        r={r}
        strokeWidth={stroke}
        fill="none"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - clamped / 100)}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="ring__label">
        {clamped}%
      </text>
    </svg>
  );
}
