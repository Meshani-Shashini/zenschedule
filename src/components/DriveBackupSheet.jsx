import { Sheet } from "./Sheet";

export const DriveBackupSheet = ({ open, connected, status, busy, error, linked, autoSync, onSync, onToggleAuto, onDisconnect, onClose }) => open && (
  <Sheet title="Google Drive Backup" onClose={onClose}>
    <div className="rounded-xl p-3" style={{ background: "var(--card)" }}>
      <p className="text-sm" style={{ color: connected ? "var(--em)" : "var(--t1)" }}>{connected ? "\u25cf " : "\u25cb "}{status}</p>
    </div>
    <button disabled={busy} onClick={onSync} className="w-full rounded-xl py-3 text-base font-bold disabled:opacity-50" style={{ background: "var(--blue)", color: "#fff" }}>{busy ? "Syncing..." : connected ? "Sync Now" : "Connect Google Drive"}</button>
    {error && <p className="text-xs" style={{ color: "var(--red)" }}>{error}</p>}
    {linked && <div className="grid grid-cols-2 gap-2">
      <button onClick={onToggleAuto} className="rounded-xl py-3 text-sm font-semibold" style={{ background: "var(--card)", color: "var(--t1)" }}>Auto-sync: {autoSync ? "On" : "Off"}</button>
      <button onClick={onDisconnect} className="rounded-xl py-3 text-sm font-semibold" style={{ background: "var(--card)", color: "var(--red)" }}>Disconnect</button>
    </div>}
    <p className="text-xs" style={{ color: "var(--t2)" }}>Sign in with your Google account to keep a private backup of your schedule. It is stored in a hidden app folder in your Google Drive and is used only by ZenSchedule.</p>
  </Sheet>
);
