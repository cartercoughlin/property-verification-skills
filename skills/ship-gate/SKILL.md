---
name: ship-gate
description: Decide whether a change or stack of changes is ready to land, using verdicts from an independent verifier that are bound to the patch with git patch-id. Green CI and approvals are inputs, not verdicts. Use before merging a pull or merge request, or landing a stack.
---

# Ship gate

`<skill-dir>` means the directory that holds this `SKILL.md`. Its scripts ship inside it, in `shared/scripts/`, so they work from any install location.

The agent or person that wrote a change checks what it meant to build. A verdict counts only when someone else ran the change the way a user would, and only while it still describes the change. This skill never merges; merging is the user's decision.

## Rules

- **Independent verifier.** The verifier did not write the change. Spawn a fresh agent with no access to the author's reasoning, give it the change and the intent, and have it run the change through the repository's verification skill (`verify-<app>`, the diff runner, or the project's real launch-and-drive path). `verdict.mjs record` refuses a verdict whose verifier is the author.
- **Evidence, not opinion.** The verifier reports `PASS`, `PASS+NOTES`, or `FAIL` with the commands it ran and their output. Green CI, a passing linter, and an approving review are prerequisites; none of them is a verdict, because none of them runs the change as a user would.
- **Bound to the patch.** `verdict.mjs` stores the verdict with the change's `git patch-id`. A rebase that leaves the patch unchanged keeps the verdict; any change to the patch makes it `stale` and needs a fresh verdict.
- **Bottom-up only.** For a stack, only the contiguous run of verified changes from the bottom can land. A verified change above an unverified one waits.

## Steps

1. **Gather.** Resolve base and head for each change (from the forge CLI, `gh` or `glab`, or local branches). For a stack, write `[{"mr": "...", "base": "...", "head": "..."}]` bottom-up. If the forge CLI is not authenticated, work from local branches and say so; never ask for a token in chat.
2. **Check prerequisites.** CI status, unresolved review threads, merge conflicts. Report each; a blocker here stops the gate before verification is spent.
3. **Verify independently.** For each change without a current verdict, spawn a verifier as above. It runs the affected properties and the changed user path, and `rerun-claims.mjs` must reproduce any failure it reports before that failure counts.
4. **Record.** `node <skill-dir>/shared/scripts/verdict.mjs record --repo <repo> --mr <id> --base <b> --head <h> --verdict <V> --verifier <verifier-id> --author <author-id> --evidence <path>`.
5. **Gate.** `verdict.mjs check` for one change, or `verdict.mjs stack --stack <file>` for a stack. Exit 0 only when every change is `verified`.
6. **Hand back.** The verified run and its ceiling, each verdict with who produced it and on which patch, the first gap and what it needs. Stop there.

## Statuses

`verified` (independent PASS on the current patch), `failed`, `stale` (patch changed since the verdict), `missing`, `invalid` (recorded by the author).

Adapted from the Shipping playbook in Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT).
