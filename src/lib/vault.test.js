import { describe, expect, it } from "vitest";
import { b64, unb64 } from "./security";
import {
  changeSecret,
  createVault,
  isSealed,
  openVault,
  sealBytes,
  sealJson,
  unsealBytes,
  unsealJson,
} from "./vault";

describe("vault", () => {
  it("round-trips JSON through a non-extractable data key", async () => {
    const { dek, meta } = await createVault("vault secret");
    const data = { tasks: [{ id: "task-1" }], updatedAt: 123 };
    const box = await sealJson(dek, data);

    expect(dek.extractable).toBe(false);
    expect(meta).toMatchObject({ v: 1 });
    expect(isSealed(box)).toBe(true);
    await expect(unsealJson(await openVault("vault secret", meta), box)).resolves.toEqual(data);
  });

  it("throws when opening with the wrong secret", async () => {
    const { meta } = await createVault("correct secret");

    await expect(openVault("wrong secret", meta)).rejects.toThrow();
  });

  it("rejects tampered ciphertext", async () => {
    const { dek } = await createVault("vault secret");
    const box = await sealJson(dek, { private: true });
    const ciphertext = unb64(box.ct);
    ciphertext[0] ^= 1;

    await expect(unsealJson(dek, { ...box, ct: b64(ciphertext) })).rejects.toThrow();
  });

  it("generates a different IV for each encryption", async () => {
    const { dek } = await createVault("vault secret");

    const first = await sealJson(dek, { same: true });
    const second = await sealJson(dek, { same: true });
    expect(first.iv).not.toBe(second.iv);
  });

  it("changes the secret without changing the data key", async () => {
    const { dek, meta } = await createVault("old secret");
    const box = await sealJson(dek, { remains: "readable" });
    const changedMeta = await changeSecret("old secret", "new secret", meta);

    await expect(unsealJson(await openVault("new secret", changedMeta), box))
      .resolves.toEqual({ remains: "readable" });
    await expect(openVault("old secret", changedMeta)).rejects.toThrow();
  });

  it("round-trips 2 MB of image bytes", async () => {
    const { dek } = await createVault("image secret");
    const source = Uint8Array.from({ length: 2 * 1024 * 1024 }, (_, index) => index % 251);
    const box = await sealBytes(dek, source);
    const restored = await unsealBytes(dek, box);

    expect(restored).toEqual(source);
  });

  it("detects only version-one sealed data envelopes", () => {
    expect(isSealed({ v: 1, iv: "iv", ct: "ciphertext" })).toBe(true);
    expect(isSealed({ v: 2, iv: "iv", ct: "ciphertext" })).toBe(false);
    expect(isSealed({ v: 1, iv: "iv" })).toBe(false);
  });
});
