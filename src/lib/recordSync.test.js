import { describe, expect, it, vi } from "vitest";
import { ConflictError, recordSync } from "./recordSync";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 200 * DAY;
const RECENT_SYNC = NOW - 2 * DAY;

const clone = (value) => value == null ? value : JSON.parse(JSON.stringify(value));
const record = (collection, id, fields = {}) => ({
  collection,
  id,
  updatedAt: NOW - DAY,
  deleted: false,
  ...fields,
});
const task = (id, title, updatedAt, deleted = false) => ({
  id,
  title,
  updatedAt,
  deleted,
});
const localState = (extras = [], fields = {}) => ({
  version: 9,
  savedAt: NOW,
  extras,
  backlog: [],
  done: {},
  skipped: {},
  touched: [],
  medications: [],
  ledger: [],
  habits: [],
  goals: [],
  checks: [],
  notifs: [],
  notifLog: [],
  vitals: [],
  ...fields,
});
const envelope = (records, deviceId = "remote-device") => ({
  format: "zs-records",
  v: 1,
  records,
  deviceId,
  writtenAt: NOW,
});

const makeTransport = (initial = null) => {
  let remote = clone(initial);
  let version = initial == null ? 0 : 1;
  let writeInterceptor = null;
  let readInterceptor = null;

  const transport = {
    read: vi.fn(async () => {
      if (readInterceptor) await readInterceptor();
      return remote == null ? null : { data: clone(remote), version };
    }),
    write: vi.fn(async (data, expectedVersion) => {
      const currentVersion = remote == null ? null : version;
      const handled = writeInterceptor && await writeInterceptor({
        data: clone(data),
        expectedVersion,
        current: clone(remote),
        setRemote(next) {
          remote = clone(next);
          version++;
        },
      });
      if (handled) return;
      if (expectedVersion !== currentVersion) throw new ConflictError();
      remote = clone(data);
      version++;
      return version;
    }),
  };

  return {
    transport,
    setWriteInterceptor: (interceptor) => { writeInterceptor = interceptor; },
    setReadInterceptor: (interceptor) => { readInterceptor = interceptor; },
    setRemote(next) { remote = clone(next); version++; },
    get remote() { return clone(remote); },
    get version() { return version; },
  };
};

const runSync = async (fake, initialState, options = {}) => {
  let committed = clone(initialState);
  const commitState = options.commitState || (async (state) => { committed = clone(state); });
  const result = await recordSync({
    transport: fake.transport,
    localState: initialState,
    commitState,
    canSync: options.canSync,
    lastSyncedAt: options.lastSyncedAt === undefined ? RECENT_SYNC : options.lastSyncedAt,
    recovery: options.recovery,
    deviceId: options.deviceId || "test-device",
    passphrase: options.passphrase,
    encryptRemote: options.encryptRemote,
    decrypt: options.decrypt,
    encrypt: options.encrypt,
    clock: () => NOW,
  });
  return { result, state: committed };
};

