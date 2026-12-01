import React from "react";
import "./primitives.css";

export const Badge = ({ tone = "neutral", children, ...props }) => (
  <span className={`zs-badge zs-badge--${tone}`} {...props}>{children}</span>
);
