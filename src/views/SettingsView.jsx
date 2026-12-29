import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Bell,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Database,
  Download,
  Fingerprint,
  Info,
  KeyRound,
  LockKeyhole,
  Settings2,
  Siren,
  Shield,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";
import { ListRow } from "../components/ListRow";
import { SegmentedControl } from "../components/SegmentedControl";
import { Toggle } from "../components/Toggle";
import { PinPad } from "../components/PinPad";
import { Sheet } from "../components/Sheet";
import { OptionPicker } from "../components/PickerSheet";
import { Badge } from "../components/Badge";
import { isImageDataUrl } from "../lib/imageStore";
import {
  SettingsGroup,
  SettingsCheckbox,
  SettingsEyeButton,
  SettingsHelpText,
  SettingsInput,
  SettingsRow,
  SettingsSection,
  SettingsTimePill,
  SettingsValuePill,
  NoteBox,
} from "../components/SettingsDesignSystem";
import { VAULT_AUTO_LOCK_OPTIONS } from "../lib/vaultAutoLock";

const SETTINGS_SECTIONS = {
  profile: "Profile",
  preferences: "Preferences",
  reminders: "Reminders",
  workingHours: "Working hours",
  security: "Security",
  data: "Data",
};

const SettingsInfoDetails = ({ label, children }) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="zs-settings-info-details">
      <IconButton
        icon={Info}
        label={`${open ? "Hide" : "Show"} ${label}`}
        aria-expanded={open}
        size={44}
        onClick={() => setOpen((visible) => !visible)}
      />
      {open && <div className="zs-settings-info-details__content">{children}</div>}
    </div>
  );
};

const notificationPermissionBadge = (permission, enabled) => {
  if (enabled && permission === "granted") {
    return { label: "Enabled", tone: "success" };
  }
  if (permission === "denied") {
    return { label: "Blocked", tone: "danger" };
  }
  return { label: "Not enabled", tone: "neutral" };
};

const TAB_ACCENTS = {
  Personal: "var(--blue)",
  Official: "var(--am)",
  Health: "var(--em)",
  Finance: "var(--blue)",
  Maintenance: "var(--red)",
};

