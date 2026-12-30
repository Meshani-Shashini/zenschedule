# ZenSchedule System Functions

Last code inventory refresh: 2026-12-30.

Runtime application code is orchestrated by `src/App.jsx`; feature state lives in custom hooks, screen markup in `src/views/`, and reusable UI and sheets in `src/components/`. `index.html` is the Vite entry document. The PWA plugin in `vite.config.js` generates the manifest and service worker.

Function signatures below retain the source parameters and defaults. JSX event callbacks and anonymous callbacks passed to array, Promise, and React APIs are not separate named functions.

## `src/lib/*`

### `src/lib/time.js`

| Source signature | Purpose |
|---|---|
| `export const p2 = (value) =>` | Converts a value to a string padded to at least two characters. |
| `export const fmt = (minutes) =>` | Wraps minutes into a day and formats them as `HH:mm`. |
| `export const toMin = (value) =>` | Parses valid 24-hour `H:mm`/`HH:mm` text into minutes after midnight. |
| `export const say12 = (minutes) =>` | Formats minutes as a 12-hour clock string. |
| `export const maskDate = (value, format = "DMY") =>` | Inserts separators into numeric date input; supports `DMY` and year-first formats. |
| `export const parseTimeS = (value) =>` | Parses strict `HH:mm` input into minutes, or returns `null`. |

### `src/lib/dates.js`

| Source signature | Purpose |
|---|---|
| `export const isoOf = (date) =>` | Formats a local `Date` as `YYYY-MM-DD`. |
| `export const addDays = (iso, count) =>` | Adds calendar days to an ISO date. |
| `export const addMon = (date, count) =>` | Adds calendar months and clamps dates to the target month’s last day. |
| `export const parseDateS = (value, format = "DMY") =>` | Validates a slash-separated DMY or year-first date and returns ISO form or `null`. |
| `export const streakOf = (log, today) =>` | Counts the consecutive logged dates ending today, or yesterday if today is not logged. |

### `src/lib/repeat.js`

| Source signature | Purpose |
|---|---|
| `export const repeatDates = (startDate, cadence, count) =>` | Generates daily, weekly, or monthly repeat dates; monthly dates clamp to the target month’s last day. |

### `src/lib/parse.js`

| Source signature | Purpose |
|---|---|
| `export const nextId = (code, items = []) =>` | Returns the next three-digit ID using the largest numeric suffix across legacy and device-suffixed IDs, then appends the persisted four-character device suffix. |
| `export const parseDMMMY = (value) =>` | Validates and parses `DDMMMYY` or `DDMMMYYYY` into an ISO date. |
| `export const parse = (text, existing = []) =>` | Parses the app’s long comma-delimited quick command or short command format and assigns an ID. |
| `const priority = (value) =>` | Capitalizes a parsed priority label inside `parse`. |
| `export const parseNotifArgs = (body, today) =>` | Extracts a notification title, absolute/relative date, and 24-hour time. |

### `src/lib/validate.js`

| Source signature | Purpose |
|---|---|
| `export const validate = (category, data, context) =>` | Runs configured field checks and returns an object of validation errors. |
| `CHECKS.required: (value, options) =>` | Rejects an empty value. |
| `CHECKS.length: (value, options) =>` | Enforces configured minimum/maximum text length. |
| `CHECKS.pattern: (value, options) =>` | Tests a non-empty value against a configured regular expression. |
| `CHECKS.range: (value, options) =>` | Enforces an optional integer range. |
| `CHECKS.dateValid: (value, options) =>` | Rejects malformed or impossible ISO calendar dates; valid past dates are allowed. |
| `CHECKS.unique: (value, options) =>` | Rejects a duplicate title in the same category/date, excluding the current item. |

`CHECKS` and `RULES` are configuration objects, documented separately below. The `CHECKS` validator functions are listed here by their exact property name and parameters.

### `src/lib/reminders.js`

| Source signature | Purpose |
|---|---|
| `export const missedRemindersBetween = (events, after, through, seenKeys = new Set()) =>` | Returns unseen reminder events due after a saved active time and through the current time. |
| `export const scheduledTaskReminderCandidates = (tasks, done = {}, skipped = {}, off = {}, remDef = {}) =>` | Returns eligible scheduled tasks and their reminder lead times, excluding tombstoned, completed, skipped, or hidden tasks. |
| `export const scheduledMedicationReminderCandidates = (doses, freq = {}, taken = {}, weekday, date) =>` | Returns due medication doses while excluding tombstones and doses already taken on that date. |
| `export const scheduledNotificationCandidates = (notifications) =>` | Returns active scheduled notifications only. |
| `export const scheduledNotificationReminderEvents = (notifications, after, through) =>` | Builds browser/native reminder events from active notifications within the requested time window. |
| `export const supportsNotificationTriggers = (scope, registration) =>` | Detects the browser's TimestampTrigger and service-worker notification capabilities. |
| `export const showReminderNotification = async (registration, title, options, NotificationConstructor) =>` | Uses the service-worker notification API when available and falls back to the page Notifications API; throws when neither is available. |
| `export const syncNotificationTriggers = async (registration, events, TimestampTrigger, now = Date.now(), hideDetailsOnLockScreen = true, hideTaskNotesOnLockScreen = true) =>` | Reconciles future service-worker notifications using Notification Triggers when supported and applies reminder/detail and task-note lock-screen privacy. |

### `src/lib/reminderContent.js`

| Source signature | Purpose |
|---|---|
| `export const reminderNotificationContent = ({ kind, title, body }, hideDetailsOnLockScreen = true, hideTaskNotesOnLockScreen = true) =>` | Selects generic or detailed notification title/body according to reminder kind and separate reminder/task lock-screen privacy settings. |

### `src/lib/nativeReminders.js`

| Source signature | Purpose |
|---|---|
| `export const isNative = () =>` | Detects a Capacitor native platform. |
| `export const getNativeNotificationPermission = async () =>` | Checks native notification display permission and reports `unsupported`, `prompt`, `denied`, or `granted`. |
| `export const openNativeNotificationSettings = async () =>` | Requests native notification permission and returns the resulting display permission state. |
| `export const toNativeEvents = (events, hideDetailsOnLockScreen = true, hideTaskNotesOnLockScreen = true) =>` | Adapts reminder events for native scheduling and applies reminder and task-note lock-screen privacy settings. |
| `export const syncNativeReminders = async (events, now = Date.now()) =>` | Requests native notification permission when needed, checks/requests Android exact-alarm access, then replaces pending notifications with up to 60 events scheduled in the next seven days. |

In `AppContent`, the reminder effect runs on mount and when its event-builder, notification-setting, permission, or lock-screen-privacy dependencies change. On native platforms it also reruns when the app becomes visible. Its event builder uses active scheduled tasks, notifications, and medication doses; tombstones and ineligible task/dose states are excluded. The native branch is selected by `isNative()` and does not gate scheduling on the browser `notifOn` preference.

### `src/lib/voice.js`

| Source signature | Purpose |
|---|---|
| `export const parseVoice = (raw, { baseCur = "LKR", today, weekday } = {}) =>` | Parses English voice text into a task title, notes, date, time, category code, amount, and currency. |

### `src/lib/workingHours.js`

| Source signature | Purpose |
|---|---|
| `export const whSpan = ({ start, end }) =>` | Calculates working-hours duration, including overnight spans. |
| `export const inWH = (minute, hours) =>` | Tests whether a minute-of-day falls inside the working-hours span. |
| `export const whStats = (list, hours) =>` | Totals scheduled task minutes into `used`, `over`, and `free`. |

### `src/lib/finance.js`

| Source signature | Purpose |
|---|---|
| `export const baseAmt = (item, baseCurrency) =>` | Converts an item’s amount using its stored exchange rate when needed. |

`baseAmount` is an export alias of this same function, not a second implementation.

### `src/lib/sectionVisibility.js`

| Source signature | Purpose |
|---|---|
| `export const showAllSections = (off, categories) =>` | Clears category visibility overrides so every category is shown. |
| `export const hideAllSections = (off, categories) =>` | Adds visibility overrides for every category so every section is hidden. |
| `export const toggleSection = (off, category) =>` | Toggles one category's visibility override. |
| `export const getSectionVisibility = (off, categories) =>` | Returns a category-to-visible map for the supplied category list. |

### `src/lib/smallTextMode.js`

| Source signature | Purpose |
|---|---|
| `export const applySmallTextMode = (enabled, root = document.documentElement) =>` | Adds or removes the `compact-mode` CSS class on the supplied root element. |
| `export const applyFontSize = (fontSize, root = document.documentElement) =>` | Applies `small`, `medium`, or `large` font scaling through the root font-size variables and dataset. |

### `src/lib/shopping.js`

