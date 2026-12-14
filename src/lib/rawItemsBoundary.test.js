import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const sourceRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const allowedFiles = new Set([
  "App.jsx",
  "hooks/useTasks.js",
  "hooks/useHealth.js",
  "hooks/useNotifications.js",
  "hooks/useFinance.js",
  "hooks/useTombstoned.js",
  "hooks/useDriveSync.js",
  "lib/syncEngine.js",
  "lib/tombstones.js",
]);

const sourceFiles = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const path = join(directory, entry.name);
  if (entry.isDirectory()) return sourceFiles(path);
  return /\.(?:js|jsx|ts|tsx)$/.test(entry.name) && !/\.(?:test|spec)\./.test(entry.name) ? [path] : [];
});

describe("rawItems usage boundary", () => {
  it("keeps rawItems references in persistence, backup, sync, and hook implementation files", () => {
    const unexpected = sourceFiles(sourceRoot)
      .filter((path) => readFileSync(path, "utf8").includes("rawItems"))
      .map((path) => relative(sourceRoot, path).replace(/\\/g, "/"))
      .filter((path) => !allowedFiles.has(path));

    expect(unexpected).toEqual([]);
  });
});
