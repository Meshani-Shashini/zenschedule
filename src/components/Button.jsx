import React from "react";
import "./primitives.css";

export const Button = ({
  variant = "primary",
  size = "md",
  icon,
  children,
  className = "",
  ...props
}) => {
  const Icon = icon;

  return (
    <button
      type="button"
      {...props}
      className={`zs-button zs-button--${variant} zs-button--${size} ${className}`}
    >
      <span className="zs-button__surface">
        {Icon && <Icon aria-hidden="true" size={20} strokeWidth={1.75} />}
        {children}
      </span>
    </button>
  );
};