describe("recordSync", () => {
  it.each([["A then B", ["A", "B"]], ["B then A", ["B", "A"]]])(
    "converges two devices in %s order",
    async (_label, order) => {
      const baseline = task("base", "Baseline", NOW - 20);
      const fake = makeTransport(envelope([
        record("tasks", baseline.id, { ...baseline, state: "scheduled" }),
      ]));
      const devices = {
        A: localState([baseline, task("from-A", "Device A", NOW - 10)]),
        B: localState([baseline, task("from-B", "Device B", NOW - 5)]),
      };

      for (const id of order) {
        const { result, state } = await runSync(fake, devices[id]);
        expect(result.status).toBe("synced");
        devices[id] = state;
      }
      for (const id of ["A", "B"]) {
        const { result, state } = await runSync(fake, devices[id]);
        expect(result.status).toBe("synced");
        devices[id] = state;
      }

      for (const state of Object.values(devices)) {
        expect(state.extras.map((item) => item.id)).toEqual(
          expect.arrayContaining(["base", "from-A", "from-B"]),
        );
      }
    },
  );

  it("uses the newer edit when both devices changed the same item", async () => {
    const fake = makeTransport(envelope([
      record("tasks", "shared", { id: "shared", title: "Remote newer", state: "scheduled", updatedAt: NOW - 10 }),
    ]));
    const local = localState([task("shared", "Local older", NOW - 20)]);

    const { result, state } = await runSync(fake, local);

    expect(result.status).toBe("synced");
    expect(state.extras[0]).toMatchObject({ title: "Remote newer", updatedAt: NOW - 10 });
  });

  it("keeps a delete over an older edit", async () => {
    const fake = makeTransport(envelope([
      record("tasks", "shared", { id: "shared", title: "Older edit", state: "scheduled", updatedAt: NOW - 20 }),
    ]));
    const local = localState([task("shared", "Deleted", NOW - 10, true)]);

    const { result, state } = await runSync(fake, local);

    expect(result.status).toBe("synced");
    expect(state.extras[0]).toMatchObject({ id: "shared", deleted: true });
  });

  it("keeps a newer edit over an older delete", async () => {
    const fake = makeTransport(envelope([
      record("tasks", "shared", {
        id: "shared",
        title: "Newer edit",
        state: "scheduled",
        updatedAt: NOW - 10,
        deleted: false,
      }),
    ]));
    const local = localState([task("shared", "Deleted", NOW - 20, true)]);

    const { result, state } = await runSync(fake, local);

    expect(result.status).toBe("synced");
    expect(state.extras[0]).toMatchObject({ title: "Newer edit", deleted: false });
  });

  it("re-pulls, re-merges, and retries after a conditional write conflict", async () => {
    const fake = makeTransport(envelope([
      record("tasks", "remote", { id: "remote", title: "Remote", state: "scheduled" }),
    ]));
    let injected = false;
    fake.setWriteInterceptor(({ current, setRemote }) => {
      if (injected) return false;
      injected = true;
      setRemote(envelope([
        ...current.records,
        record("tasks", "concurrent", { id: "concurrent", title: "Concurrent", state: "backlog" }),
      ], "other-device"));
      throw new ConflictError();
    });

    const { result, state } = await runSync(fake, localState([task("local", "Local", NOW - 5)]));

    expect(result).toMatchObject({ status: "synced", retries: 1 });
    expect(state.extras.map((item) => item.id)).toEqual(expect.arrayContaining(["local", "remote"]));
    expect(state.backlog.map((item) => item.id)).toContain("concurrent");
    expect(fake.transport.write).toHaveBeenCalledTimes(2);
  });

  it("returns an error after the fourth conflict without losing local data", async () => {
    const fake = makeTransport(envelope([
      record("tasks", "remote", { id: "remote", title: "Remote", state: "scheduled" }),
    ]));
    fake.setWriteInterceptor(() => { throw new ConflictError(); });
    const original = localState([task("local", "Local", NOW - 5)]);

    const { result, state } = await runSync(fake, original);

    expect(result).toMatchObject({ status: "error", retries: 3 });
    expect(result.error).toMatch(/conflict/i);
    expect(fake.transport.write).toHaveBeenCalledTimes(4);
    expect(state.extras).toContainEqual(expect.objectContaining({ id: "local", title: "Local" }));
    expect(state.extras).toContainEqual(expect.objectContaining({ id: "remote", title: "Remote" }));
  });

  it("leaves local state untouched when the remote record set is invalid", async () => {
    const fake = makeTransport(envelope([
      { collection: "tasks", id: "broken", deleted: false, state: "wrong" },
    ]));
    const original = localState([task("local", "Local", NOW - 5)]);
    const commitState = vi.fn();

    const { result } = await runSync(fake, original, { commitState });

    expect(result.status).toBe("error");
    expect(result.rejected).toHaveLength(1);
    expect(commitState).not.toHaveBeenCalled();
    expect(fake.transport.write).not.toHaveBeenCalled();
  });

  it("migrates a legacy whole backup remote into the record format", async () => {
    const fake = makeTransport({
      version: 9,
      savedAt: NOW - 10,
      extras: [{ id: "legacy-task", title: "Legacy task", updatedAt: NOW - 10 }],
      backlog: [],
    });

    const { result, state } = await runSync(fake, localState([]));

    expect(result.status).toBe("synced");
    expect(state.extras).toContainEqual(expect.objectContaining({
      id: "legacy-task",
      title: "Legacy task",
    }));
    expect(fake.remote).toMatchObject({ format: "zs-records", v: 1 });
    expect(fake.remote.records).toContainEqual(expect.objectContaining({
      collection: "tasks",
      id: "legacy-task",
      deleted: false,
    }));
  });

  it("leaves local state untouched when remote decryption fails", async () => {
    const fake = makeTransport({
      v: 1,
      enc: "AES-GCM-256",
      kdf: "PBKDF2-SHA256",
      iter: 600000,
      salt: "salt",
      iv: "iv",
      data: "ciphertext",
    });
    const commitState = vi.fn();
    const decrypt = vi.fn(async () => { throw new Error("Wrong passphrase."); });
    const original = localState([task("local", "Local", NOW - 5)]);

    const { result } = await runSync(fake, original, {
      commitState,
      passphrase: "incorrect",
      decrypt,
    });

    expect(result.status).toBe("error");
    expect(result.error).toMatch(/passphrase/i);
    expect(commitState).not.toHaveBeenCalled();
    expect(fake.transport.write).not.toHaveBeenCalled();
  });

  it("makes a second identical sync idempotent and skips the write", async () => {
    const fake = makeTransport();
    const first = await runSync(fake, localState([task("local", "Local", NOW - 5)]));
    const firstWrites = fake.transport.write.mock.calls.length;
    const second = await runSync(fake, first.state);

    expect(first.result.status).toBe("synced");
    expect(second.result).toMatchObject({ status: "synced", pulled: 0, pushed: 0 });
    expect(fake.transport.write).toHaveBeenCalledTimes(firstWrites);
  });

  it("clamps future-dated remote records to 24 hours ahead", async () => {
    const future = NOW + 3 * DAY;
    const fake = makeTransport(envelope([
      record("settings", "budget", { value: 80, updatedAt: future }),
    ]));

    const { result, state } = await runSync(fake, localState([], { budget: 10 }));

    expect(result.status).toBe("synced");
    expect(result.clampedCount).toBe(1);
    expect(state.budget).toBe(80);
    expect(fake.remote.records).toContainEqual(expect.objectContaining({
      collection: "settings",
      id: "budget",
      updatedAt: NOW + DAY,
    }));
  });

  it("detects a lost write during post-write verification and retries", async () => {
    const fake = makeTransport();
    let loseFirstWrite = true;
    fake.setWriteInterceptor(() => {
      if (!loseFirstWrite) return false;
      loseFirstWrite = false;
      return true;
    });

    const { result, state } = await runSync(fake, localState([task("local", "Local", NOW - 5)]));

    expect(result).toMatchObject({ status: "synced", retries: 1 });
    expect(state.extras).toContainEqual(expect.objectContaining({ id: "local" }));
    expect(fake.transport.write).toHaveBeenCalledTimes(2);
    expect(fake.remote.records).toContainEqual(expect.objectContaining({ collection: "tasks", id: "local" }));
  });

  it("does not write remotely when commitState rejects", async () => {
    const fake = makeTransport();
    const commitState = vi.fn(async () => { throw new Error("disk full"); });

    const { result } = await runSync(fake, localState([task("local", "Local", NOW - 5)], {
      __syncRecords: [],
    }), { commitState });

    expect(result.status).toBe("error");
    expect(result.error).toBe("disk full");
    expect(fake.transport.write).not.toHaveBeenCalled();
  });

  it("requires explicit recovery when last sync is older than 90 days", async () => {
    const fake = makeTransport(envelope([
      record("tasks", "remote", { id: "remote", title: "Remote", state: "scheduled" }),
    ]));
    const commitState = vi.fn();

    const { result } = await runSync(fake, localState([task("local", "Local", NOW - 5)], {
      __syncRecords: [],
    }), {
      lastSyncedAt: NOW - 91 * DAY,
      commitState,
    });

    expect(result.status).toBe("recovery-required");
    expect(commitState).not.toHaveBeenCalled();
    expect(fake.transport.write).not.toHaveBeenCalled();
  });

  it("allows first sync when the remote is empty and no lastSyncedAt exists", async () => {
    const fake = makeTransport();
    const { result } = await runSync(fake, localState([task("local", "Local", NOW - 5)], {
      __syncRecords: [],
    }), { lastSyncedAt: null });

    expect(result.status).toBe("synced");
    expect(fake.remote).toMatchObject({ format: "zs-records", v: 1 });
  });

  it("purges an expired remote tombstone instead of restoring it locally", async () => {
    const oldTombstone = task("old-deleted", "Deleted", NOW - 100 * DAY, true);
    const fake = makeTransport(envelope([
      record("tasks", oldTombstone.id, { ...oldTombstone, state: "scheduled" }),
    ]));

    const { result, state } = await runSync(fake, localState([]));

    expect(result.status).toBe("synced");
    expect(result.purged.counts.extras).toBe(1);
    expect(state.extras).toEqual([]);
    expect(fake.remote.records).not.toContainEqual(expect.objectContaining({
      collection: "tasks",
      id: "old-deleted",
    }));
  });

  it("blocks sync while canSync is false", async () => {
    const fake = makeTransport();
    const commitState = vi.fn();
    const { result } = await runSync(fake, localState([]), {
      canSync: () => false,
      commitState,
    });

    expect(result.status).toBe("error");
    expect(fake.transport.read).not.toHaveBeenCalled();
    expect(commitState).not.toHaveBeenCalled();
  });

  it("stops a sync when the vault locks during the remote read", async () => {
    const fake = makeTransport();
    let vaultUnlocked = true;
    fake.setReadInterceptor(async () => { vaultUnlocked = false; });
    const commitState = vi.fn();
    const { result } = await runSync(fake, localState([]), {
      canSync: () => vaultUnlocked,
      commitState,
    });

    expect(result.status).toBe("error");
    expect(fake.transport.read).toHaveBeenCalledTimes(1);
    expect(fake.transport.write).not.toHaveBeenCalled();
    expect(commitState).not.toHaveBeenCalled();
  });

  it("does not run two record sync operations concurrently", async () => {
    const fake = makeTransport();
    let releaseRead;
    const readGate = new Promise((resolve) => { releaseRead = resolve; });
    fake.setReadInterceptor(async () => readGate);
    const state = localState([]);
    const first = runSync(fake, state);
    await Promise.resolve();
    const second = await runSync(fake, state);
    releaseRead();
    const firstResult = await first;

    expect(second.result.status).toBe("error");
    expect(second.result.error).toMatch(/already running/i);
    expect(firstResult.result.status).toBe("synced");
  });

  it("supports explicit restore-from-remote recovery", async () => {
    const fake = makeTransport(envelope([
      record("tasks", "remote", { id: "remote", title: "Remote", state: "scheduled" }),
    ]));
    const { result, state } = await runSync(
      fake,
      localState([task("local", "Stale local", NOW - 5)]),
      { lastSyncedAt: null, recovery: "restore-from-remote" },
    );

    expect(result.status).toBe("synced");
    expect(state.extras.map((item) => item.id)).toEqual(["remote"]);
  });

  it("supports explicit reinit-remote-from-local recovery", async () => {
    const fake = makeTransport(envelope([
      record("tasks", "remote", { id: "remote", title: "Stale remote", state: "scheduled" }),
    ]));
    const { result, state } = await runSync(
      fake,
      localState([task("local", "Local", NOW - 5)]),
      { lastSyncedAt: null, recovery: "reinit-remote-from-local" },
    );

    expect(result.status).toBe("synced");
    expect(state.extras.map((item) => item.id)).toEqual(["local"]);
    expect(fake.remote.records).toContainEqual(expect.objectContaining({
      collection: "tasks",
      id: "local",
    }));
    expect(fake.remote.records).not.toContainEqual(expect.objectContaining({
      collection: "tasks",
      id: "remote",
    }));
  });
});
