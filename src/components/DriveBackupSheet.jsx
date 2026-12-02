import { useState } from "react";
import { CloudOff, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { AlertTriangle, Check, Cloud, Info, X } from "./icons";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { IconButton } from "./IconButton";
import { ListRow } from "./ListRow";
import { Toggle } from "./Toggle";

const DESCRIPTION = "Sign in with your Google account to keep a private backup of your schedule. It is stored in a hidden app folder in your Google Drive and is used only by ZenSchedule.";

export const DriveBackupSheet = ({ open, connected, status, busy, error, linked, autoSync, onSync, onToggleAuto, onDisconnect, onClose }) => {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  if (!open) return null;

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
    </div>
  );
};
