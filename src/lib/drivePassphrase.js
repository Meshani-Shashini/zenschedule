let passphraseInMemory = null;

export const getDriveBackupPassphrase = () => passphraseInMemory;

export const setDriveBackupPassphrase = (passphrase) => {
  passphraseInMemory = typeof passphrase === "string" && passphrase ? passphrase : null;
};

export const clearDriveBackupPassphrase = () => {
  passphraseInMemory = null;
};
