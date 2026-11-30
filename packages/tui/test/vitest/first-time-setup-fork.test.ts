import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A rebranded fork: same SDK, different app name and config directory. The identity check reads the
// host config, so that is the module the mock replaces.
vi.mock("../../src/host/config.ts", async (importOriginal) => {
	const actual = await importOriginal();
	return {
		...(actual as Record<string, unknown>),
		APP_NAME: "my-pi",
		CONFIG_DIR_NAME: ".my-pi",
	};
});

import { shouldRunFirstTimeSetup } from "../../src/host/cli/startup-ui.ts";

describe("shouldRunFirstTimeSetup in a rebranded fork", () => {
	const originalPiExperimental = process.env.PI_EXPERIMENTAL;
	let tempDir: string;
	let settingsPath: string;

	beforeEach(() => {
		tempDir = mkdtempSync(join(tmpdir(), "pi-first-time-setup-fork-"));
		settingsPath = join(tempDir, "settings.json");
		process.env.PI_EXPERIMENTAL = "1";
	});

	afterEach(() => {
		rmSync(tempDir, { recursive: true, force: true });
		if (originalPiExperimental === undefined) {
			delete process.env.PI_EXPERIMENTAL;
		} else {
			process.env.PI_EXPERIMENTAL = originalPiExperimental;
		}
	});

	it("does not run the upstream setup prompt", () => {
		expect(shouldRunFirstTimeSetup(settingsPath)).toBe(false);
	});
});
