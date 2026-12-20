import { useEffect, useRef, useState } from "react";
import { Clock3 } from "lucide-react";
import { fmt, maskTime, parseTimeS } from "../lib/time";
import { Button } from "./Button";
import { Sheet } from "./Sheet";

const HOUR_VALUES = Array.from({ length: 24 }, (_, value) => value);
const MINUTE_VALUES = Array.from({ length: 60 }, (_, value) => value);

export const TimeField = ({
  value,
  onChange,
  onValidityChange,
  label = "Time",
  id = "time-field",
}) => {
  const [text, setText] = useState(fmt(value));
  const [invalid, setInvalid] = useState(false);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const hourRef = useRef(null);
  const minuteRef = useRef(null);

  useEffect(() => {
    setText(fmt(value));
    setInvalid(false);
    onValidityChange?.(true);
  }, [value, onValidityChange]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      const hour = Math.floor(draft / 60);
      const minute = draft % 60;
      if (hourRef.current) hourRef.current.scrollTop = hour * 44;
      if (minuteRef.current) minuteRef.current.scrollTop = minute * 44;
    });
    return () => cancelAnimationFrame(frame);
  }, [open, draft]);

  const updateText = (raw) => {
    const masked = maskTime(raw);
    setText(masked);
    const minutes = parseTimeS(masked);
    const valid = minutes != null;
    setInvalid(!valid);
    onValidityChange?.(valid);
    if (valid) onChange(minutes);
  };

  const openPicker = () => {
    setDraft(value);
    setOpen(true);
  };

  const setDraftPart = (kind, next) => {
    const hour = kind === "hour" ? next : Math.floor(draft / 60);
    const minute = kind === "minute" ? next : draft % 60;
    setDraft(hour * 60 + minute);
  };

  const wheelScroll = (kind, event) => {
    const index = Math.max(0, Math.min(
      kind === "hour" ? 23 : 59,
      Math.round(event.currentTarget.scrollTop / 44),
    ));
    setDraftPart(kind, index);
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
      <div>
        <label htmlFor={id} className="block text-xs font-semibold" style={{ color: "var(--t2)", marginBottom: 6 }}>
          {label}
        </label>
        <div
          className="flex items-center rounded-xl border"
          style={{
            minHeight: 44,
            borderColor: invalid ? "var(--red)" : "var(--line)",
            background: "var(--card)",
          }}
        >
          <input
            id={id}
            inputMode="numeric"
            maxLength={5}
            value={text}
            onChange={(event) => updateText(event.target.value)}
            onBlur={() => {
              if (parseTimeS(text) != null) setText(fmt(parseTimeS(text)));
            }}
            aria-invalid={invalid}
            aria-describedby={invalid ? `${id}-error` : undefined}
            placeholder="HH:mm"
            className="min-w-0 flex-1 rounded-xl px-3 text-sm outline-none tabular-nums"
            style={{ height: 42, minHeight: 42, background: "transparent", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
          />
          <button
            type="button"
            aria-label={`Choose ${label.toLowerCase()}`}
            onClick={openPicker}
            className="flex shrink-0 items-center justify-center"
            style={{ width: 44, minWidth: 44, height: 44, minHeight: 44, border: 0, background: "transparent", color: "var(--blue)" }}
          >
            <Clock3 aria-hidden="true" size={20} strokeWidth={1.75} />
          </button>
        </div>
        {invalid && (
          <p id={`${id}-error`} role="alert" className="mt-1 text-xs" style={{ color: "var(--red)" }}>
            Enter a valid time (00:00-23:59)
          </p>
        )}
      </div>

      {open && (
        <Sheet
          title={`Choose ${label.toLowerCase()}`}
          onClose={() => setOpen(false)}
          footer={
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const now = new Date();
                  setDraft(now.getHours() * 60 + now.getMinutes());
                }}
              >
                Now
              </Button>
              <Button
                className="min-w-0 flex-1"
                onClick={() => {
                  onChange(draft);
                  setText(fmt(draft));
                  setInvalid(false);
                  onValidityChange?.(true);
                  setOpen(false);
                }}
              >
                Set
              </Button>
            </div>
          }
        >
          <div className="text-center">
            <p className="text-xs" style={{ color: "var(--t2)" }}>Selected time</p>
            <p className="tabular-nums" style={{ color: "var(--t1)", fontSize: 36, fontWeight: 700 }}>
              {fmt(draft)}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["Hour", HOUR_VALUES, hourRef, "hour"],
              ["Minute", MINUTE_VALUES, minuteRef, "minute"],
            ].map(([wheelLabel, values, ref, kind]) => (
              <div key={wheelLabel}>
                <p className="mb-1 text-center text-xs" style={{ color: "var(--t2)" }}>{wheelLabel}</p>
                <div
                  ref={ref}
                  onScroll={(event) => wheelScroll(kind, event)}
                  style={wheelStyle}
                  aria-label={`${wheelLabel} wheel`}
                >
                  {values.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setDraftPart(kind, item);
                        ref.current?.scrollTo({ top: item * 44, behavior: "smooth" });
                      }}
                      className="block w-full tabular-nums"
                      style={{
                        height: 44,
                        minHeight: 44,
                        scrollSnapAlign: "center",
                        border: 0,
                        borderRadius: 10,
                        background: (kind === "hour" ? Math.floor(draft / 60) : draft % 60) === item
                          ? "var(--blue-tint)"
                          : "transparent",
                        color: (kind === "hour" ? Math.floor(draft / 60) : draft % 60) === item
                          ? "var(--blue)"
                          : "var(--t1)",
                        fontSize: "var(--fs-md)",
                        fontWeight: (kind === "hour" ? Math.floor(draft / 60) : draft % 60) === item ? 700 : 500,
                      }}
                    >
                      {String(item).padStart(2, "0")}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
};
