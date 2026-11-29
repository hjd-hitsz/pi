// Runs the given npm scripts one after another, even when an earlier one fails, and exits non-zero if any
// failed. A plain `a && b` chain silently skips every later script once one fails, which makes a test entry
// point look green while part of the suite never ran.
import { spawnSync } from "node:child_process";

const names = process.argv.slice(2);
if (names.length === 0) {
	console.error("usage: run-test-scripts.mjs <npm-script> [...]");
	process.exit(2);
}

const failed = [];
for (const name of names) {
	console.log(`\n> npm run ${name}`);
	// shell: true, because Windows needs the shell to start npm.cmd.
	const result = spawnSync(`npm run ${name}`, { stdio: "inherit", shell: true });
	if (result.status !== 0) {
		console.error(`> ${name} exited with ${result.status}`);
		failed.push(name);
	}
}

if (failed.length > 0) {
	console.error(`\nFailed scripts: ${failed.join(", ")}`);
	process.exit(1);
}
