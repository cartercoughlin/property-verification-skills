---
name: create-property-verification-skill
description: Create a project-local browser or web UI verification skill that uses Bombadil property-based exploration, reproducible evidence, and explicit safety bounds. Use when a repository needs an agent-runnable way to falsify user-visible behavior beyond scripted happy paths.
---

# Create a property verification skill

Turn a browser application into something another agent can safely drive, falsify, and review. Generate `.agents/skills/verify-<app>/` for the target repository. The result complements deterministic unit, integration, and end-to-end tests; it does not claim formal proof.

Read [shared/verification-core.md](shared/verification-core.md) for the rules every surface shares: safety gate, property record, falsification, constraint ledger, evidence, and honest handoff.

## Scope

Support one browser surface in the first version. Do not broaden the generated skill to terminal, mobile, native desktop, API-only, production, or shared environments. If the primary surface is unsupported, report the missing adapter instead of inventing commands.

Read the relevant guidance before generating files:

- Read [references/property-design.md](references/property-design.md) to choose properties and action preconditions.
- Read [references/bombadil-browser.md](references/bombadil-browser.md) for the pinned Bombadil execution contract.
- Read [references/generated-skill-contract.md](references/generated-skill-contract.md) for the required output and evidence contract.
- Read [shared/formal-escalation.md](shared/formal-escalation.md) only when a concrete ordering question may require exhaustive exploration.

## Interview the repository

Infer the following from code, package scripts, existing tests, routes, accessible markup, and local documentation. Ask the user only for facts the repository cannot answer.

1. **Launch and readiness:** Find the real start command, required services, migrations, seed data, port configuration, and a readiness check that proves the UI is usable rather than merely listening.
2. **Isolation:** Find a dedicated test account, data directory, database, configurable port, and fresh browser profile. Include local/session storage, IndexedDB, cache, and service-worker state. Record how parallel runs avoid the user's instance.
3. **Drive:** Inventory stable semantic controls: accessible roles, ARIA names, labels, route paths, and existing Playwright locators. Derive action generators only after identifying the state in which each action is valid.
4. **Observe:** Identify user-observable state for Bombadil extractors, plus durable side effects that require a separate check. Prefer rendered outcomes and product state over CSS classes or component internals.
5. **Clean up:** Determine how to stop only the process that the generated runner starts and how to remove only its isolated scratch state.

If the application cannot launch cleanly, report that blocker precisely. Do not encode guessed setup into a reusable skill.

Code can reveal what the product does, but not always what it promises. When tests, documentation, and behavior disagree about an invariant, ask the user to confirm the intended outcome before encoding it.

## Establish the safety gate

Generative exploration can click unexpected controls. Never run it against production or a shared account, state, environment, browser profile, or database. Refuse to run until isolation is demonstrated.

Create an explicit allowlist of routes and actions. Point the app at a local-only API base URL, payment sandbox, or existing fake boundary, and deny unexpected outbound network access; a click allowlist does not contain analytics, webhooks, or page-initiated requests. Exclude or replace destructive and externally visible side effects such as sending messages, charging money, publishing content, deleting durable data, or changing credentials. Bound every `0.7.10` local run with a time limit and record the observed action count. A control whose effect is unclear stays outside the action generator.

## Design the verification

Keep the existing deterministic journey for a known critical flow and run it separately before exploration; do not translate it into random actions. Add Bombadil exploration for sequences, inputs, and timing that examples are unlikely to enumerate.

Choose one to three domain properties. For each property, record:

- the user-observable behavior;
- the harm or user impact if it fails;
- its extractor and the states in which it applies;
- the source files or product promises it covers;
- assumptions, exclusions, time limit, and observed action count.

Use the repository's user vocabulary. An action generator must emit an action only when that action is enabled for a real user in the current state.

## Promote constraints

Create `constraints.md` as a constraint ledger. For every important prose claim or comment encountered in scope, record its source, consequence, and cheapest enforceable mechanism:

- a type, schema, or runtime validation for invalid data or states;
- a lint or static check for forbidden code shapes;
- a unit, integration, or deterministic UI test for a known example;
- a Bombadil property for user-observable behavior over many executions;
- a formal model only under the escalation criteria in the formal reference.

Do not automatically delete all comments or delete comments wholesale. Constraint promotion is an evidence-backed recommendation; no application change lands as part of this generation task unless the user requested it. A disposable mutation used only to test the verifier is verification scaffolding and must never be applied to the user's working tree.

## Generate and prove the skill

Create the artifact described in the generated-skill contract. Pin the tested Bombadil version and leave one command that launches the isolated app, waits for usable readiness, runs a bounded exploration, retains its trace, and cleans up owned resources.

First validate that the generated TypeScript modules load, the runner parses, doctor passes, readiness times out cleanly, and a short smoke run produces evidence. Then prove that at least one domain property is non-tautological:

1. Run a dedicated deterministic Bombadil witness specification that exports the same domain property and exposes only the next required action in the target transition, then run a bounded baseline exploration. A Playwright journey may arrange fixture state, but it does not replace this property-active witness. If an existing or intermittent baseline failure appears, reproduce and report it first. Defer mutation proof until a stable baseline exists and label the generated skill provisional rather than hiding the failure.
2. In an isolated worktree or temporary copy, make a small scratch mutation or temporary broken variant in the real covered behavior. Never mutate a dirty worktree, and refuse the check if the mutation would overlap existing user changes.
3. Run the deterministic witness against the broken variant before random exploration; the domain property must fail on that deliberate break.
4. Preserve the failing trace and reproduction command.
5. Restore the baseline by reversing only the agent-owned mutation, rerun it, and verify cleanup did not remove evidence.

Do not weaken a property to make the run pass. If the current product violates it, report the finding and replay the trace against the real UI before attributing the cause.

## Hand off

Report the generated path, exact verify command, properties and their user impact, tested bounds, caught mutation, evidence paths, source coverage record, and known gaps. Describe Bombadil results as property-based exploration, never as proof that no bug exists.

## Sources

This workflow integrates [Bombadil](https://github.com/antithesishq/bombadil) rather than copying it. Its verification ladder is informed by the public pstack verification and statechart skills in [cursor/plugins](https://github.com/cursor/plugins/tree/main/pstack/skills) and by Lauren Tan's [All Code Is Slop (Except Mine)](https://www.youtube.com/watch?v=O_zcc6Xl12g) talk.
