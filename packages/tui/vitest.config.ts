import { defineConfig, mergeConfig } from "vitest/config";
import baseConfig from "../../vitest.base.ts";

export default mergeConfig(
	baseConfig,
	defineConfig({
		test: {
			globals: true,
			environment: "node",
			testTimeout: 30000,
			env: { PI_OFFLINE: "1" },
			unstubEnvs: true,
			reporters: process.env.GITHUB_ACTIONS ? ["dot", "github-actions"] : ["dot"],
			silent: "passed-only",
			// The host tests moved here from packages/coding-agent. The node:test suite in test/*.test.ts
			// runs under `npm run test:node`; vitest owns this directory only.
			include: ["test/vitest/**/*.test.ts"],
		},
	}),
);
