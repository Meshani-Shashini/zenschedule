import "./primitives.css";

export const Chip = ({ on, children, style, className = "", size = "md", ...props }) => {
  const compact = size === "sm";

  return (
    <button
      {...props}
      data-on={on ? "true" : "false"}
      className={`shrink-0 rounded-full zs-chip px-3 py-1.5 text-xs font-medium border ${compact ? "zs-chip--sm" : ""} ${className}`}
      style={compact ? {
        padding: 0,
        background: "transparent",
        borderColor: "transparent",
        ...style,
      } : {
        background: on ? "var(--blue)" : "transparent",
        borderColor: on ? "var(--blue)" : "var(--line)",
        color: on ? "#fff" : "var(--t2)",
        ...style,
      }}
    >
      {compact ? <span className="zs-chip__surface">{children}</span> : children}
    </button>
  );
};