| Source signature | Purpose |
|---|---|
| `export const SHOPPING_UNITS = [...]` | Defines the supported shopping quantity units. |
| `export const isValidQty = (qty) =>` | Accepts positive shopping quantities of at least 0.01. |
| `export const isValidShoppingQty = (qty) =>` | Accepts positive shopping ledger quantities greater than zero. |
| `export const formatQty = (qty, unit) =>` | Formats a quantity with a supported unit and removes trailing zeros. |
| `export const sortShoppingItems = (items) =>` | Excludes tombstoned shopping rows, moves unbought rows before bought rows, then sorts bought rows by purchase time. |
| `export const ledgerTotals = (rows) =>` | Totals active income, expenses, credit use, and net value while excluding shopping rows. |
| `export const createLinkedExpense = (rows, shoppingId, amount, date, expenseId, clock = Date.now) =>` | Updates a shopping row and creates its linked expense with sync metadata. |
| `export const removeLinkedExpense = (rows, shoppingId, clock = Date.now) =>` | Removes a shopping row’s active linked expense and restores it to an unbought state with updated metadata; the tombstone-aware setter retains the removed row. |
| `export const deleteShoppingItem = (rows, shoppingId) =>` | Removes a shopping item and linked expense from the active proposal so the collection setter tombstones both. |
| `export const migrateShoppingItems = (items) =>` | Normalizes shopping checklist quantities, units, and bought state. |
| `export const migrateShoppingLedger = (rows) =>` | Normalizes shopping ledger quantities, units, bought state, and prices. |

### `src/lib/priority.js`

| Source signature | Purpose |
|---|---|
| `export const byPriority = (a, b) =>` | Sorts High before Medium before Low, then by task time. |

### `src/lib/security.js`

| Source signature | Purpose |
|---|---|
| `export const b64 = (buffer) =>` | Encodes bytes as Base64 using bounded chunks for large buffers. |
| `export const unb64 = (value) =>` | Decodes Base64 into a byte array. |
| `export const hashPin = async (code, saltB64) =>` | Derives a 256-bit PBKDF2/SHA-256 PIN hash using the supplied Base64 salt. |

### `src/lib/vault.js`

| Source signature | Purpose |
|---|---|
| `export const createVault = async (secret) =>` | Creates a random non-extractable AES-GCM data key and PBKDF2-wrapped vault metadata. |
| `export const openVault = (secret, meta) =>` | Authenticates vault metadata and unwraps the non-extractable data key. |
| `export const changeSecret = async (oldSecret, newSecret, meta) =>` | Re-wraps the same data key with a new secret and fresh salt/IV. |
| `export const sealJson = (dek, obj) =>` / `unsealJson(dek, box)` | Encrypts or decrypts JSON using a fresh AES-GCM IV. |
| `export const sealBytes = (dek, uint8array)` / `unsealBytes(dek, box)` | Encrypts or decrypts binary data using a fresh AES-GCM IV. |
| `export const isSealed = (obj) =>` | Detects version-one AES-GCM data envelopes. |

### `src/lib/storage.js`

| Source signature | Purpose |
|---|---|
| `export const STORAGE_SCHEMA_VERSION = 9` | Current persisted-data schema version. |
| `export const LS_KEY = "zs_data_v1"` | Main ZenSchedule local-storage key. |
| `export const SEC_KEY = "zs_sec"` | Legacy PIN and security configuration local-storage key. |
| `export const LAST_ACTIVE_KEY = "zs_last_active"` | Last-active timestamp local-storage key used for missed-reminder detection. |
| `export const MISSED_PENDING_KEY = "zs_missed_pending"` | Queued missed-reminder local-storage key. |
| `export const lsGet = (key, fallback) =>` | Reads a local-storage string, returning a fallback if missing or inaccessible. |
| `export const readJson = (key, fallback = {}) =>` | Parses a local-storage JSON value, returning a fallback when unavailable or invalid. |
| `export const migrate = (saved, defaults = {}) =>` | Applies typed defaults, adds or repairs `updatedAt` and `deleted` on supported record arrays using valid `savedAt` or one migration timestamp, normalizes receipt references and shopping data, preserves `__syncRecords` unchanged, resets unsupported legacy fields, and sets the current `STORAGE_SCHEMA_VERSION` on a saved object. |

### `src/lib/vaultStorage.js`

| Source signature | Purpose |
|---|---|
| `export const createVaultStorage = ({ storage = globalThis.localStorage, vault, getVault, debounceMs = 500 } = {}) =>` | Creates an async adapter for loading, debounced/serialized saves, auxiliary key writes, and removals; without an active vault it stores the same plaintext JSON at `LS_KEY`. |
| `export const isSealedRecord = (value) =>` | Detects a sealed vault record so it is not mistaken for plaintext state. |
| `export const unlockVaultRecord = async (record, passphrase) =>` | Opens and validates a sealed record without modifying stored data. |
| `export const recoverInterruptedVaultMigration = async (storage = globalThis.localStorage) =>` | Restores the plaintext main state and reminder queue if an encryption migration was interrupted. |
| `createVaultStorage(...).migrateToVault(state, passphrase, onVerified)` | Creates, seals, and verifies a candidate record before switching the main key; retains a recovery copy until read-back verification completes. |

`VAULT_MIGRATION_BACKUP_KEY` is the recovery key used by interrupted vault migrations.

When the vault is active, `LAST_ACTIVE_KEY` remains a plaintext timestamp, while `MISSED_PENDING_KEY` is stored without reminder titles or bodies.

### `src/lib/vaultAutoLock.js`

| Source signature | Purpose |
|---|---|
| `export const VAULT_AUTO_LOCK_KEY = "zs_vault_auto_lock_minutes"` | Local-storage key for the selected vault auto-lock timeout. |
| `export const DEFAULT_VAULT_AUTO_LOCK_MINUTES = 5` | Default vault auto-lock timeout. |
| `export const VAULT_AUTO_LOCK_OPTIONS = [1, 5, 10, 15, 30, 60]` | Supported vault auto-lock timeout choices. |
| `export const normalizeVaultAutoLockMinutes = (value) =>` | Restricts the timeout to the supported options (1, 5, 10, 15, 30, or 60 minutes), defaulting to five minutes. |
| `export const readVaultAutoLockMinutes = (storage = globalThis.localStorage) =>` | Loads and normalizes the saved vault auto-lock timeout. |
| `export const createVisibilityAutoLockController = (options) =>` | Tracks how long the document stays hidden and invokes the lock callback when the configured timeout expires. |

### `src/lib/deviceIds.js`

| Source signature | Purpose |
|---|---|
| `export const getDeviceId = (storage = globalThis.localStorage) =>` | Reads or creates the persisted four-character base-36 device ID in `zs_device_id`; it is not part of saved state or backups. |
| `export const createDeviceScopedId = (prefix = "", storage = globalThis.localStorage) =>` | Creates a new ID from an optional prefix, a monotonic base-36 timestamp, the device ID, and two random base-36 characters. |

### `src/lib/tombstones.js`

| Source signature | Purpose |
|---|---|
| `export const activeRecords = (rawItems) =>` | Returns rows that are not marked `deleted: true`. |
| `export const updateTombstonedRecords = (rawItems, proposedItems, now) =>` | Diffs rows by ID, preserving unchanged metadata, stamping edits and reactivations, and tombstoning removed rows. |
| `export const replaceTombstonedRecords = (replacement) =>` | Validates unique IDs and returns replacement rows without altering their metadata. |
| `export const createTombstonedCollection = (rawItems, setRawItems, clock = Date.now) =>` | Creates the `{ items, rawItems, set, replace }` collection interface with an injectable clock. |
| `export const moveBetween = (extras, backlog, id, destination, changes = {}, clock = Date.now) =>` | Moves an item between scheduled and backlog arrays without creating a delete/create pair. |
| `export const moveTombstonedBetween = (rawExtras, rawBacklog, id, destination, sourceItem, clock = Date.now) =>` | Moves a row between raw task collections, preserves unrelated tombstones, and avoids tombstoning the moved row. |

### `src/lib/purge.js`

| Source signature | Purpose |
|---|---|
| `export const purgeState = (rawState, { now, lastSyncedAt } = {}) =>` | Purely plans removal of task, medication, and notification-log tombstones older than 90 days, only when Drive last synced within 90 days; returns orphaned map keys and image IDs for the caller to clean up after persistence. |

### `src/lib/purgePersistence.js`

| Source signature | Purpose |
|---|---|
| `export const persistPurgeResult = async (result, { persist, deleteImage }) =>` | Persists a purge result before deleting its now-orphaned IndexedDB images. |

### `src/lib/backupData.js`

| Source signature | Purpose |
|---|---|
| `export const MAX_BACKUP_SIZE_BYTES = 8 * 1024 * 1024` | Maximum accepted backup-file/download size in bytes. |
| `export const readBackupFile = async (file) =>` | Rejects files larger than the 8 MiB limit and otherwise reads their text. |
| `export const collectBackup = async (saved) =>` | Validates the in-memory saved-state object and adds IndexedDB image records to a backup snapshot. |

### `src/lib/imageStore.js`

