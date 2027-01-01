import { existsSync } from "node:fs";
import { join } from "node:path";

/** Install dir of a configured pi package: npm, git (`git:` or https), or an absolute local path. */
export function packageInstallDir(source: string, agentDir: string): string {
	if (source.startsWith("npm:")) return join(agentDir, "npm", "node_modules", source.slice(4).replace(/(?<=.)@[^/@]*$/, ""));
	if (source.startsWith("/")) return source;
	const repo = source.replace(/^git:/, "").replace(/^https:\/\//, "").replace(/@[^/]*$/, "").replace(/\.git$/, "");
	return join(agentDir, "git", repo);
}

/** Entry file of the configured pi-safe-tools package, or undefined when it is not installed. */
export function findSafeTools(settings: { packages?: unknown[] }, agentDir: string): string | undefined {
	const sources = (settings.packages ?? []).map((p) => (typeof p === "string" ? p : (p as { source?: unknown })?.source));
	const src = sources.find((s): s is string => typeof s === "string" && s.includes("pi-safe-tools"));
	if (!src) return undefined;
	// shortcut: entry is assumed to be index.ts; read the package's pi.extensions if that ever changes.
	const entry = join(packageInstallDir(src, agentDir), "index.ts");
	return existsSync(entry) ? entry : undefined;
}
