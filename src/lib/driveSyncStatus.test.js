import { describe, expect, it } from "vitest";
import { deriveDriveSyncStatus } from "./driveSyncStatus";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 200 * DAY;

describe("deriveDriveSyncStatus", () => {
  it("shows no prior sync, no run, and zero counts for an empty status", () => {
    expect(deriveDriveSyncStatus({ now: NOW })).toEqual({
      lastSuccessfulSyncAt: null,
      lastResultMessage: "No sync run yet",
      pulled: 0,
      pushed: 0,
      rejected: 0,
      showOfflineWarning: false,
    });
  });

  it("derives the last run message and record counts", () => {
    expect(deriveDriveSyncStatus({
      lastSyncedAt: NOW - 2 * DAY,
      lastResult: {
        status: "synced",
        message: "Synced with Google Drive",
        pulled: 3,
        pushed: 2,
        rejected: [{ id: "invalid" }],
      },
      now: NOW,
    })).toEqual({
      lastSuccessfulSyncAt: NOW - 2 * DAY,
      lastResultMessage: "Success — Synced with Google Drive",
      pulled: 3,
      pushed: 2,
      rejected: 1,
      showOfflineWarning: false,
    });
  });

  it("shows the offline warning only after more than 60 days", () => {
    expect(deriveDriveSyncStatus({
      lastSyncedAt: NOW - 60 * DAY,
      now: NOW,
    }).showOfflineWarning).toBe(false);
    expect(deriveDriveSyncStatus({
      lastSyncedAt: NOW - 61 * DAY,
      now: NOW,
    }).showOfflineWarning).toBe(true);
    expect(deriveDriveSyncStatus({
      lastSyncedAt: null,
      now: NOW,
    }).showOfflineWarning).toBe(false);
  });

  it("labels the last error and keeps its rejected-record count", () => {
    expect(deriveDriveSyncStatus({
      lastResult: {
        status: "error",
        message: "Drive is unavailable",
        rejected: 2,
      },
      now: NOW,
    })).toMatchObject({
      lastResultMessage: "Error — Drive is unavailable",
      rejected: 2,
    });
  });
});
