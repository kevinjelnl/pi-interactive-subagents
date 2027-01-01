import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { findSafeTools, packageInstallDir } from "../pi-extension/subagents/package-dir.ts";

const agent = "/agent";

test("maps each source kind to its install dir", () => {
	assert.equal(packageInstallDir("git:github.com/kevinjelnl/pi-safe-tools", agent), "/agent/git/github.com/kevinjelnl/pi-safe-tools");
	assert.equal(packageInstallDir("https://github.com/kevinjelnl/pi-safe-tools.git", agent), "/agent/git/github.com/kevinjelnl/pi-safe-tools");
	assert.equal(packageInstallDir("git:github.com/kevinjelnl/pi-safe-tools@v1", agent), "/agent/git/github.com/kevinjelnl/pi-safe-tools");
	assert.equal(packageInstallDir("npm:@scope/pi-safe-tools@1.2.3", agent), "/agent/npm/node_modules/@scope/pi-safe-tools");
	assert.equal(packageInstallDir("npm:@scope/pi-safe-tools", agent), "/agent/npm/node_modules/@scope/pi-safe-tools");
	assert.equal(packageInstallDir("/home/u/pi-safe-tools", agent), "/home/u/pi-safe-tools");
});

test("finds the entry only when the package is configured and installed", () => {
	const dir = mkdtempSync(join(tmpdir(), "agent-"));
	const pkg = join(dir, "git", "github.com", "kevinjelnl", "pi-safe-tools");
	mkdirSync(pkg, { recursive: true });
	assert.equal(findSafeTools({ packages: ["git:github.com/kevinjelnl/pi-safe-tools"] }, dir), undefined, "no index.ts yet");
	writeFileSync(join(pkg, "index.ts"), "");
	assert.equal(findSafeTools({ packages: [{ source: "git:github.com/kevinjelnl/pi-safe-tools" }] }, dir), join(pkg, "index.ts"));
	assert.equal(findSafeTools({ packages: ["npm:other"] }, dir), undefined, "not configured");
});
