import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, rmSync, readFileSync, realpathSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";

const source = readFileSync(new URL("../.pi/extensions/safe-files.ts", import.meta.url), "utf8");
const helpers = source.slice(source.indexOf("export function isBlocked"), source.indexOf("const safeRead"));
const context = { realpathSync, path, exports: {} as Record<string, unknown> };
vm.runInNewContext(`${helpers.replaceAll("export function", "function").replaceAll(": string", "")} ;exports.isBlocked = isBlocked; exports.safePath = safePath;`, context);
const { safePath } = context.exports as { safePath: (input: string, root: string) => string };

const parent = mkdtempSync(path.join(os.tmpdir(), "safe-files-test-"));
const root = path.join(parent, "root");
mkdirSync(root);
try {
	writeFileSync(path.join(root, ".env"), "not printed");
	writeFileSync(path.join(root, "normal.txt"), "readable");
	writeFileSync(path.join(parent, "outside"), "outside");
	symlinkSync(path.join(root, ".env"), path.join(root, "link.txt"));
	assert.throws(() => safePath(".env", root), /Blocked file/);
	assert.throws(() => safePath("link.txt", root), /Blocked file/);
	assert.equal(safePath("normal.txt", root), path.join(root, "normal.txt"));
	assert.throws(() => safePath("../outside", root));
	console.log("safe-files self-check passed");
} finally {
	rmSync(parent, { recursive: true, force: true });
}
