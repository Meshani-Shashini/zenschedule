import { useState } from "react";
import { CloudOff, LogOut, RefreshCw } from "lucide-react";
import { AlertTriangle, CheckCircle2, Cloud, X } from "./icons";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { IconButton } from "./IconButton";
import { ListRow } from "./ListRow";
import { Sheet } from "./Sheet";
import { Toggle } from "./Toggle";
import { ICloudBackup } from "./ICloudBackup";

const DESCRIPTION = "A compressed SQLite snapshot is stored in the hidden ZenSchedule folder in Google Drive.";

const friendlySyncError = (error) => {
  const message = typeof error === "string" ? error : error?.message || "";
  if (message === "Missing VITE_GOOGLE_CLIENT_ID in .env.local") return message;
  if (/Google Drive API request failed|Google Drive request failed/i.test(message)) return message;
  const missingClientId = message.match(/Configure (VITE_GOOGLE_[A-Z]+_CLIENT_ID)/);
  if (missingClientId) {
    return `Google Drive sign-in is not configured. Add ${missingClientId[1]} to the build environment and rebuild the mobile app.`;
  }
  if (/network|offline|fetch|internet|connection|timed?\s*out/i.test(message)) {
    return "Check your internet connection and try syncing again.";
  }
  if (/google|sign.?in|token|oauth|client id/i.test(message)) {
    return "Google sign-in needs attention. Connect your account and try again.";
  }
  if (/vault|locked|hydrating/i.test(message)) return "Unlock ZenSchedule before syncing your backup.";
  return "The backup could not be synced. Try again.";
};