| Source signature | Purpose |
|---|---|
| `export const hasIndexedDb = () =>` | Reports whether IndexedDB is available. |
| `export const isImageDataUrl = (value) =>` | Accepts only base64 `data:image/...` URLs for restored or rendered image payloads. |
| `export const setImageKeyProvider = (provider) =>` | Sets the vault-derived image-encryption key provider used by subsequent image operations. |
| `export const putImage = (id, dataUrl) =>` | Stores an image and resolves true only after its write transaction completes. |
| `export const getImage = async (id) =>` | Reads an image data URL, or returns `null`. |
| `export const deleteImage = (id) =>` | Deletes a stored image. |
| `export const listImageIds = async () =>` | Lists stored image IDs. |
| `export const clearImages = () =>` | Deletes all stored images. |
| `export const recoverImageVaultMigration = async (storage = globalThis.localStorage, committed = false) =>` | Recovers or finalizes an interrupted encrypted-image migration. |
| `export const prepareImageVaultDecryption = async (key, storage = globalThis.localStorage) =>` | Prepares or decrypts existing image records during vault unlock and records migration completion. |
| `export const prepareImageVaultMigration = async (key, storage = globalThis.localStorage) =>` | Prepares encrypted image records for a vault migration and records the migration journal. |

`IMAGE_VAULT_MIGRATION_KEY` is the IndexedDB migration journal key.

### `src/lib/imageMigration.js`

| Source signature | Purpose |
|---|---|
| `export const migrateImages = async (saved) =>` | Moves legacy inline receipt and scan images to IndexedDB after verifying each write by reading it back. |

### `src/lib/medications.js`

| Source signature | Purpose |
|---|---|
| `export const normalizeMedication = (medicine) =>` | Normalizes and validates a medication record, including legacy frequency data. |
| `export const migrateMedications = (medications, fallback = []) =>` | Deduplicates and normalizes medication arrays for persisted state migration. |
| `export const medicationDaysRemaining = (medicine) =>` | Calculates remaining doses from total and consumed counts. |
| `export const medicationRefillNeeded = (medicine) =>` | Reports a refill warning when three or fewer doses remain. |

### `src/lib/taskDelete.js`

| Source signature | Purpose |
|---|---|
| `export const taskSeriesTargets = (items, item, scope = "one") =>` | Selects one task or all future occurrences in a repeating series. |
| `export const removeTaskTargets = (items, targets) =>` | Removes selected task targets from an item array. |

### `src/lib/taskStatus.js`

| Source signature | Purpose |
|---|---|
| `export const taskStatus = (task, done = {}, skipped = {}, now = {}) =>` | Resolves Done, Skipped, Overdue, or Pending status. |
| `export const taskStatusCounts = (tasks, done = {}, skipped = {}, now = {}) =>` | Counts done, skipped, overdue, pending, and total scheduled status values. |

### `src/lib/drive.js`

| Source signature | Purpose |
|---|---|
| `export const loadGoogleIdentity = () =>` | Loads Google Identity Services on demand and resolves/rejects the script load. |

### `src/lib/driveSync.js`

| Source signature | Purpose |
|---|---|
| `export const decideSync = ({ localUpdatedAt, remoteUpdatedAt, remoteExists, remoteEncrypted }) =>` | Chooses upload, restore, or passphrase/mode confirmation based on remote existence, encryption, and timestamps. |

### `src/lib/backupCrypto.js`

| Source signature | Purpose |
|---|---|
| `export const encryptBackup = async (plainObject, passphrase) =>` | Encrypts a backup using Web Crypto PBKDF2 and AES-GCM. |
| `export const decryptBackup = async (envelope, passphrase) =>` | Authenticates and decrypts an encrypted backup. |
| `export const isEncryptedBackup = (obj) =>` | Detects supported encrypted backup envelopes. |

### `src/lib/driveBackupSync.js`

| Source signature | Purpose |
|---|---|
| `export const prepareDriveBackupSync = async ({ localBackup, remoteBackup = null, driveEncrypt = false, passphrase = null, confirmedModeChange = null, timestampAction }) =>` | Chooses whether Drive sync should restore, request a passphrase or mode-change confirmation, upload, or report an error. |

### `src/lib/driveRecordTransport.js`

| Source signature | Purpose |
|---|---|
| `export const createDriveRecordTransport = ({ getToken, fetchImpl = globalThis.fetch, onAuthError } = {}) =>` | Reads the record snapshot with Drive version metadata; re-reads and compares version, modified time, and checksum before each write, tries `If-Match` when an ETag is available, and reports 401/403 authentication failures through `onAuthError`. |
| `export const uploadDriveSafetyCopy = async ({ getToken, fetchImpl = globalThis.fetch, data, deviceId, now = Date.now(), onAuthError } = {}) =>` | Creates a separate, non-overwriting Drive safety-copy file and reports authentication failures through `onAuthError`. |
| `export const prepareSafetyCopyData = (backup, limit = DRIVE_SAFETY_IMAGE_LIMIT) =>` | Excludes image data when a safety-copy JSON exceeds the 4 MiB threshold. |
| `export const withoutImageData = (state) =>` | Removes image payloads/references from the local pre-sync backup. |
| `export const createSafetyGatedTransport = (transport, beforeFirstWrite) =>` | Ensures first-write protection completes before delegating transport writes. |
| `export const driveVersionsMatch = sameVersion` | Alias for the internal Drive-version comparison helper. |

`PRESYNC_BACKUP_KEY`, `PRESYNC_SAFETY_DEVICE_KEY`, `PRESYNC_PROMPT_DEVICE_KEY`, and `PRESYNC_IMAGES_OMITTED_KEY` are the pre-sync storage keys. `DRIVE_SAFETY_IMAGE_LIMIT` is the 4 MiB safety-copy threshold.

### `src/lib/driveSyncStatus.js`

| Source signature | Purpose |
|---|---|
| `export const deriveDriveSyncStatus = ({ lastSyncedAt, lastResult, now = Date.now() } = {}) =>` | Derives the visible last-sync/result counts and the warning state for devices offline over 60 days. |

### `src/lib/syncLock.js`

| Source signature | Purpose |
|---|---|
| `export const requestSyncLock = (operation, lockManager = globalThis.navigator?.locks) =>` | Uses the shared `zs-sync` Web Lock when available and otherwise invokes the operation, whose hook-level guard prevents same-instance overlap. |

### `src/lib/syncEngine.js`

| Source signature | Purpose |
|---|---|
| `export const validateRecords = (input) =>` | Checks record shape, known collection value types, JSON serializability, and per-record, total-byte, and record-count limits; returns valid records and per-record errors. |
| `export const toRecords = (state = {}, { onReject } = {}) =>` | Converts saved state to LWW records: `extras` and `backlog` become `tasks` records with a `state`; keyed maps become one record per key; scalar preferences become `settings` records. |
| `export const mergeRecords = (localRecords, remoteRecords) =>` | Validates and merges records by collection and ID, choosing the greater `updatedAt`, then resolving ties deterministically with deleted records winning timestamp ties. |
| `export const fromRecords = (input, baseState = {}, { onReject } = {}) =>` | Rebuilds collection arrays, splits task states, applies map/settings records, retains extension records in `__syncRecords`, and drops orphaned `done`, `skipped`, and `touched` records. |
| `SYNC_EXTENSION_KEY`, `MAX_REMOTE_RECORD_BYTES`, `MAX_REMOTE_TOTAL_BYTES`, `MAX_REMOTE_RECORD_COUNT` | Extension sidecar key and input limits: 1 MiB per record, 8 MiB total, and 100,000 records. |

The record mapping combines `extras`/`backlog` as `tasks` (`state: "scheduled"`/`"backlog"`); each of `medications`, `ledger`, `habits`, `goals`, `checks`, `notifs`, `vitals`, and `notifLog` remains its own collection. `done`, `skipped`, `touched`, `taken`, `freq`, `consultState`, `off`, and `remDef` are keyed records; `remDef` stores the per-category default reminder values edited in Settings using `REM_OPTS`. Scalar preferences and object settings such as `profile` and `emg` are keyed records in `settings`. `notifOn`, `autoRead`, `compact`, and `smallText` are device-local; `snz`, `dis`, `version`, `savedAt`, and `imagesMigrated` are also excluded from records and remain from `baseState` during restore. Task and ledger image fields are excluded from records and restored from matching local rows. Unknown collections, map/settings record metadata, and extension fields are retained in `__syncRecords` or mapped rows. The app's fixed `LS_KEY` payload stores raw tombstone arrays and `__syncRecords`; backups and Drive snapshots spread that saved payload, and restore/migration preserve the sidecar. These records are internal persistence/sync data, not user-visible CSV/PDF export data.

### `src/lib/recordSync.js`

| Source signature | Purpose |
|---|---|
| `export const recordSync = async (options) =>` | Merges and validates local/remote records over an injected transport, commits local state before remote writes, performs conflict retries and post-write verification, clamps future timestamps, enforces recovery rules, and returns purge/image-cleanup metadata. |
| `export class ConflictError` | Identifies a conditional-write or post-write verification conflict for retry. |

### `src/lib/drivePassphrase.js`

| Source signature | Purpose |
|---|---|
| `getDriveBackupPassphrase`, `setDriveBackupPassphrase`, `clearDriveBackupPassphrase` | Holds the optional Drive backup passphrase in memory only. |

