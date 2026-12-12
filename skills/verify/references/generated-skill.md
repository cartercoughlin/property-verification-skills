# The generated verify skill

Write it for an agent that opens it cold, in the middle of another task, and has never seen the app. Use the repository's real commands, paths, and nouns. Leave no placeholders.

## Layout

```text
.agents/skills/verify-<app>/
|-- SKILL.md
|-- features/
|   |-- README.md
|   `-- <feature>.md
|-- <specification, state machine, or property test files>
|-- witness/                    deterministic witness for each property
|-- formal/                     only when a model was added
|-- constraints.md
|-- coverage.md
`-- scripts/
    `-- verify
```

When the repository's tooling only discovers skills in `.cursor/skills/` or `.claude/skills/`, put it there instead and say where in the handoff.

## SKILL.md sections

Frontmatter with `name: verify-<app>` and a description that names the app, the surface, and when to use it. Without frontmatter the skill never registers. Then:

- **Launch:** the exact command that reaches a usable state from empty data, including migrations and seed data, and how to tell it is ready. Usable means a user could act, not that a port answers. For a short-lived CLI, launch means build once and start each drive in its own isolated session.
- **Doctor:** one read-only check that this instance is worth driving: our process, the right build, our port, valid test credentials, isolated data. Run it first and again after anything surprising.
- **Drive:** real selectors, commands, or calls from this repository, preferring stable handles over coordinates or order.
- **Verify:** the one command that isolates, runs the witnesses and a bounded exploration, keeps evidence, and cleans up. Exit code says pass or fail.
- **Evidence:** where proof goes and what it holds: the action and the resulting state, durable side effects, the trace or failing sequence, the seed, the run manifest. Observe what a dry-run or test mode actually skips instead of trusting its name.
- **Reproduce:** how to replay a failing trace, seed, or counterexample.
- **Cleanup:** stop only what the run started, by recorded process ID, never by name. Cleanup never removes evidence.
- **Limits:** bounds, exclusions, external systems faked, and anything verified only in a stand-in environment.

Any helper script is executable and its invocation appears in the body.

## Feature map

`features/README.md` indexes the top three to five user-facing features found in routes, commands, menus, or docs. Each feature file answers from the user's side: what it is, how a user reaches it, how to drive it with this harness, the observable end state that proves it works, and gotchas such as required seed data. If a journey needs data the fixtures lack, the journey fails and the reason goes in gotchas; never weaken the journey.

## coverage.md

The drift checker reads this format exactly. One section per property:

```markdown
## cross-tenant-read
module: tests/verify/test_tenant_isolation.py
last-reviewed: 5b0f9372
- accounts/views.py
- accounts/services/**
```

`last-reviewed` is the commit at which someone last confirmed the property describes the code and still fails on a break. Move it only after rerunning and re-proving, with `drift-check.mjs --mark-reviewed`. Add one line of prose per property under the list for its promise, harm, and bounds if useful; the parser ignores other lines.

## constraints.md

For each important rule that lives in prose: its source, the harm if broken, how it is enforced today, the cheapest enforceable form, and whether that is implemented or only recommended.

## Run manifest

Each run writes a manifest beside its evidence: run ID, source revision, working-tree patch hash, tool versions, exact commands, result, observed step or example count, timestamps, and evidence paths. Baseline and mutation runs get different IDs.
