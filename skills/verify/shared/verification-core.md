# Verification core

Surface-independent rules shared by every `create-*-property-verification-skill`. A surface adapter (browser, terminal, API, mobile, library, background workflow) supplies how to drive and observe the system; this file supplies the discipline around it.

## Safety gate

Never run generative exploration against production or a shared account, state, environment, or database. Refuse to run until isolation is demonstrated, not assumed.

- Use a dedicated, disposable data store, synthetic fixtures, and a configurable port or socket that cannot collide with the user's instance.
- Replace externally visible side effects (messages, payments, publishing, webhooks, third-party calls) with a fake boundary, and deny unexpected outbound network access. An action allowlist does not contain page-initiated or task-initiated requests.
- Allowlist actions. A control or endpoint whose effect is unclear stays out of the generator.
- Bound every run with a time limit and a step or example limit, and record the observed count.
- Stop only processes the runner started, and remove only scratch state it created.

## Property record

For each of one to three properties record: the user-observable promise, the harm if it fails, the smallest observation needed, the states where it applies, source coverage, bounds, assumptions, and what is not covered.

## Falsification

A property is trusted only after it fails on a deliberate break.

1. Establish a stable baseline. If it already fails or is intermittent, reproduce and report that first and mark the skill provisional; do not weaken the property.
2. In an isolated worktree or temporary copy, make a small mutation in the real covered behavior. Never mutate a dirty worktree or overlap user changes.
3. Run a deterministic witness (one that exposes only the next required action) against the broken variant; the property must fail.
4. Preserve the failing trace and reproduction command.
5. Reverse only the agent-owned mutation, rerun the baseline, and confirm evidence survived cleanup.

## Constraint ledger

Record each important prose claim with its source, consequence, and cheapest enforceable mechanism: type or schema, lint or static check, deterministic test, property exploration, or a bounded formal model. Constraint promotion is a recommendation; do not delete comments wholesale and do not change the application unless the user asked.

## Evidence

Synthetic data only. Keep evidence gitignored, outside disposable state, readable only by the current user. Record a run manifest: unique run ID, source revision, working-tree diff or patch hash, tool versions, exact commands, result, observed count, timestamps, evidence paths. Inspect artifacts for secrets, credentials, tokens, and PII before sharing, and redact derived reports. Cleanup must never remove evidence.

## Honest handoff

Describe results as bounded exploration of the executions run, never as proof of absence of bugs. State exclusions, environment differences, external services, bounds, and unobserved side effects.
