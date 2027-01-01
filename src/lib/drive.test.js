/** @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  delete window.google;
  document.head.querySelectorAll('script[src="https://accounts.google.com/gsi/client"]').forEach((script) => script.remove());
  vi.resetModules();
});

describe("Google Identity Services loader", () => {
  it("loads the GSI client once and resolves only after its OAuth API is ready", async () => {
    const { loadGoogleIdentity } = await import("./drive");
    const first = loadGoogleIdentity();
    const second = loadGoogleIdentity();
    const script = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    const google = { accounts: { oauth2: {} } };
    window.google = google;
    script.dispatchEvent(new Event("load"));

    await expect(first).resolves.toBe(google);
    await expect(second).resolves.toBe(google);
    expect(document.querySelectorAll('script[src="https://accounts.google.com/gsi/client"]')).toHaveLength(1);
  });

  it("rejects a failed GSI script load", async () => {
    const { loadGoogleIdentity } = await import("./drive");
    const promise = loadGoogleIdentity();
    const script = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    script.dispatchEvent(new Event("error"));

    await expect(promise).rejects.toThrow("Google Identity Services could not be loaded.");
  });
});