### `src/lib/ocr.js`

| Source signature | Purpose |
|---|---|
| `export const loadTesseract = async () =>` | Returns an existing global Tesseract instance or dynamically imports the package. |

### `src/lib/pdf.js`

| Source signature | Purpose |
|---|---|
| `export const exportPdf = (documentTitle = "ZenSchedule") =>` | Sets the document title and opens the browser print dialog. |

`src/lib/utils.test.js` contains Vitest test callbacks; they are test code, not application functions.

## `src/hooks/*`

| Module and source signature | Purpose |
|---|---|
| `src/hooks/useClock.js` — `export const useClock = (interval = 5000) =>` | Returns current time state and refreshes it at the supplied interval. |
| `src/hooks/useTombstoned.js` — `export const useTombstoned = (initialItems = [], { clock = Date.now } = {}) =>` | Exposes active `items`, full `rawItems`, tombstone-aware `set`, and metadata-preserving `replace` (including functional hydration merges) for a collection. |
| `src/hooks/useDriveSync.js` — `export const useDriveSync = (options) =>` | Owns Android-only Drive authentication and record-sync orchestration, uses `navigator.locks` when available, gates the first record write on Drive/local safety copies, retains passphrase and encryption-mode prompts, persists the last run and successful sync time, and advances `lastSyncedAt` only after a successful record-sync round trip. Provides a fresh local backup download before force resync. The image-free local pre-sync copy is stored under `zs_presync_backup` through the vault. |
| `src/hooks/useDriveSync.js` — `export const getLastSyncedAt = () =>` | Reads the last successful Drive sync timestamp from `zs_drive`, or returns `null`. |
| `src/hooks/useFinance.js` — `export const useFinance = (saved) =>` | Owns budget, credit, and savings state; habits, goals, and ledger expose active rows plus raw rows through tombstone-aware setters and metadata-preserving replacements. Retained default-ID tombstones prevent default re-creation, and startup goal-overflow recovery considers active goals only. |
| `src/hooks/useFinance.js` — `export const toggleHabitDate = (habits, id, date) =>` | Adds or removes one date from a habit log while preserving the other habit rows. |
| `src/hooks/useHealth.js` — `export const useHealth = ({ saved, selectedDate, today, meals, days, flash, startSnack }) =>` | Owns medication rows and vitals through `useTombstoned`, exposing active rows to health calculations/views and raw rows for persistence; frequency and consultation edits update the owning medication timestamp, while delete/undo preserves orphaned taken/frequency/consultation state. Also owns adherence, emergency, and related actions. |
| `src/hooks/useHealth.js` — `export const stampMedicationUpdatedAt = (medications, id, updatedAt) =>` | Returns medication rows with one row's `updatedAt` stamp updated. |
| `src/hooks/useHealth.js` — `export const prepareMedicationScheduleUpdate = (medications, freq, id, update, updatedAt) =>` | Builds a changed medication frequency and the matching updated medication timestamp, or returns `null` when no change is needed. |
| `src/hooks/useLocalState.js` — `export const useLocalState = (key, initialValue, migrate = (value) => value) =>` | Initializes state from local-storage JSON, applies the migration callback, and persists state changes. |
| `src/hooks/useNotifications.js` — `export const useNotifications = (saved) =>` | Owns notification and notification-log rows through tombstone-aware `{ items, rawItems, set, replace }` collections, alongside command-line, trigger-status, and missed-reminder state. `appendNotificationLogRows` deduplicates against active and tombstoned IDs/keys while retaining at most 100 active rows. |
| `src/hooks/useNotifications.js` — `export const appendNotificationLogRows = (activeRows, incomingRows, knownRows = [], limit = 100) =>` | Deduplicates notification-log rows by ID and key, preserves known tombstones, and caps active rows at the supplied limit. |
| `src/hooks/useNotifications.js` — `export const setBrowserNotificationEnabled = async ({ enabled, permission, requestPermission, clearTriggers }) =>` | Enables browser notifications only when permission is granted, requests permission once for a default state, and clears triggers when disabled. |
| `src/hooks/useSecurity.js` — `export const useSecurity = ({ savedPin, tab, flash }) =>` | Owns PIN, biometric, lock, and protected-screen access state and actions. |
| `src/hooks/useTasks.js` — `export const useTasks = ({ saved, selectedDate, categories, formatTime, parseCommand, defaultCurrency }) =>` | Owns task/form state, initializes scheduled and backlog rows with `useTombstoned`, and derives active-only task lists, counts, search results, and CLI previews. Exposes raw rows only for persistence/sync and ID allocation. |
| `src/hooks/useTaskForm.js` — `export const useTaskForm = ({ tasks, recentTasks, allItems, nextTaskId, moveTaskBetween, startSnack, categories, shortcuts, cliTemplate, noteLimit, fmt, flash, today, dateFormat, mCode, mDate, mDateS, mHH, mMM, mSched, mHeavy, restS, restE, setMTitle, setMCode, setMHeavy, setMPri, setMNotes, setMDate, setMHH, setMMM, setMNum, setCli, setBadge, preview, cli, selectedDate, toMin, mTitle, mNotes, mNum, mTried, mAlreadyDid, mPri, mAmt, mCur, mRate, mRem, mRemC, mRep, mRepM, mPay, mCredit, mRc, mRcId, baseCurrency, choreRe, isLocked, done, ed, extras, backlog, touched, create, setManual, setMTried, setMRem, setMRemC, setMPay, setMCredit, setMRepM, setMRc, setMRcId, setMRep, setMAmt, setMRate, setMSched, setMAlreadyDid, setMKeys, setExtras, setBacklog, setDone, setTouched, setEd }) =>` | Owns manual-form helpers, validation/errors, CLI and manual saves, edit/reschedule actions, repeat scheduling, and draft persistence; scheduled/backlog mutations use the tombstone-aware setters and cross-list moves use `moveTaskBetween`. New scheduled tasks silently receive the existing 30-minute default duration. |
| `src/hooks/useAppUpdate.js` — `export const useAppUpdate = () =>` | Registers PWA update handling and checks the service worker on load, visibility changes, and every 30 minutes. |
| `src/hooks/useNow.js` — `export const useNow = () =>` | Publishes a second-resolution timestamp through a shared external-store subscription while the document is visible. |
| `src/hooks/usePdfExport.js` — `export const usePdfExport = ({ tasks, backlog, done, skipped, todayNow, nowMin, fmt, baseCur, isPaid, fRows, totInc, totExp, monthKey, net, budget, doses, DAYS, freq, taken, consultState, taskStatus, flash, setExp }) =>` | Returns `buildRows`, `exportCsv`, and `exportPdf` for schedule, finance, and medication reports. |
| `src/hooks/useStoredImage.js` — `export const useStoredImage = (receiptId, inlineFallback) =>` | Loads an IndexedDB image asynchronously and falls back to an existing inline image. |

`src/hooks/useSecurity.js` also defines module-level PIN and WebAuthn helpers: `loadSec`, `saveSec`, `readStoredValue`, `b64u`, `credObj`, `derToRaw`, `bioCheck`, `bioEnroll`, `bioAuth`, and `bioErrMsg`. `b64` and `unb64` are imported from `src/lib/security.js`. `derToRaw` includes a nested 32-byte `fix` helper.

## `src/components/*`

