import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ToolRenderContext } from "@earendil-works/pi-coding-agent/host-support/core/extensions/types";
import { SessionManager } from "@earendil-works/pi-coding-agent/host-support/core/session-manager";
import { createMcpExtension } from "@earendil-works/pi-coding-agent/host-support/extensions/mcp/index";
import { stripAnsi } from "@earendil-works/pi-coding-agent/host-support/utils/ansi";
import { describe, expect, it } from "vitest";
import { createHarness } from "../../../../../coding-agent/test/suite/harness.ts";
import { exportAgentSessionToHtml } from "../../../../src/host/core/export-html/index.ts";
import { readRenderers, withBuiltInRenderers } from "../../../../src/host/core/tools/renderers/index.ts";
import { resolveMcpToolRenderers } from "../../../../src/host/extensions/mcp/renderer.ts";
import { initTheme, theme } from "../../../../src/host/modes/interactive/theme/theme.ts";

const mcpExtension = createMcpExtension({
	loadConfig: () => ({ servers: [], errors: [] }),
	renderTool: resolveMcpToolRenderers,
});

describe("MCP tool renderers", () => {
	// Regression #10285: a resumed session renders MCP tool calls before their server connected, if it
	// ever does. They render with the MCP renderers anyway, instead of the expanded fallback.
	it("renders calls to MCP tools that are not registered", async () => {
		initTheme("dark");
		const harness = await createHarness({ extensionFactories: [mcpExtension] });
		try {
			const resolve = (toolName: string) =>
				harness.session.extensionRunner.resolveToolRenderers(toolName, () =>
					withBuiltInRenderers(toolName, harness.session.getToolDefinition(toolName)),
				);

			const call = resolve("mcp__my_docs__search")?.renderCall?.({ query: "pi" }, theme, {
				expanded: false,
			} as unknown as ToolRenderContext);
			expect(stripAnsi(call?.render(100).join("\n") ?? "")).toContain('my_docs/search query="pi"');
			expect(resolve("not_mcp")).toBeUndefined();
			// Registered tools keep their own renderers.
			expect(resolve("read")?.renderCall).toBe(readRenderers.renderCall);
		} finally {
			harness.cleanup();
		}
	});

	it("renders them in HTML exports too", async () => {
		initTheme("dark");
		const dir = mkdtempSync(join(tmpdir(), "pi-10285-"));
		const sessionManager = SessionManager.create(dir, join(dir, "sessions"));
		const harness = await createHarness({ extensionFactories: [mcpExtension], sessionManager });
		try {
			sessionManager.appendMessage({ role: "user", content: "search", timestamp: 1 });
			sessionManager.appendMessage({
				role: "assistant",
				content: [{ type: "toolCall", id: "call-1", name: "mcp__my_docs__search", arguments: { query: "pi" } }],
				api: "anthropic-messages",
				provider: "anthropic",
				model: "test",
				usage: {
					input: 0,
					output: 0,
					cacheRead: 0,
					cacheWrite: 0,
					totalTokens: 0,
					cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
				},
				stopReason: "toolUse",
				timestamp: 2,
			});

			const html = readFileSync(await exportAgentSessionToHtml(harness.session, join(dir, "export.html")), "utf8");
			const data = /<script id="session-data" type="application\/json">([^<]*)<\/script>/.exec(html)?.[1] ?? "";
			const session = JSON.parse(Buffer.from(data, "base64").toString("utf8"));
			expect(stripAnsi(session.renderedTools?.["call-1"]?.callHtml ?? "")).toContain("my_docs/search");
		} finally {
			harness.cleanup();
			rmSync(dir, { recursive: true, force: true });
		}
	});
});
