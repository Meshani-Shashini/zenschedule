import { useId } from "react";
import "./controls.css";

export const Toggle = ({ checked, onChange, label, description, className = "" }) => {
  const labelId = useId();

  return (
    <label className={`zs-toggle${className ? ` ${className}` : ""}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        className="zs-toggle__button"
        onClick={() => onChange(!checked)}
      >
        <span className="zs-toggle__track">
          <span className="zs-toggle__knob" />
        </span>
      </button>
      <span className="zs-toggle__text">
        <span id={labelId} className="zs-toggle__label">{label}</span>
        {description && <span className="zs-toggle__description">{description}</span>}
      </span>
    </label>
  );
};
