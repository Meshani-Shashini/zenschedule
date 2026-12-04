import { decryptBackup, encryptBackup, isEncryptedBackup } from "./backupCrypto";
import { decideSync } from "./driveSync";

const updatedAt = (backup) => Number(backup?.updatedAt ?? backup?.savedAt ?? 0) || 0;
const hasEncryptionMarker = (backup) => !!backup?.enc || isEncryptedBackup(backup);

export const prepareDriveBackupSync = async ({
  localBackup,
  remoteBackup = null,
  driveEncrypt = false,
  passphrase = null,
  confirmedModeChange = null,
  timestampAction,
}) => {
  const remoteEncrypted = hasEncryptionMarker(remoteBackup);
  const isRemoteNewer = remoteBackup && updatedAt(remoteBackup) > updatedAt(localBackup);
  const syncAction = timestampAction || decideSync({
    localUpdatedAt: updatedAt(localBackup),
    remoteUpdatedAt: updatedAt(remoteBackup),
    remoteExists: !!remoteBackup,
    remoteEncrypted,
  }).action;

  if (syncAction === "restore" && remoteBackup) {
    return { action: "restore", backup: remoteBackup };
  }

  if (syncAction === "ask" && isRemoteNewer && remoteEncrypted) {
    if (!passphrase) return { action: "request-passphrase", purpose: "restore" };
    try {
      return { action: "restore", backup: await decryptBackup(remoteBackup, passphrase) };
    } catch (error) {
      if (error?.code === "BAD_PASSPHRASE") {
        return {
          action: "request-passphrase",
          purpose: "restore",
          error: "That passphrase is incorrect. Try again.",
        };
      }
      return { action: "error", error: "The encrypted Drive backup could not be opened." };
    }
  }

  if (remoteBackup && remoteEncrypted !== driveEncrypt) {
    const confirmation = `${remoteEncrypted ? "encrypted" : "plain"}-to-${driveEncrypt ? "encrypted" : "plain"}`;
    if (confirmedModeChange !== confirmation) {
      const currentType = remoteEncrypted ? "encrypted" : "unencrypted";
      const replacementType = driveEncrypt ? "encrypted" : "unencrypted";
      return {
        action: "confirm-mode-change",
        confirmation,
        message: `This will replace the current ${currentType} Google Drive backup with an ${replacementType} backup. Continue?`,
      };
    }
  }

  if (driveEncrypt && !passphrase) {
    return { action: "request-passphrase", purpose: "encrypt" };
  }

  if (!driveEncrypt) return { action: "upload", backup: localBackup };

  try {
    const timestamp = updatedAt(localBackup) || Date.now();
    return {
      action: "upload",
      backup: await encryptBackup({ ...localBackup, updatedAt: timestamp }, passphrase),
    };
  } catch {
    return { action: "error", error: "The backup could not be encrypted." };
  }
};
