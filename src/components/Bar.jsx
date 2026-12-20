export const Bar = ({ pct, color, trackColor = "var(--track)", height = 8 }) => (
  <div className="h-2 rounded-full overflow-hidden" style={{ background: trackColor, height }}>
    <div className="zs-bar-fill h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: color }} />
  </div>
);