| Module and source signature | Purpose |
|---|---|
| `src/components/Bar.jsx` — `export const Bar = ({ pct, color, trackColor = "var(--track)", height = 8 }) =>` | Renders a percentage bar, clamped to 100%, with configurable height and track color. |
| `src/components/Card.jsx` — `export const Card = ({ children, className = "", style, ...props }) =>` | Renders a themed card and forwards remaining div props. |
| `src/components/Chip.jsx` — `export const Chip = ({ on, children, style, className = "", size = "md", ...props }) =>` | Renders a selectable button with regular or compact sizing and forwards remaining button props. |
| `src/components/CategoryChips.jsx` — `export const CategoryChips = ({ categories, value, onChange }) =>` | Renders a horizontally scrollable category selector that brings the selected category into view. |
| `src/components/Empty.jsx` — `export const Empty = ({ children, color = "var(--t3)" }) =>` | Renders centered empty-state text. |
| `src/components/Err.jsx` — `export const Err = ({ m, color = "var(--red)" }) =>` | Renders an error message when `m` is truthy. |
| `src/components/Accordion.jsx` — `export const Accordion = ({ title, icon, defaultOpen = false, children }) =>` | Renders an accessible, independently toggleable settings or content section; open panels allow nested accordions to expand without clipping their content. |
| `src/components/Badge.jsx` — `export const Badge = ({ tone = "neutral", children, ...props }) =>` | Renders a compact themed status badge. |
| `src/components/Button.jsx` — `export const Button = ({ variant = "primary", size = "md", icon, children, className = "", ...props }) =>` | Renders a themed button with an optional icon and forwarded button props. |
| `src/components/Countdown.jsx` — `export const Countdown = ({ targetMs }) =>` | Displays a live countdown or `Now` using the shared clock store. |
| `src/components/IconButton.jsx` — `export const IconButton = React.forwardRef(function IconButton({ icon, label, size = 40, iconSize = 20, className = "", style, ...props }, ref)` | Renders an accessible icon-only button. |
| `src/components/ListRow.jsx` — `export const ListRow = ({ icon, leading, title, subtitle, right, onClick, ariaPressed, ariaExpanded, danger = false, className = "", style }) =>` | Renders an interactive or static settings-style row and forwards pressed/expanded accessibility state. |
| `src/components/NowLine.jsx` — `export const NowLine = ({ startMin, endMin }) =>` | Displays the live current-time marker within an agenda time range. |
| `src/components/OverflowMenu.jsx` — `export const OverflowMenu = ({ items = [], label = "More options", icon = MoreHorizontal }) =>` | Renders a keyboard-accessible overflow menu. |
| `src/components/SegmentedControl.jsx` — `export const SegmentedControl = ({ options, value, onChange, height = 40, wrap = false, sliding = false }) =>` | Renders an accessible segmented selector with arrow-key navigation, optional wrapping, and a smoothly sliding selected indicator. |
| `src/components/TimeField.jsx` — `export const TimeField = ({ value, onChange, onValidityChange, label = "Time", id = "time-field" }) =>` | Renders a validated numeric time input and snap-scrolling hour/minute sheet, including a native-style `Now` action. |
| `src/components/Toggle.jsx` — `export const Toggle = ({ checked, onChange, label, description, className = "" }) =>` | Renders a labeled switch-style checkbox with optional descriptive text. |
| `src/components/ChecklistSheet.jsx` — `export const ChecklistSheet = ({ open, checks, list, setList, input, setInput, onAdd, onToggle, onDelete, onEdit, onClearCompleted, onClose }) =>` | Renders the active daily tasks and grocery checklist rows, including shopping quantity and expense controls. |
| `src/components/DeleteSeriesSheet.jsx` — `export const DeleteSeriesSheet = ({ item, onClose, onDelete }) =>` | Confirms whether one or all future occurrences of a repeating task should be deleted. |
| `src/components/DriveBackupSheet.jsx` — `export const DriveBackupSheet = (props) =>` | Renders the iCloud-only manual backup sheet on iOS; on Android, renders Google Drive controls, sync time/result counts, the 60-day offline warning, encryption prompts, safety-copy/download and recovery choices, and confirmed force resync after a local backup download. |
| `src/components/DriveBackupSheet.jsx` — `export const deriveDriveStatusPresentation = ({ busy = false, connected = false, error = "", lastSyncedAt = null, now = Date.now(), status = "" } = {}) =>` | Builds the visible Drive syncing, connected, synced, error, or disconnected status presentation. |
| `src/components/ICloudBackup.jsx` — `export const ICloudBackup = ({ plat, saved, restoreJson, flash }) =>` | In the iOS backup sheet, prepares a size-limited plaintext backup on the first tap, shares or downloads it on the next tap, and delegates restore to the existing restore handler. |
| `src/components/ICloudBackup.jsx` — `export const shareBackupFile = async (file, { navigatorLike = globalThis.navigator, download = downloadBackupFile } = {}) =>` | Shares a prepared backup when file sharing is supported, otherwise downloads it; ignores user-cancelled sharing. |
| `src/components/VaultProvider.jsx` — `export const VaultProvider = ({ children }) =>` | Loads plaintext or sealed application data, recovers interrupted encryption migration, and gates App mounting on successful unlock; keeps the data key in memory only. |
| `src/components/VaultProvider.jsx` — `export const resolveVaultUnlockTheme = (storage = globalThis.localStorage, matchMedia = globalThis.matchMedia) =>` | Resolves the vault unlock theme from persisted preference or system appearance. |
| `src/components/VaultProvider.jsx` — `export const getVaultDelaySeconds = (attempt) =>` | Returns progressive vault unlock delay thresholds for repeated failed attempts. |
| `src/components/VaultProvider.jsx` — `export const classifyVaultUnlockError = (error) =>` | Distinguishes corruption/recovery errors from wrong-passphrase errors. |
| `src/components/VaultProvider.jsx` — `export const restoreVaultBackupFile = async (file, storage = globalThis.localStorage, reload = () => globalThis.location.reload()) =>` | Reads a size-limited backup, validates it, stores it, and reloads the app. |
| `src/components/VaultProvider.jsx` — `export const eraseVaultDeviceData = async (clearImagesImpl = clearImages, storage = globalThis.localStorage, reload = () => globalThis.location.reload()) =>` | Clears stored images and all local app data, then reloads. |
| `src/components/VaultProvider.jsx` — `export const VaultUnlockScreen = ({ theme = "dark", onUnlock, onRestore, onErase }) =>` | Renders vault unlock, backup restore, and device-reset screens with progressive lockout feedback. |
| `src/components/VaultProvider.jsx` — `export const isVaultRecord = isSealedRecord` | Alias for the sealed-record detector. |
| `src/components/VaultProvider.jsx` — `export const readVaultValue = async (key, fallback, session) =>` | Reads a plaintext or sealed local-storage value for a vault session. |
| `src/components/VaultProvider.jsx` — `export const lockVaultSession = async ({ sessionRef, flush, readRecord }) =>` | Flushes pending writes, verifies the sealed main record, and removes the data key from the active session. |
| `src/components/VaultProvider.jsx` — `export const writeVaultValue = async (key, value, session) =>` | Seals and writes a vault-backed value, or writes plaintext when no data key is active. |
| `src/components/VaultProvider.jsx` — `export const useVault = () =>` | Reads the vault context. |
| `src/components/PickerSheet.jsx` — `export const PickerSheet = ({ open, title, onClose, children, footer }) =>` | Portals a centered app-width bottom sheet with a blurred backdrop, fixed header/footer, scrollable content, safe-area padding, backdrop/Escape closing, and a 70vh maximum height. |
| `src/components/PickerSheet.jsx` — `export const OptionPicker = ({ label, ariaLabel, value, options, onChange, disabled = false, className = "" }) =>` | Renders a pill trigger and scrollable option sheet; the selected row is highlighted, checked, and brought into view. |
| `src/components/PickerSheet.jsx` — `export const TimePicker = ({ label = "Time", value, onChange, disabled = false, className = "" }) =>` | Renders a pill trigger and portal sheet with snap-scrolling hour/minute columns, five-minute minute steps, and OK/Cancel actions. |
| `src/components/SettingsDesignSystem.jsx` — `export const SettingsSection = ({ title, caption, defaultOpen = false, className = "", children }) =>` | Renders a collapsible Settings section header and a 16px-gap content stack. |
| `src/components/SettingsDesignSystem.jsx` — `export const SettingsGroup = ({ children, indicator, className = "" }) =>` | Renders a rounded Settings group card with optional danger indicator. |
| `src/components/SettingsDesignSystem.jsx` — `export const SettingsRow = ({ icon, leading, title, subtitle, right, onClick, danger = false, tone = "accent", variant = "info", responsive = false, control, children, className = "", style }) =>` | Renders navigation, toggle, value, info, or action row variants with shared 56px row geometry and inset dividers. |
| `src/components/SettingsDesignSystem.jsx` — `export const SettingsValuePill = ({ className = "", ...props }) =>` | Wraps `OptionPicker` with the shared 36px visual/44px-touch value-pill styling. |
| `src/components/SettingsDesignSystem.jsx` — `export const SettingsTimePill = ({ className = "", ...props }) =>` | Wraps `TimePicker` with the shared value-pill styling. |
| `src/components/SettingsDesignSystem.jsx` — `export const SettingsInput = ({ label, type = "text", value, onChange, placeholder, autoComplete, required, ariaLabel, autoCapitalize, className = "", children }) =>` | Renders a shared 48px Settings input with optional label and trailing eye/control content. |
| `src/components/SettingsDesignSystem.jsx` — `export const SettingsEyeButton = ({ visible, onToggle }) =>` | Renders an accessible show/hide control for password and passphrase inputs. |
| `src/components/SettingsDesignSystem.jsx` — `export const SettingsCheckbox = ({ checked, onChange, label, required = false }) =>` | Renders a whole-row tappable custom checkbox with a 22px check box. |
| `src/components/SettingsDesignSystem.jsx` — `export const SettingsCaption = ({ children, className = "" }) =>` / `SettingsHelpText` | Renders shared 12px caption or 13px muted helper text. |
| `src/components/SettingsDesignSystem.jsx` — `export const NoteBox = ({ tone = "info", icon, title, right, subtitle, children }) =>` | Renders a full-width tinted information, warning, or success note with optional title/badge/subtitle layout. |
| `src/components/EmergencySheet.jsx` — `export const EmergencySheet = ({ emergency, onChange, onClose }) =>` | Edits blood group, allergies, medical conditions, medications, and named primary/secondary emergency contacts; renders tap-to-call links for available phone numbers. |
| `src/components/EditTaskSheet.jsx` — `export const EditTaskSheet = ({ data, actions }) =>` | Renders task edit and reschedule controls. |
| `src/components/TaskFormSheet.jsx` — `export const TaskFormSheet = ({ data, actions }) =>` | Renders new-task entry, quick-command input, PickerSheet-based reminder/time/currency choices, native date-picker-backed date display, validation feedback, priority controls, and the sticky save action. Duration editing is intentionally omitted; scheduled saves use the existing default duration. |
| `src/components/HabitsGoalsSheet.jsx` — `export const HabitsGoalsSheet = ({ data, actions }) =>` | Renders habit streaks and savings-goal controls. |
| `src/components/HistorySheet.jsx` — `export const HistorySheet = ({ open, tasks, done, notifications, today, formatTime, formatDate, filter, setFilter, onDelete, onClose }) =>` | Displays prior active tasks and notification-log rows with delete/undo callbacks. |
| `src/components/MedicationSheet.jsx` — `export const MedicationSheet = ({ open, editing, form, setForm, meals, days, onSave, onClose }) =>` | Edits medication details and schedules. |
| `src/components/MicrophoneHelpSheet.jsx` — `export const MicrophoneHelpSheet = ({ onClose, onRetry }) =>` | Explains microphone permission setup for voice entry. |
| `src/components/MissedRemindersSheet.jsx` — `export const MissedRemindersSheet = ({ open, reminders, formatDate, formatTime, onClose }) =>` | Lists reminders that were due while the app was closed. |
| `src/components/NotificationsSheet.jsx` — `export const NotificationsSheet = ({ data, actions }) =>` | Renders notification permission, scheduling, and command-line controls. |
| `src/components/PinPad.jsx` — `export const PinPad = ({ len, padVal, padErr, lockRemain, padShake, padBusy, onDigit, onDelete, onBiometric }) =>` | Renders PIN indicators and the interactive keypad. |
| `src/components/ScanSheet.jsx` — `export const ScanSheet = ({ scan, colors, codes, codeNames, onFile, onRetry, onSave, onClose }) =>` | Renders document scanning and result review states. |
| `src/components/Sheet.jsx` — `export const Sheet = ({ title, onClose, children, footer, className = "", compact = false, dragHandle = false }) =>` | Renders a bottom sheet with a close button, optional sticky footer, and optional drag handle. |
| `src/components/StatusBar.jsx` — `export const StatusBar = ({ plat, time, C }) =>` | Renders a minimal platform-styled status bar. |
| `src/components/TaskRow.jsx` — `export const TaskRow = ({ t, done, C, fmt, badges, BADGES, priorityBadge, priBadge, openEdit, openEd, toggleDone, Check }) =>` | Renders an agenda task row, status, badges, priority, and completion button. |
| `src/components/TaskPrioritySheet.jsx` — `export const TaskPrioritySheet = ({ item, theme, priorityColors, priorityBackgrounds, onSelect, onClose }) =>` | Renders priority choices for a task. |
| `src/components/VitalsSheet.jsx` — `export const VitalsSheet = ({ open, form, setForm, vitals, onAdd, onDelete, onClose }) =>` | Renders vital-entry controls and saved vitals. |
| `src/components/VoiceTaskConfirmSheet.jsx` — `export const VoiceTaskConfirmSheet = ({ task, codeNames, fallbackDate, baseCurrency, exchangeRate, setExchangeRate, formatTime, onClose, onEdit, onSave }) =>` | Reviews parsed voice task fields before saving. |

