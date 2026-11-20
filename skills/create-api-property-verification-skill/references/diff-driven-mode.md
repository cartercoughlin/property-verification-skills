# Diff-driven mode

Use this mode to check a merge request or branch rather than the whole service. It is the generated skill's `scripts/verify-diff.mjs` entry point.

## Inputs

A base revision and a head revision. Obtain them from the local git history. A merge request on a hosted forge needs its source and target branches fetched locally; reading the request itself needs the forge's CLI or token, which the user must provide. Never print or store a token.

## Procedure

`scripts/verify-diff.mjs --repo <dir> --skill-dir <dir> --base <rev> --head <rev> [--out <dir>] [--full] [--dry-run]` performs these steps, cheapest first:

1. Compute the changed files between base and head.
2. Match them against the covered paths in `coverage.md`, by path, directory prefix, or glob. This needs no container or worktree.
3. Report changed files that match no property as **uncovered**. This is a coverage gap, not a pass. If no property is affected, stop with exit code 4 and the result `nothing-checked`.
4. Report changed migrations, settings, permission classes, serializers, and URL configuration prominently even when matched, since they can invalidate a property's assumptions.
5. Validate `profile.json` against the lockfile at head. A stale profile stops the run with exit code 3 before anything starts.
6. Start the stack once, against the run's own throwaway database and never a developer or shared one, then run each affected property's witness and bounded exploration on **head**, each with its own run ID.
7. Run **base** only for properties that failed on head, because base only changes the answer for a failure. `--full` also runs base for passing properties, which is the only way to report newly passing.
8. Classify each property: passing, newly failing, failing on both (existing), newly passing (`--full` only), or failing with base not run.
9. For a newly failing property, preserve the shrunk sequence and reproduction command, and replay it on the head before attributing the cause to the change.
10. Tear down the stack and remove the worktrees the run created in every case, keep the evidence, and write the manifest after cleanup so it lists teardown too.

Exit codes: 0 all affected properties passed, 1 a property failed, 2 usage error, 3 profile missing or stale, 4 nothing checked.

Reproduction divergence is not classified automatically; treat a replay that does not match the original failure as its own result.

## Isolated execution

Run each revision in a one-off container or environment, never in the user's running development stack. Start a dedicated database container on a private network with a unique name and label, mount the revision's worktree at its own path, and add the property modules and test dependencies by mount rather than by editing the revision. Match the runtime image to the revision's lockfile: an image built before a dependency was added fails at import, which is an environment problem, not a result. Confirm the revision's own tests pass first. On completion remove only the containers, networks, and worktrees the run created, and keep the evidence.

## Output

A short report listing the changed files with their coverage, each property's base and head result with run IDs and evidence paths, the uncovered files, and the bounds. State that a pass means the explored executions passed, and that uncovered files were not checked.

## Limits

The mapping is only as good as `coverage.md`; a stale entry hides a change. Flag a coverage entry whose last-reviewed revision is far behind the base. A change that is purely configuration or infrastructure may affect behavior that no property observes.