const relativeSyncTime = (timestamp, now) => {
  const minutes = Math.floor(Math.max(0, now - timestamp) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

export const deriveDriveStatusPresentation = ({
  busy = false,
  connected = false,
  error = "",
  lastSyncedAt = null,
  now = Date.now(),
} = {}) => {
  if (busy) {
    return {
      state: "syncing",
      label: "Syncing…",
      color: "var(--blue)",
      message: "Creating and uploading a database snapshot.",
    };
  }
  if (error) {
    return {
      state: "error",
      label: "Sync failed",
      color: "var(--red)",
      message: friendlySyncError(error),
    };
  }
  if (connected && Number.isFinite(lastSyncedAt) && lastSyncedAt > 0) {
    return {
      state: "synced",
      label: `Saved • ${relativeSyncTime(lastSyncedAt, now)}`,
      color: "var(--em)",
      message: "Your Drive backup is up to date.",
    };
  }
  if (connected) {
    return {
      state: "connected",
      label: "Connected",
      color: "var(--em)",
      message: "Your Google account is ready for its first backup.",
    };
  }
  return {
    state: "disconnected",
    label: "Not connected",
    color: "var(--t2)",
    message: "Connect Google Drive to back up your data.",
  };
};

export const DriveBackupSheet = ({
  plat = "android",
  open,
  connected,
  busy,
  error,
  linked,
  autoSync,
  onSync,
  identityReady = true,
  onToggleAuto,
  onDisconnect,
  onClose,
  lastSyncedAt = null,
  saved,
  restoreJson,
  flash,
  iCloudStatus,
  onICloudSaved,
}) => {
  const [disconnectPromptOpen, setDisconnectPromptOpen] = useState(false);
  if (!open) return null;
  if (plat === "ios") {
    return (
      <ICloudBackup
        saved={saved}
        status={iCloudStatus}
        onBackupSaved={onICloudSaved}
        restoreJson={restoreJson}
        flash={flash}
        onClose={onClose}
      />
    );
  }

  const presentation = deriveDriveStatusPresentation({
    busy,
    connected,
    error,
    lastSyncedAt,
  });
  const StatusIcon = presentation.state === "syncing"
    ? RefreshCw
    : presentation.state === "error"
      ? AlertTriangle
      : presentation.state === "synced"
        ? CheckCircle2
        : presentation.state === "connected"
          ? Cloud
          : CloudOff;
  const linkedAccount = typeof linked === "string"
    ? linked
    : linked && typeof linked === "object"
      ? linked.email || linked.account || linked.name || linked.displayName || ""
      : "";

  return (
    <div className="zs-sheet-backdrop absolute inset-0 z-30 flex items-end" style={{ background: "#000A" }}>
      <div
        className="zs-sheet-panel zs-drive-backup-sheet flex w-full max-h-[85%] flex-col overflow-hidden rounded-t-3xl"
        style={{ background: "var(--bg)", border: "1px solid var(--line)" }}
      >
        <div className="zs-drive-backup-header glass sticky top-0 z-10 flex shrink-0 items-center gap-2 px-4 py-2">
          <span className="zs-drive-header-icon" aria-hidden="true"><Cloud size={20} strokeWidth={1.75} /></span>
          <h3 className="min-w-0 flex-1 font-semibold">Google Drive</h3>
          <Badge
            tone={connected ? "success" : "neutral"}
            className={`zs-drive-connection-badge${connected ? " is-connected" : ""}`}
            title={linkedAccount || undefined}
            style={{
              background: connected ? "color-mix(in srgb, var(--em) 14%, var(--card))" : "var(--line)",
              borderColor: connected ? "color-mix(in srgb, var(--em) 30%, var(--line))" : "var(--line)",
              fontSize: connected ? undefined : "13px",
              padding: connected ? undefined : "6px 12px",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            {connected ? `Connected${linkedAccount ? ` · ${linkedAccount}` : ""}` : "Not connected"}
          </Badge>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>

        <div
          className="zs-drive-backup-content no-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3"
          style={{
            maxHeight: "calc(100dvh - env(safe-area-inset-top, 0px) - 24px)",
            paddingBottom: "calc(16px + env(safe-area-inset-bottom))",
          }}
        >
          <Card className="zs-drive-status-card flex items-start gap-3" style={{ padding: 16, borderRadius: 16 }}>
            <span className="zs-drive-status-icon" style={{ color: presentation.color }}>
              <StatusIcon
                aria-hidden="true"
                size={24}
                strokeWidth={1.75}
                className={presentation.state === "syncing" ? "animate-spin motion-reduce:animate-none" : ""}
              />
            </span>
            <div className="zs-drive-status-copy min-w-0 flex-1">
              <p className="zs-drive-status-title" style={{ color: presentation.color }}>{presentation.label}</p>
              <p className="zs-drive-status-message">{presentation.message}</p>
              {error && (
                <details className="zs-drive-error-details">
                  <summary>Details</summary>
                  <p>{error}</p>
                </details>
              )}
            </div>
          </Card>

          <Button
            variant="primary"
            className="zs-drive-primary-action w-full"
            style={{ "--zs-button-height": "48px" }}
            disabled={busy || !identityReady}
            onClick={onSync}
          >
            <span className="inline-flex items-center gap-2">
              <StatusIcon aria-hidden="true" size={20} className={busy ? "animate-spin motion-reduce:animate-none" : ""} />
              {busy
                ? "Syncing…"
                : !identityReady
                  ? "Loading Google sign-in…"
                  : connected
                    ? "Sync now"
                    : "Connect Google Drive"}
            </span>
          </Button>

          {connected && (
            <ListRow
              className="zs-drive-settings-row"
              leading={<span className="zs-drive-leading-icon"><RefreshCw aria-hidden="true" size={18} /></span>}
              title="Auto-sync while app is open"
              subtitle="Checks for changes every 24 hours when ZenSchedule is active"
              right={<Toggle checked={autoSync} onChange={onToggleAuto} label={<span className="sr-only">Auto-sync</span>} />}
            />
          )}

          <p className="zs-drive-footer-copy">{DESCRIPTION}</p>
          <p className="zs-drive-legal-copy">Drive backups are not encrypted. Protect access to your Google account.</p>
          {!connected && (
            <p className="zs-drive-legal-copy">
              By connecting you agree to the{" "}
              <a href="/terms.html" rel="noopener" style={{ color: "inherit", textDecoration: "underline" }}>Terms</a>
              {" and "}
              <a href="/privacy.html" rel="noopener" style={{ color: "inherit", textDecoration: "underline" }}>Privacy Policy</a>
            </p>
          )}
          {connected && (
            <Button
              variant="secondary"
              className="zs-drive-danger-outline zs-drive-disconnect w-full"
              disabled={busy}
              onClick={() => setDisconnectPromptOpen(true)}
            >
              <span className="inline-flex items-center justify-center gap-2">
                <LogOut aria-hidden="true" size={18} strokeWidth={1.75} />
                Disconnect Google account
              </span>
            </Button>
          )}
        </div>
      </div>

      {disconnectPromptOpen && (
        <Sheet
          title="Disconnect Google Drive?"
          onClose={() => setDisconnectPromptOpen(false)}
          footer={(
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" disabled={busy} onClick={() => setDisconnectPromptOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                disabled={busy}
                onClick={async () => {
                  await onDisconnect();
                  setDisconnectPromptOpen(false);
                }}
              >
                Disconnect
              </Button>
            </div>
          )}
        >
          <p style={{ color: "var(--t1)", fontSize: "var(--fs-sm)" }}>
            Disconnect Google Drive? Your local data stays on this device. Drive backup data is not deleted. Auto-sync will stop.
          </p>
        </Sheet>
      )}

    </div>
  );
};