## `src/views/*`

These view components render their screen markup from explicitly supplied data and action props.

| Module and source signature | Purpose |
|---|---|
| `src/views/Agenda.jsx` — `export const Agenda = ({ data, actions }) =>` | Renders the agenda, completion summary, scheduled tasks, and backlog. |
| `src/views/Areas.jsx` — `export const AreaControls = ({ data, actions }) =>` | Renders area search, category filtering, sorting, layout, and section controls. |
| `src/views/Areas.jsx` — `export const Areas = ({ data, actions }) =>` | Renders searchable task areas and finance controls. |
| `src/views/ChartsView.jsx` — `export const ChartsView = ({ data }) =>` | Renders task, budget, expense, habit, and savings charts. |
| `src/views/Cli.jsx` — `export const Cli = ({ data, actions }) =>` | Renders command-line task entry and parsed preview. |
| `src/views/Dash.jsx` — `export const Dash = ({ data, actions }) =>` | Renders dashboard metrics, working-hours progress, and next tasks, with a profile card that opens the Profile section in Settings. |
| `src/views/Health.jsx` — `export const Health = ({ data, actions }) =>` | Renders medication schedules and adherence actions. |
| `src/views/ReportsView.jsx` — `export const ReportsView = ({ data, actions, lockedContent }) =>` | Renders filtered task, finance, and medication reports. |
| `src/views/SettingsView.jsx` — `export const NotificationSettingsCard = ({ notifOn, permission, native, nativePermission, triggerSupported, triggerStatus, hideDetailsOnLockScreen, hideTaskNotesOnLockScreen, autoRead, onBrowserToggle, onOpenNativeSettings, onHideDetailsChange, onHideTaskNotesChange, onAutoReadChange, onTestNotification, onOpenCommands }) =>` | Renders browser/native notification controls, lock-screen privacy choices, read-aloud, trigger status, testing, and command controls. |
| `src/views/SettingsView.jsx` — `export const ProfilePhotoRemoval = ({ profile, setProfile }) =>` | Confirms profile-photo removal inline and clears the photo from the saved profile state. |
| `src/views/SettingsView.jsx` — `export const SettingsView = ({ data, actions, lockedContent, expandProfileSection = false }) =>` | Renders the full Settings screen through the shared Settings design system: profile, emergency, preferences, reminders, working hours, notifications, security, and data groups. `expandProfileSection` opens Profile when requested after Settings access is granted. Profile photos are saved with the profile state; the Data group requires typed confirmation before erasing all local data. Per-category default reminders use the `REM_OPTS` picker options and the existing `remDef` state/handlers; settings preserve their existing local-storage persistence. |

## `src/App.jsx`

`App` renders a lightweight `Bootstrap`, which waits for `VaultProvider` to load saved data before mounting `AppContent`. `AppContent` receives that data as `savedRaw` before initializing the application hooks.

### Module-level functions

| Source signature | Purpose |
|---|---|
| `const detectCur = () =>` | Chooses a default currency from browser timezone/locale, falling back to USD. |
| `const cliTemplate = (k) =>` | Builds an example CLI task string dated for tomorrow. |
| `const scale = (file, w) =>` | Reads an image, scales it to width `w`, paints a white background, and returns JPEG data. |
| `function analyze(text, mode)` | Heuristically classifies OCR text as a receipt, prescription, or document and extracts a summary. |
| `const detectPlatform = () =>` | Detects iOS/Android native shells or mobile browsers. |
| `const StatusBar = ({ plat, time }) =>` | App-local simulated status bar with time, signal, and battery glyphs. |
| `const getPurgedRowIds = (before, after) =>` | Finds deleted rows removed by a purge so related keyed state can be cleaned. |
| `const removeObjectKeys = (value, ids) =>` | Removes a set of IDs from an object without mutating the original. |
| `const isoToFmt = (iso, f) =>` | Formats an ISO date for display as DMY or year-first. |
| `const maskTime = (v) =>` | Adds a colon to numeric time input. |
| `const getWH = (isOverridden, custom) =>` | Selects custom or default working hours. |
| `const hm = (n) =>` | Formats minutes as hours and optional minutes. |
| `const expandShortcut = (raw) =>` | Resolves a known shortcut only when its input ends in whitespace. |
| `const readLastActive = () =>` | Reads the last-active timestamp, or the current time as fallback. |
| `const readPendingMissed = () =>` | Reads and validates queued missed-reminder records from local storage; missed-log updates flow through the tombstone-aware setter, and persisted payloads retain raw rows. |
| `const newImageId = () =>` | Creates a timestamp/random IndexedDB image ID. |
| `const makeMigrationDefaults = (today, existing = false) =>` | Builds typed default saved data for the supplied date and restore state, including an empty `profile` object. |

`const loadTess = loadTesseract` is an alias to the library function, not a separate implementation.

App icon components are exported by `src/components/icons.js` and reused across views and components.

### `App` and its named functions

