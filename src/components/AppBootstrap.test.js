import { afterEach, describe, expect, it, vi } from "vitest";
import { LS_KEY } from "../lib/storage";
import { loadSavedRaw } from "../lib/bootstrap";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("loadSavedRaw", () => {
  it("loads the existing plaintext record", () => {
    vi.stubGlobal("localStorage", {
      getItem: (key) => key === LS_KEY ? '{"tasks":[1]}' : null,
    });

    expect(loadSavedRaw()).toEqual({ tasks: [1] });
  });

  it("uses the existing empty-data fallback for missing or invalid records", () => {
    vi.stubGlobal("localStorage", { getItem: () => null });
    expect(loadSavedRaw()).toBeNull();

    vi.stubGlobal("localStorage", { getItem: () => "not-json" });
    expect(loadSavedRaw()).toBeNull();
  });
});
