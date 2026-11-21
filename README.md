# property-verification-skills

Agent skills that generate project-local verification skills built on property-based exploration, with a safety gate, a mutation proof, and reproducible evidence.

| Skill | Surface | Engine |
| --- | --- | --- |
| `create-property-verification-skill` | Browser / web UI | Bombadil |
| `create-api-property-verification-skill` | HTTP API (Django/DRF first) | Hypothesis stateful testing |
| `create-mobile-property-verification-skill` | iOS / Android | Maestro / Appium drivers |

## Quality skills

Checks ordered cheapest first. Each one ends in something you can rerun, not an opinion.

| Skill | Question it answers | Script |
| --- | --- | --- |
| `correct-repeat-mistakes` | Which mistakes keep recurring, and what check makes each one fail? | `mine-mistakes.mjs`, `prove-check.mjs` |
| `test-quality-audit` | Does each test fail when behavior breaks and pass when only internals change? | `test-audit.mjs` |
| `blast-radius-proof` | What could this break outside the diff, and is the fact it relies on true? | `rerun-claims.mjs` |
| `adversarial-review` | Can independent adversaries break it, with findings a rerun reproduces? | `rerun-claims.mjs` |
| `ship-gate` | Did someone other than the author verify this exact patch? | `verdict.mjs` |
| `maintain-property-verification-skill` | Do the properties still describe the code? | `drift-check.mjs` |

The scripts live in `skills/shared/scripts/` and use only Node and git. Any script that edits code does it in a scratch worktree, never in your tree.

These skills adapt ideas from Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT). The text and scripts here are written independently.

`skills/shared/verification-core.md` holds the rules every surface shares: isolation gate, property record, falsification by mutation, constraint ledger, evidence handling, honest handoff.

## API skill scripts

`skills/create-api-property-verification-skill/scripts/` is dependency-free Node:

- `verify-diff.mjs` checks a change against the properties that cover it. It maps changed files to properties first (no containers), validates the cached profile, runs head first, and runs base only for failures. Exit codes: 0 pass, 1 fail, 2 usage, 3 stale profile, 4 nothing checked.
- `repo-profile.mjs` writes and checks the cached isolation recipe, which is bound to the lockfile hash.

## Tests

```sh
npm test
```

Requires Node 22+ and git. Results from these skills describe bounded exploration of the executions run, not proof of correctness.
