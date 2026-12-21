import { describe, expect, it, vi } from "vitest";
import {
  DRIVE_SAFETY_IMAGE_LIMIT,
  createDriveRecordTransport,
  createSafetyGatedTransport,
  driveVersionsMatch,
  prepareSafetyCopyData,
  uploadDriveSafetyCopy,
  withoutImageData,
} from "./driveRecordTransport";
import { ConflictError } from "./recordSync";

const response = (body, { status = 200, headers = {} } = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  headers: { get: (name) => headers[name.toLowerCase()] || null },
});

const metadata = (overrides = {}) => ({
  id: "record-file",
  name: "zs_data_v1.json",
  version: "7",
  modifiedTime: "2026-12-14T10:00:00.000Z",
  md5Checksum: "checksum-7",
  ...overrides,
});

const makeDrive = (initialData = { records: [] }) => {
  let current = initialData == null ? null : {
    metadata: metadata(),
    data: initialData,
  };
  const requests = [];
  const fetchImpl = vi.fn(async (url, options = {}) => {
    requests.push({ url: String(url), options });
    if (String(url).includes("/drive/v3/files?spaces=")) {
      return response({ files: current ? [current.metadata] : [] });
    }
    if (String(url).includes("/drive/v3/files/") && String(url).includes("alt=media")) {
      return response(current.data);
    }
    if (String(url).includes("/upload/drive/v3/files/")) {
      if (options.headers?.["If-Match"] && options.headers["If-Match"] !== '"etag-7"') {
        return response({}, { status: 412 });
      }
      current = {
        metadata: metadata({
          version: "8",
          modifiedTime: "2026-12-14T10:01:00.000Z",
          md5Checksum: "checksum-8",
        }),
        data: JSON.parse(options.body),
      };
      return response({});
    }
    if (String(url).includes("/drive/v3/files/")) {
      return response(current.metadata, { headers: { etag: '"etag-7"' } });
    }
    if (String(url).includes("/upload/drive/v3/files?")) {
      return response({ id: "new-file" });
    }
    throw new Error("Unexpected request: " + url);
  });
  return {
    fetchImpl,
    requests,
    get current() { return current; },
    set current(value) { current = value; },
  };
};

