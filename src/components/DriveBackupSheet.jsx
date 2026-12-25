import { useState } from "react";
import { CloudOff, Download, Lock, LogOut, RefreshCw, Settings } from "lucide-react";
import { AlertTriangle, CheckCircle2, Cloud, Eye, EyeOff, Info, X } from "./icons";
import { Accordion } from "./Accordion";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { IconButton } from "./IconButton";
import { ListRow } from "./ListRow";
import { Sheet } from "./Sheet";
import { Toggle } from "./Toggle";
import { ICloudBackup } from "./ICloudBackup";
import { deriveDriveSyncStatus } from "../lib/driveSyncStatus";

const DESCRIPTION = "Sign in with your Google account to keep a private backup of your schedule. It is stored in a hidden app folder in your Google Drive and is used only by ZenSchedule.";

const friendlySyncError = (error) => {
  const message = typeof error === "string" ? error : error?.message || "";
  if (message === "Google session expired. Tap Connect to sign in again") return message;
  if (/revok/i.test(message)) return "Your account was disconnected, but Google did not confirm token revocation.";
  if (/passphrase|decrypt|encrypt/i.test(message)) return "The backup could not be unlocked. Check your passphrase and try again.";
  if (/vault|locked|hydrating/i.test(message)) return "Unlock ZenSchedule before syncing your backup.";
  if (/network|offline|fetch|internet|connection|timed?\s*out/i.test(message)) {
    return "Check your internet connection and try syncing again.";
  }
  if (/google identity|sign.?in|token|popup|client id|oauth/i.test(message)) {
    return "Google sign-in needs attention. Reconnect your account and try again.";
  }
  if (/storage|quota|safety backup|local backup/i.test(message)) {
    return "ZenSchedule could not access or save a local safety copy.";
  }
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
  status = "",
} = {}) => {
  if (busy) {
    return {
      state: "syncing",
      label: "Syncing…",
      color: "var(--blue)",
      message: "Your Google Drive backup is being updated.",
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
      label: `Synced • ${relativeSyncTime(lastSyncedAt, now)}`,
      color: "var(--em)",
      message: "Your Drive backup is up to date.",
    };
  }

  if (connected) {
    return {
      state: "connected",
      label: "Connected",
      color: "var(--em)",
      message: "Your Google account is ready for its first sync.",
    };
  }

  return {
    state: "disconnected",
    label: "Not connected",
    color: "var(--t2)",
    message: typeof status === "string" && status.startsWith("Linked to Google Drive")
      ? "Sign in again to reconnect your Google account."
      : "Connect Google Drive to create a private backup.",
  };
};

