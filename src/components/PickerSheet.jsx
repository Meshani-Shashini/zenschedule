import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Clock3 } from "lucide-react";
import { Button } from "./Button";

const pad = (value) => String(value).padStart(2, "0");
const formatTime = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

export const PickerSheet = ({ open, title, onClose, children, footer }) => {
  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50"
      style={{ background: "rgba(0,0,0,.58)", backdropFilter: "blur(8px)" }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="fixed inset-x-0 bottom-0 mx-auto w-full max-w-[430px]">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="flex max-h-[70vh] w-full flex-col overflow-hidden rounded-t-3xl border border-white/5"
          style={{
            background: "var(--bg)",
            boxShadow: "0 -18px 48px rgba(0,0,0,.42)",
            paddingBottom: "calc(var(--sab) + 16px)",
          }}
        >
          <div className="flex shrink-0 justify-center pt-2">
            <span className="h-1 w-10 rounded-full" style={{ background: "var(--line)" }} />
          </div>
          <div className="shrink-0 px-4 pb-2 pt-3">
            <h3 className="text-center text-base font-semibold" style={{ color: "var(--t1)" }}>{title}</h3>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-2">
            {children}
          </div>
          {footer && <div className="shrink-0 px-4 pt-2">{footer}</div>}
        </div>
      </div>
    </div>,
    document.body,
  );
};

const PickerTrigger = ({ label, value, onClick, disabled = false, ariaLabel, className = "", icon: Icon }) => (
  <button
    type="button"
    aria-label={ariaLabel || label}
    aria-haspopup="dialog"
    onClick={onClick}
    disabled={disabled}
    className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-white/5 px-3 text-sm font-semibold transition-all duration-150 active:scale-[.98] disabled:opacity-50 ${className}`}
    style={{
      background: "var(--card)",
      color: "var(--t1)",
      boxShadow: "0 4px 16px rgba(0,0,0,.12)",
    }}
  >
    {Icon && <Icon aria-hidden="true" size={18} strokeWidth={1.75} style={{ color: "var(--blue)" }} />}
    <span className="truncate">{value}</span>
    <ChevronDown aria-hidden="true" size={17} strokeWidth={2} style={{ color: "var(--blue)" }} />
  </button>
);

export const OptionPicker = ({
  label,
  ariaLabel,
  value,
  options,
  onChange,
  disabled = false,
  className = "",
}) => {
  const [open, setOpen] = useState(false);
  const selectedRef = useRef(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return undefined;
    const frame = requestAnimationFrame(() => {
      selectedRef.current?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, value]);

  return (
    <>
      <PickerTrigger
        label={label}
        value={selected?.label ?? String(value)}
        onClick={() => setOpen(true)}
        disabled={disabled}
        ariaLabel={ariaLabel || label}
        className={className}
      />
      <PickerSheet open={open} title={label} onClose={() => setOpen(false)}>
        <div className="space-y-2">
          {options.map((option) => {
            const selectedOption = option.value === value;
            return (
              <button
                type="button"
                key={String(option.value)}
                ref={selectedOption ? selectedRef : undefined}
                aria-current={selectedOption ? "true" : undefined}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className="flex min-h-11 w-full items-center justify-between rounded-2xl border border-white/5 px-4 py-3 text-left text-sm font-semibold transition-all duration-150"
                style={{
                  background: selectedOption ? "var(--blue-tint)" : "var(--card)",
                  color: selectedOption ? "var(--blue)" : "var(--t1)",
                }}
              >
                <span>{option.label}</span>
                {selectedOption && <Check aria-hidden="true" size={19} strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
      </PickerSheet>
    </>
  );
};

export const TimePicker = ({
  label = "Time",
  value,
  onChange,
  disabled = false,
  className = "",
}) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const hourRef = useRef(null);
  const minuteRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const frame = requestAnimationFrame(() => {
      const hour = Math.floor(draft / 60);
      const minute = draft % 60;
      if (hourRef.current) hourRef.current.scrollTop = hour * 44;
      if (minuteRef.current) minuteRef.current.scrollTop = (minute / 5) * 44;
    });
    return () => cancelAnimationFrame(frame);
  }, [open, draft]);

  const openPicker = () => {
    const roundedMinute = Math.round((value % 60) / 5) * 5;
    setDraft(Math.floor(value / 60) * 60 + (roundedMinute === 60 ? 55 : roundedMinute));
    setOpen(true);
  };

  const setPart = (kind, next) => {
    const hour = kind === "hour" ? next : Math.floor(draft / 60);
    const minute = kind === "minute" ? next : draft % 60;
    setDraft(hour * 60 + minute);
  };

  const wheelStyle = {
    height: 132,
    overflowY: "auto",
    scrollSnapType: "y mandatory",
    scrollbarWidth: "none",
    padding: "44px 0",
    overscrollBehavior: "contain",
  };

  return (
    <>
      <PickerTrigger
        label={label}
        value={formatTime(value)}
        onClick={openPicker}
        disabled={disabled}
        ariaLabel={`Choose ${label.toLowerCase()}`}
        className={className}
        icon={Clock3}
      />
      <PickerSheet
        open={open}
        title={`Choose ${label.toLowerCase()}`}
        onClose={() => setOpen(false)}
        footer={
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              className="min-w-0 flex-1"
              onClick={() => {
                onChange(draft);
                setOpen(false);
              }}
            >
              OK
            </Button>
          </div>
        }
      >
        <div className="text-center">
          <p className="text-xs" style={{ color: "var(--t2)" }}>Selected time</p>
          <p className="tabular-nums" style={{ color: "var(--t1)", fontSize: 36, fontWeight: 700 }}>
            {formatTime(draft)}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[
            ["Hour", Array.from({ length: 24 }, (_, item) => item), hourRef, "hour"],
            ["Minute", Array.from({ length: 12 }, (_, item) => item * 5), minuteRef, "minute"],
          ].map(([wheelLabel, values, ref, kind]) => (
            <div key={wheelLabel}>
              <p className="mb-1 text-center text-xs" style={{ color: "var(--t2)" }}>{wheelLabel}</p>
              <div
                ref={ref}
                onScroll={(event) => {
                  const index = Math.max(0, Math.min(values.length - 1, Math.round(event.currentTarget.scrollTop / 44)));
                  setPart(kind, values[index]);
                }}
                style={wheelStyle}
                aria-label={`${wheelLabel} wheel`}
              >
                {values.map((item) => {
                  const active = (kind === "hour" ? Math.floor(draft / 60) : draft % 60) === item;
                  return (
                    <button
                      type="button"
                      key={item}
                      onClick={() => {
                        setPart(kind, item);
                        ref.current?.scrollTo({ top: values.indexOf(item) * 44, behavior: "smooth" });
                      }}
                      className="block w-full tabular-nums"
                      style={{
                        height: 44,
                        minHeight: 44,
                        scrollSnapAlign: "center",
                        border: 0,
                        borderRadius: 12,
                        background: active ? "var(--blue-tint)" : "transparent",
                        color: active ? "var(--blue)" : "var(--t1)",
                        fontWeight: active ? 700 : 500,
                      }}
                    >
                      {pad(item)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </PickerSheet>
    </>
  );
};
