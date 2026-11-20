# Generated API skill contract

Generate the package at `.agents/skills/verify-<app>/`. Replace `<app>` with a stable lowercase name and leave no placeholders.

## Required files

```text
.agents/skills/verify-<app>/
|-- SKILL.md
|-- machines/                   one module per property, plus a shared helpers module
|   |-- helpers.py              fixtures, actors, URL helpers, response classification
|   `-- <property>.py           machine and its deterministic witness
|-- features/
|   |-- README.md
|   `-- <feature>.md
|-- constraints.md
|-- coverage.md
|-- profile.json                cached isolation recipe, bound to the lockfile hash
`-- scripts/
    |-- verify                  full bounded run
    |-- verify-diff.mjs         run only properties affected by a change (copied from this skill)
    |-- repo-profile.mjs        write or check profile.json (copied from this skill)
    `-- lib/                    coverage, profile, and classification helpers (copied)
```

## `SKILL.md`

Include discoverable frontmatter and exact, repository-grounded instructions for setup, the throwaway database, doctor, the bounded verify command, the diff command, reproduction, evidence locations, and current limitations.

## Profile

`profile.json` holds `version`, `lockfile`, `lockfileHash`, and `commands` with argv arrays `up`, `run`, and `down`. `run` must contain `{module}` and may use `{worktree}`, `{runId}`, and `{evidence}`. Commands are argv arrays executed without a shell. The profile is valid only for the lockfile hash recorded in it; `repo-profile.mjs check` reports a stale profile instead of repairing it. Generate it once through the repository interview and reuse it.

## Runner

`scripts/verify` creates its evidence directory, refuses to run unless the database is its own throwaway one, applies migrations, runs the deterministic witnesses, then runs bounded exploration, and propagates failure. It records the run manifest defined in the shared core, including the seed and Hypothesis version. It never touches a pre-existing database or process, and cleanup removes only owned scratch state and never evidence.

Before falsification, validate that the modules import, the runner parses, doctor passes, and a short smoke run produces evidence. A package that cannot pass these checks is a draft.

## Feature map

`features/README.md` indexes the genuine important API areas found from URL configuration and existing tests, usually three to five. Each feature file states the actors and roles, valid calls and their preconditions, observable outcomes, required fixtures, and side effects. Document missing preconditions rather than weakening a flow.

## Constraint ledger

`constraints.md` maps each important claimed rule to its source location, consequence, current enforcement, proposed enforcement, verification command, and uncovered assumptions. Seed it from the repository's own guidance files and permission and scoping code. Distinguish implemented mechanisms from recommendations.

## Coverage and drift

`coverage.md` lists, for each property, the covered source files (views, serializers, selectors, services, permission classes), the promise, the last-reviewed revision, assumptions, and bounds. The diff command reads this file to decide which properties a change affects, so every covered path must be listed in a parseable form: one repository-relative path or glob per line under each `## <property>` heading, with optional `module:` and `last-reviewed:` lines. A changed file that appears in no property is reported as uncovered, never as passing.

## Evidence

Follow the shared core: synthetic data, gitignored location outside disposable state, restricted permissions, manifest, inspection and redaction before sharing, and cleanup that preserves evidence.
