export const StatusBar = ({ plat, time, C }) => (
  <div className="relative flex items-center justify-between" style={{ height: "var(--sb)", padding: plat === "ios" ? "8px 28px 0 32px" : "0 18px", color: C.t1 }}>
    <span className="text-xs font-semibold" style={{ letterSpacing: plat === "ios" ? "-0.02em" : 0 }}>{time}</span>
  </div>
);
