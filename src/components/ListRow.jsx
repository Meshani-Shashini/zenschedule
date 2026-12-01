import "./controls.css";

export const ListRow = ({ icon, leading, title, subtitle, right, onClick, danger = false, className = "" }) => {
  const Icon = icon;
  const Component = onClick ? "button" : "div";

  return (
    <Component
      {...(onClick ? { type: "button", onClick } : {})}
      className={`zs-list-row${onClick ? " zs-list-row--interactive" : ""}${danger ? " zs-list-row--danger" : ""}${className ? ` ${className}` : ""}`}
    >
      {leading != null
        ? <span className="zs-list-row__leading">{leading}</span>
        : Icon && <Icon className="zs-list-row__icon" aria-hidden="true" size={20} strokeWidth={1.75} />}
      <span className="zs-list-row__text">
        <span className="zs-list-row__title">{title}</span>
        {subtitle != null && <span className="zs-list-row__subtitle">{subtitle}</span>}
      </span>
      {right != null && <span className="zs-list-row__right">{right}</span>}
    </Component>
  );
};