export const ProfilePhotoRemoval = ({ profile, setProfile }) => {
  const [confirmingPhoto, setConfirmingPhoto] = useState(null);
  if (!isImageDataUrl(profile?.photo)) return null;
  const confirming = confirmingPhoto === profile.photo;

  const removePhoto = () => {
    setProfile((current) => {
      const next = { ...(current || {}) };
      delete next.photo;
      return next;
    });
    setConfirmingPhoto(null);
  };

  return (
    <div className="zs-settings-profile__photo-actions">
      {!confirming ? (
        <Button variant="secondary" size="sm" onClick={() => setConfirmingPhoto(profile.photo)}>
          Remove photo
        </Button>
      ) : (
        <div className="zs-settings-profile__photo-confirmation" role="group" aria-label="Confirm profile photo removal">
          <SettingsHelpText>Remove this profile photo?</SettingsHelpText>
          <div className="zs-settings-profile__photo-confirmation-actions">
            <Button variant="secondary" size="sm" onClick={() => setConfirmingPhoto(null)}>
              Keep photo
            </Button>
            <Button variant="danger" size="sm" onClick={removePhoto}>
              Remove photo
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export const NotificationSettingsCard = ({
  notifOn,
  permission,
  native,
  nativePermission,
  triggerSupported,
  triggerStatus,
  hideDetailsOnLockScreen,
  hideTaskNotesOnLockScreen,
  autoRead,
  onBrowserToggle,
  onOpenNativeSettings,
  onHideDetailsChange,
  onHideTaskNotesChange,
  onAutoReadChange,
  onTestNotification,
  onOpenCommands,
}) => {
  const [blockedHelp, setBlockedHelp] = useState(false);
  const [showReminderInfo, setShowReminderInfo] = useState(false);
  const browserBadge = notificationPermissionBadge(permission, notifOn);
  const nativeBadge = nativePermission === "granted"
    ? { label: "Enabled", tone: "success" }
    : nativePermission === "denied"
      ? { label: "Blocked", tone: "danger" }
      : { label: "Not enabled", tone: "neutral" };

  const browserToggle = async (enabled) => {
    const result = await onBrowserToggle(enabled);
    setBlockedHelp(enabled && result?.permission === "denied");
  };

  return (
    <div className="zs-settings-section__content">
      <SettingsGroup>
        <SettingsRow
          icon={Bell}
          title="Browser notifications"
          className="zs-settings-notification-status"
          subtitle={
            <span className="zs-settings-status-line">
              <Badge tone={browserBadge.tone}>{browserBadge.label}</Badge>
              {triggerStatus && triggerStatus !== "Browser notifications are off." && <span>{triggerStatus}</span>}
            </span>
          }
          variant="toggle"
          right={<Toggle checked={notifOn && permission === "granted"} onChange={browserToggle} label="" />}
        />
        {blockedHelp && (
          <SettingsRow variant="action">
            <NoteBox tone="warning" icon={AlertCircle}>
              <p role="alert">Notifications are blocked. Enable them in your browser&apos;s site settings, then come back.</p>
            </NoteBox>
            <SettingsInfoDetails label="notification setup instructions">
              <div className="zs-settings-info-details__copy">
                <p><strong>Chrome on Android:</strong> tap the lock/menu icon beside the address, open Permissions or Site settings, allow Notifications, then reload.</p>
                <p><strong>iOS PWA:</strong> open iOS Settings → ZenSchedule / this PWA, enable Notifications, then reopen the app.</p>
              </div>
            </SettingsInfoDetails>
          </SettingsRow>
        )}
        {native && (
          <SettingsRow
            icon={LockKeyhole}
            tone="success"
            title="Native reminders"
            subtitle={<Badge tone={nativeBadge.tone}>{nativeBadge.label}</Badge>}
            variant="info"
            right={nativePermission === "denied"
              ? <Button variant="secondary" size="sm" onClick={onOpenNativeSettings}>Open system settings</Button>
              : null}
          />
        )}
        <SettingsRow
          icon={LockKeyhole}
          title="Background reminders"
          subtitle="Reminders are checked when the app opens."
          right={<Badge tone={triggerSupported ? "success" : "neutral"}>{triggerSupported ? "Supported" : "Not supported"}</Badge>}
          variant="info"
        />
        <SettingsRow
          title="About reminders"
          variant="info"
          right={
            <IconButton
              icon={Info}
              label={showReminderInfo ? "Hide reminder details" : "Show reminder details"}
              aria-expanded={showReminderInfo}
              size={44}
              onClick={() => setShowReminderInfo((visible) => !visible)}
            />
          }
        />
        {showReminderInfo && (
          <SettingsRow variant="action">
            <SettingsHelpText>
              A PWA cannot reliably run while it is closed. Supported browsers may schedule notifications through the service worker, but the browser and device control delivery. Otherwise, reminders can only alert while ZenSchedule is open; missed or due reminders appear the next time it opens.
            </SettingsHelpText>
          </SettingsRow>
        )}
        <SettingsSection title="Notification tests & commands" className="zs-settings-section--notification-padded">
          <SettingsRow variant="action">
            <Button variant="secondary" size="sm" className="w-full [&>.zs-button__surface]:w-full" onClick={onTestNotification}>
              Send test notification
            </Button>
          </SettingsRow>
          <SettingsRow variant="action">
            <Button variant="secondary" size="sm" className="w-full [&>.zs-button__surface]:w-full" onClick={onOpenCommands}>
              Open CLI commands
            </Button>
          </SettingsRow>
        </SettingsSection>
      </SettingsGroup>

      <SettingsGroup>
        {[
          {
            checked: hideDetailsOnLockScreen,
            onChange: onHideDetailsChange,
            label: "Hide details on lock screen",
            description: "Use generic reminder text on the lock screen.",
          },
          {
            checked: hideTaskNotesOnLockScreen,
            onChange: onHideTaskNotesChange,
            label: "Hide task notes on lock screen",
            description: "Hide task notes while keeping the task title private.",
          },
          {
            checked: autoRead,
            onChange: onAutoReadChange,
            label: "Read reminders aloud",
            description: "Use spoken audio when a reminder is due.",
          },
        ].map((toggle) => (
          <SettingsRow
            key={toggle.label}
            title={toggle.label}
            subtitle={toggle.description}
            variant="toggle"
            right={<Toggle checked={toggle.checked} onChange={toggle.onChange} label="" />}
          />
        ))}
      </SettingsGroup>
      {!hideTaskNotesOnLockScreen && (
        <NoteBox tone="warning" icon={AlertCircle}>
          Task reminders may still show notes on the lock screen if task-note hiding is off.
        </NoteBox>
      )}
    </div>
  );
};

export const SettingsView = ({ data, actions, lockedContent, expandProfileSection = false }) => {
  const restoreInput = useRef(null);
  const profilePhotoInput = useRef(null);
  const pinPadRef = useRef(null);
  const [vaultPassphrase, setVaultPassphrase] = useState("");
  const [vaultConfirmed, setVaultConfirmed] = useState(false);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultError, setVaultError] = useState("");
  const [vaultVisible, setVaultVisible] = useState(false);
  const [changeOpen, setChangeOpen] = useState(false);
  const [oldPassphrase, setOldPassphrase] = useState("");
  const [newPassphrase, setNewPassphrase] = useState("");
  const [confirmPassphrase, setConfirmPassphrase] = useState("");
  const [changeBusy, setChangeBusy] = useState(false);
  const [changeError, setChangeError] = useState("");
  const [disableOpen, setDisableOpen] = useState(false);
  const [disablePassphrase, setDisablePassphrase] = useState("");
  const [disableBusy, setDisableBusy] = useState(false);
  const [disableError, setDisableError] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState({});
  const [encryptionOpen, setEncryptionOpen] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);
  const [eraseDataOpen, setEraseDataOpen] = useState(false);
  const [eraseDataText, setEraseDataText] = useState("");
  const [activeSection, setActiveSection] = useState(() => expandProfileSection ? "profile" : null);

  useEffect(() => {
    if (!activeSection) return undefined;
    window.history.pushState(
      { ...(window.history.state || {}), zsSettingsSection: activeSection },
      "",
      window.location.href,
    );
    const returnToSettings = () => setActiveSection(null);
    const handleAndroidBack = (event) => {
      event.preventDefault();
      setActiveSection(null);
      if (window.history.state?.zsSettingsSection) window.history.back();
    };
    window.addEventListener("popstate", returnToSettings);
    document.addEventListener("backbutton", handleAndroidBack);
    return () => {
      window.removeEventListener("popstate", returnToSettings);
      document.removeEventListener("backbutton", handleAndroidBack);
    };
  }, [activeSection]);

  if (lockedContent) return lockedContent;

  const {
    CURS,
    DEFAULT_WH,
    REM_DEF,
    REM_OPTS,
    autoRead,
    autoLockMinutes,
    baseCur,
    bioAvail,
    bioOn,
    effSpan,
    effWH,
    emg,
    fmt,
    hideDetailsOnLockScreen,
    hideTaskNotesOnLockScreen,
    hm,
    isOverridden,
    lockRemain,
    notifOn,
    native,
    nativePermission,
    perm,
    padBusy,
    padErr,
    padShake,
    padVal,
    pin,
    profile,
    remDef,
    repLock,
    restE,
    restS,
    secLen,
    setLock,
    setup,
    fontSize,
    triggerStatus,
    triggerSupported,
    vaultActive,
    workHrs,
  } = data;
  const {
    backupJson,
    changeVaultPassphrase,
    chooseMode,
    clearAll,
    disableDeviceEncryption,
    setBrowserNotifications,
    openNativeSettings,
    setHideTaskNotesOnLockScreen,
    testNotif,
    enableDeviceEncryption,
    p2,
    padPress,
    removePin,
    resetPad,
    restoreJson,
    setAutoRead,
    setAutoLockMinutes,
    setBaseCur,
    setEmgO,
    setHideDetailsOnLockScreen,
    setIsOverridden,
    setMCur,
    setPadVal,
    setProfile,
    setNotifO,
    setRemDef,
    setRestE,
    setRestS,
    setSetLock,
    setSetup,
    setFontSize,
    setWorkHrs,
    setRepLock,
    setupDone,
  } = actions;

  const pinOptions = [
    { value: "pin", label: "PIN code", icon: KeyRound },
    { value: "bio", label: "Biometrics", icon: Fingerprint, disabled: !bioAvail || !pin },
  ];
  const openPinPad = () => {
    setSetup({ stage: "enter", first: "", len: 4 });
    resetPad();
    requestAnimationFrame(() => {
      pinPadRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };
  const profileInitials = (profile?.name || "Your profile")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "YP";
  const profileSubtitle = profile?.email || profile?.phone || "Add your details";
  const settingsSummaries = {
    preferences: `${baseCur} · ${fontSize} text · rest ${p2(restS)}–${p2(restE)}`,
    reminders: notifOn && perm === "granted" ? "Notifications on" : "Notifications off",
    workingHours: `${fmt(effWH.start)}–${fmt(effWH.end)} · ${hm(effSpan)}/day`,
    security: pin ? `${bioOn ? "Biometrics + PIN" : "PIN enabled"} · ${setLock ? "locked" : "unlocked"}` : "No PIN set",
    data: vaultActive ? "Encrypted · backup & restore" : "Backup, restore & encryption",
  };
  const backToSettings = () => {
    const hasHistoryEntry = window.history.state?.zsSettingsSection;
    setActiveSection(null);
    if (hasHistoryEntry) window.history.back();
  };
  const allergyCount = emg?.allergies
    ? emg.allergies.split(",").filter((allergy) => allergy.trim()).length
    : 0;
  const emergencySummary = emg?.blood || emg?.allergies || emg?.conditions
    ? (
      <span className="zs-settings-emergency-chips">
        {emg?.blood && <span className="zs-settings-emergency-chip">Blood {emg.blood}</span>}
        {allergyCount > 0 && (
          <span className="zs-settings-emergency-chip">
            {allergyCount} {allergyCount === 1 ? "allergy" : "allergies"}
          </span>
        )}
        {emg?.conditions && <span className="zs-settings-emergency-chip">Conditions</span>}
      </span>
    )
    : "Add blood group, allergies and conditions";
  const openProfile = () => {
    setProfileDraft(profile || {});
    setProfileOpen(true);
  };
  const changeProfilePhoto = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setProfile({ ...(profile || {}), photo: String(reader.result || "") });
    reader.readAsDataURL(file);
  };
  const profileField = (key, label, type = "text", placeholder = "") => (
    <SettingsInput
      label={label}
      type={type}
      value={profileDraft[key] || ""}
      placeholder={placeholder}
      onChange={(event) => setProfileDraft((current) => ({ ...current, [key]: event.target.value }))}
    />
  );
  const enableDeviceEncryptionAction = async () => {
    if (!vaultPassphrase || !vaultConfirmed || vaultBusy) return;
    setVaultBusy(true);
    setVaultError("");
    try {
      await enableDeviceEncryption(vaultPassphrase);
      setVaultPassphrase("");
      setVaultConfirmed(false);
    } catch (error) {
      setVaultError(error.message || "Device encryption could not be enabled.");
    } finally {
      setVaultBusy(false);
    }
  };
  const changeVaultPassphraseAction = async () => {
    if (changeBusy) return;
    if (!oldPassphrase || !newPassphrase || newPassphrase !== confirmPassphrase) {
      setChangeError(newPassphrase !== confirmPassphrase
        ? "New passphrases do not match."
        : "Enter your current and new passphrases.");
      return;
    }
    setChangeBusy(true);
    setChangeError("");
    try {
      await changeVaultPassphrase(oldPassphrase, newPassphrase);
      setOldPassphrase("");
      setNewPassphrase("");
      setConfirmPassphrase("");
      setChangeOpen(false);
    } catch (error) {
      setChangeError(error?.name === "OperationError"
        ? "Current passphrase is incorrect."
        : "Passphrase could not be changed.");
    } finally {
      setChangeBusy(false);
    }
  };
  const disableDeviceEncryptionAction = async () => {
    if (!disablePassphrase || disableBusy) return;
    setDisableBusy(true);
    setDisableError("");
    try {
      await disableDeviceEncryption(disablePassphrase);
      setDisableOpen(false);
      setDisablePassphrase("");
    } catch (error) {
      setDisableError(error?.name === "OperationError"
        ? "Current passphrase is incorrect."
        : "Encryption could not be turned off. Your encrypted data was left unchanged.");
    } finally {
      setDisableBusy(false);
    }
  };

  return (
    <div className="zs-settings-screen">
      {!activeSection ? (
        <>
          <h2 className="zs-settings-screen-title">Settings</h2>
          <div className="zs-settings-profile-header">
            <button
              type="button"
              className="zs-settings-profile-header__avatar"
              aria-label="Manage profile photo"
              onClick={() => setActiveSection("profile")}
            >
              {isImageDataUrl(profile?.photo)
                ? <img src={profile.photo} alt="" className="zs-settings-profile__avatar-image" />
                : <span className="zs-settings-profile-initials">{profileInitials}</span>}
            </button>
            <span className="zs-settings-profile-header__name">{profile?.name || "Your profile"}</span>
            <Button
              variant="secondary"
              size="sm"
              className="zs-settings-profile-header__edit"
              aria-label="Edit profile"
              onClick={openProfile}
            >
              Edit
            </Button>
          </div>
          <SettingsGroup indicator="danger">
            <SettingsRow
              icon={Siren}
              tone="danger"
              title="Emergency card"
              subtitle={emergencySummary}
              variant="navigation"
              onClick={() => setEmgO(true)}
              className="zs-settings-row--emergency"
            />
          </SettingsGroup>
          <SettingsGroup className="zs-settings-navigation">
            {[
              ["preferences", "Preferences", Settings2],
              ["reminders", "Reminders", Bell],
              ["workingHours", "Working hours", Clock3],
              ["security", "Security", Shield],
              ["data", "Data", Database],
            ].map(([section, title, icon]) => (
              <SettingsRow
                key={section}
                icon={icon}
                title={title}
                subtitle={settingsSummaries[section]}
                variant="navigation"
                onClick={() => setActiveSection(section)}
              />
            ))}
          </SettingsGroup>
        </>
      ) : (
        <div className="zs-settings-page-header">
          <IconButton
            icon={ChevronLeft}
            label="Back to Settings"
            size={44}
            onClick={backToSettings}
          />
          <h2 className="zs-settings-screen-title">{SETTINGS_SECTIONS[activeSection]}</h2>
        </div>
      )}

      {activeSection === "profile" && (
        <SettingsGroup>
          <div className="zs-settings-profile">
            <button
              type="button"
              aria-label="Change profile photo"
              onClick={() => profilePhotoInput.current?.click()}
              className="zs-settings-profile__avatar"
            >
              {isImageDataUrl(profile?.photo)
                ? <img src={profile.photo} alt="" className="zs-settings-profile__avatar-image" />
                : <span className="zs-settings-profile-initials">{profileInitials}</span>}
              <span className="zs-settings-profile__camera">
                <Camera aria-hidden="true" size={15} />
              </span>
            </button>
            <input ref={profilePhotoInput} type="file" accept="image/*" hidden onChange={changeProfilePhoto} />
            <ProfilePhotoRemoval profile={profile} setProfile={setProfile} />
            <p className="zs-settings-profile__name">{profile?.name || "Your profile"}</p>
            <p className="zs-settings-profile__subtitle">{profileSubtitle}</p>
            <Button
              variant="secondary"
              size="sm"
              className="zs-settings-profile__edit"
              onClick={openProfile}
            >
              Edit profile
            </Button>
          </div>
        </SettingsGroup>
      )}

      {activeSection === "preferences" && <div className="zs-settings-detail-content">
        <SettingsGroup>
          <SettingsRow
            title="Base currency"
            variant="value"
            right={
              <SettingsValuePill
                label="Base currency"
                ariaLabel="Base currency"
                value={baseCur}
                onChange={(currency) => { setBaseCur(currency); setMCur(currency); }}
                options={CURS.map((currency) => ({ value: currency, label: currency }))}
              />
            }
          />
          <SettingsRow
            title="Rest period"
            variant="value"
            className="zs-settings-row--rest-period"
            right={
              <div className="flex items-center gap-0">
                <SettingsValuePill
                  label="Rest period start"
                  ariaLabel="Rest period start"
                  value={restS}
                  onChange={(hour) => setRestS(+hour)}
                  options={Array.from({ length: 24 }, (_, hour) => ({ value: hour, label: `${p2(hour)}:00` }))}
                />
                <span aria-hidden="true" className="zs-settings-muted">{"\u2013"}</span>
                <SettingsValuePill
                  label="Rest period end"
                  ariaLabel="Rest period end"
                  value={restE}
                  onChange={(hour) => setRestE(+hour)}
                  options={Array.from({ length: 24 }, (_, hour) => ({ value: hour, label: `${p2(hour)}:00` }))}
                />
              </div>
            }
          />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            title="Default reminders"
            subtitle="Before a task; can be changed on each task"
            variant="info"
          />
            {Object.keys(REM_DEF).map((group) => (
              <SettingsRow
                key={group}
                leading={
                  <span
                    aria-hidden="true"
                    className="zs-settings-category-leading"
                    style={{ background: `color-mix(in srgb, ${TAB_ACCENTS[group]} 12%, var(--card))` }}
                  >
                    <span className="zs-settings-category-dot" style={{ background: TAB_ACCENTS[group] }} />
                  </span>
                }
                title={group === "Official" ? "Work / Official" : group}
                variant="value"
                right={
                  <OptionPicker
                    label={`${group} default reminder`}
                    ariaLabel={`${group} default reminder`}
                    value={remDef[group]}
                    onChange={(minutes) => setRemDef((current) => ({ ...current, [group]: +minutes }))}
                    options={REM_OPTS.map(([value, label]) => ({ value, label }))}
                    className="zs-settings-value-pill"
                  />
                }
              />
            ))}
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            title="Font size"
            subtitle="Scale text across ZenSchedule"
            variant="info"
            control={
              <SegmentedControl
                height={36}
                sliding
                value={fontSize}
                onChange={setFontSize}
                options={[
                  { value: "small", label: "Small" },
                  { value: "medium", label: "Medium" },
                  { value: "large", label: "Large" },
                ]}
              />
            }
          />
        </SettingsGroup>
      </div>}

      {activeSection === "workingHours" && <div className="zs-settings-detail-content">
        <SettingsGroup>
          <SettingsRow
            title="Override working hours"
            subtitle={`${fmt(effWH.start)}–${fmt(effWH.end)} · ${hm(effSpan)}/day`}
            variant="toggle"
            right={<Toggle checked={isOverridden} onChange={setIsOverridden} label="" />}
          />
          {isOverridden && (
            <>
              <SettingsRow
                title="Custom hours"
                variant="value"
                right={
                  <span className="zs-settings-working-hours">
                    <SettingsTimePill
                      label="Start time"
                      ariaLabel="Start time"
                      value={workHrs.start}
                      onChange={(minutes) => setWorkHrs({ ...workHrs, start: minutes })}
                    />
                    <span aria-hidden="true" className="zs-settings-muted">{"\u2013"}</span>
                    <SettingsTimePill
                      label="End time"
                      ariaLabel="End time"
                      value={workHrs.end}
                      onChange={(minutes) => setWorkHrs({ ...workHrs, end: minutes })}
                    />
                  </span>
                }
              />
            <SettingsRow variant="action">
              <Button variant="secondary" size="sm" className="w-full [&>.zs-button__surface]:w-full" onClick={() => setWorkHrs({ ...DEFAULT_WH })}>
                Reset custom hours to default
              </Button>
            </SettingsRow>
            </>
          )}
        </SettingsGroup>
      </div>}

      {activeSection === "reminders" && <div className="zs-settings-detail-content">
          <NotificationSettingsCard
            notifOn={notifOn}
            permission={perm}
            native={native}
            nativePermission={nativePermission}
            triggerSupported={triggerSupported}
            triggerStatus={triggerStatus}
            hideDetailsOnLockScreen={hideDetailsOnLockScreen}
            hideTaskNotesOnLockScreen={hideTaskNotesOnLockScreen}
            autoRead={autoRead}
            onBrowserToggle={setBrowserNotifications}
            onOpenNativeSettings={openNativeSettings}
            onHideDetailsChange={setHideDetailsOnLockScreen}
            onHideTaskNotesChange={setHideTaskNotesOnLockScreen}
            onAutoReadChange={setAutoRead}
            onTestNotification={testNotif}
            onOpenCommands={() => setNotifO(true)}
          />
      </div>}

      {activeSection === "security" && <div className="zs-settings-detail-content">
        <SettingsGroup>
          <SettingsRow
            title="Sign-in method"
            variant="info"
            control={
              <div className="zs-settings-sheet-stack">
                <SegmentedControl
                  height={36}
                  sliding
                  options={pinOptions}
                  value={bioOn ? "bio" : "pin"}
                  onChange={chooseMode}
                />
                {pin && bioAvail && (
                  <SettingsHelpText>
                    Your PIN always works as a backup if fingerprint or face recognition fails.
                  </SettingsHelpText>
                )}
                {(!pin || !bioAvail) && (
                  <NoteBox>
                    {!pin ? "Set a PIN first" : "Biometrics are not available on this device or browser"}
                  </NoteBox>
                )}
              </div>
            }
          />
          {setup ? (
            <SettingsRow variant="action">
              <div className="zs-settings-sheet-stack">
                <p className="zs-settings-dialog-title">
                  {setup.stage === "enter" ? "Enter a new " + setup.len + "-digit PIN" : "Confirm your PIN"}
                </p>
                <div ref={pinPadRef}>
                  <PinPad len={setup.len} padVal={padVal} padErr={padErr} lockRemain={lockRemain} padShake={padShake} padBusy={padBusy} onDigit={(digit) => padPress(digit, setup.len, setupDone)} onDelete={() => setPadVal((value) => value.slice(0, -1))} onBiometric={null} />
                </div>
                <Button variant="secondary" size="sm" className="w-full [&>.zs-button__surface]:w-full" onClick={() => { setSetup(null); resetPad(); }}>Cancel</Button>
              </div>
            </SettingsRow>
          ) : (
            <SettingsRow
              icon={KeyRound}
              title={pin ? "Change PIN" : "Set PIN"}
              variant="navigation"
              onClick={openPinPad}
            />
          )}
          {pin && !setup && <SettingsRow title="Remove PIN" danger variant="navigation" onClick={removePin} />}
          {pin && (
            <>
              <SettingsRow
                title="Require PIN to open Settings"
                variant="toggle"
                right={<Toggle checked={setLock} onChange={setSetLock} label="" />}
              />
              <SettingsRow
                title="Require PIN to open Reports"
                variant="toggle"
                right={<Toggle checked={repLock} onChange={setRepLock} label="" />}
              />
            </>
          )}
          {!vaultActive && (
            <SettingsRow variant="action">
              <NoteBox tone="warning">
                <div className="zs-settings-warning-content">
                  <span>PIN does not encrypt your data.</span>
                  <SettingsInfoDetails label="Why a PIN is not data encryption">
                    A PIN only hides the app screen. Encrypt data on this device to protect stored information if someone accesses this device.
                  </SettingsInfoDetails>
                </div>
              </NoteBox>
            </SettingsRow>
          )}
          <SettingsRow
            title="Lock encrypted data after app is hidden"
            subtitle="Applies to encrypted data on this device. Default 5 minutes."
            variant="value"
            right={
              <SettingsValuePill
                label="Vault auto-lock time"
                ariaLabel="Vault auto-lock time"
                value={autoLockMinutes}
                onChange={setAutoLockMinutes}
                options={VAULT_AUTO_LOCK_OPTIONS.map((minutes) => ({ value: minutes, label: `${minutes} min` }))}
              />
            }
          />
        </SettingsGroup>
      </div>}

      {activeSection === "data" && <div className="zs-settings-detail-content">
        <SettingsGroup>
          <SettingsRow
            icon={LockKeyhole}
            title="Encrypt data on this device"
            subtitle={vaultActive ? "Encrypted · tap to manage" : "Protect stored information on this device"}
            variant="navigation"
            onClick={() => setEncryptionOpen((open) => !open)}
            ariaExpanded={encryptionOpen}
            right={<ChevronRight aria-hidden="true" size={18} style={{ transform: encryptionOpen ? "rotate(90deg)" : undefined }} />}
          />
          <SettingsRow variant="action">
            <NoteBox tone="warning" icon={AlertCircle}>
              <div className="zs-settings-warning-content">
                <span>Forgotten passphrases cannot be recovered.</span>
                <SettingsInfoDetails label="More about forgotten passphrases">
                  Only a backup file can restore data if you lose the vault passphrase.
                </SettingsInfoDetails>
              </div>
            </NoteBox>
          </SettingsRow>
          {encryptionOpen && (vaultActive ? (
            <>
              <SettingsRow
                title="Status"
                variant="info"
                right={<Badge tone="success"><LockKeyhole aria-hidden="true" size={14} />Encrypted</Badge>}
              />
              <SettingsRow variant="action">
                <div className="zs-settings-sheet-stack">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full [&>.zs-button__surface]:w-full"
                    onClick={() => setChangeOpen((open) => !open)}
                  >
                    Change passphrase
                  </Button>
                  {changeOpen && (
                    <>
                      {[
                        ["Current passphrase", oldPassphrase, setOldPassphrase],
                        ["New passphrase", newPassphrase, setNewPassphrase],
                        ["Confirm new passphrase", confirmPassphrase, setConfirmPassphrase],
                      ].map(([label, value, setter]) => (
                        <SettingsInput
                          key={label}
                          label={label}
                          type={vaultVisible ? "text" : "password"}
                          autoComplete="new-password"
                          value={value}
                          onChange={(event) => setter(event.target.value)}
                        >
                          <SettingsEyeButton visible={vaultVisible} onToggle={() => setVaultVisible((visible) => !visible)} />
                        </SettingsInput>
                      ))}
                      {changeError && <p role="alert" className="zs-settings-error">{changeError}</p>}
                      <Button
                        variant="primary"
                        size="sm"
                        className="w-full [&>.zs-button__surface]:w-full"
                        disabled={changeBusy || !oldPassphrase || !newPassphrase || newPassphrase !== confirmPassphrase}
                        onClick={changeVaultPassphraseAction}
                      >
                        {changeBusy ? "Changing passphrase…" : "Update passphrase"}
                      </Button>
                    </>
                  )}
                  <Button
                    variant="danger"
                    size="sm"
                    className="w-full [&>.zs-button__surface]:w-full"
                    onClick={() => setDisableOpen(true)}
                  >
                    Turn off encryption
                  </Button>
                </div>
              </SettingsRow>
            </>
          ) : (
            <>
              <SettingsRow variant="action">
                <SettingsInput
                  label="Vault passphrase"
                  type={vaultVisible ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={vaultPassphrase}
                  onChange={(event) => setVaultPassphrase(event.target.value)}
                >
                  <SettingsEyeButton visible={vaultVisible} onToggle={() => setVaultVisible((visible) => !visible)} />
                </SettingsInput>
              </SettingsRow>
              <SettingsRow variant="action">
                <SettingsCheckbox
                  required
                  checked={vaultConfirmed}
                  onChange={(event) => setVaultConfirmed(event.target.checked)}
                  label="I understand that a forgotten vault passphrase cannot be recovered."
                />
              </SettingsRow>
              {vaultError && <SettingsRow variant="action"><p role="alert" className="zs-settings-error">{vaultError}</p></SettingsRow>}
              <SettingsRow variant="action">
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full [&>.zs-button__surface]:w-full"
                  disabled={!vaultPassphrase || !vaultConfirmed || vaultBusy}
                  onClick={enableDeviceEncryptionAction}
                >
                  {vaultBusy ? "Downloading backup and encrypting…" : "Enable encryption"}
                </Button>
              </SettingsRow>
            </>
          ))}
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            icon={Download}
            title="Export my data"
            variant="navigation"
            onClick={backupJson}
          />
          <SettingsRow
            icon={Database}
            title="Backup & restore"
            variant="navigation"
            onClick={() => setDataOpen(true)}
          />
        </SettingsGroup>

        <SettingsGroup className="zs-settings-danger-group">
          <SettingsRow
            icon={Trash2}
            title="Erase all data"
            danger
            tone="danger"
            variant="action"
          >
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              className="w-full [&>.zs-button__surface]:w-full"
              onClick={() => { setEraseDataText(""); setEraseDataOpen(true); }}
            >
              Erase all data
            </Button>
          </SettingsRow>
        </SettingsGroup>
      </div>}
      {profileOpen && (
        <Sheet
          className="zs-profile-sheet"
          title="Edit profile"
          onClose={() => setProfileOpen(false)}
          footer={
            <Button
              className="w-full"
              onClick={() => {
                setProfile({
                  ...profileDraft,
                  language: profileDraft.language || "English",
                  timezone: profileDraft.timezone || "Local time",
                });
                setProfileOpen(false);
              }}
            >
              Save profile
            </Button>
          }
        >
          <div className="zs-settings-sheet-stack">
            {profileField("name", "Name")}
            {profileField("email", "Email", "email", "name@example.com")}
            {profileField("phone", "Phone", "tel", "+94 77 123 4567")}
            {profileField("dob", "Date of birth", "date")}
            <div className="zs-profile-picker-field">
              <span className="zs-profile-picker-field__label">Gender (optional)</span>
              <OptionPicker
                label="Gender"
                ariaLabel="Gender"
                className="zs-profile-field-picker"
                value={profileDraft.gender || ""}
                onChange={(gender) => setProfileDraft((current) => ({ ...current, gender }))}
                options={[
                  { value: "", label: "Not specified" },
                  { value: "Female", label: "Female" },
                  { value: "Male", label: "Male" },
                  { value: "Non-binary", label: "Non-binary" },
                  { value: "Prefer not to say", label: "Prefer not to say" },
                ]}
              />
            </div>
            <div className="zs-profile-picker-field">
              <span className="zs-profile-picker-field__label">Language</span>
              <OptionPicker
                label="Language"
                ariaLabel="Language"
                className="zs-profile-field-picker"
                value={profileDraft.language || "English"}
                onChange={(language) => setProfileDraft((current) => ({ ...current, language }))}
                options={["English", "Sinhala", "Tamil"].map((language) => ({ value: language, label: language }))}
              />
            </div>
            <div className="zs-profile-picker-field">
              <span className="zs-profile-picker-field__label">Timezone</span>
              <OptionPicker
                label="Timezone"
                ariaLabel="Timezone"
                className="zs-profile-field-picker"
                value={profileDraft.timezone || "Local time"}
                onChange={(timezone) => setProfileDraft((current) => ({ ...current, timezone }))}
                options={["Local time", "UTC", "Asia/Colombo", "Asia/Kolkata", "Europe/London", "America/New_York"].map((timezone) => ({ value: timezone, label: timezone }))}
              />
            </div>
          </div>
        </Sheet>
      )}
      {dataOpen && (
        <Sheet title="Backup & restore" onClose={() => setDataOpen(false)}>
          <SettingsHelpText>
            Download a backup of your local data or restore a previously downloaded ZenSchedule backup.
          </SettingsHelpText>
          <div className="zs-settings-sheet-actions">
            <Button variant="secondary" icon={Download} onClick={backupJson}>Backup</Button>
            <Button variant="secondary" icon={Upload} onClick={() => restoreInput.current?.click()}>Restore</Button>
          </div>
        </Sheet>
      )}
      {eraseDataOpen && (
        <Sheet
          title="Erase all data"
          onClose={() => setEraseDataOpen(false)}
          footer={
            <Button
              variant="danger"
              className="w-full"
              disabled={eraseDataText !== "DELETE"}
              onClick={() => {
                setEraseDataOpen(false);
                clearAll();
              }}
            >
              Erase all data
            </Button>
          }
        >
          <SettingsHelpText>
            This permanently deletes all ZenSchedule data on this device. Type DELETE to confirm.
          </SettingsHelpText>
          <SettingsInput
            value={eraseDataText}
            onChange={(event) => setEraseDataText(event.target.value)}
            placeholder="DELETE"
            ariaLabel="Type DELETE to confirm"
            autoCapitalize="characters"
          />
        </Sheet>
      )}
      {disableOpen && (
        <Sheet title="Turn off encryption" onClose={() => !disableBusy && setDisableOpen(false)}>
          <SettingsHelpText>
            Your data will be stored unencrypted on this device. An encrypted-state-safe plaintext backup will be downloaded first.
          </SettingsHelpText>
          <SettingsInput
            label="Current vault passphrase"
            type="password"
            autoComplete="current-password"
            value={disablePassphrase}
            onChange={(event) => setDisablePassphrase(event.target.value)}
          />
          {disableError && <p role="alert" className="zs-settings-error">{disableError}</p>}
          <Button
            variant="danger"
            className="w-full [&>.zs-button__surface]:w-full"
            disabled={!disablePassphrase || disableBusy}
            onClick={disableDeviceEncryptionAction}
          >
            {disableBusy ? "Downloading backup and turning off…" : "Turn off encryption"}
          </Button>
        </Sheet>
      )}
    </div>
  );
};
