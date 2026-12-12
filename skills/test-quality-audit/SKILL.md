---
name: test-quality-audit
description: Audit whether tests actually protect behavior, using two edits per behavior in a scratch worktree, one that breaks the observable behavior (the test must fail) and one that only changes internals (the test must pass). Use on tests a change adds or modifies, or a suite you suspect is weak.
---

# Test quality audit

`<skill-dir>` means the directory that holds this `SKILL.md`. Its scripts ship inside it, in `shared/scripts/`, so they work from any install location.

A test is a claim about what users of the code can observe: return values, errors, state they can read back, and effects on external systems. A test that passes when the behavior breaks proves nothing. A test that fails when only the internals change is pinned to the implementation and will be deleted or ignored.

## Choose the scope

By default, the tests a change adds or modifies and the code they exercise. Use the repository's own test command, narrowed to those tests so each run is fast.

## Write the two edits

For each behavior a test claims to protect, write mutations in the `test-audit.mjs` format:

- **break:** a small change to the product code that a user of the code would notice: an off-by-one, a skipped or doubled side effect, a missing scope filter, a wrong status code, a swallowed error. The test must fail.
- **refactor:** a change that keeps every observable result: renaming a private helper, reordering independent statements, inlining a function, swapping a loop for an equivalent expression. The test must pass.

Each mutation's `find` text must occur exactly once in its file. Derive what a break should change from the requirement, not from the code.

## Run

`node <skill-dir>/shared/scripts/test-audit.mjs --repo <repo> --test '<json argv>' --mutations <file.json> [--with-working-tree]`. It works in a scratch worktree and never edits the user's tree. `--with-working-tree` brings uncommitted changes, such as new tests, into that worktree. The unmutated baseline must pass first; `baseline-failing` means no result means anything.

Outcomes: `caught` and `survives` are good. `missed` means the test misses a behavior break; the usual causes are a loose assertion, an expected value computed by the code under test, or an assertion on data the test built itself. `pinned` means the test asserts internals such as call order or private helpers. `invalid` means the mutation itself was ambiguous; fix the mutation by anchoring it on a longer, unique span copied from the source, not from a reformatted printout.

Before calling a test `pinned`, check what it asserts. A query budget, latency bound, or call to an external system is a promise the code makes, so a "refactor" that breaks it changed behavior and the test was right. Reclassify that mutation as a break. Note how many tests catch each break (`failures` in `--out`); a rule caught by a single indirect test is thinly protected even though it reads as `caught`.

## Report and fix

For each test, its outcomes and what to change: tighten a `missed` test's assertion to the observable result, and rewrite a `pinned` test against the public interface. Fix tests only when asked; otherwise report. Pair "this never happens" assertions with a case where it does happen.

Adapted from the "test behavior, not implementation" principle in Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT).
