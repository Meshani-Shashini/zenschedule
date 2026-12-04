import { describe, expect, it } from "vitest";
import { decideSync } from "./driveSync";

const makeInput = (overrides = {}) => ({
  localUpdatedAt: 1000,
  remoteUpdatedAt: 900,
  remoteExists: true,
  lastSyncedAt: 500,
  remoteEncrypted: false,
  localHasData: true,
  ...overrides,
});

describe("decideSync", () => {
  it.each([
    ["no remote with local data", { remoteExists: false, localHasData: true }, "upload"],
    ["no remote with empty local data", { remoteExists: false, localHasData: false }, "upload"],
    ["remote newer", { localUpdatedAt: 100, remoteUpdatedAt: 200 }, "restore"],
    ["local newer", { localUpdatedAt: 200, remoteUpdatedAt: 100 }, "upload"],
    ["equal timestamps", { localUpdatedAt: 100, remoteUpdatedAt: 100 }, "upload"],
    ["both timestamps missing", { localUpdatedAt: undefined, remoteUpdatedAt: undefined }, "upload"],
    ["missing local timestamp", { localUpdatedAt: undefined, remoteUpdatedAt: 200 }, "restore"],
    ["missing remote timestamp", { localUpdatedAt: 200, remoteUpdatedAt: undefined }, "upload"],
    ["zero and NaN timestamps", { localUpdatedAt: 0, remoteUpdatedAt: Number.NaN }, "upload"],
    ["remote ahead by less than one second", { localUpdatedAt: 1000, remoteUpdatedAt: 1500 }, "restore"],
    ["newer encrypted remote", { localUpdatedAt: 100, remoteUpdatedAt: 200, remoteEncrypted: true }, "ask"],
    ["encrypted remote before a local upload", { localUpdatedAt: 200, remoteUpdatedAt: 100, remoteEncrypted: true }, "ask"],
  ])("%s selects %s", (_name, overrides, action) => {
    expect(decideSync(makeInput(overrides))).toEqual({ action });
  });

  it("uses the timestamp winner on a first sync even when both devices have data", () => {
    // NOTE: possible data-loss risk — with no last sync, the newer timestamp silently replaces the other device's data.
    expect(decideSync(makeInput({
      localUpdatedAt: 200,
      remoteUpdatedAt: 300,
      lastSyncedAt: null,
      localHasData: true,
    }))).toEqual({ action: "restore" });
  });

  it("does not use lastSyncedAt to detect a two-sided edit conflict", () => {
    // NOTE: possible data-loss risk — both sides may have changed since this marker, but the newer timestamp wins.
    expect(decideSync(makeInput({
      localUpdatedAt: 300,
      remoteUpdatedAt: 400,
      lastSyncedAt: 100,
      localHasData: true,
    }))).toEqual({ action: "restore" });
  });
});
