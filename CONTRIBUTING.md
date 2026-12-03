# Contributing to pi

This guide exists to save both sides time.

## Philosophy

First things first: **pi's core is minimal**.

If your feature does not belong in the core, it should be an extension. PRs that bloat the core will likely be rejected.

Pi's core exists to be minimal and to be extensible so that it can be influenced and manipulated by extensions.  Even hook points for extensions however should be well considered and discussed to avoid adding unmaintainable bloat and complex interactions.

## The One Rule

**You must understand your code.** If you cannot explain what your changes do and how they interact with the rest of the system, your PR will be closed.

Using AI to write code is fine. Submitting AI-generated slop without understanding it is not.

If you use an agent, run it from the `pi` root directory so it picks up `AGENTS.md` automatically. Your agent must follow the rules and guidelines in that file.

## Contribution Gate

All issues and PRs from new contributors are auto-closed by default.

Issues submitted Friday through Sunday are not guaranteed to be reviewed.  If something is urgent, ask on Discord: https://discord.com/invite/3cU7Bz4UPx

Maintainers review auto-closed issues daily and reopen worthwhile ones. Issues that do not meet the quality bar below will not be reopened or receive a reply.

Approval happens through maintainer replies on issues:

- `lgtmi`: your future issues will not be auto-closed
- `lgtm`: your future issues and PRs will not be auto-closed

The command must be at the start of the reply (optionally after one or more `@username` mentions) or at the end. `lgtmi` does not grant rights to submit PRs. Only `lgtm` grants rights to submit PRs.

## Quality Bar For Issues

If you open an issue, you must use one of the two GitHub issue templates.

If you open an issue, keep it short, concrete, and worth reading.

- Keep it concise. If it does not fit on one screen, it is too long.
- Write in your own voice (do not use an LLM to generate text, if you must, follow up with a clearly AI labeled comment).
- State the bug or request clearly.
- Explain why it matters.
- If you want to implement the change yourself, say so.

If the issue is real and written well, a maintainer may reopen it or reply with `lgtmi` or `lgtm` in the command position described above.

## Blocking

If you ignore this document twice, or if you spam the tracker with agent-generated issues, your GitHub account will be permanently blocked.

If you send a large volume of issues through automation, your GitHub account will be permanently blocked. No taksies backsies.

## Before Submitting a PR

Do not open a PR unless you have already been approved by a maintainer using `lgtm` in the command position described above.

Before submitting a PR:

```bash
npm run check
./test.sh
```

Both must pass.

Do not edit `CHANGELOG.md`. Changelog entries are added by maintainers.

If you are adding a new provider to `packages/ai`, see `AGENTS.md` for required tests.

## Platform Notes For Tests

Two test commands need two different temp directories. They do not contradict each other: they are different commands.

- The `packages/*` vitest suites run with the system TEMP, which must stay **outside** the repository. Ancestor-directory scanning is tested behaviour, and a TEMP inside the repo makes `packages/tui`'s resource-loader nested-worktree dedup report extra failures.
- The workerd runs (`packages/durable/test-workers/vitest.config.ts`, and the workerd SQLite case in `packages/chord/test/store/sql.test.ts`) need `TEMP`, `TMP` and `TMPDIR` pointed at a directory **inside** the repository, for example `node_modules/.cache/workerd-tmp` (already gitignored). Otherwise workerd never starts: `kj/filesystem-disk-win32.c++:773: failed: CreateDirectory: #5 拒绝访问; path = vitest-plugin-runner--TestSession`.

On Windows these fail for the platform, not the code, so read them as known limits rather than regressions:

- Creating a symlink throws `EPERM` unless the shell is elevated or Developer Mode is on.
- `chmod` mode bits are not applied, so assertions on `0700`/`0600` fail.
- `SIGTERM` and `SIGKILL` are not process signals.
- Unix domain socket lock files (the macOS/BSDs cases) are unsupported.
- workerd's win32 filesystem layer cannot create its runner directory.
- Chord's Node host hands a bare absolute path to `import()`; Node on Windows accepts only `file://` URLs, so those runs throw `ERR_UNSUPPORTED_ESM_URL_SCHEME`.
- `packages/chord/test/boundary.test.ts` checks relative imports against `${sourceDirectory}/` while `resolve()` returns backslashes, so on Windows every legal relative import is counted as a violation and the guard is ineffective.

These are upstream's own code and tests; the fork does not patch them. The cases above need Linux to be verified, so they belong to CI, not to a Windows checkout.

## Questions?

Ask on [Discord](https://discord.com/invite/nKXTsAcmbT).

## FAQ

### Why are new issues and PRs auto-closed?

pi receives more issues than the maintainers can responsibly review in real time. Many reports do not meet the quality bar in this guide or do not follow CONTRIBUTING.md. Some are slung at the repository mindlessly via an agent instead of being reviewed and shaped by the person submitting them. Auto-closing creates a buffer so maintainers can review the tracker on their own schedule and reopen the issues that meet the quality bar.

### Why are weekend issues lower priority?

We triage the tracker during working hours. That means more issues can accumulate over the weekend. Anything submitted Friday through Sunday may be missed or given lower priority in the Monday review queue. If a problem is urgent, ask on Discord and include the short version, a repro, and the relevant logs.

### Why do some issues get no reply?

A reply is maintenance work too. Low-signal issues, unclear reports, duplicates, and issues that do not follow this guide may be closed without discussion. This keeps time available for reproducible bugs, thoughtful requests, and contributors who have done the work to make their report actionable.

### Why not let AI triage everything?

AI can help group duplicates, summarize reports, and spot missing information. It is not trusted to make final maintainer decisions. Polished AI-generated issues can still be wrong, misleading, or expensive to investigate. Human review remains the final gate.

### Is this hostile to contributors?

No. It is a guardrail against burnout and tracker spam. Short, concrete, reproducible issues are welcome. Thoughtful contributions are welcome. Automated slop, entitlement, and large volumes of low-effort reports are not.

## Where can I learn about plans?

Earendil uses RFCs to discuss larger changes.  Not all of them are public, but
quite a few are.  They can be found at [rfc.earendil.com](https://rfc.earendil.com/keyword/pi).
