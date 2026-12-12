---
name: correct-repeat-mistakes
description: Find mistakes that keep recurring in a repository and make each one hard or impossible to repeat, preferring architecture, then types, then a lint, then a test, and docs last. Every new check is proven to fail on a real past instance of the mistake. Use after the same correction has been given twice.
---

# Correct repeat mistakes

`<skill-dir>` means the directory that holds this `SKILL.md`. Its scripts ship inside it, in `shared/scripts/`, so they work from any install location.

A correction given in chat helps one run. Assume every future contributor is an agent that sees only the files it opened, copies the nearest example, and takes the shortest path that compiles. Change the repository so the mistake is caught for all of them.

## Find the mistake classes

1. Collect evidence: `node <skill-dir>/shared/scripts/mine-mistakes.mjs --repo <repo> [--since <rev>] [--comments <file.json>]`. It reports reverts, files that needed two or more fix commits, fix scopes that recur, and paths that drew repeated review comments. Export review comments from the forge as `[{"path": "...", "body": "..."}]` when a CLI is authenticated; otherwise work from git history and say so.
2. Read the repository's agent instruction files and comments that explain workarounds; repeated warnings there are mistake classes too.
3. Group the evidence into classes, each stated as a rule ("staff routes must resolve the patient through the facility-pinned resolver"). A class counts once it has happened twice. Name the real past commits for each.

## Fix each class at the highest level that works

1. **Architecture:** one owner per piece of state, one supported way per task, internals hidden so the wrong import fails, one source of truth instead of hand-synced lists, dead examples deleted so nobody copies them.
2. **Types or schema:** make the bad state unrepresentable.
3. **Lint or CI check:** whose error message names the file, function, or type to use instead. When the pattern is already common, fail only on new occurrences.
4. **Test:** of the behavior, through its public interface.
5. **Docs or agent rules:** last, and only for real judgment calls, because nothing fails when an agent skips them.

## Prove each check

For every new check, run `node <skill-dir>/shared/scripts/prove-check.mjs --repo <repo> --bad <past-commit> --check '<json argv>' --overlay <check files>`. It must fail at the commit that contained the mistake and pass on the current tree. `passes-on-bad` means the check would not have caught the real mistake; rework it. Run the same command locally and in CI.

Exceptions go on the offending line with a reason. Fix the most frequent classes first, one change per class. Change product code only as far as the fix requires, and only when the user asked for fixes rather than a report.

## Report

A table of classes: rule, past instances (commits), level chosen and why, the check, its `prove-check` result, and where it runs.

Adapted from the correct skill and the "encode lessons in structure" principle in Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT).
