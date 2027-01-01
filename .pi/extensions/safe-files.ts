import { readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { Type } from "@earendil-works/pi-ai";
import { defineTool, type ExtensionAPI } from "@earendil-works/pi-coding-agent";

const ROOT = realpathSync(process.cwd());
const BLOCKED_TOOLS = ["read", "bash", "find", "grep", "ls", "edit", "write"];
const TOOL_NAMES = ["safe_read", "safe_find", "safe_ls"];

export function isBlocked(name: string, realName = name) {
	return [/^\.env(\..*)?$/, /secret|credential/i, /\.(pem|key)$/i, /^id_rsa/].some(
		(rule) => rule.test(name) || rule.test(realName),
	);
}

export function safePath(input: string, root = ROOT) {
	const resolved = realpathSync(path.resolve(root, input));
	if (resolved !== root && !resolved.startsWith(root + path.sep)) throw new Error("Path outside project root");
	if (isBlocked(path.basename(input), path.basename(resolved))) throw new Error("Blocked file");
	return resolved;
}

const safeRead = defineTool({
	name: "safe_read",
	label: "Safe Read",
	description: "Read a project file unless it is blocked or outside the project root.",
	parameters: Type.Object({ path: Type.String() }),
	async execute(_id, { path: input }) {
		return { content: [{ type: "text", text: readFileSync(safePath(input), "utf8") }] };
	},
});

const safeLs = defineTool({
	name: "safe_ls",
	label: "Safe List",
	description: "List directory entries, omitting blocked or out-of-root entries.",
	parameters: Type.Object({ path: Type.Optional(Type.String()) }),
	async execute(_id, { path: input }) {
		const dir = safePath(input ?? ".");
		const entries = readdirSync(dir).filter((name) => {
			try {
				const real = safePath(path.join(dir, name));
				return !isBlocked(name, path.basename(real));
			} catch { return false; }
		});
		return { content: [{ type: "text", text: entries.join("\n") }] };
	},
});

function globRegex(pattern: string) {
	let source = "^";
	for (let i = 0; i < pattern.length; i++) {
		if (pattern[i] === "*") {
			if (pattern[i + 1] === "*") { source += ".*"; i++; }
			else source += "[^/]*";
		} else if (pattern[i] === "?") source += "[^/]";
		else source += pattern[i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	}
	return new RegExp(source + "$");
}

const safeFind = defineTool({
	name: "safe_find",
	label: "Safe Find",
	description: "Find project files matching a glob-like pattern (*, **, ?).",
	parameters: Type.Object({ pattern: Type.String() }),
	async execute(_id, { pattern }) {
		const matches: string[] = [];
		const regex = globRegex(pattern.replaceAll(path.sep, "/"));
		function walk(dir: string) {
			for (const entry of readdirSync(dir, { withFileTypes: true })) {
				try {
					const full = safePath(path.join(dir, entry.name));
					const relative = path.relative(ROOT, full).split(path.sep).join("/");
					if (entry.isDirectory()) walk(full);
					else if (statSync(full).isFile() && regex.test(relative)) matches.push(relative);
				} catch { /* Skip blocked entries, broken links, and paths outside root. */ }
			}
		}
		walk(ROOT);
		return { content: [{ type: "text", text: matches.join("\n") }] };
	},
});

export default function (pi: ExtensionAPI) {
	pi.registerTool(safeRead);
	pi.registerTool(safeFind);
	pi.registerTool(safeLs);
	pi.on("session_start", () => {
		pi.setActiveTools([...pi.getActiveTools().filter((name) => !BLOCKED_TOOLS.includes(name)), ...TOOL_NAMES]);
	});
}