describe("Drive record transport", () => {
  it("does not call remote write unless the first-write safety gate succeeds", async () => {
    const transport = {
      read: vi.fn(async () => null),
      write: vi.fn(async () => {}),
    };
    const safety = vi.fn(async () => { throw new Error("safety copy failed"); });
    const guarded = createSafetyGatedTransport(transport, safety);

    await expect(guarded.write({ value: "data" }, null)).rejects.toThrow("safety copy failed");
    expect(safety).toHaveBeenCalledOnce();
    expect(transport.write).not.toHaveBeenCalled();
  });

  it("completes first-write protection before the remote write", async () => {
    const calls = [];
    const transport = {
      read: vi.fn(async () => null),
      write: vi.fn(async () => { calls.push("write"); }),
    };
    const guarded = createSafetyGatedTransport(transport, async () => { calls.push("safety"); });

    await guarded.write({ value: "data" }, null);

    expect(calls).toEqual(["safety", "write"]);
  });

  it("reads record data with version, modified time, checksum, and ETag", async () => {
    const drive = makeDrive({ format: "zs-records", records: [] });
    const transport = createDriveRecordTransport({
      getToken: async () => "test-token",
      fetchImpl: drive.fetchImpl,
    });

    await expect(transport.read()).resolves.toEqual({
      data: { format: "zs-records", records: [] },
      version: {
        id: "record-file",
        version: "7",
        modifiedTime: "2026-12-14T10:00:00.000Z",
        md5Checksum: "checksum-7",
        etag: '"etag-7"',
      },
    });
  });

  it("clears the cached token and aborts on a mocked 401 without retrying", async () => {
    const authError = vi.fn();
    const fetchImpl = vi.fn(async () => response({}, { status: 401 }));
    const transport = createDriveRecordTransport({
      getToken: async () => "test-token",
      fetchImpl,
      onAuthError: authError,
    });

    await expect(transport.read()).rejects.toMatchObject({
      status: 401,
      message: "Google session expired. Tap Connect to sign in again",
    });
    expect(authError).toHaveBeenCalledOnce();
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("re-reads and compares remote metadata before a conditional upload", async () => {
    const drive = makeDrive({ value: "before" });
    const transport = createDriveRecordTransport({
      getToken: async () => "test-token",
      fetchImpl: drive.fetchImpl,
    });
    const snapshot = await transport.read();

    await transport.write({ value: "after" }, snapshot.version);

    const uploads = drive.requests.filter(({ url, options }) =>
      url.includes("/upload/drive/v3/files/") && options.method === "PATCH");
    expect(uploads).toHaveLength(1);
    expect(uploads[0].options.headers["If-Match"]).toBe('"etag-7"');
    expect(drive.current.data).toEqual({ value: "after" });
  });

  it("uses a create request instead of patching when no record file exists", async () => {
    const drive = makeDrive(null);
    const transport = createDriveRecordTransport({
      getToken: async () => "test-token",
      fetchImpl: drive.fetchImpl,
    });

    await transport.write({ value: "first" }, null);

    expect(drive.requests.some(({ url, options }) =>
      url.includes("/upload/drive/v3/files?uploadType=multipart") && options.method === "POST")).toBe(true);
    expect(drive.requests.some(({ options }) => options.method === "PATCH")).toBe(false);
  });

  it("aborts without upload if metadata changed since the caller read", async () => {
    const drive = makeDrive({ value: "before" });
    const transport = createDriveRecordTransport({
      getToken: async () => "test-token",
      fetchImpl: drive.fetchImpl,
    });
    const snapshot = await transport.read();
    const originalFetch = drive.fetchImpl.getMockImplementation();
    let listReads = 0;
    drive.fetchImpl.mockImplementation(async (url, options) => {
      if (String(url).includes("/drive/v3/files?") && ++listReads === 1) {
        drive.current = {
          metadata: metadata({ version: "8", md5Checksum: "changed" }),
          data: { value: "concurrent" },
        };
      }
      return originalFetch(url, options);
    });

    await expect(transport.write({ value: "after" }, snapshot.version)).rejects.toBeInstanceOf(ConflictError);
    expect(drive.requests.some(({ url, options }) =>
      url.includes("/upload/drive/v3/files/") && options.method === "PATCH")).toBe(false);
  });

  it("retries without If-Match only when the server rejects the conditional header", async () => {
    const drive = makeDrive({ value: "before" });
    const originalFetch = drive.fetchImpl.getMockImplementation();
    let conditionalRejected = false;
    const attempts = [];
    drive.fetchImpl.mockImplementation(async (url, options = {}) => {
      if (String(url).includes("/upload/drive/v3/files/") &&
          options.method === "PATCH" && options.headers?.["If-Match"] && !conditionalRejected) {
        conditionalRejected = true;
        attempts.push(options);
        return response({}, { status: 400 });
      }
      if (String(url).includes("/upload/drive/v3/files/") && options.method === "PATCH") {
        attempts.push(options);
      }
      return originalFetch(url, options);
    });
    const transport = createDriveRecordTransport({
      getToken: async () => "test-token",
      fetchImpl: drive.fetchImpl,
    });
    const snapshot = await transport.read();

    await transport.write({ value: "after" }, snapshot.version);

    expect(attempts).toHaveLength(2);
    expect(attempts[0].headers["If-Match"]).toBe('"etag-7"');
    expect(attempts[1].headers["If-Match"]).toBeUndefined();
    expect(drive.current.data).toEqual({ value: "after" });
  });

  it("treats a Drive If-Match rejection as a conflict", async () => {
    const drive = makeDrive({ value: "before" });
    const originalFetch = drive.fetchImpl.getMockImplementation();
    drive.fetchImpl.mockImplementation(async (url, options = {}) => {
      if (String(url).includes("/upload/drive/v3/files/") &&
          options.method === "PATCH" && options.headers?.["If-Match"]) {
        return response({}, { status: 412 });
      }
      return originalFetch(url, options);
    });
    const transport = createDriveRecordTransport({
      getToken: async () => "test-token",
      fetchImpl: drive.fetchImpl,
    });
    const snapshot = await transport.read();

    await expect(transport.write({ value: "after" }, snapshot.version)).rejects.toBeInstanceOf(ConflictError);
    expect(drive.current.data).toEqual({ value: "before" });
  });

  it("creates safety copies as new files without using the overwrite endpoint", async () => {
    const drive = makeDrive(null);
    const name = await uploadDriveSafetyCopy({
      getToken: async () => "test-token",
      fetchImpl: drive.fetchImpl,
      data: { backup: true },
      deviceId: "abcd",
      now: 123,
    });

    expect(name).toBe("zs_presync_abcd_123.json");
    expect(drive.requests.some(({ url, options }) =>
      url.includes("/upload/drive/v3/files?") && options.method === "POST")).toBe(true);
    expect(drive.requests.some(({ url, options }) => options.method === "PATCH")).toBe(false);
  });
});

describe("image-free safety backups", () => {
  it("strips image payloads and references from local backup state", () => {
    const backup = {
      images: { image1: "data:image/png;base64,abc" },
      extras: [{ id: "task", receiptId: "image1", rcpt: "data:image/png;base64,xyz" }],
      backlog: [],
      ledger: [{ id: "entry", img: "data:image/png;base64,xyz" }],
      other: true,
    };

    expect(withoutImageData(backup)).toEqual({
      extras: [{ id: "task" }],
      backlog: [],
      ledger: [{ id: "entry" }],
      other: true,
    });
  });

  it("omits images when the JSON backup exceeds about four megabytes", () => {
    const backup = {
      extras: [],
      images: { large: "x".repeat(DRIVE_SAFETY_IMAGE_LIMIT) },
    };

    expect(prepareSafetyCopyData(backup)).toEqual({
      data: { extras: [] },
      imagesOmitted: true,
    });
  });

  it("compares all available Drive version metadata", () => {
    const original = metadata();

    expect(driveVersionsMatch(original, { ...original })).toBe(true);
    expect(driveVersionsMatch(original, { ...original, md5Checksum: "changed" })).toBe(false);
  });
});
