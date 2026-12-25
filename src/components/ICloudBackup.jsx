import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { collectBackup, MAX_BACKUP_SIZE_BYTES } from "../lib/backupData";
import { Button } from "./Button";
import { NoteBox } from "./SettingsDesignSystem";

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

export const ICloudBackup = ({ plat, saved, restoreJson, flash }) => {
  const restoreInput = useRef(null);
  const [backupFile, setBackupFile] = useState(null);
  const [preparing, setPreparing] = useState(false);

  if (plat !== "ios") return null;

  const prepareBackup = async () => {
    setPreparing(true);
    setBackupFile(null);
    try {
      const backup = await collectBackup(saved);
      const file = new File(
        [JSON.stringify(backup)],
        `zenschedule-backup-${new Date().toISOString().slice(0, 10)}.json`,
        { type: "application/json" },
      );
      if (file.size > MAX_BACKUP_SIZE_BYTES) {
        flash("This backup exceeds the 8 MB limit and was not saved.");
        return;
      }
      setBackupFile(file);
      flash("Backup is ready. Tap Save to choose where to store it.");
    } catch (error) {
      flash("Backup could not be created: " + (error.message || "unknown error"));
    } finally {
      setPreparing(false);
    }
  };

  const saveBackup = () => {
    if (!backupFile) return;
    shareBackupFile(backupFile)
      .then((result) => {
        if (result === "shared") {
          flash("Choose Save to Files, then iCloud Drive, in the share sheet.");
        } else if (result === "downloaded") {
          flash("File sharing is unavailable; the backup was downloaded instead.");
        }
      })
      .catch((error) => {
        flash("Backup could not be downloaded: " + (error.message || "unknown error"));
      });
  };

  return (
    <section className="flex flex-col gap-3 rounded-2xl p-4" style={{ background: "var(--card)", border: "1px solid var(--line)" }}>
      <h3 className="font-semibold" style={{ color: "var(--t1)", fontSize: "var(--fs-sm)" }}>
        iCloud Drive (manual backup)
      </h3>
      <NoteBox tone="warning">
        This manual backup is not encrypted and contains your health and finance data. Store the file somewhere private.
      </NoteBox>
      <p className="zs-settings-help">In the share sheet, choose Save to Files &gt; iCloud Drive.</p>
      <div className="flex flex-col gap-2">
        <Button
          variant="primary"
          className="w-full [&>.zs-button__surface]:w-full"
          icon={Download}
          disabled={preparing}
          onClick={backupFile ? saveBackup : prepareBackup}
        >
          {preparing ? "Preparing backup…" : backupFile ? "Save to Files" : "Back up to iCloud Drive"}
        </Button>
        <Button
          variant="secondary"
          className="w-full [&>.zs-button__surface]:w-full"
          icon={Upload}
          onClick={() => restoreInput.current?.click()}
        >
          Restore from iCloud Drive
        </Button>
        <input
          ref={restoreInput}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Restore backup file"
          onChange={restoreJson}
        />
      </div>
    </section>
  );
};
