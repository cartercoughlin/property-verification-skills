# Generated skill contract

Generate the verification package at `.agents/skills/verify-<app>/`. Replace `<app>` with a stable lowercase name and leave no placeholders.

## Required files

```text
.agents/skills/verify-<app>/
|-- SKILL.md
|-- specification.ts
|-- properties/                 optional split property modules
|-- actions/                    optional split action modules
|-- features/
|   |-- README.md
|   `-- <feature>.md
|-- constraints.md
|-- coverage.md
`-- scripts/
    `-- verify
```

The property and action artifacts are required, but the `properties/` and `actions/` directories are optional. Keep small implementations in `specification.ts`; create split modules only when they improve clarity. Empty directories have no value.

## `SKILL.md`

Include discoverable frontmatter and exact, repository-grounded instructions for:

- launch, usable readiness, doctor, and owned-process cleanup;
- the isolation boundary and forbidden targets;
- the bounded verify command;
- trace reproduction and inspection;
- evidence locations;
- current limitations.

## Specification and runner

`specification.ts` exports property-only Bombadil defaults, domain properties, and allowlisted action generators. The executable `scripts/verify` creates its artifact directory, rejects a port collision, starts the app in an owned process group, records its PID, and installs signal traps that clean up that group. It must enforce a readiness timeout, refuse to kill a pre-existing server, run the pinned tool, and propagate verification failure.

The runner records the exact origin, version, time bound, and fixture identity. It writes a trace and a compact run manifest containing a unique run ID, source revision, working-tree diff or patch hash, build identifier, commands, result, observed action count, timestamps, and evidence paths. Baseline and mutation runs use distinct IDs.

Before falsification, validate TypeScript/module loading and runner syntax, run doctor, exercise the readiness timeout, and complete a short smoke run. A generated artifact that cannot pass these checks is a draft.

## Feature map

`features/README.md` indexes the genuine important user-facing features discovered from routes, menus, or existing tests, usually three to five but fewer for a smaller app. Each feature file states how a user reaches it, the valid actions, observable success and failure states, required seed data, and side effects. Do not weaken a journey when fixture data is missing; document the missing precondition.

## Constraint ledger

`constraints.md` maps each important claimed rule to its source location, user consequence, current enforcement, proposed enforcement, verification command, and uncovered assumptions. Distinguish implemented mechanisms from recommendations.

## Coverage and drift

`coverage.md` is the manual sync record. For each property, list the covered source files or code locations, user promise, last-reviewed commit or revision, assumptions, and bounds. A reviewer compares later source changes to this list; Markdown alone cannot detect drift. Updating the commit is allowed only after confirming the extractor and property still describe the product.

## Evidence lifecycle

Use synthetic, non-production fixture data. Place evidence outside disposable app state, for example under `.context/verification/<run-id>/` when the host repository ignores `.context/`, keep that location gitignored by default, and restrict its filesystem permissions to the current user. Preserve the original trace, run manifest, screenshots or transcript, application log, and reproduction command for the repository's agreed retention period.

Traces and screenshots can capture secrets, credentials, tokens, PII, or other sensitive data. Exclude those values from fixtures and logs. Inspect artifacts before handoff, redact incidental sensitive values from derived reports, and withhold any artifact whose primary trace cannot be shared safely. Never claim that redacted or deleted evidence was independently reviewed.

Cleanup must preserve all evidence artifacts and must not remove the artifact directory. A failed attempt still runs owned-resource cleanup and retains diagnostics. Never clean by process name or broad path.

## Honest handoff

State what the run does not cover: excluded actions, environment differences, external services, time or action bounds, unobserved side effects, and other assumptions. A successful bounded run is evidence for the explored executions, not proof of global correctness.
