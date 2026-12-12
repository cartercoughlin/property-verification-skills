---
name: verify
description: One skill for proving a repository's behavior. Sets up a project-local verify-<app> skill that drives the real app, explores it with property-based testing, and proves each check can fail; checks a change against it before it ships; keeps it in step with the code; and escalates to a formal model when ordering or concurrency needs every case checked. Works for browser, terminal, API, mobile, library, and background-job code. Use for "verify this", "set up verification", "is this change safe", or "is the verification still true".
---

# Verify

`<skill-dir>` means the directory that holds this `SKILL.md`. Its scripts ship inside it, in `shared/scripts/`, so they work from any install location.

A check that passes proves something only if it drives the real code, can fail, and still describes the code as it is today. This skill makes and keeps checks like that. It leaves a project-local skill, `.agents/skills/verify-<app>/`, that the next agent can read cold and rerun with one command.

Read [shared/verification-core.md](shared/verification-core.md) first. Its safety gate, property record, falsification procedure, constraint ledger, evidence rules, and honest handoff apply to every mode below.

## Pick the mode

Look in `.agents/skills/` (and `.cursor/skills/`, `.claude/skills/`) for an existing `verify-*` skill, then pick:

- **Set up** when no verify skill covers the surface or area in question.
- **Check a change** when one exists and the user wants to know whether a diff, branch, or merge request is safe.
- **Maintain** when one exists and the code has moved since it was last confirmed, or the user asks whether it is still true.

Say which mode you chose. A request can need more than one: set up the missing surface, then check the change.

## Set up

1. **Survey.** From manifests, entry points, routes, CLI definitions, task configuration, tests, and CI, list every surface a user or system touches: browser UI, terminal UI, HTTP API, mobile app, library code, background jobs. In a monorepo, survey each package. Record the evidence for each one; a surface without evidence does not exist.
2. **Rank by harm.** Irreversible deletion, privacy and tenant boundaries, money, and credentials first; durable state users rely on next (including anything a job changes with nobody watching); then visible correctness; then robustness. Pick the highest-harm surface and, within it, the one to three promises whose failure hurts most. Show the plan and ask the user to confirm it before generating anything when it spans several surfaces or touches the first harm group.
3. **Interview the repository, not the user.** For the chosen surface, find from the code how to launch it from empty state, how to tell it is usable rather than merely running, a read-only doctor check, how to drive it through the interface users actually use, what to observe (screen, response, durable state, external calls), how to isolate it, and how to clean up only what the run started. Ask the user only for intent the code cannot show. If the app does not start, fix that or report it precisely before generating.
4. **Choose the engine** from [references/surfaces.md](references/surfaces.md). If the dedicated `create-<surface>-property-verification-skill` is installed, follow it for this surface; it has more detail. Otherwise the reference is enough.
5. **Pass the safety gate.** Never run generated actions against production, a shared account, environment, or database, or the user's real home directory. Demonstrate isolation before exploring, allowlist actions, fake external effects, deny unexpected network access, and bound every run by time and steps.
6. **Generate** the project-local skill described in [references/generated-skill.md](references/generated-skill.md): launch, doctor, drive, evidence, cleanup, a feature map of the top three to five user-facing features, the properties, a deterministic witness, one verify command, `constraints.md`, and `coverage.md` in the format the drift checker reads.
7. **Prove it.** Run the generated instructions end to end once: launch, doctor, drive one mapped feature, run the witness and a bounded exploration, clean up, and confirm the evidence survived cleanup. Then prove each property can fail: write `break` mutations in the covered code and run `node <skill-dir>/shared/scripts/test-audit.mjs --repo <repo> --test '<json argv>' --mutations <file.json> --with-working-tree`. It works in a scratch worktree and never edits the user's tree. Every break must be `caught`. A generated skill that was never run is a draft.
8. **Escalate when the question is about every ordering.** If the harm comes from races, retries, interleaved jobs and requests, or a protocol, and tests can only sample orders, add a formal model as described in [references/formal.md](references/formal.md).

When the baseline already fails, the check found a real problem. Reproduce it, report it with its trace or counterexample in the code's own words, and mark the skill provisional. Never weaken a property, a model, or a journey to make it pass, and never change product code unless the user asks.

