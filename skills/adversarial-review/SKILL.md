---
name: adversarial-review
description: Review a change by having independent adversaries try to break it, keeping only findings that a rerun of their command reproduces. Style, naming, and hypothetical future risks are excluded. Use for a skeptical review of a branch, merge request, or design before it ships.
---

# Adversarial review

`<skill-dir>` means the directory that holds this `SKILL.md`. Its scripts ship inside it, in `shared/scripts/`, so they work from any install location.

A review comment that sounds right is not evidence. Here a finding survives only when its command, rerun by someone other than the reviewer that wrote it, shows the failure. Report findings; do not apply fixes.

## Frame

The scope is what the user names, otherwise the diff from the merge base with the base branch through the working tree. Restate the change's intent in plain words from the request, commit messages, and description. Ask when the intent is unclear, because a finding is only a finding against an intent.

## Fan out

Spawn two to four adversaries, each a fresh agent in its own scratch worktree, ideally on different models, since different models find different failures. Give each the scope, the intent, and this brief:

> Break this change. For each finding, give a title, an exact command (argv) that runs the real code, the directory to run it in, and the output that command prints which shows the wrong behavior: an exit code, a string, or a pattern. Include only findings you ran. Leave out style, naming, structure, and anything that needs a future change to matter. No findings is a valid result.

Have each adversary write its findings as claims in the format `rerun-claims.mjs` reads, with `rootCause` set when it suspects two findings share one.

An adversary that stops before reporting, whether from an error, a timeout, or a usage or credit limit on its model, is **not run**, never "no findings". Record the reason. Use only models the account can run; when one fails, replace it on an available model rather than proceeding with fewer. If fewer than two adversaries finish, the review is incomplete and the output says so.

## Verify

Merge the adversaries' claims into one file and run `node <skill-dir>/shared/scripts/rerun-claims.mjs --claims <file> --runs 2 --out <result>`. Keep claims it marks `KEPT`. A `FLAKY` claim is reported separately, never dropped silently and never promoted to a finding. A `DROPPED` claim is listed with its reason. Then judge each kept claim: it counts only if the output it reproduces actually breaks the intent. Merge kept claims that share a root cause.

## Output

- **Intent:** the restatement.
- **Findings:** for each, the command, the reproduced output, how it breaks the intent, and which adversaries found it. Say "no verified findings" when none survive.
- **Flaky:** each, with its reproduction rate.
- **Dropped:** per adversary, how many and why.
- **Not run:** each adversary that did not finish, with its model and the reason.

Adapted from the interrogate skill in Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT).
