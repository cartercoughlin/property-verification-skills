# property-verification-skills

Agent skills that generate project-local verification skills built on property-based exploration, with a safety gate, a mutation proof, and reproducible evidence. They work in Claude Code, Codex, Cursor, and any agent that reads `SKILL.md` folders.

## Install

**Claude Code plugin** (Claude Code 2.1.275 or later):

```text
/plugin install property-verification-skills --marketplace cartercoughlin/property-verification-skills
```

Older versions: `/plugin marketplace add cartercoughlin/property-verification-skills`, then `/plugin install property-verification-skills@property-verification`.

**Any agent, from a copy of this repository:**

```sh
git clone https://github.com/cartercoughlin/property-verification-skills
cd property-verification-skills
npm run install -- --dry-run   # show what would change
npm run install                # link into ~/.claude, ~/.codex, ~/.agents, ~/.cursor
```

The installer links each skill into the skills folder of every tool it finds, so `git pull` updates them all. It never replaces a real folder or a link to somewhere else; it reports those and exits 3. `--target claude,codex` limits it to named tools, and `--uninstall` removes only links that point into this repository.

**`npx skills`:** `npx skills add cartercoughlin/property-verification-skills`. Each skill folder is self-contained, so installers that copy one skill at a time work too.

## Start here

`verify` is the one skill to reach for. It sets up a project-local `verify-<app>` skill for each surface (ranked by the harm a silent failure would cause, after you confirm the plan), checks a change against it before it ships, keeps it in step with the code, and adds a formal model when ordering or concurrency needs every case checked. The skills below are the detailed generators and checks it builds on; each also works on its own.

| Skill | Surface | Engine |
| --- | --- | --- |
| `create-property-verification-skill` | Browser / web UI | Bombadil (browser) |
| `create-terminal-property-verification-skill` | Terminal UI, REPL, interactive CLI | Bombadil (terminal, experimental) |
| `create-api-property-verification-skill` | HTTP API (Django/DRF first) | Hypothesis stateful testing |
| `create-mobile-property-verification-skill` | iOS / Android | Maestro / Appium drivers |
| `create-library-property-verification-skill` | Library code and pure logic | fast-check, Hypothesis, proptest, rapid, jqwik |
| `create-workflow-property-verification-skill` | Background jobs, schedules, queues, pipelines | Hypothesis or fast-check stateful testing |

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

The scripts use only Node and git. Any script that edits code does it in a scratch worktree, never in your tree.

These skills adapt ideas from Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT). The text and scripts here are written independently.

`shared/verification-core.md` holds the rules every surface shares: isolation gate, property record, falsification by mutation, constraint ledger, evidence handling, honest handoff.

## Run on a schedule

The checks are most useful when nobody has to remember them. Schedule an agent run per repository, for example a weekly `maintain-property-verification-skill` pass that reports drifted properties, or `ship-gate` on every merge request. A Delta factory or a Claude Code `/schedule` task can run either; give it the repository and the skill name.

## Editing

`shared/` at the repository root holds the scripts and rules every skill uses. `npm run sync` copies it into each skill as `skills/<skill>/shared/`, so every skill folder works on its own. Edit only the root copy; `npm test` fails when a skill's copy differs.

## API skill scripts

`skills/create-api-property-verification-skill/scripts/` is dependency-free Node:

- `verify-diff.mjs` checks a change against the properties that cover it. It maps changed files to properties first (no containers), validates the cached profile, runs head first, and runs base only for failures. Exit codes: 0 pass, 1 fail, 2 usage, 3 stale profile, 4 nothing checked.
- `repo-profile.mjs` writes and checks the cached isolation recipe, which is bound to the lockfile hash.

## Tests

```sh
npm test
```

Requires Node 22+ and git. Results from these skills describe bounded exploration of the executions run, not proof of correctness.
