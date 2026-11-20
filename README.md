# property-verification-skills

Agent skills that generate project-local verification skills built on property-based exploration, with a safety gate, a mutation proof, and reproducible evidence.

| Skill | Surface | Engine |
| --- | --- | --- |
| `create-property-verification-skill` | Browser / web UI | Bombadil |
| `create-api-property-verification-skill` | HTTP API (Django/DRF first) | Hypothesis stateful testing |
| `create-mobile-property-verification-skill` | iOS / Android | Maestro / Appium drivers |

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