export const DriveBackupSheet = ({
  open,
  connected,
  status,
  busy,
  error,
  linked,
  autoSync,
  onSync,
  onToggleAuto,
  onDisconnect,
  onClose,
  driveEncrypt = false,
  onToggleEncrypt = () => {},
  onSetPassphrase = () => {},
  onClearPassphrase = () => {},
  passphrasePrompt = false,
  passphraseError = "",
  onPassphraseSubmit = () => {},
  onCancelPassphrase = () => {},
  modeChangePrompt = null,
  onConfirmModeChange = () => {},
  onCancelModeChange = () => {},
  safetyPrompt = null,
  onDownloadPreSyncBackup = () => {},
  onContinueAfterSafetyBackup = () => {},
  onCancelSafetyBackup = () => {},
  recoveryPrompt = false,
  onRestoreFromDrive = () => {},
  onReinitializeDrive = () => {},
  lastSyncedAt = null,
  lastResult = null,
  plat,
  saved,
  restoreJson,
  flash,
  onDownloadForceResyncBackup = async () => false,
  onForceFullResyncFromDrive = () => {},
}) => {
  const [encryptSetupOpen, setEncryptSetupOpen] = useState(false);
  const [newPassphrase, setNewPassphrase] = useState("");
  const [confirmPassphrase, setConfirmPassphrase] = useState("");
  const [passphraseVisible, setPassphraseVisible] = useState(false);
  const [understandsRecovery, setUnderstandsRecovery] = useState(false);
  const [promptValue, setPromptValue] = useState("");
  const [promptVisible, setPromptVisible] = useState(false);
  const [forceResyncPrompt, setForceResyncPrompt] = useState(false);
  const [forceBackupReady, setForceBackupReady] = useState(false);
  const [forceBackupBusy, setForceBackupBusy] = useState(false);
  const [forceBackupError, setForceBackupError] = useState("");
  const [disconnectPromptOpen, setDisconnectPromptOpen] = useState(false);

  if (!open) return null;
  if (plat === "ios") {
    return (
      <div className="zs-sheet-backdrop absolute inset-0 z-30 flex items-end" style={{ background: "#000A" }}>
        <div
          className="zs-sheet-panel zs-drive-backup-sheet flex w-full max-h-[85%] flex-col overflow-hidden rounded-t-3xl"
          style={{ background: "var(--bg)", border: "1px solid var(--line)" }}
        >
          <div className="zs-drive-backup-header glass sticky top-0 z-10 flex shrink-0 items-center gap-2 px-4 py-2">
            <span className="zs-drive-header-icon" aria-hidden="true">
              <Cloud size={20} strokeWidth={1.75} />
            </span>
            <h3 className="min-w-0 flex-1 truncate font-semibold">iCloud Drive backup</h3>
            <div className="flex shrink-0 items-center">
              <IconButton icon={X} label="Close" onClick={onClose} />
            </div>
          </div>
          <div
            className="zs-drive-backup-content flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3"
            style={{
              maxHeight: "calc(100dvh - env(safe-area-inset-top, 0px) - 24px)",
              paddingBottom: "calc(16px + env(safe-area-inset-bottom))",
            }}
          >
            <ICloudBackup plat={plat} saved={saved} restoreJson={restoreJson} flash={flash} />
          </div>
        </div>
      </div>
    );
  }

  const passphraseValid = newPassphrase.length >= 8
    && newPassphrase === confirmPassphrase
    && understandsRecovery;
  const strength = newPassphrase.length < 8
    ? "Use at least 8 characters."
    : newPassphrase.length < 12
      ? "Strength: fair — a longer passphrase is safer."
      : newPassphrase.length < 16
        ? "Strength: good."
        : "Strength: strong.";
  const closeEncryptSetup = () => {
    setEncryptSetupOpen(false);
    setNewPassphrase("");
    setConfirmPassphrase("");
    setPassphraseVisible(false);
    setUnderstandsRecovery(false);
  };
  const submitEncryptSetup = () => {
    if (!passphraseValid) return;
    onSetPassphrase(newPassphrase);
    onToggleEncrypt(true);
    closeEncryptSetup();
  };
  const submitPassphrase = () => {
    if (!promptValue || busy) return;
    const passphrase = promptValue;
    setPromptValue("");
    onPassphraseSubmit(passphrase);
  };
  const closePassphrasePrompt = () => {
    setPromptValue("");
    setPromptVisible(false);
    onCancelPassphrase();
  };
  const handleToggleEncrypt = (enabled) => {
    if (enabled) {
      setEncryptSetupOpen(true);
      return;
    }
    onToggleEncrypt(false);
    onClearPassphrase();
  };

  const linkedAccount = typeof linked === "string"
    ? linked
    : linked && typeof linked === "object"
      ? linked.email || linked.account || linked.name || linked.displayName || ""
      : "";
  const syncDetails = deriveDriveSyncStatus({ lastSyncedAt, lastResult });
  const rawSyncError = error || (lastResult?.status === "error" ? lastResult.message : "");
  const statusPresentation = deriveDriveStatusPresentation({
    busy,
    connected,
    error: rawSyncError,
    lastSyncedAt: syncDetails.lastSuccessfulSyncAt,
    status,
  });
  const StatusIcon = statusPresentation.state === "syncing"
    ? RefreshCw
    : statusPresentation.state === "error"
      ? AlertTriangle
      : statusPresentation.state === "synced"
        ? CheckCircle2
        : statusPresentation.state === "connected"
          ? Cloud
          : CloudOff;
  const ActionIcon = busy ? RefreshCw : connected ? RefreshCw : Cloud;
  const formatSyncTime = (timestamp) => timestamp == null
    ? "Never"
    : new Date(timestamp).toLocaleString();
  const downloadForceBackup = async () => {
    setForceBackupBusy(true);
    setForceBackupError("");
    try {
      if (await onDownloadForceResyncBackup() !== true) {
        throw new Error("The backup download could not be started.");
      }
      setForceBackupReady(true);
    } catch (downloadError) {
      setForceBackupError(downloadError.message || "The backup download could not be started.");
    } finally {
      setForceBackupBusy(false);
    }
  };
  const closeForceResyncPrompt = () => {
    setForceResyncPrompt(false);
    setForceBackupReady(false);
    setForceBackupError("");
  };

  return (
    <div className="zs-sheet-backdrop absolute inset-0 z-30 flex items-end" style={{ background: "#000A" }}>
      <div
        className="zs-sheet-panel zs-drive-backup-sheet flex w-full max-h-[85%] flex-col overflow-hidden rounded-t-3xl"
        style={{ background: "var(--bg)", border: "1px solid var(--line)" }}
      >
        <div className="zs-drive-backup-header glass sticky top-0 z-10 flex shrink-0 items-center gap-2 px-4 py-2">
          <span className="zs-drive-header-icon" aria-hidden="true">
            <Cloud size={20} strokeWidth={1.75} />
          </span>
          <h3 className="min-w-0 flex-1 truncate font-semibold">Google Drive backup</h3>
          <Badge
            tone={connected ? "success" : "neutral"}
            className={`zs-drive-connection-badge${connected ? " is-connected" : ""}`}
            title={linkedAccount || undefined}
            style={{
              background: connected
                ? "color-mix(in srgb, var(--em) 14%, var(--card))"
                : "var(--line)",
              borderColor: connected
                ? "color-mix(in srgb, var(--em) 30%, var(--line))"
                : "var(--line)",
              fontSize: connected ? undefined : "13px",
              padding: connected ? undefined : "6px 12px",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            <span className="truncate">
              {connected ? `Connected${linkedAccount ? ` · ${linkedAccount}` : ""}` : "Not connected"}
            </span>
          </Badge>
          <div className="flex shrink-0 items-center">
            <IconButton icon={X} label="Close" onClick={onClose} />
          </div>
        </div>

        <div
          className="zs-drive-backup-content no-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3"
          style={{
            maxHeight: "calc(100dvh - env(safe-area-inset-top, 0px) - 24px)",
            paddingBottom: "calc(16px + env(safe-area-inset-bottom))",
          }}
        >
          <Card className="zs-drive-status-card flex items-start gap-3" style={{ padding: 16, borderRadius: 16 }}>
            <span className="zs-drive-status-icon" style={{ color: statusPresentation.color }}>
              <StatusIcon
                aria-hidden="true"
                size={24}
                strokeWidth={1.75}
                className={statusPresentation.state === "syncing" ? "animate-spin motion-reduce:animate-none" : ""}
              />
            </span>
            <div key={statusPresentation.state} className="zs-drive-status-copy min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-2">
                <p className="zs-drive-status-title flex-1" style={{ color: statusPresentation.color }}>
                  {statusPresentation.label}
                </p>
                {statusPresentation.state === "error" && (
                  <Button variant="ghost" size="sm" className="zs-drive-retry shrink-0" onClick={onSync}>
                    Retry
                  </Button>
                )}
              </div>
              <p className="zs-drive-status-message">{statusPresentation.message}</p>
              {rawSyncError && (
                <details className="zs-drive-error-details">
                  <summary>Details</summary>
                  <p>{rawSyncError}</p>
                </details>
              )}
            </div>
          </Card>

          {syncDetails.showOfflineWarning && (
            <div className="zs-drive-offline-warning" role="alert">
              <AlertTriangle aria-hidden="true" size={18} />
              <span>This device has been offline for over 60 days. Sync before editing.</span>
            </div>
          )}

          <Button
            variant="primary"
            className="zs-drive-primary-action w-full"
            style={{ "--zs-button-height": "48px" }}
            disabled={busy}
            onClick={onSync}
          >
            <span className="inline-flex items-center gap-2">
              <ActionIcon
                aria-hidden="true"
                size={20}
                strokeWidth={1.75}
                className={busy ? "animate-spin motion-reduce:animate-none" : ""}
              />
              {busy ? "Syncing…" : connected ? "Sync now" : "Connect Google Drive"}
            </span>
          </Button>

          <div className="zs-drive-sync-stats" aria-label="Last sync statistics">
            {[
              ["Pulled", syncDetails.pulled],
              ["Pushed", syncDetails.pushed],
              ["Rejected", syncDetails.rejected],
            ].map(([label, count]) => (
              <div className="zs-drive-stat" key={label}>
                <span className="zs-drive-stat__value">{count}</span>
                <span className="zs-drive-stat__label">{label}</span>
              </div>
            ))}
          </div>
          <div className="zs-drive-sync-meta">
            <p>Last successful sync: {formatSyncTime(syncDetails.lastSuccessfulSyncAt)}</p>
            <div className="zs-drive-image-note">
              <Info aria-hidden="true" size={15} />
              <span>Receipt/scan images are not synced yet.</span>
            </div>
          </div>

          <div className="zs-drive-settings-group shrink-0">
            {connected && (
              <ListRow
                className="zs-drive-settings-row"
                leading={<span className="zs-drive-leading-icon"><RefreshCw aria-hidden="true" size={18} /></span>}
                title="Auto-sync"
                subtitle="Back up changes automatically"
                right={
                  <Toggle
                    checked={autoSync}
                    onChange={onToggleAuto}
                    label={<span className="sr-only">Auto-sync</span>}
                  />
                }
              />
            )}
            <ListRow
              className="zs-drive-settings-row"
              leading={<span className="zs-drive-leading-icon"><Lock aria-hidden="true" size={18} /></span>}
              title="Encrypt backup"
              subtitle="Protect your Drive backup with a passphrase"
              right={
                <Toggle
                  checked={driveEncrypt}
                  onChange={handleToggleEncrypt}
                  label={<span className="sr-only">Encrypt backup</span>}
                />
              }
            />
          </div>
          {driveEncrypt && (
            <p style={{ color: "var(--t3)", fontSize: "var(--fs-xs)" }}>
              Encrypted with your passphrase. Required to restore on a new device.
            </p>
          )}

          <Accordion title="Advanced" icon={Settings}>
            <div className="zs-drive-advanced-content">
              <div className="zs-drive-advanced-block">
                <p className="zs-drive-advanced-title">Force full resync from Drive</p>
                <p className="zs-drive-advanced-copy">
                  Replace this device's synced data with the current Drive backup after downloading a safety copy.
                </p>
                <Button
                  variant="secondary"
                  className="zs-drive-danger-outline w-full"
                  disabled={!connected || busy}
                  onClick={() => {
                    setForceBackupReady(false);
                    setForceBackupError("");
                    setForceResyncPrompt(true);
                  }}
                >
                  Force full resync from Drive
                </Button>
              </div>
              <div className="zs-drive-advanced-block">
                <p className="zs-drive-advanced-title">Safety copy</p>
                <p className="zs-drive-advanced-copy">
                  A local safety copy is kept before potentially destructive sync changes.
                </p>
                <Button variant="ghost" size="sm" onClick={onDownloadPreSyncBackup}>
                  <span className="inline-flex items-center gap-2">
                    <Download aria-hidden="true" size={16} />
                    Download safety copy
                  </span>
                </Button>
              </div>
              <div className="zs-drive-advanced-block">
                <p className="zs-drive-advanced-title">Recovery options</p>
                <p className="zs-drive-advanced-copy">
                  If versions conflict, you can restore from Drive or replace Drive with this device when prompted.
                </p>
              </div>
            </div>
          </Accordion>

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
              <Button
                variant="secondary"
                className="flex-1"
                disabled={busy}
                onClick={() => setDisconnectPromptOpen(false)}
              >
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

      {encryptSetupOpen && (
        <Sheet
          title="Encrypt Drive backup"
          onClose={closeEncryptSetup}
          footer={(
            <Button variant="primary" className="w-full" disabled={!passphraseValid} onClick={submitEncryptSetup}>
              Enable encryption
            </Button>
          )}
        >
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
            Choose a passphrase you can remember. It stays in memory only and is lost when the app reloads.
          </p>
          <div className="relative">
            <label htmlFor="drive-encryption-passphrase" className="mb-1 block text-xs" style={{ color: "var(--t2)" }}>Passphrase</label>
            <input
              id="drive-encryption-passphrase"
              type={passphraseVisible ? "text" : "password"}
              autoComplete="new-password"
              minLength={8}
              value={newPassphrase}
              onChange={(event) => setNewPassphrase(event.target.value)}
              className="w-full rounded-xl px-3 py-2.5 pr-12 text-sm outline-none"
              style={{ background: "var(--deep)", color: "var(--t1)" }}
            />
            <IconButton
              icon={passphraseVisible ? EyeOff : Eye}
              label={passphraseVisible ? "Hide passphrase" : "Show passphrase"}
              onClick={() => setPassphraseVisible((visible) => !visible)}
              className="absolute right-1 top-5"
            />
          </div>
          <div>
            <label htmlFor="drive-encryption-confirm" className="mb-1 block text-xs" style={{ color: "var(--t2)" }}>Confirm passphrase</label>
            <input
              id="drive-encryption-confirm"
              type={passphraseVisible ? "text" : "password"}
              autoComplete="new-password"
              minLength={8}
              value={confirmPassphrase}
              onChange={(event) => setConfirmPassphrase(event.target.value)}
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
              style={{ background: "var(--deep)", color: "var(--t1)" }}
            />
          </div>
          <p aria-live="polite" style={{ color: "var(--t3)", fontSize: "var(--fs-xs)" }}>{strength}</p>
          {confirmPassphrase && newPassphrase !== confirmPassphrase && (
            <p role="alert" style={{ color: "var(--red)", fontSize: "var(--fs-xs)" }}>Passphrases do not match.</p>
          )}
          <ListRow
            title="I understand: if I forget this passphrase the backup cannot be recovered"
            right={
              <Toggle
                checked={understandsRecovery}
                onChange={setUnderstandsRecovery}
                label={<span className="sr-only">I understand the passphrase cannot be recovered</span>}
              />
            }
          />
        </Sheet>
      )}

      {passphrasePrompt && (
        <Sheet
          title="Enter backup passphrase"
          onClose={closePassphrasePrompt}
          footer={(
            <Button variant="primary" className="w-full" disabled={!promptValue || busy} onClick={submitPassphrase}>
              {busy ? "Checking…" : "Continue"}
            </Button>
          )}
        >
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
            Enter the passphrase used to encrypt this Google Drive backup.
          </p>
          <div className="relative">
            <input
              type={promptVisible ? "text" : "password"}
              autoComplete="new-password"
              aria-label="Drive backup passphrase"
              value={promptValue}
              onChange={(event) => setPromptValue(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") submitPassphrase(); }}
              className="w-full rounded-xl px-3 py-2.5 pr-12 text-sm outline-none"
              style={{ background: "var(--deep)", color: "var(--t1)" }}
            />
            <IconButton
              icon={promptVisible ? EyeOff : Eye}
              label={promptVisible ? "Hide passphrase" : "Show passphrase"}
              onClick={() => setPromptVisible((visible) => !visible)}
              className="absolute right-1 top-0"
            />
          </div>
          {passphraseError && <p role="alert" style={{ color: "var(--red)", fontSize: "var(--fs-xs)" }}>{passphraseError}</p>}
        </Sheet>
      )}

      {modeChangePrompt && (
        <Sheet
          title="Confirm backup encryption change"
          onClose={onCancelModeChange}
          footer={(
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={onCancelModeChange}>Cancel</Button>
              <Button variant="primary" className="flex-1" onClick={onConfirmModeChange}>Replace backup</Button>
            </div>
          )}
        >
          <p style={{ color: "var(--t1)", fontSize: "var(--fs-sm)" }}>{modeChangePrompt.message}</p>
        </Sheet>
      )}

      {safetyPrompt && (
        <Sheet
          title="Protect your data before syncing"
          onClose={onCancelSafetyBackup}
          footer={(
            <Button variant="primary" className="w-full" onClick={onContinueAfterSafetyBackup}>
              Continue to sync
            </Button>
          )}
        >
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-sm)" }}>
            A separate safety copy was uploaded to Google Drive, and an image-free copy was saved on this device.
            {safetyPrompt.imagesOmitted
              ? " The Drive copy exceeded 4 MB, so images were excluded."
              : ""}
          </p>
          <Button variant="secondary" className="w-full" onClick={onDownloadPreSyncBackup}>
            Download backup
          </Button>
          <Button variant="ghost" className="w-full" onClick={onCancelSafetyBackup}>
            Cancel sync
          </Button>
        </Sheet>
      )}

      {recoveryPrompt && (
        <Sheet
          title="Choose how to recover sync"
          onClose={onClose}
        >
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-sm)" }}>
            This device has not synced recently. Choose which copy to keep before syncing resumes.
          </p>
          <Button variant="primary" className="w-full" disabled={busy} onClick={onRestoreFromDrive}>
            Restore from Google Drive
          </Button>
          <Button variant="secondary" className="w-full" disabled={busy} onClick={onReinitializeDrive}>
            Replace Drive with this device
          </Button>
        </Sheet>
      )}

      {forceResyncPrompt && (
        <Sheet
          title="Force full resync from Drive?"
          onClose={closeForceResyncPrompt}
          footer={(
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" disabled={busy} onClick={closeForceResyncPrompt}>
                Cancel
              </Button>
              <Button
                variant="primary"
                className="flex-1"
                disabled={!forceBackupReady || forceBackupBusy || busy}
                onClick={() => {
                  closeForceResyncPrompt();
                  onForceFullResyncFromDrive();
                }}
              >
                Replace local data
              </Button>
            </div>
          )}
        >
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-sm)" }}>
            This replaces this device&apos;s synced record data with the merged records from Google Drive.
            Download a local safety backup first.
          </p>
          <Button
            variant="secondary"
            className="w-full"
            disabled={forceBackupBusy || busy}
            onClick={downloadForceBackup}
          >
            {forceBackupBusy ? "Preparing backup…" : forceBackupReady ? "Backup downloaded" : "Download local backup"}
          </Button>
          {forceBackupError && <p role="alert" style={{ color: "var(--red)", fontSize: "var(--fs-xs)" }}>{forceBackupError}</p>}
        </Sheet>
      )}
    </div>
  );
};
