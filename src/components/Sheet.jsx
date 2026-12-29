import { IconButton } from "./IconButton";
import { X } from "./icons";

export const Sheet = ({ title, onClose, children, footer, className = "", compact = false, dragHandle = false }) => (
  <div className="zs-sheet-backdrop absolute inset-0 z-30 flex items-end" style={{ background: "#000A" }}>
    <div
      className={`zs-sheet-panel flex min-w-0 w-full max-w-full max-h-[85%] flex-col overflow-hidden rounded-t-3xl ${className}`}
      style={{ background: "var(--bg)", border: "1px solid var(--line)" }}
    >
      <div className="zs-sheet-header glass sticky top-0 z-10 shrink-0 px-4 py-2">
        {dragHandle && (
          <div className="mb-2 flex justify-center" aria-hidden="true">
            <span className="h-1 w-10 rounded-full" style={{ background: "var(--line)" }} />
          </div>
        )}
        <div className="flex items-center justify-between">
          <h3 className="zs-sheet-title font-semibold">{title}</h3>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>
      </div>
      <div
        className="zs-sheet-content min-h-0 flex-1 overflow-y-auto px-4 py-3 space-y-3"
        style={{
          paddingBottom: footer
            ? undefined
            : compact
              ? "calc(var(--sab) + 8px)"
              : "calc(var(--sab) + 16px)",
        }}
      >
        {children}
      </div>
      {footer && (
        <div
          className="glass sticky bottom-0 z-10 shrink-0 border-t px-4 pt-2"
          style={{ borderColor: "var(--line)", paddingBottom: "calc(var(--sab) + 12px)" }}
        >
          {footer}
        </div>
      )}
    </div>
  </div>
);
