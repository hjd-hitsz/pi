import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { APP_NAME, CONFIG_DIR_NAME, ENV_AGENT_DIR } from "@earendil-works/pi-coding-agent/host-support/config";
import type { SessionManager } from "@earendil-works/pi-coding-agent/host-support/core/session-manager";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	formatResumeCommand,
	getProgramResumeCommand,
	quoteIfNeeded,
} from "../../src/host/modes/interactive/interactive-mode.ts";

const tempDirs: string[] = [];
const originalStdoutIsTTY = Object.getOwnPropertyDescriptor(process.stdout, "isTTY");
const originalAgentDir = process.env[ENV_AGENT_DIR];

beforeEach(() => {
	delete process.env[ENV_AGENT_DIR];
});

afterEach(() => {
	if (originalAgentDir === undefined) {
		delete process.env[ENV_AGENT_DIR];
	} else {
		process.env[ENV_AGENT_DIR] = originalAgentDir;
	}
	if (originalStdoutIsTTY) {
		Object.defineProperty(process.stdout, "isTTY", originalStdoutIsTTY);
	} else {
		Reflect.deleteProperty(process.stdout, "isTTY");
	}

	for (const dir of tempDirs.splice(0)) {
		rmSync(dir, { recursive: true, force: true });
	}
});

function setStdoutIsTTY(value: boolean): void {
	Object.defineProperty(process.stdout, "isTTY", { configurable: true, value });
}

function createTempDir(): string {
	const dir = mkdtempSync(join(tmpdir(), "pi-format-resume-command-"));
	tempDirs.push(dir);
	return dir;
}

function createTempFile(): string {
	const dir = createTempDir();
	const file = join(dir, "session.jsonl");
	writeFileSync(file, "\n");
	return file;
}

function createSessionManager(options: {
	persisted?: boolean;
	sessionFile?: string;
	sessionId?: string;
	sessionDir?: string;
	customSessionDir?: string;
	cwd?: string;
}): SessionManager {
	return {
		isPersisted: () => options.persisted ?? true,
		getSessionFile: () => options.sessionFile,
		getSessionId: () => options.sessionId ?? "0197f6e4-4cf9-7f44-a2d8-f8f7f49ee9d3",
		// By default the session file is in the session directory, as for sessions pi created.
		getSessionDir: () => options.sessionDir ?? (options.sessionFile && dirname(options.sessionFile)),
		getCustomSessionDir: () => options.customSessionDir,
		getCwd: () => options.cwd ?? process.cwd(),
	} as unknown as SessionManager;
}

describe("quoteIfNeeded", () => {
	// The resume-command tests above build their expectations with quoteIfNeeded, so the rule itself
	// needs direct cases: a mkdtemp path has no spaces or backslashes, so those assertions pass
	// whether or not the quoting is right.
	const cases: Array<{ value: string; expected: string }> = [
		{ value: "/tmp/pi-agent", expected: "/tmp/pi-agent" },
		{ value: "C:\\Users\\huang\\pi-agent", expected: "'C:\\Users\\huang\\pi-agent'" },
		{ value: "/tmp/pi agent", expected: "'/tmp/pi agent'" },
		{ value: "/tmp/pi's sessions", expected: "'/tmp/pi'\\''s sessions'" },
		{ value: "", expected: "''" },
	];

	for (const { value, expected } of cases) {
		it(`${value || "empty"} is ${expected}`, () => {
			expect(quoteIfNeeded(value)).toBe(expected);
		});
	}
});

