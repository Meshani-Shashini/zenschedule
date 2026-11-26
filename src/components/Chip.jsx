export const Chip = ({ on, children, style, className = "", ...props }) => (
  <button
    {...props}
    className={`shrink-0 rounded-full zs-chip px-3 py-1.5 text-xs font-medium border ${className}`}
    style={{
      background: on ? "var(--blue)" : "transparent",
      borderColor: on ? "var(--blue)" : "var(--line)",
      color: on ? "#fff" : "var(--t2)",
      ...style
    }}
  >
    {children}
  </button>
);