## Check a change

1. **Map the change to checks.** List the changed files with `git diff --name-only <base>...<head>` and match them against the paths under each property in the verify skill's `coverage.md`. Properties whose covered files the change touches must run. Changed migrations, settings, permissions, serializers, or URL configuration that no property covers are a gap to report, not a pass. Run `node <skill-dir>/shared/scripts/drift-check.mjs --repo <repo> --skill-dir <verify-skill> --head <head> --json` too: a check that had already drifted before this change cannot vouch for it until it is maintained.
2. **Run the covered checks on the head.** Use the verify skill's own command for each covered property, its formal model if one covers the change, and the repository's existing tests. When a check fails, run it on the base too: failing only on the head means the change broke it; failing on both means an existing problem.
3. **Prove the one fact the change relies on.** Name the single fact that makes the change safe outside its diff (a caller's assumption, a migration order, a guard that still runs first). Write it as a claim with a command and expected output, and run `node <skill-dir>/shared/scripts/rerun-claims.mjs --claims <file> --runs 2`. A claim that is not `KEPT` is unproven. Never invent a caller to make a story complete.
4. **Record a verdict only as an independent verifier.** If you did not write the change, record PASS, PASS+NOTES, or FAIL with `node <skill-dir>/shared/scripts/verdict.mjs record ...`; it binds the verdict to the patch with git patch-id, so a rebase keeps it and an edit voids it. If you wrote the change, report results but do not record a verdict. This skill never merges.

## Maintain

1. **Detect drift mechanically** with `drift-check.mjs` as above, without `--head`. Each property comes back `current`, `drifted`, `dead-paths`, `unreviewed`, `unknown-revision`, or `no-paths`.
2. **Read every change to covered code** since each property's last review, including code that moved or new code that writes the same state. Decide for each change: no effect, the check no longer describes the code, the promise changed on purpose (cite the evidence: tests, docs, commit message), or the promise may be broken.
3. **Update from the code, not from the result.** Change extractors, models, and path lists so they describe the code again before rerunning. Change a property's wording only for a promise that changed on purpose.
4. **Run every feature live**, not only the drifted ones, doctoring the instance before the first drive and after any surprising failure. A feature that cannot be reached needs its concrete prerequisite written down.
5. **Re-prove** each changed property with a fresh break; a property that can no longer fail is blocked, not current. Then mark it reviewed with `drift-check.mjs --mark-reviewed <property> --rev <head>`. Never move a review line for a check you did not rerun and re-prove.
6. **End in one outcome:** `clean` (nothing to change), `changed` (one change confined to the verify skill's own folder), or `blocked` (name the blocker). A product regression is reported to the user and kept out of that change.

## Promote constraints

While reading code in any mode, note rules that live only in prose: comments like "do not call this before X" and README warnings. Record each in `constraints.md` with its cheapest enforceable form (type, runtime check, lint, test, property, or model). Offer to encode the important ones. Do not delete comments wholesale and do not change product code without the user's approval.

## Hand off

Report the mode, what was set up, checked, or updated, each property and its harm in one sentence, bounds, the breaks each check caught, any finding as steps in the code's words, evidence and replay paths, gaps and uncovered surfaces, and whether anything was left provisional or blocked. Results describe bounded exploration of the executions that were run, or a model within its stated bounds; never present them as proof that the code is correct.

## Sources

Combines the skills in this repository with ideas from Lauren Tan's pstack `create-verification-skill`, `maintain-verification-skill`, `create-formal-verification-skill`, `maintain-formal-verification-skill`, `blast-radius`, and `no-comments` in [cursor/plugins](https://github.com/cursor/plugins/tree/main/pstack) (MIT). The text and scripts here are written independently. Exploration engines: [Bombadil](https://github.com/antithesishq/bombadil), [Hypothesis](https://hypothesis.readthedocs.io/), [fast-check](https://fast-check.dev/), [proptest](https://proptest-rs.github.io/proptest/), [Maestro](https://maestro.dev/), and [TLA+](https://lamport.azurewebsites.net/tla/tla.html).
