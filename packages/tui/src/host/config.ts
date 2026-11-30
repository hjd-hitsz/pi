import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	findNodePackageDir,
	getPackageDir as getSdkPackageDir,
	isBunBinary,
	VERSION as sdkVersion,
} from "@earendil-works/pi-coding-agent/host-support/config";
import { normalizePath } from "@earendil-works/pi-coding-agent/host-support/utils/paths";
import { stripBom } from "@earendil-works/pi-coding-agent/host-support/utils/text";

export * from "@earendil-works/pi-coding-agent/host-support/config";

/**
 * The package.json of the host package that ships the `pi` executable. The SDK the host links
 * against is a library, not the installed application: self-update, `--version` and install-change
 * detection must all key off this identity, not the SDK's.
 */
function readHostPackageJson(): { name?: string; version?: string } {
	try {
		return JSON.parse(stripBom(readFileSync(join(getPackageDir(), "package.json"), "utf-8"))) as {
			name?: string;
			version?: string;
		};
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
		throw error;
	}
}

const hostPackageJson = readHostPackageJson();

// `string`, not a literal type: tests and rename logic compare it against other package names.
export const PACKAGE_NAME: string = hostPackageJson.name || "@earendil-works/pi-tui";
export const VERSION: string = hostPackageJson.version || sdkVersion;

export function getPackageDir(): string {
	const override = process.env.PI_PACKAGE_DIR;
	if (override) return normalizePath(override);
	if (isBunBinary) return dirname(process.execPath);
	return findNodePackageDir(dirname(fileURLToPath(import.meta.url)));
}

export function getThemesDir(): string {
	return hostAssetDir("theme", "modes", "interactive", "theme");
}

export function getChangelogPath(): string {
	// The changelog whose version headers match the VERSION recorded by setLastChangelogVersion is the
	// host package's own. The package ships it (`files` lists CHANGELOG.md); an installation that lacks
	// it, such as an older global install, falls back to the SDK's.
	const hostChangelog = join(getPackageDir(), "CHANGELOG.md");
	return existsSync(hostChangelog) ? hostChangelog : join(getSdkPackageDir(), "CHANGELOG.md");
}

export function getTerminalDocumentation(): string {
	const packageDir = getPackageDir();
	const guideDir = isBunBinary
		? packageDir
		: existsSync(join(packageDir, "src", "host"))
			? getSdkPackageDir()
			: join(packageDir, "dist", "host");
	return `Terminal host documentation: ${join(guideDir, "docs")}
- Read cli.md for CLI usage, themes.md for themes, tui.md for TUI components, keybindings.md for shortcuts, and rpc.md for RPC.
- Terminal extension examples: ${join(guideDir, "examples", "extensions")}`;
}

export function getExportTemplateDir(): string {
	return hostAssetDir("export-html", "core", "export-html");
}

export function getBundledInteractiveAssetPath(name: string): string {
	return join(hostAssetDir("assets", "modes", "interactive", "assets"), name);
}

function hostAssetDir(binaryDir: string, ...path: string[]): string {
	const packageDir = getPackageDir();
	if (isBunBinary) return join(packageDir, binaryDir);
	const sourceDir = existsSync(join(packageDir, "src")) ? "src" : "dist";
	return join(packageDir, sourceDir, "host", ...path);
}
