export const Sheet = ({ title, onClose, children }) => (
  <div className="absolute inset-0 z-30 flex items-end" style={{ background: "#000A" }}>
    <div className="w-full rounded-t-3xl p-4 space-y-3 max-h-[85%] overflow-y-auto" style={{ background: "var(--bg)", border: "1px solid var(--line)", paddingBottom: "calc(var(--sab) + 16px)" }}>
      <div className="flex justify-between items-center">
        <h3 className="font-semibold">{title}</h3>
        <button onClick={onClose} aria-label="Close" style={{ color: "var(--t2)" }}>×</button>
      </div>
      {children}
    </div>
  </div>
);
