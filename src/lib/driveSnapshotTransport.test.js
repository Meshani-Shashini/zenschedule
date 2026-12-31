import { describe, expect, it, vi } from "vitest";
import { createDriveSnapshotTransport, DRIVE_SNAPSHOT_NAME } from "./driveSnapshotTransport";

const jsonResponse = (value, status = 200) => new Response(JSON.stringify(value), {
  status,
  headers: { "Content-Type": "application/json" },
});

describe("Google Drive binary snapshot transport", () => {
  it("creates the encrypted snapshot in appDataFolder using multipart binary content", async () => {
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

    await transport.upload({ file: null, bytes, md5: "checksum", salt: "salt", keyCheck: "proof" });

    expect(fetchImpl.mock.calls[0][0]).toContain("spaces=appDataFolder");
    expect(fetchImpl.mock.calls[0][0]).toContain(encodeURIComponent(`name='${DRIVE_SNAPSHOT_NAME}' and trashed=false`));
    const request = fetchImpl.mock.calls[1][1];
    expect(request.method).toBe("POST");
    expect(request.headers["Content-Type"]).toContain("multipart/related");
    expect(request.body).toBeInstanceOf(Blob);
    expect(new Uint8Array(await request.body.arrayBuffer())).toContain(255);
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
      salt: "salt",
      keyCheck: "proof",
    })).rejects.toMatchObject({ code: "DRIVE_SNAPSHOT_CONFLICT" });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });
});
