#!/usr/bin/env node
/**
 * SDK boundary gate. packages/coding-agent is a pure SDK; the terminal host lives in packages/tui.
 * This check fails when SDK source reaches for the host, so the split cannot silently regress.
 *
 * Rules (the allowlist is empty on purpose; packages/coding-agent/src has zero host references):
 * 1. No import/export/require of a host package, subpaths included, type-only imports included.
 *    Both the current name and the legacy pre-split name count as the host.
 * 2. Relative specifiers must not resolve outside packages/coding-agent/.
 * 3. The package manifest must not declare a host package as a dependency, optional dependency,
 *    or peer dependency (peers propagate to consumers of the published SDK).
 * 4. The removed legacy host directories must not exist on disk, tracked or not.
 *
 * test/ and examples/ are exempt: examples are host-side sample code and legitimately import the
 * host. Run from anywhere; paths resolve from this file's location.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SDK_DIR = join(ROOT, "packages", "coding-agent");
const SRC_DIR = join(SDK_DIR, "src");
const HOST_PACKAGES = ["@earendil-works/pi-tui", "@mariozechner/pi-tui"];
const REMOVED_DIRS = ["src/cli", "src/modes", "src/bun", "src/core/export-html"].map((dir) => join(SDK_DIR, dir));

const failures = [];

function collectTypeScriptFiles(directory) {
	const files = [];
	for (const entry of readdirSync(directory, { withFileTypes: true })) {
		const file = join(directory, entry.name);
		if (entry.isDirectory()) {
			files.push(...collectTypeScriptFiles(file));
		} else if (/\.(?:ts|mts|cts)$/.test(entry.name)) {
			files.push(file);
		}
	}
	return files;
}

/** Import specifiers in source order: `from "spec"` statements, bare side-effect imports, import(), and require(). */
const SPECIFIER_PATTERNS = [
	/(?:^|\n)\s*(?:import|export)\b[^;"']*?\bfrom\s*["']([^"']+)["']/g,
	/(?:^|\n)\s*import\s*["']([^"']+)["']/g,
	// Dynamic import() and require() are checked too: photon.ts uses require("fs"), so the path is live.
	/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
	/\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
];

function lineOf(content, index) {
	// The specifier patterns anchor on the newline before the statement; count that newline too.
	let line = content[index] === "\n" ? 2 : 1;
	for (let i = 0; i < index; i += 1) {
		if (content[i] === "\n") line += 1;
	}
	return line;
}

function report(file, line, message) {
	const location = file.slice(ROOT.length + 1).split(sep).join("/");
	failures.push(`${location}:${line}: ${message}`);
}

for (const file of collectTypeScriptFiles(SRC_DIR)) {
	const content = readFileSync(file, "utf8");
	for (const pattern of SPECIFIER_PATTERNS) {
		pattern.lastIndex = 0;
		for (const match of content.matchAll(pattern)) {
			const specifier = match[1];
			const line = lineOf(content, match.index);
			if (HOST_PACKAGES.some((name) => specifier === name || specifier.startsWith(`${name}/`))) {
				report(file, line, `SDK source imports host package ${specifier}`);
			} else if (specifier.startsWith(".")) {
				const resolved = resolve(dirname(file), specifier);
				if (resolved !== SDK_DIR && !resolved.startsWith(SDK_DIR + sep)) {
					report(file, line, `relative specifier "${specifier}" escapes packages/coding-agent/`);
				}
			}
		}
	}
}

const manifest = JSON.parse(readFileSync(join(SDK_DIR, "package.json"), "utf8"));
for (const field of ["dependencies", "optionalDependencies", "peerDependencies"]) {
	for (const name of HOST_PACKAGES) {
		if (Object.keys(manifest[field] ?? {}).includes(name)) {
			failures.push(`packages/coding-agent/package.json: ${field} declares ${name}`);
		}
	}
}

for (const dir of REMOVED_DIRS) {
	if (existsSync(dir)) {
		failures.push(`${dir.slice(ROOT.length + 1).split(sep).join("/")}: removed legacy host directory exists again`);
	}
}

if (failures.length > 0) {
	console.error("SDK boundary violations (packages/coding-agent must not reach the host):");
	for (const failure of failures) console.error(`  ${failure}`);
	console.error(`\n${failures.length} SDK boundary violation(s).`);
	process.exit(1);
}
console.log("SDK boundary is intact: packages/coding-agent/src has no host imports.");
