export const Card = ({ children, className = "", style, ...props }) => (
  <div className={`rounded-2xl p-3 zs-card ${className}`} style={{ background: "var(--card)", ...style }} {...props}>{children}</div>
);
