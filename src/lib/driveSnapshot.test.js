import { describe, expect, it } from "vitest";
import { parseSnapshot, serializeSnapshot } from "./driveSnapshot";

describe("un-encrypted Drive backup format", () => {
  it("compresses and round-trips the database export as JSON", () => {
    const snapshot = { database: "zenschedule", tables: [{ name: "dynamic_tasks", values: [] }] };
    const bytes = serializeSnapshot(snapshot);

    expect(bytes.slice(0, 8)).toEqual(new TextEncoder().encode("ZSBKP001"));
    expect(new TextDecoder().decode(bytes)).not.toContain("dynamic_tasks");
    expect(parseSnapshot(bytes)).toEqual(snapshot);
  });

  it("rejects malformed or legacy encrypted snapshot formats", () => {
    expect(() => parseSnapshot(new Uint8Array([1, 2, 3]))).toThrow(/invalid|incomplete/i);
    expect(() => parseSnapshot(new TextEncoder().encode("ZSVLT001encrypted"))).toThrow(/unsupported/i);
  });
});
