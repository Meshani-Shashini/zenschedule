export const Bar = ({ pct, color, trackColor = "var(--line)" }) => (
  <div className="h-2 rounded-full overflow-hidden" style={{ background: trackColor }}>
    <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: color }} />
  </div>
);
