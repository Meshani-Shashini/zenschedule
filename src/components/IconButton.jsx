import React from "react";
import "./primitives.css";

export const IconButton = React.forwardRef(function IconButton({
  icon,
  label,
  size = 40,
  iconSize = 20,
  className = "",
  style,
  ...props
}, ref) {
  const Icon = icon;

  return (
    <button
      type="button"
      {...props}
      ref={ref}
      aria-label={label}
      title={label}
      className={`zs-icon-button ${className}`}
      style={{ "--zs-icon-size": `${size}px`, "--zs-icon-glyph-size": `${iconSize}px`, ...style }}
    >
      <span className="zs-icon-button__surface">
        {Icon && <Icon aria-hidden="true" size={20} strokeWidth={1.75} />}
      </span>
    </button>
  );
});
