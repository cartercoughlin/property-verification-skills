---
name: create-workflow-property-verification-skill
description: Create a project-local verification skill for background jobs, scheduled tasks, queues, and data pipelines that generates sequences of domain events, job runs, retries, and clock changes and checks safety and idempotence properties after every step, each proven to fail on a deliberate break. Use when a repository has Celery, RQ, Sidekiq, BullMQ, cron or beat schedules, retention or purge jobs, ETL steps, or event consumers whose failures no user would see.
---

# Create a workflow property verification skill

`<skill-dir>` means the directory that holds this `SKILL.md`. Its scripts ship inside it, in `shared/scripts/`, so they work from any install location.

Background jobs change durable state with nobody watching, often on a schedule and with retries. Turn them into something another agent can drive through generated sequences of events and job runs, falsify, and rerun. Generate `.agents/skills/verify-<workflow>/` for the target repository. The result complements unit tests of each task; it does not claim formal proof.

Read [shared/verification-core.md](shared/verification-core.md) first. It defines the safety gate, property record, falsification procedure, constraint ledger, evidence rules, and honest handoff that this skill inherits.

## Scope

Target one workflow per generated skill: the jobs, schedules, and handlers that act on one kind of subject (an account, an order, an enrollment, a file). Run the real job code in the test process with the queue, clock, and external systems replaced. Do not run against a deployed worker, a shared broker, or a shared or production database.

Read the relevant guidance before generating files:

- [references/workflow-properties.md](references/workflow-properties.md) for the harness shape and property catalog.
- [shared/formal-escalation.md](shared/formal-escalation.md) for a concrete question about all interleavings of concurrent actors.

## Interview the repository

Infer from task definitions, schedule configuration (beat, cron, crontab files, cloud schedulers), signals and hooks that enqueue work, management commands, settings and feature flags the jobs read, deployment configuration for worker processes, existing tests, and runbooks. Ask the user only for facts the repository cannot answer.

1. **Run:** the test command, test settings, and how to create a throwaway database and run migrations.
2. **Triggers:** every way work starts: domain events, schedules with their intervals, retries with their backoff, and manual commands.
3. **Effects:** every durable write, deletion, and external call each job makes, and which ones cannot be undone.
4. **Guards:** the conditions meant to stop a job (active status, holds, flags, grace periods) and where each is checked.
5. **Configuration:** each setting or flag a job reads, its default, and where deployment sets it for the worker.

When code, runbooks, and tests disagree about when a job may act, ask the user which is intended before encoding it.

## Establish the safety gate

Never run generated sequences against production, a shared database, a shared broker, or real third-party accounts; refuse until the runner proves the database is one it created. Replace every external client with a recording fake that fails closed, override credential variables with dummy values, and run tasks synchronously so no worker outside the test process can pick them up. Bound each run with a maximum number of steps and examples and a time limit, and record the observed counts.

## Design the verification

Keep each task's existing tests as the baseline and run them first. Then build one stateful property test that generates sequences of domain events, clock advances around each threshold, scheduled runs, queued deliveries, redeliveries, and injected remote failures.

Choose one to three properties from the catalog, starting with the most harmful: almost always the safety of destructive work, then idempotence under redelivery and no false success. Record the property record fields from the core. Check properties after every step, not only at the end, so the shortest failing sequence points at the step that broke them.

If a job reads a flag that deployment must set, add a static check that the worker's deployment configuration provides it; a job that defaults to doing nothing in production passes every in-process test.

## Generate and prove

Create the project-local `SKILL.md`, the stateful test, its fakes, `constraints.md`, `coverage.md`, and one command that creates the throwaway database, runs the bounded exploration, keeps the failing sequence and seed, and cleans up. Pin the framework version.

Prove each property is non-tautological with `break` mutations in the covered job code: remove a guard, swap the grace-period comparison, mark success before the remote call, drop the idempotency key. Run `node <skill-dir>/shared/scripts/test-audit.mjs --repo <repo> --test '<json argv>' --mutations <file.json> --with-working-tree`; it works in a scratch worktree and never edits the user's tree. Every break must be `caught`. If the baseline already fails, the exploration found a real sequence that breaks the workflow: shrink it, write it out as plain steps, replay it, and report it before attributing a cause. Do not weaken a property to make a run pass.

## Hand off

Report the generated path and command, each property and its harm, the generated actions and their bounds, the caught mutations, any failing sequence written as steps, configuration checks, races that need a dedicated transaction test or a formal model, and jobs left uncovered.

## Sources

Built on [Hypothesis stateful testing](https://hypothesis.readthedocs.io/en/latest/stateful.html) and [fast-check model-based testing](https://fast-check.dev/docs/advanced/model-based-testing/), and structured after the sibling API skill, `create-api-property-verification-skill`.
