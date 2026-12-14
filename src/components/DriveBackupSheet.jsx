import { useState } from "react";
import { CloudOff, Lock, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { AlertTriangle, Check, Cloud, Eye, EyeOff, Info, X } from "./icons";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { IconButton } from "./IconButton";
import { ListRow } from "./ListRow";
import { Sheet } from "./Sheet";
import { Toggle } from "./Toggle";
import { deriveDriveSyncStatus } from "../lib/driveSyncStatus";

const DESCRIPTION = "Sign in with your Google account to keep a private backup of your schedule. It is stored in a hidden app folder in your Google Drive and is used only by ZenSchedule.";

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
  onDownloadForceResyncBackup = async () => false,
  onForceFullResyncFromDrive = () => {},
}) => {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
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

  if (!open) return null;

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
      ? linked.email || linked.account || ""
      : "";
  const statusIcon = error ? AlertTriangle : connected ? Cloud : CloudOff;
  const statusTitle = error ? "Sync failed" : connected ? "Connected" : "Not connected";
  const statusSubtitle = error || (connected ? status : "Back up your schedule privately");
  const statusColor = error ? "var(--red)" : connected ? "var(--em)" : "var(--t2)";
  const StatusIcon = statusIcon;
  const showDescription = connected && detailsOpen;
  const ActionIcon = connected ? RefreshCw : Cloud;
  const syncDetails = deriveDriveSyncStatus({ lastSyncedAt, lastResult });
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
        className="zs-sheet-panel flex w-full max-h-[85%] flex-col overflow-hidden rounded-t-3xl"
        style={{ background: "var(--bg)", border: "1px solid var(--line)" }}
      >
        <div className="glass sticky top-0 z-10 flex shrink-0 items-center gap-2 px-4 py-2">
          <h3 className="min-w-0 flex-1 truncate font-semibold">Google Drive Backup</h3>
          <div className="flex shrink-0 items-center">
            {connected && (
              <IconButton
                icon={Info}
                label={detailsOpen ? "Hide backup details" : "Show backup details"}
                aria-expanded={detailsOpen}
                onClick={() => setDetailsOpen((value) => !value)}
              />
            )}
            <IconButton icon={X} label="Close" onClick={onClose} />
          </div>
        </div>

        <div
          className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3"
          style={{ paddingBottom: "calc(16px + env(safe-area-inset-bottom))" }}
        >
          <Card className="flex items-start gap-3" style={{ padding: 12, borderRadius: 16 }}>
            <StatusIcon aria-hidden="true" size={24} strokeWidth={1.75} style={{ color: statusColor }} />
            <div className="min-w-0 flex-1">
              <p style={{ color: "var(--t1)", fontSize: "var(--fs-md)", fontWeight: 600 }}>{statusTitle}</p>
              <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>{statusSubtitle}</p>
              {connected && linkedAccount && (
                <Badge style={{ padding: 0, border: 0, borderRadius: 0, background: "transparent", color: "var(--t3)", fontSize: "var(--fs-xs)", fontWeight: 400 }}>
                  {linkedAccount}
                </Badge>
              )}
            </div>
            {error && (
              <Button variant="ghost" size="sm" className="shrink-0" onClick={onSync}>
                Retry
              </Button>
            )}
          </Card>

          {!connected && (
            <>
              <Card className="flex items-start gap-3" style={{ padding: 12, borderRadius: 16 }}>
                <ShieldCheck aria-hidden="true" size={20} strokeWidth={1.75} style={{ color: "var(--em)" }} />
                <div className="min-w-0 flex-1">
                  <p style={{ color: "var(--t1)", fontSize: "var(--fs-md)", fontWeight: 600 }}>Private backup only</p>
                  <ul className="mt-2 space-y-2" style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
                    {[
                      "Uses a hidden app folder only ZenSchedule can see.",
                      "Cannot read or change your other Drive files.",
                      "Google may describe this as 'configuration data'. That is normal.",
                    ].map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <Check aria-hidden="true" size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" style={{ color: "var(--em)" }} />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>
              <p style={{ color: "var(--t3)", fontSize: "var(--fs-xs)" }}>
                By connecting you agree to the{" "}
                <a href="/terms.html" rel="noopener" style={{ color: "inherit", textDecoration: "underline" }}>Terms</a>
                {" and "}
                <a href="/privacy.html" rel="noopener" style={{ color: "inherit", textDecoration: "underline" }}>Privacy Policy</a>
              </p>
            </>
          )}

          <Button
            variant="primary"
            className="w-full"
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

          <Card className="space-y-1" style={{ padding: 12, borderRadius: 16 }}>
            <p style={{ color: "var(--t1)", fontSize: "var(--fs-xs)" }}>
              Last successful sync: {formatSyncTime(syncDetails.lastSuccessfulSyncAt)}
            </p>
            <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
              Last result: {syncDetails.lastResultMessage}
            </p>
            <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
              Pulled {syncDetails.pulled} · Pushed {syncDetails.pushed} · Rejected remote records {syncDetails.rejected}
            </p>
            <p style={{ color: "var(--t3)", fontSize: "var(--fs-xs)" }}>
              Receipt/scan images are not synced yet.
            </p>
          </Card>
          {syncDetails.showOfflineWarning && (
            <Card role="alert" className="flex items-start gap-2" style={{ padding: 12, borderRadius: 16, color: "var(--red)" }}>
              <AlertTriangle aria-hidden="true" size={18} />
              <p style={{ fontSize: "var(--fs-xs)" }}>
                This device has been offline for a long time; sync before editing.
              </p>
            </Card>
          )}
          <Button
            variant="ghost"
            className="w-full"
            disabled={busy}
            onClick={() => {
              setForceBackupReady(false);
              setForceBackupError("");
              setForceResyncPrompt(true);
            }}
          >
            Force full resync from Drive
          </Button>

          {connected && (
            <ListRow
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
            icon={Lock}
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
          {driveEncrypt && (
            <p style={{ color: "var(--t3)", fontSize: "var(--fs-xs)" }}>
              Encrypted with your passphrase. Required to restore on a new device.
            </p>
          )}

          {showDescription && (
            <div>
              <p
                id="drive-backup-description"
                style={{
                  color: "var(--t2)",
                  fontSize: "var(--fs-xs)",
                  display: detailsExpanded ? "block" : "-webkit-box",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: detailsExpanded ? "unset" : 2,
                  overflow: detailsExpanded ? "visible" : "hidden",
                }}
              >
                {DESCRIPTION}
              </p>
              <Button
                variant="ghost"
                size="sm"
                aria-controls="drive-backup-description"
                aria-expanded={detailsExpanded}
                onClick={() => setDetailsExpanded((value) => !value)}
              >
                <span style={{ color: "var(--t2)" }}>{detailsExpanded ? "Less" : "More"}</span>
              </Button>
            </div>
          )}

          {linked && (
            <div className="mt-auto pt-3">
              <Button variant="ghost" className="w-full" onClick={onDisconnect}>
                <span className="inline-flex items-center justify-center gap-2" style={{ color: "var(--red)" }}>
                  <LogOut aria-hidden="true" size={20} strokeWidth={1.75} />
                  Disconnect
                </span>
              </Button>
            </div>
          )}
        </div>
      </div>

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
