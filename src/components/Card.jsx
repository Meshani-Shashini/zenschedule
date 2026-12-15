export const Card = ({ children, className = "", style, ...props }) => (
  <div className={`rounded-2xl p-3 zs-card ${className}`} style={{ background: "var(--card)", fontSize: "1rem", ...style }} {...props}>{children}</div>
);
