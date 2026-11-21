---
name: create-api-property-verification-skill
description: Create a project-local API verification skill that uses stateful property-based exploration, reproducible evidence, and diff-driven runs for reviewing changes. Use when a backend repository needs agent-runnable checks of tenant isolation, permissions, and workflow invariants beyond example tests.
---

# Create an API property verification skill

Turn a backend HTTP API into something another agent can safely drive, falsify, and run against a change. Generate `.agents/skills/verify-<app>/` for the target repository. The result complements unit and integration tests and CI; it does not claim formal proof.

Read [../shared/verification-core.md](../shared/verification-core.md) first. It defines the safety gate, property record, falsification procedure, constraint ledger, evidence rules, and honest handoff that this skill inherits.

## Scope

Support one API service per generated skill, with a Python test stack (Django/DRF first) as the first adapter. A different framework needs its own driver section before generation; report the missing adapter rather than inventing commands. Do not target a deployed, shared, or production API.

Read the relevant guidance before generating files:

- [references/hypothesis-api.md](references/hypothesis-api.md) for the execution contract and state machine pattern.
- [references/api-property-catalog.md](references/api-property-catalog.md) to choose properties.
- [references/generated-api-skill-contract.md](references/generated-api-skill-contract.md) for the required output.
- [references/diff-driven-mode.md](references/diff-driven-mode.md) when the user wants to check a merge request or branch.
- [../create-property-verification-skill/references/formal-escalation.md](../create-property-verification-skill/references/formal-escalation.md) only for a concrete ordering or concurrency question.

## Interview the repository

Infer from code, settings, URL configuration, permission classes, existing tests, factories, CI config, and the repository's own agent guidance (`CLAUDE.md`, `.claude/`). Ask the user only for facts the repository cannot answer.

1. **Run and readiness:** the test settings module, database engine, migration step, and how to confirm the app boots against a throwaway database.
2. **Isolation:** a disposable database (never a shared or developer database), synthetic fixture factories, and mocks or fakes for every outbound client, webhook, queue, email, and third-party API. Record how the runner proves the database is its own.
   - **Image and environment:** run properties in a CI or test image, never a developer's local app image or container. Local images often bake in a `DATABASE_URL` for the dev database and live credentials, such as third-party app secrets. Before the first run, list the image's environment names (not values) and record which ones point at shared state or hold credentials.
   - The runner sets every database variable explicitly to the throwaway database and refuses to start when any resolved host is not the one it created. Credential variables are overridden with dummy values or unset, so a missed mock fails instead of calling a real service.
3. **Drive:** inventory endpoints from the URL configuration and serializers, with the roles and tenants that may call each. Derive an action only after identifying the state in which it is valid for that actor.
4. **Observe:** response status and body, plus durable state read through the ORM or a read-only endpoint. Prefer product-visible outcomes over internal call counts.
5. **Clean up:** how to roll back or drop only the data the run created.

**Reuse before re-interviewing.** If `.agents/skills/verify-<app>/profile.json` exists, run `node scripts/repo-profile.mjs check`. A valid profile already records the launch, isolation, and cleanup recipe (items 1, 2, and 5), so skip those and interview only for drive and observe. A stale profile (the lockfile changed) is regenerated, never patched by hand.

If the service cannot start against a throwaway database, report that blocker precisely and do not encode guessed setup.

When tests, documentation, and behavior disagree about an invariant, ask the user to confirm the intended outcome before encoding it.

## Design the verification

Keep existing deterministic tests as the baseline and run them first. Add exploration for call sequences, actors, and inputs that examples are unlikely to enumerate.

Choose one to three properties from the catalog, starting with the one whose failure is most harmful. For a multi-tenant or sensitive-data service that is almost always cross-tenant access. Record the property record fields from the core. Use the repository's vocabulary.

Every action must be a call that the chosen actor can really make in the current state. Generate inputs from the serializers and validators, not from arbitrary bytes, unless input robustness is the property.

## Generate and prove the skill

Create the artifact in the generated-skill contract. Copy the shipped `scripts/` (`verify-diff.mjs`, `repo-profile.mjs`, and `lib/`) into the generated skill unchanged rather than rewriting the runner; write only the properties, the profile commands, and `coverage.md`. Pin the tested versions and leave one command that creates the throwaway database, runs bounded exploration, retains its evidence, and cleans up owned resources.

First validate that the modules import, the runner parses, doctor passes, and a short smoke run produces evidence. Then prove one property is non-tautological using the core falsification procedure. A good first mutation removes or loosens a queryset scope or permission check in the real covered code; run the deterministic witness against it, and the property must fail. Do not weaken a property to make a run pass. If the current code violates it, report the finding and replay the failing sequence before attributing a cause.

## Hand off

Report the generated path, the exact verify command, properties and their user impact, bounds, the caught mutation, evidence paths, source coverage, and known gaps. Say whether the diff-driven mode was exercised or only designed.

## Sources

Built on [Hypothesis stateful testing](https://hypothesis.readthedocs.io/en/latest/stateful.html) and structured after the sibling browser skill, `create-property-verification-skill`.
