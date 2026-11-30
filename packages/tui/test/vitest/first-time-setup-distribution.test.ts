import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { shouldRunFirstTimeSetup } from "../../src/host/cli/startup-ui.ts";

describe("shouldRunFirstTimeSetup for the shipped distribution", () => {
	const originalPiExperimental = process.env.PI_EXPERIMENTAL;
	let tempDir: string;
	let settingsPath: string;

	beforeEach(() => {
		tempDir = mkdtempSync(join(tmpdir(), "pi-first-time-setup-distribution-"));
		settingsPath = join(tempDir, "settings.json");
		process.env.PI_EXPERIMENTAL = "1";
		// shouldRunFirstTimeSetup skips a custom agent dir, so a developer machine that exports this
		// variable would fail the shipped-distribution case for the wrong reason.
		vi.stubEnv("PI_CODING_AGENT_DIR", "");
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		rmSync(tempDir, { recursive: true, force: true });
		if (originalPiExperimental === undefined) {
			delete process.env.PI_EXPERIMENTAL;
		} else {
			process.env.PI_EXPERIMENTAL = originalPiExperimental;
		}
	});

	it("runs for this distribution before setup has been recorded", () => {
		expect(shouldRunFirstTimeSetup(settingsPath)).toBe(true);
	});

	it("does not run once settings.json exists", () => {
		writeFileSync(settingsPath, "{}");
		expect(shouldRunFirstTimeSetup(settingsPath)).toBe(false);
	});

	it("does not run without experimental features", () => {
		delete process.env.PI_EXPERIMENTAL;
		expect(shouldRunFirstTimeSetup(settingsPath)).toBe(false);
	});
});
