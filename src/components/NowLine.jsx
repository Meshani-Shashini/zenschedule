import { fmt } from "../lib/time";
import { useNow } from "../hooks/useNow";

export const NowLine = ({ startMin, endMin }) => {
  const now = useNow();
  const date = new Date(now);
  const minutes = date.getHours() * 60 + date.getMinutes();
  const range = endMin - startMin;
  const position = range > 0
    ? Math.max(0, Math.min(100, ((minutes - startMin) / range) * 100))
    : 0;

  return (
    <div
      className="relative h-8"
      role="img"
      aria-label={`Current time ${fmt(minutes)}`}
    >
      <span
        className="absolute left-0 right-0 top-2 h-px"
        style={{ background: "var(--t3)", opacity: 0.45 }}
      />
      <span
        className="zs-now-dot absolute top-2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          left: `${position}%`,
          background: "var(--accent, var(--t3))",
        }}
      />
      <span
        className="absolute top-4 -translate-x-1/2 text-[10px] tabular-nums"
        style={{ left: `${position}%`, color: "var(--t3)" }}
      >
        {fmt(minutes)}
      </span>
      <style>{`
        @keyframes zsNowPulse {
          0%, 100% { opacity: .78; transform: translate(-50%, -50%) scale(.94); }
          50% { opacity: 1; transform: translate(-50%, -50%) scale(1.08); }
        }
        .zs-now-dot { animation: zsNowPulse 1.8s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .zs-now-dot { animation: none; }
        }
      `}</style>
    </div>
  );
};
