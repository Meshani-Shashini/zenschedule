import { useState } from "react";
import { CloudOff, Lock, LogOut, RefreshCw } from "lucide-react";
import { AlertTriangle, CheckCircle2, Cloud, X } from "./icons";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { IconButton } from "./IconButton";
import { ListRow } from "./ListRow";
import { Sheet } from "./Sheet";
import { Toggle } from "./Toggle";

const DESCRIPTION = "An encrypted SQLite snapshot is stored in the hidden ZenSchedule folder in Google Drive. Only this app can access that folder.";

const friendlySyncError = (error) => {
  const message = typeof error === "string" ? error : error?.message || "";
  if (/recovery secret|snapshot key|decrypt/i.test(message)) {
    return "The recovery secret could not unlock this backup. Check it and try again.";
  }
  if (/network|offline|fetch|internet|connection|timed?\s*out/i.test(message)) {
    return "Check your internet connection and try syncing again.";
  }
  if (/google|sign.?in|token|oauth|client id/i.test(message)) {
    return "Google sign-in needs attention. Connect your account and try again.";
  }
  if (/vault|locked|hydrating/i.test(message)) return "Unlock ZenSchedule before syncing your backup.";
  return "The encrypted backup could not be synced. Try again.";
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
      message: "Creating and uploading an encrypted database snapshot.",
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
      message: "Your encrypted Drive snapshot is up to date.",
    };
  }
  if (connected) {
    return {
      state: "connected",
      label: "Connected",
      color: "var(--em)",
      message: "Your Google account is ready for its first encrypted snapshot.",
    };
  }
  return {
    state: "disconnected",
    label: "Not connected",
    color: "var(--t2)",
    message: "Connect Google Drive to create an encrypted snapshot.",
  };
};

export const DriveBackupSheet = ({
  open,
  connected,
  busy,
  error,
  linked,
  autoSync,
  onSync,
  onToggleAuto,
  onDisconnect,
  onClose,
  passphrasePrompt = false,
  passphraseMode = "unlock",
  passphraseError = "",
  onPassphraseSubmit = () => {},
  onCancelPassphrase = () => {},
  lastSyncedAt = null,
}) => {
  const [secretValue, setSecretValue] = useState("");
  const [confirmValue, setConfirmValue] = useState("");
  const [disconnectPromptOpen, setDisconnectPromptOpen] = useState(false);
  if (!open) return null;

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
  const createSecret = passphraseMode === "create";
  const secretValid = secretValue.length >= 8 && (!createSecret || secretValue === confirmValue);
  const closeSecretPrompt = () => {
    setSecretValue("");
    setConfirmValue("");
    onCancelPassphrase();
  };
  const submitSecret = () => {
    if (!secretValid || busy) return;
    const secret = secretValue;
    setSecretValue("");
    setConfirmValue("");
    onPassphraseSubmit(secret);
  };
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
          <h3 className="min-w-0 flex-1 truncate font-semibold">Google Drive backup</h3>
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
            disabled={busy}
            onClick={onSync}
          >
            <span className="inline-flex items-center gap-2">
              <StatusIcon aria-hidden="true" size={20} className={busy ? "animate-spin motion-reduce:animate-none" : ""} />
              {busy ? "Syncing…" : connected ? "Sync now" : "Connect Google Drive"}
            </span>
          </Button>

          <Card className="flex items-start gap-3" style={{ padding: 14 }}>
            <Lock aria-hidden="true" size={20} style={{ color: "var(--em)", flexShrink: 0 }} />
            <div>
              <p style={{ color: "var(--t1)", fontWeight: 600 }}>Always encrypted</p>
              <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
                AES-256-GCM encryption protects each database snapshot. Your recovery secret is needed to unlock it on a new device.
              </p>
            </div>
          </Card>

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

      {passphrasePrompt && (
        <Sheet
          title={createSecret ? "Create a recovery secret" : "Enter your recovery secret"}
          onClose={closeSecretPrompt}
          footer={(
            <Button variant="primary" className="w-full" disabled={!secretValid || busy} onClick={submitSecret}>
              {busy ? "Checking…" : createSecret ? "Create encrypted backup" : "Unlock backup"}
            </Button>
          )}
        >
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
            {createSecret
              ? "Use at least 8 characters, confirm it, and keep it somewhere safe. ZenSchedule cannot recover a forgotten secret."
              : "Enter the recovery secret used when this encrypted Drive backup was created."}
          </p>
          <label htmlFor="drive-recovery-secret" className="mb-1 block text-xs" style={{ color: "var(--t2)" }}>
            Recovery secret
          </label>
          <input
            id="drive-recovery-secret"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={secretValue}
            onChange={(event) => setSecretValue(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter" && secretValid) submitSecret(); }}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
            style={{ background: "var(--deep)", color: "var(--t1)" }}
          />
          {createSecret && (
            <>
              <label htmlFor="drive-recovery-secret-confirm" className="mb-1 mt-3 block text-xs" style={{ color: "var(--t2)" }}>
                Confirm recovery secret
              </label>
              <input
                id="drive-recovery-secret-confirm"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmValue}
                onChange={(event) => setConfirmValue(event.target.value)}
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
                style={{ background: "var(--deep)", color: "var(--t1)" }}
              />
              {confirmValue && confirmValue !== secretValue && (
                <p role="alert" style={{ color: "var(--red)", fontSize: "var(--fs-xs)" }}>Recovery secrets do not match.</p>
              )}
            </>
          )}
          {passphraseError && <p role="alert" style={{ color: "var(--red)", fontSize: "var(--fs-xs)" }}>{passphraseError}</p>}
        </Sheet>
      )}
    </div>
  );
};
