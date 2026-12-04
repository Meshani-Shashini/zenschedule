const timestamp = (value) => Number(value) || 0;

export const decideSync = ({
  localUpdatedAt,
  remoteUpdatedAt,
  remoteExists,
  remoteEncrypted,
}) => {
  // The current sync always uploads when no remote file exists, even for an empty local snapshot.
  if (!remoteExists) return { action: "upload" };

  // Route encrypted files through the existing passphrase and overwrite-confirmation flow.
  if (remoteEncrypted) return { action: "ask" };

  // A strictly newer plain remote backup wins.
  if (timestamp(remoteUpdatedAt) > timestamp(localUpdatedAt)) return { action: "restore" };

  // Equal, missing, or invalid timestamps follow the existing local-upload path.
  return { action: "upload" };
};
