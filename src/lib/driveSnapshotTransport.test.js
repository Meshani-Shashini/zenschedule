import { describe, expect, it, vi } from "vitest";
import { createDriveSnapshotTransport, DRIVE_SNAPSHOT_NAME } from "./driveSnapshotTransport";

const jsonResponse = (value, status = 200) => new Response(JSON.stringify(value), {
  status,
  headers: { "Content-Type": "application/json" },
});

describe("Google Drive backup transport", () => {
  it("creates the compressed backup in appDataFolder without encryption metadata", async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ files: [] }))
      .mockResolvedValueOnce(jsonResponse({ id: "created", md5Checksum: "checksum" }))
      .mockResolvedValueOnce(jsonResponse({
        files: [{ id: "created", md5Checksum: "checksum" }],
      }));
    const transport = createDriveSnapshotTransport({
      getToken: async () => "access-token",
      fetchImpl,
    });
    const bytes = new Uint8Array([0, 1, 2, 255]);

    await transport.upload({ file: null, bytes, md5: "checksum" });

    expect(fetchImpl.mock.calls[0][0]).toContain("spaces=appDataFolder");
    expect(fetchImpl.mock.calls[0][0]).toContain(encodeURIComponent(`name='${DRIVE_SNAPSHOT_NAME}' and trashed=false`));
    const request = fetchImpl.mock.calls[1][1];
    expect(request.method).toBe("POST");
    expect(request.headers["Content-Type"]).toContain("multipart/related");
    expect(request.body).toBeInstanceOf(Blob);
    const bodyBytes = new Uint8Array(await request.body.arrayBuffer());
    const body = new TextDecoder().decode(bodyBytes);
    expect(body).toContain('"name":"zenschedule_backup.json.gz"');
    expect(body).not.toContain("vaultSalt");
    expect(body).not.toContain("vaultKeyCheck");
    expect(bodyBytes).toContain(255);
  });

  it("refuses to overwrite a file that changed after it was selected", async () => {
    const remote = { id: "remote", md5Checksum: "newer" };
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse({ files: [remote] }));
    const transport = createDriveSnapshotTransport({
      getToken: async () => "access-token",
      fetchImpl,
    });

    await expect(transport.upload({
      file: { id: "remote", md5Checksum: "older" },
      bytes: new Uint8Array([1]),
      md5: "local",
    })).rejects.toMatchObject({ code: "DRIVE_SNAPSHOT_CONFLICT" });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("preserves the Google Drive API status and error message", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse({
      error: {
        code: 403,
        message: "Drive API has not been used in this project.",
        status: "SERVICE_DISABLED",
      },
    }, 403));
    const transport = createDriveSnapshotTransport({
      getToken: async () => "access-token",
      fetchImpl,
    });

    await expect(transport.find()).rejects.toMatchObject({
      code: "SERVICE_DISABLED",
      status: 403,
      message: "Google Drive API request failed (403): Drive API has not been used in this project.",
    });
  });
});
