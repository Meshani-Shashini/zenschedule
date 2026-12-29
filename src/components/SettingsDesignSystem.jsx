import { AlertCircle, Check, CheckCircle2, ChevronRight, Eye, EyeOff, Info } from "lucide-react";
import { Accordion } from "./Accordion";
import { ListRow } from "./ListRow";
import { OptionPicker, TimePicker } from "./PickerSheet";
import "./settings.css";

export const SettingsSection = ({ title, caption, defaultOpen = false, className = "", children }) => (
  <section className={`zs-settings-section${className ? ` ${className}` : ""}`}>
    <Accordion title={title} defaultOpen={defaultOpen}>
      <div className="zs-settings-section__content">
        {caption && <p className="zs-settings-section__caption">{caption}</p>}
        {children}
      </div>
    </Accordion>
  </section>
);

export const SettingsGroup = ({ children, indicator, className = "" }) => (
  <div
    className={`zs-settings-group${indicator ? ` zs-settings-group--${indicator}` : ""}${className ? ` ${className}` : ""}`}
  >
    {children}
  </div>
);

export const SettingsRow = ({
  icon,
  leading,
  title,
  subtitle,
  right,
  onClick,
  ariaExpanded,
  danger = false,
  tone = "accent",
  variant = "info",
  responsive = false,
  control,
  children,
  className = "",
  style,
}) => {
  const Icon = icon;
  const resolvedRight = right ?? (variant === "navigation"
    ? <ChevronRight aria-hidden="true" size={18} />
    : null);
  const resolvedLeading = leading ?? (Icon
    ? (
      <span className={`zs-settings-row__icon zs-settings-row__icon--${tone}`}>
        <Icon aria-hidden="true" size={20} strokeWidth={1.75} />
      </span>
    )
    : null);

  if (variant === "action") {
    return (
      <div
        className={`zs-settings-row__wrap zs-settings-row__wrap--action${className ? ` ${className}` : ""}`}
        style={style}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={`zs-settings-row__wrap${responsive ? " zs-settings-row__wrap--responsive" : ""}${className ? ` ${className}` : ""}`}
      style={style}
    >
      <ListRow
        leading={resolvedLeading}
        title={title}
        subtitle={subtitle}
        right={resolvedRight}
        onClick={onClick}
        ariaExpanded={ariaExpanded}
        danger={danger}
        className={`zs-settings-row${variant ? ` zs-settings-row--${variant}` : ""}${danger ? " zs-settings-row--danger" : ""}`}
      />
      {control && <div className="zs-settings-row__control">{control}</div>}
    </div>
  );

};

export const SettingsInput = ({
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  autoComplete,
  required,
  ariaLabel,
  autoCapitalize,
  className = "",
  children,
}) => {
  const input = (
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      aria-label={ariaLabel}
      autoCapitalize={autoCapitalize}
      autoComplete={autoComplete}
      required={required}
      onChange={onChange}
      className={`zs-settings-input${children ? " zs-settings-input--with-eye" : ""}${className ? ` ${className}` : ""}`}
    />
  );

  return label ? (
    <label className="zs-settings-field">
      <span className="zs-settings-field__label">{label}</span>
      <span className="zs-settings-input-wrap">
        {input}
        {children}
      </span>
    </label>
  ) : (
    <span className="zs-settings-input-wrap">
      {input}
      {children}
    </span>
  );
};

export const SettingsEyeButton = ({ visible, onToggle }) => (
  <button
    type="button"
    aria-label={visible ? "Hide passphrase" : "Show passphrase"}
    onClick={onToggle}
    className="zs-settings-eye"
  >
    {visible ? <EyeOff aria-hidden="true" size={19} /> : <Eye aria-hidden="true" size={19} />}
  </button>
);

export const SettingsCheckbox = ({ checked, onChange, label, required = false }) => (
  <label className="zs-settings-confirmation">
    <input
      type="checkbox"
      required={required}
      checked={checked}
      onChange={onChange}
      className="peer sr-only"
    />
    <span aria-hidden="true" className="zs-settings-checkbox">
      {checked && <Check size={15} strokeWidth={3} />}
    </span>
    <span className="zs-settings-confirmation__text">{label}</span>
  </label>
);

export const SettingsCaption = ({ children, className = "" }) => (
  <p className={`zs-settings-caption${className ? ` ${className}` : ""}`}>{children}</p>
);

export const SettingsHelpText = ({ children, className = "" }) => (
  <p className={`zs-settings-help${className ? ` ${className}` : ""}`}>{children}</p>
);

export const SettingsValuePill = ({ className = "", ...props }) => (
  <OptionPicker
    {...props}
    className={`zs-settings-value-pill${className ? ` ${className}` : ""}`}
  />
);

export const SettingsTimePill = ({ className = "", ...props }) => (
  <TimePicker
    {...props}
    className={`zs-settings-value-pill${className ? ` ${className}` : ""}`}
  />
);

export const NoteBox = ({ tone = "info", icon, title, right, subtitle, children }) => {
  const Icon = icon ?? (tone === "success" ? CheckCircle2 : tone === "warning" ? AlertCircle : Info);
  return (
    <div className={`zs-settings-note zs-settings-note--${tone}`} role="note">
      <Icon aria-hidden="true" size={18} strokeWidth={1.75} />
      <div className="zs-settings-note__content">
        {title ? (
          <>
            <div className="zs-settings-note__header">
              <span className="zs-settings-note__title">{title}</span>
              {right && <span className="zs-settings-note__right">{right}</span>}
            </div>
            {subtitle && <p className="zs-settings-note__subtitle">{subtitle}</p>}
          </>
        ) : children}
      </div>
    </div>
  );
};