| Source signature | Purpose |
|---|---|
| `function App()` | Renders the app bootstrap boundary. |
| `function Bootstrap()` | Reads the loaded saved data from `VaultProvider` and mounts `AppContent` with `savedRaw`; displays the loading state until data is available. |
| `function AppContent({ savedRaw })` | Initializes app state and feature hooks from bootstrapped saved data, then renders app screens. |
| `const persistLastActive = (value) =>` | Persists the last-active timestamp through the asynchronous storage adapter. |
| `const applyData = async (raw) =>` | Migrates and applies restored data to all persisted React state. |
| `const startVoice = () =>` | Starts/stops browser speech recognition and opens the parsed-task confirmation state. |
| `const flash = (m) =>` | Displays a temporary toast. |
| `const toMin = (s) =>` | App-local time-string parser used by form validation. |
| `const create = ({ code, title, notes = "", date, time, pri, extra = {}, completed = false }) =>` | Creates a scheduled task or backlog item with a generated ID and optional completed state. |
| `const categoryCode = (category) =>` | Maps a category name to its task ID code. |
| `const addBacklog = (cat, title, notes = "") =>` | Adds an unscheduled item through `create`. |
| `const updateSectionVisibility = (updater) =>` | Applies a category visibility update to persisted off-category state. |
| `const showAllSections = () =>` | Shows every category through the visibility helper. |
| `const hideAllSections = () =>` | Hides every category through the visibility helper. |
| `const moveTaskBetween = (id, destination, sourceItem) =>` | Moves a task between scheduled and backlog collections with tombstone-aware metadata. |
| `const schedule = (item) =>` | Moves a backlog item to the selected date at an available half-hour slot. |
| `const isLocked = (id) =>` | Prevents edits to tasks completed on a previous date. |
| `const toggleDone = (t) =>` | Marks a task done/undone, records manual touches, and enables undo. |
| `const undoDone = () =>` | Removes the last completion mark. |
| `const completeTask = (task) =>` | Marks a task complete and records the completion for undo. |
| `const skipTask = (task) =>` | Marks a task skipped and offers undo. |
| `const carryTaskToToday = (task) =>` | Moves a task to today's date and clears completion/skipped state. |
| `const grpOf = (c) =>` | Maps a category to its reminder-default group. |
| `const remOf = (t) =>` | Gets a task’s explicit reminder or its category default. |
| `const remLabel = (m) =>` | Formats a reminder lead time in weeks, days, hours, or minutes. |
| `const validateNotif = (title, dateIso, minutes) =>` | Validates notification title, date, time, and whether it is in the future. |
| `const saveNotif = (title, dateIso, minutes) =>` | Validates then appends a scheduled notification. |
| `const sysNotify = (title, body) =>` | Shows a notification through the service worker when available, otherwise the browser API. |
| `const testNotif = async () =>` | Requests permission if needed and sends a test notification. |
| `const parseCmd = (line) =>` | Splits a notification command into lowercase command and body. |
| `const runCmd = async (line) =>` | Handles notification CLI commands: help, schedule, list, delete, test, status, and clear. |
| `const setWhPart = (k, part, val) =>` | Updates the selected hour or minute of working-hours settings. |
| `const openPri = (t) =>` | Opens priority editing unless the task is locked. |
| `const setPri = (id, p) =>` | Updates priority in tasks/backlog and closes the selector. |
| `const f = (x) =>` | Priority-update mapper nested inside `setPri`. |
| `const priBadge = (t) =>` | Renders a keyboard-accessible clickable priority badge. |
| `const spokenTimes = (str) =>` | Converts embedded 24-hour times to spoken 12-hour forms. |
| `const readText = (a) =>` | Builds speech text for an alarm/reminder. |
| `const speak = (txt) =>` | Speaks text with the browser Speech Synthesis API. |
| `const isPaid = (t) =>` | Tests whether a finance task is paid. |
| `const fm = (n) =>` | Formats a rounded amount with locale separators. |
| `const sumOf = (a) =>` | Sums task amounts converted to the configured base currency. |
| `const addTx = () =>` | Adds a manual income or expense ledger row. |
| `const startSnack = (text, fn) =>` | Opens an undo-capable snackbar. |
| `const addCheck = (item) =>` | Adds a checklist item from the selected list. |
| `const toggleCheck = (it) =>` | Toggles a checklist item and offers undo on completion. |
| `const delCheck = (it) =>` | Deletes a checklist item and offers undo. |
| `const editCheck = (it, fields) =>` | Updates checklist fields by ID. |
| `const delHist = (items) =>` | Deletes selected history rows and offers undo. |
| `const deleteTaskItems = (item, scope = "one") =>` | Deletes one task occurrence or all future series occurrences. |
| `const openDeleteChoice = (item) =>` | Opens the task deletion choice for a repeating task or deletes a single task immediately. |
| `const payCredit = () =>` | Records a credit payment within the current balance. |
| `const getRate = () =>` | Fetches the selected currency’s rate against the base currency. |
| `const shareToday = () =>` | Opens WhatsApp with the selected day’s task list. |
| `const backupJson = () =>` | Downloads the saved JSON backup. |
| `const downloadPlaintextBackup = () =>` | Downloads a plaintext backup including IndexedDB images before enabling on-device encryption. |
| `const enableDeviceEncryption = (passphrase) =>` | Downloads the safety backup, then delegates verified migration to the vault storage adapter. |
| `const restoreJson = (e) =>` | Reads and validates an upload up to 8 MiB, parses an uploaded backup, migrates it, validates embedded image URLs, and applies it to state. |
| `const clearAll = () =>` | Clears app data after the Settings Data group completes typed `DELETE` confirmation, then reloads. |
| `const toggleHabit = (id) =>` | Adds/removes today’s date from a habit log. |
| `const addHabit = () =>` | Creates a habit from the entered name. |
| `const addGoal = () =>` | Creates a savings goal and allocates available surplus. |
| `const allocGoal = (id) =>` | Distributes an entered amount across the selected goal and subsequent goals. |
| `const compressImg = (file) =>` | Compresses an image to a JPEG data URL. |
| `const discardDraftReceipt = () =>` | Deletes an uncommitted receipt image and clears draft receipt fields. |
| `const pickRc = async (e) =>` | Loads/compresses a selected receipt image into the finance form. |
| `const enableNotif = () =>` | Requests browser notification permission and updates notification state. |
| `const fmtAmt = (t) =>` | Formats a finance task amount, currency conversion, and payment state. |
| `const isTS = (t) =>` | Identifies health/medication-like reminder tasks. |
| `const dueNow = (t) =>` | Tests whether a task is within its reminder window today. |
| `const statusOf = (t) =>` | Resolves a task status through `taskStatus`. |
| `const BADGES = (t) =>` | Renders lock, conflict, auto-complete, end-time, home-clash, finance, and health badges. |
| `const onFile = async (e) =>` | Runs OCR on an uploaded image and stores extracted text/analysis. |
| `const saveScan = async () =>` | Saves the OCR result as a task/backlog item with scan text and image. |
| `const quickAdd = () =>` | Opens the manual form with the current rounded time and date. |
| `const pinPad = (len, onDone, bioHandler) =>` | Renders the interactive PIN keypad, lock countdown, and optional biometric action. |
| `const unlockPanel = (which) =>` | Renders the protected Settings or Reports unlock panel. |
| `const isoD = (d) =>` | Builds an ISO date for a day cell in the current calendar month. |
| `const goM = (k) =>` | Moves the calendar by `k` months. |
| `const goW = (k) =>` | Moves the calendar by `k` weeks. |
| `const pick = (k) =>` | Selects a calendar date for the form or agenda. |
| `const dots = (date, selected, byDate = stripTasksByDate) =>` | Renders up to three priority dots and an overflow count for a calendar date. |

## Derived values and `useMemo`

These values are not functions; they are computed during `App` rendering.

| Name | Source computation / purpose |
|---|---|
| `tasks` (`useMemo`) | Copies and sorts `extras` by task time. |
| `allItems` | Concatenates scheduled tasks and backlog. |
| `anchors` (`useMemo`) | Computes meal anchor times from `MEALS` and `shift`. |
| `doses` (`useMemo`) | Applies persisted medication records to computed meal anchor times and per-dose offsets. |
| `todayDoses` (`useMemo`) | Filters `doses` by medication frequency for `selDate`. |
| `mealCards` (`useMemo`) | Groups selected-date doses by meal and omits empty meals. |
| `todayTasks` (`useMemo`) | Filters by selected date and hidden categories, then sorts by time/priority. |
| `vBacklog` (`useMemo`) | Removes backlog items in hidden categories. |
| `agendaCats` (`useMemo`) | Counts completed/pending tasks by category for the selected date. |
| `areaTiles`, `areaList` (`useMemo`) | Derive visible category counts and filtered/sorted area items. |
| `recentTitles` | Up to 40 distinct recent task titles, newest first. |
| `adh` | Seven-day per-medication adherence counts, percentages, and refill warnings. |
| `alarm` | First due task, scheduled notification, or medication reminder not snoozed/dismissed. |
| `repRows`, `expBy`, `catBy`, `pie`, `fRows` | Report filters and finance/chart datasets. |
| `dTot`, `dDone`, `dPct`, `monthTasks`, `doneRate`, `bestStreak`, `dashItems`, `wst` | Dashboard/report counts, streaks, next tasks, and working-hours statistics. |
| `dateBar`, `agendaChips`, `LoginScreen`, `SecurityPanel`, `Dash`, `ChartsView`, `ReportsView`, `SettingsView`, `Agenda`, `Cli`, `Health`, `areaControls`, `Areas` | JSX element values assembled inside `App`; these are render data, not reusable component functions. |

## Configuration objects and static data

These are configuration/data values, not callable functions.

