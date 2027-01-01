import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { Cloud, X } from "./icons";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { IconButton } from "./IconButton";
import { collectBackup, MAX_BACKUP_SIZE_BYTES } from "../lib/backupData";

const downloadBackupFile = (file) => {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const shareBackupFile = async (
  file,
  { navigatorLike = globalThis.navigator, download = downloadBackupFile } = {},
) => {
  let canShareFiles = typeof navigatorLike?.share === "function";
  if (canShareFiles && typeof navigatorLike.canShare === "function") {
    try {
      canShareFiles = navigatorLike.canShare({ files: [file] });
    } catch {
      canShareFiles = false;
    }
  }
  if (!canShareFiles) {
    download(file);
    return "downloaded";
  }

  try {
    await navigatorLike.share({ files: [file] });
    return "shared";
  } catch (error) {
    if (error?.name === "AbortError") return "cancelled";
    download(file);
    return "downloaded";
  }
};

export const ICloudBackup = ({
  saved,
  status = "Local only",
  onBackupSaved = () => {},
  restoreJson,
  flash = () => {},
  onClose,
}) => {
  const restoreInput = useRef(null);
  const [preparing, setPreparing] = useState(false);

  const backUp = async () => {
    setPreparing(true);
    try {
      const backup = collectBackup(saved);
      const file = new File(
        [JSON.stringify(backup)],
        `zenschedule-backup-${new Date().toISOString().slice(0, 10)}.json`,
        { type: "application/json" },
      );
      if (file.size > MAX_BACKUP_SIZE_BYTES) {
        flash("This backup exceeds the 8 MB limit and was not shared.");
        return;
      }

      const result = await shareBackupFile(file);
      if (result === "shared") {
        onBackupSaved();
        flash("Backup shared. Choose Save to Files, then iCloud Drive.");
      } else if (result === "downloaded") {
        flash("File sharing is unavailable; the backup was downloaded instead.");
      }
    } catch (error) {
      flash("Backup could not be created: " + (error.message || "unknown error"));
    } finally {
      setPreparing(false);
    }
  };

  const restore = async (event) => {
    const restored = await restoreJson(event);
    if (restored) onBackupSaved();
  };

  const isSaved = status === "Saved to iCloud";

  return (
    <div className="zs-sheet-backdrop absolute inset-0 z-30 flex items-end" style={{ background: "#000A" }}>
      <div
        className="zs-sheet-panel zs-drive-backup-sheet flex w-full max-h-[85%] flex-col overflow-hidden rounded-t-3xl"
        style={{ background: "var(--bg)", border: "1px solid var(--line)" }}
      >
        <div className="zs-drive-backup-header glass sticky top-0 z-10 flex shrink-0 items-center gap-2 px-4 py-2">
          <span className="zs-drive-header-icon" aria-hidden="true"><Cloud size={20} strokeWidth={1.75} /></span>
          <h3 className="min-w-0 flex-1 font-semibold">iCloud</h3>
          <Badge
            tone={isSaved ? "success" : "neutral"}
            className={`zs-drive-connection-badge${isSaved ? " is-connected" : ""}`}
            style={{
              background: isSaved ? "color-mix(in srgb, var(--em) 14%, var(--card))" : "var(--line)",
              borderColor: isSaved ? "color-mix(in srgb, var(--em) 30%, var(--line))" : "var(--line)",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            {isSaved ? status : "Not backed up"}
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
            <span className="zs-drive-status-icon" style={{ color: isSaved ? "var(--em)" : "var(--blue)" }}>
              <Cloud aria-hidden="true" size={24} strokeWidth={1.75} />
            </span>
            <div className="zs-drive-status-copy min-w-0 flex-1">
              <p className="zs-drive-status-title" style={{ color: isSaved ? "var(--em)" : "var(--blue)" }}>
                {isSaved ? "Saved to iCloud" : "Ready"}
              </p>
              <p className="zs-drive-status-message">
                ZenSchedule stays local-first. Share a snapshot when you want to save a copy to your personal iCloud Drive.
              </p>
            </div>
          </Card>

          <Button
            variant="primary"
            className="zs-drive-primary-action w-full"
            style={{ "--zs-button-height": "48px" }}
            disabled={preparing}
            onClick={backUp}
          >
            <span className="inline-flex items-center gap-2">
              <Download aria-hidden="true" size={20} />
              {preparing ? "Preparing backup…" : "Back up to iCloud"}
            </span>
          </Button>

          <Button
            variant="secondary"
            className="w-full"
            disabled={preparing}
            onClick={() => restoreInput.current?.click()}
          >
            <span className="inline-flex items-center gap-2">
              <Upload aria-hidden="true" size={18} />
              Restore from iCloud
            </span>
          </Button>
          <input
            ref={restoreInput}
            type="file"
            accept=".json,application/json"
            hidden
            aria-label="Restore backup file from iCloud Drive"
            onChange={restore}
          />

          <p className="zs-drive-footer-copy">
            Backups are saved to a folder you choose in your personal iCloud Drive. Your data remains offline-first on this device.
          </p>
          <p className="zs-drive-legal-copy">This JSON backup is not encrypted. Keep it in a private location.</p>
        </div>
      </div>
    </div>
  );
};
