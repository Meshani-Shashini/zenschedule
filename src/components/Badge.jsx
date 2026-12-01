import React from "react";
import "./primitives.css";

export const Badge = ({ tone = "neutral", children }) => (
  <span className={`zs-badge zs-badge--${tone}`}>{children}</span>
);