| Name | Module | Purpose |
|---|---|---|
| `CHECKS`, `RULES` | `src/lib/validate.js` | Validation check implementations and Personal/default field rules. |
| `LIMITS`, `LABELS` | `src/lib/validate.js` | Validation length limits and field display labels. |
| `CATEGORY_CODES` | `src/lib/parse.js` | CLI code-to-category mapping used by the pure parser. |
| `MONTHS` | `src/lib/parse.js` | Month abbreviations used by the long-date parser. |
| `PRIORITY_WEIGHT` | `src/lib/priority.js` | Relative sort weights for High, Medium, and Low priority. |
| `LS_KEY` | `src/lib/storage.js` | Main persisted-data local-storage key. |
| `CODES`, `CODE_NAMES` | `src/App.jsx` | App category codes and display labels. |
| `SHORTCUTS` | `src/App.jsx` | Trailing-space task shortcuts for meetings, health, bills, chores, and other tasks. |
| `CLI_TPL`, `MON3` | `src/App.jsx` | Category CLI templates and month abbreviations. |
| `MEALS`, `DAYS`, `all7` | `src/App.jsx` / `src/hooks/useHealth.js` | Meal offsets, weekday labels, and default frequencies. |
| `TASK_CATEGORIES` | `src/App.jsx` | Code, label, and icon metadata for task entry categories. |
| `TASKS0`, `BACKLOG0`, `TX` | `src/App.jsx` | Initial tasks, backlog entries, and sample ledger transactions. |
| `C`, `CATS`, `REM_DEF`, `REM_OPTS`, `CURS`, `DEFAULT_WH`, `CREDIT_LIMIT` | `src/App.jsx` | Theme token references, categories, reminder defaults/options, currencies, work hours, and credit limit. |
| `CATEGORY_ACCENTS` | `src/lib/categoryColors.js` | Category-specific accent colors used by shared charts and UI surfaces. |
| `PRI_BG`, `DURS`, `PRI`, `PRI_COL`, `PAL`, `QUICK` | `src/App.jsx` | Priority colors, duration choices, sort weights, chart palette, and quick tasks. |
| `FONTS`, `PCSS` | `src/App.jsx` | Platform font stacks and platform/compact-mode CSS. |
| `LS_KEY`, `LAST_ACTIVE_KEY`, `MISSED_PENDING_KEY` | `src/App.jsx` | Main, last-active, and pending-missed-reminder storage keys. |
| `SEC_KEY`, `choreRe`, `LIM` | `src/App.jsx` / `src/hooks/useSecurity.js` | Security storage key, chore matcher, and input limits. |
| `SHOPPING_UNITS` | `src/lib/shopping.js` | Supported shopping quantities: pieces, kilograms, grams, litres, and millilitres. |
| `NOW`, `TODAY`, `TODAY_STR` | `src/App.jsx` | Module-load date values used to seed sample tasks. Live app date is `todayNow`, derived from the clock state. |

## Features

- **Auto-complete:** Enabled by default; marks ended scheduled tasks complete. Health and Finance items are excluded. Tasks manually touched are excluded from automatic completion.
- **Draft auto-save:** The manual task date/time/duration/end-time fields are restored from and saved to `zs_draft` with a 400 ms delay.
- **Themes:** Dark, Light, and OLED themes update CSS variables and the browser theme color.
- **Compact mode:** Smaller text and spacing can be toggled; the Areas view also supports card/compact row layouts.
- **Show/hide sections:** Agenda category visibility can be toggled; hidden categories are excluded from task lists and reminder selection.
- **Burnout warning:** Heavy Fitness scheduling warns when the selected day or a rolling seven-day window exceeds three heavy workouts.
- **Home chore clash/rest warning:** Home tasks warn about another Home task within 30 minutes and when the time is inside the configured rest period.
- **Chore repeat:** Matching Home chores can repeat daily for seven entries or weekly for four entries.
- **Monthly bill repeat:** Finance tasks can repeat monthly for six entries.
- **Repeating task deletion:** Repeating tasks can delete only their occurrence or every future occurrence in the same series.
- **Task status:** Agenda/report data distinguishes Done, Skipped, Overdue, and Pending states.
- **Medication management:** Medications have meal offsets, weekday schedules, total-dose counts, taken-day records, and refill warnings.
- **Live time:** A shared second-resolution external store powers the countdown and current-time line without independent per-component polling.
- **PWA update prompt:** The app checks for service-worker updates on load, visibility changes, and at 30-minute intervals, then prompts to activate a waiting update.
- **Voice confirmation:** Speech recognition parses a task into a preview; the user confirms before saving.
- **Missed reminders:** On a later app open, due events are listed as missed; delivery by the browser while closed cannot be confirmed.
- **Notification Triggers:** Future browser triggers are scheduled only when feature detection succeeds; otherwise reminders remain page-dependent and no background delivery is simulated.
- **Lock-screen privacy:** Reminder and Medication notifications use generic ZenSchedule content when detail privacy is enabled. Task notification notes can be hidden separately by the task-note privacy setting. Both privacy defaults are enabled.
- **Native reminders:** The Capacitor local-notification scheduler reconciles reminders at app startup, on relevant state changes, and when the app becomes visible. This repository has `capacitor.config.json` but no committed `android/` project or `AndroidManifest.xml`; Android manifest permission declarations therefore are not present to inspect here.
- **Vault auto-lock:** Encrypted data can be locked after the app remains hidden for a selected 1, 5, 10, 15, 30, or 60 minutes (default five). Pending storage writes and in-flight Drive sync are drained before locking; on save/verification failure, the vault remains unlocked.
- **Emergency card:** Stores name, blood group, allergies, and key medications.
- **Vitals log:** Stores dated blood pressure, blood sugar, weight, or temperature readings.
- **History:** Displays earlier tasks and notification-log records, with delete/undo support.
- **Notification log and controls:** Reminder events are logged; active alarms can be snoozed for 15 minutes or dismissed. Optional browser notifications and read-aloud are available.
- **Receipt viewer:** Finance task receipt images can be opened in a viewer; images can be attached to finance entries.
- **Credit balance:** Tracks credit-funded expenses, an opening credit balance, payments, and a configured credit limit.
- **Shopping ledger:** Grocery items support quantity and unit values, bought state, purchase amounts, sorting, and linked expense rows.
- **Budget:** Tracks monthly expenses against an editable monthly budget.
- **Surplus:** Unallocated savings can be allocated to goals; goal overflow returns to surplus.
- **Drive auto-sync:** Optional Google Drive appdata record synchronization merges concurrent edits; Drive writes compare version metadata and are verified after upload. The first record write on a device requires a separate Drive safety copy and offers an image-free local download.
- **Record synchronization:** `src/lib/recordSync.js` provides validated per-record conversion, deterministic last-write-wins merging, conflict retries, stale-sync recovery gating, and post-write verification; the Drive hook commits merged local state before upload.
- **Task tombstones:** Scheduled tasks (`extras`) and backlog items use `useTombstoned`; app readers receive active `items`, while persistence, backup, and Drive snapshots include `rawItems`. Moving between the two lists preserves the logical task record, and deleting a task retains its completion/status keys and receipt images.
- **Tombstone purge:** At most once per 24 hours after startup hydration, `purgeState` purges task, medication, and notification-log tombstones older than 90 days only when the device synced to Drive within the same 90-day window. Otherwise it reports that a full resync is required and purges nothing. Orphaned task/medication state is removed with its parent; task images are deleted only after the purged snapshot persists. Active notification-log retention remains capped at 100 entries.
- **PIN lockout:** Five incorrect PIN attempts trigger a 30-second lockout; failure count and expiry are stored in `zs_lock`.
- **PIN lock vs. encryption:** PIN locking hides the app screen but does not encrypt plaintext device data. Settings recommends enabling device encryption for protection at rest.
- **Drive authentication recovery:** HTTP 401/403 responses clear the cached in-memory Drive token and ask the user to reconnect through Google sign-in.
- **Service worker:** `vite-plugin-pwa` generates the Workbox service worker and manifest from `vite.config.js`; registration code is emitted by the plugin.

## Known limitations and source observations

- Browser support for Notification Triggers is limited. Service-worker and page notification APIs provide best-effort delivery only; a PWA cannot promise reliable background notifications while closed.
- Medication records are now persisted and migrated by `src/lib/medications.js`; no separate hard-coded medication array is used by the health hook.
- Schema 9 adds `updatedAt` and `deleted` metadata to persisted record arrays. `extras`, `backlog`, medications, and `notifLog` use tombstone-aware storage; purge cleanup covers only task, medication, and `notifLog` tombstones.
- Voice parsing in `src/lib/voice.js` is English-only.
- The New task form and some remaining dialog and orchestration logic are still in `src/App.jsx`; the App-size refactor is ongoing.

## Function inventory coverage

This document inventories exported application functions and hooks, major module-level helpers, and named orchestration functions in `src/App.jsx`, including named `CHECKS` validator properties. `src/main.jsx` contains only the React root render and declares no named application function. Anonymous JSX event handlers, hook callbacks, array/Promise callbacks, and small nested state setters are intentionally omitted individually. `baseAmount` and `loadTess` are documented as aliases rather than duplicate implementations.