describe("formatResumeCommand", () => {
	it("returns a session resume command for default session dirs", () => {
		setStdoutIsTTY(true);
		const sessionFile = createTempFile();
		const sessionManager = createSessionManager({ sessionFile, sessionId: "test-session" });

		expect(formatResumeCommand(sessionManager)).toBe(`${APP_NAME} --session test-session`);
	});

	it("includes unquoted safe session dirs for non-default session dirs", () => {
		setStdoutIsTTY(true);
		const sessionFile = createTempFile();
		const sessionManager = createSessionManager({
			sessionFile,
			sessionId: "test-session",
			customSessionDir: "/tmp/custom-pi-sessions",
		});

		expect(formatResumeCommand(sessionManager)).toBe(
			`${APP_NAME} --session-dir /tmp/custom-pi-sessions --session test-session`,
		);
	});

	it("quotes session dirs containing spaces", () => {
		setStdoutIsTTY(true);
		const sessionFile = createTempFile();
		const sessionManager = createSessionManager({
			sessionFile,
			sessionId: "test-session",
			customSessionDir: "/tmp/custom pi sessions",
		});

		expect(formatResumeCommand(sessionManager)).toBe(
			`${APP_NAME} --session-dir '/tmp/custom pi sessions' --session test-session`,
		);
	});

	it("quotes session dirs containing single quotes", () => {
		setStdoutIsTTY(true);
		const sessionFile = createTempFile();
		const sessionManager = createSessionManager({
			sessionFile,
			sessionId: "test-session",
			customSessionDir: "/tmp/custom pi's sessions",
		});

		expect(formatResumeCommand(sessionManager)).toBe(
			`${APP_NAME} --session-dir '/tmp/custom pi'\\''s sessions' --session test-session`,
		);
	});

	it("includes a non-default agent dir, which the environment would not carry to a resumed process", () => {
		setStdoutIsTTY(true);
		const agentDir = createTempDir();
		const customSessionDir = join(agentDir, "sessions");
		const sessionFile = createTempFile();
		process.env[ENV_AGENT_DIR] = agentDir;
		const sessionManager = createSessionManager({
			sessionFile,
			sessionId: "test-session",
			customSessionDir,
		});

		// The agent dir is printed resolved to an absolute path, and every argument a POSIX shell would
		// not carry through unchanged (Windows backslashes, spaces) is single-quoted. The expected
		// command is built with the same quoting rule, so it holds on both platforms.
		expect(formatResumeCommand(sessionManager)).toBe(
			`${APP_NAME} --agent-dir ${quoteIfNeeded(agentDir)} --session-dir ${quoteIfNeeded(customSessionDir)} --session test-session`,
		);
	});

	it("leaves out an agent dir that names the default one", () => {
		setStdoutIsTTY(true);
		process.env[ENV_AGENT_DIR] = join(homedir(), CONFIG_DIR_NAME, "agent");
		const sessionFile = createTempFile();
		const sessionManager = createSessionManager({ sessionFile, sessionId: "test-session" });

		expect(formatResumeCommand(sessionManager)).toBe(`${APP_NAME} --session test-session`);
	});

	it("resumes a session file outside the session directory by its path", () => {
		setStdoutIsTTY(true);
		const sessionFile = createTempFile();
		const sessionManager = createSessionManager({ sessionFile, sessionDir: "/tmp/pi-sessions/--project--" });

		expect(formatResumeCommand(sessionManager)).toBe(`${APP_NAME} --session ${quoteIfNeeded(sessionFile)}`);
	});

	it("returns undefined when stdout is not a TTY", () => {
		setStdoutIsTTY(false);
		const sessionFile = createTempFile();
		const sessionManager = createSessionManager({ sessionFile });

		expect(formatResumeCommand(sessionManager)).toBeUndefined();
	});

	it("returns undefined for in-memory sessions", () => {
		setStdoutIsTTY(true);
		const sessionFile = createTempFile();
		const sessionManager = createSessionManager({ persisted: false, sessionFile });

		expect(formatResumeCommand(sessionManager)).toBeUndefined();
	});

	it("returns undefined when the session file is missing", () => {
		setStdoutIsTTY(true);
		const sessionManager = createSessionManager({ sessionFile: "/tmp/pi-missing-session.jsonl" });

		expect(formatResumeCommand(sessionManager)).toBeUndefined();
	});

	it("returns undefined when the session file is not set", () => {
		setStdoutIsTTY(true);
		const sessionManager = createSessionManager({ sessionFile: undefined });

		expect(formatResumeCommand(sessionManager)).toBeUndefined();
	});
});

describe("getProgramResumeCommand", () => {
	it("appends the flags as typed after the session, in the session's directory", () => {
		const sessionFile = createTempFile();
		const sessionManager = createSessionManager({ sessionFile, sessionId: "test-session" });

		expect(getProgramResumeCommand(sessionManager, ["-t", "read", "-e", "./ext.ts"])).toEqual({
			argv: [APP_NAME, "--session", "test-session", "-t", "read", "-e", "./ext.ts"],
			cwd: process.cwd(),
		});
	});

	it("does not change the command printed on exit", () => {
		setStdoutIsTTY(true);
		const sessionFile = createTempFile();
		const sessionManager = createSessionManager({ sessionFile, sessionId: "test-session" });

		getProgramResumeCommand(sessionManager, ["-t", "read"]);

		expect(formatResumeCommand(sessionManager)).toBe(`${APP_NAME} --session test-session`);
	});

	it("is undefined when flags were typed in another directory than the session's", () => {
		const sessionFile = createTempFile();
		const sessionManager = createSessionManager({ sessionFile, cwd: "/tmp/other-project" });

		expect(getProgramResumeCommand(sessionManager, ["-e", "./ext.ts"])).toBeUndefined();
	});

	it("resumes a session from another directory when pi was started without flags", () => {
		const sessionFile = createTempFile();
		const sessionManager = createSessionManager({
			sessionFile,
			sessionId: "test-session",
			cwd: "/tmp/other-project",
		});

		expect(getProgramResumeCommand(sessionManager, [])).toEqual({
			argv: [APP_NAME, "--session", "test-session"],
			cwd: "/tmp/other-project",
		});
	});
});
