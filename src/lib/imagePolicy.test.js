import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { cwd } from "node:process";
import { describe, expect, it } from "vitest";

const sourceRoot = resolve(cwd(), "src");
const removedModules = [
  "lib/imageStore.js",
  "lib/imageMigration.js",
  "lib/ocr.js",
  "hooks/useStoredImage.js",
  "components/ScanSheet.jsx",
];
const forbiddenPatterns = [
  /(?:from\s*|import\s*\()\s*["'][^"']*(?:tesseract|imageStore|imageMigration|useStoredImage|ScanSheet)[^"']*["']/i,
  /\bindexeddb\s*\.\s*(?:open|deleteDatabase)\s*\(/i,
];

const sourceFiles = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const path = join(directory, entry.name);
  if (entry.isDirectory()) return sourceFiles(path);
  return /\.(?:js|jsx|ts|tsx)$/.test(entry.name) ? [path] : [];
});

describe("zero-image-storage policy", () => {
  it("keeps legacy image/OCR modules and storage imports out of the source tree", () => {
    for (const modulePath of removedModules) {
      expect(existsSync(join(sourceRoot, modulePath))).toBe(false);
    }

    const violations = sourceFiles(sourceRoot).flatMap((path) => {
      const source = readFileSync(path, "utf8");
      return forbiddenPatterns.some((pattern) => pattern.test(source)) ? [path] : [];
    });
    expect(violations).toEqual([]);
  });
});
