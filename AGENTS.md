# Agent rules

General rules for how to work and write code. Project facts (paths, commands,
invariants) live in `.github/instructions/*.instructions.md`.

<!--
Entry points, one per harness:
  AGENTS.md                        VS Code Copilot, Codex, Copilot CLI
  .github/copilot-instructions.md  symlink to this file, because github.com Copilot
                                   Chat reads only that path (VS Code reads both, so
                                   this copy is cheap; on a Windows checkout without
                                   core.symlinks the link becomes a text file and
                                   loses its meaning - recreate it, do not copy the
                                   rules)
  CLAUDE.md                        @imports this file and the scoped files, because
                                   Claude has no applyTo
-->

## How to work

- Plan in small steps; if the request is ambiguous, state your assumption.
- One concern per change. Never mix refactoring with a behaviour change.
- Say "works" only after running a command that shows it (typecheck, tests, build,
  a real request). Report what changed, how you checked, and what you could not check.
- Update the docs in the same change as the decision they describe.
- Commit message: one short subject line, plus at most 2 lines of why if it is not
  obvious. No lists of files or changes; the diff shows those.

## Code

- Prefer boring, explicit code. Inline a helper that is used once.
- Business rules must not import a framework, database or logger.
- Pass dependencies in (db, queue, mailer, clock); do not import globals.
- Validate input once at the edge, then trust it.
- Errors have a stable code and a human message. Never swallow one.
- A fact is defined in one place; derive or import it, never copy it.
- The UI renders and sends; it does not recompute prices, permissions or states.
- Comments explain why. Delete commented-out code.
- Match the surrounding code. Add a dependency only with a reason.

## Tests

- Name tests after the rule ("rejects a refund on an expired order").
- A new behaviour starts with a failing test. Once it passes, break the code once
  and see the test go red.
- Assert stored effects (database, files, events), not only the response.
- No assertions on styling. No dependence on test order or wall-clock time.

## Review

- Before finishing, read your own diff: no debug code, unused imports or TODO
  without an owner.
- Every behaviour change has a test and updated docs.
- A review comment names the line and why it is a problem, not just "this is bad".
- Stay inside the task: do not touch unrelated code.

## Done means

Server gate and client gate (in the scoped files) both pass. If a command cannot run,
say so.
