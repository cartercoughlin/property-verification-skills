# Workflow properties and harness

Background work fails without a user watching. These properties are about what must stay true across any sequence of domain events, scheduled runs, retries, and clock changes.

## Harness shape

Run the real job code inside the test process against a throwaway database, with three things replaced:

- **The queue.** Call task functions directly or use the framework's synchronous mode (Celery `task_always_eager` or calling `.run()`, RQ `is_async=False`, Sidekiq `Sidekiq::Testing.inline!`, BullMQ by invoking the processor function). Record every enqueue so the model can decide when each job runs, instead of running it immediately.
- **The clock.** Freeze and advance time with the repository's tool (`freezegun` or `time-machine` in Python, fake timers in JavaScript, an injected clock elsewhere). Scheduled jobs run only when the model says time has passed.
- **External systems.** A fake for each remote API, storage bucket, or message sender that records calls and can be told to fail, time out, or succeed late. Failure injection is a generated action, not a fixed fixture.

## Model the sequence

Use a stateful property test: Hypothesis `RuleBasedStateMachine`, fast-check `fc.commands`, or proptest-state-machine. Typical rules:

- domain events that start, change, cancel, or restart the subject of the job (a signup, a cancellation, a re-subscription, an upload, a deletion request);
- `advance_clock(duration)` with durations around the job's thresholds (just before, at, and after a grace period);
- `run_scheduled(job)` for each periodic job, and `deliver(enqueued_job)` for one queued job, so ordering and duplication are generated;
- `fail_next(remote_call)` and `redeliver(job)` to model at-least-once delivery and retries.

Each rule has a precondition on the model so only reachable sequences are generated. Keep a small model of what should be true (who is active, what is due, what has been deleted) and compare it with durable state after every step.

## Property catalog

| Property | What it says | Typical harm |
| --- | --- | --- |
| Safety of destructive work | A delete, purge, or charge never runs for a subject the model says is protected (active, re-enrolled, on hold, restored). Check it immediately before and after each job step. | Irreversible loss of current data. |
| Idempotence under redelivery | Running a job twice, or redelivering the same message, leaves the same durable state and the same external side effects as running it once. | Double charges, duplicate messages, duplicate audit rows. |
| No false success | A job that records success had every required remote call succeed; a partial failure leaves the work retryable. | Data left in a third party while the system says it is gone. |
| Eventual completion | Once the inputs stop changing and failures stop, due work finishes within a bounded number of scheduled runs. | Work stuck forever in a pending state. |
| Monotonic lifecycle | Status moves only along allowed transitions; finished states do not regress; history is append-only where promised. | Wrong records and broken audits. |
| Configuration reaches the job | A feature flag or setting the job reads has the value that deployment configuration sets for the worker process. | A job that silently never runs in production. |

## Concurrency

A synchronous harness serializes everything, so it cannot find races between a job and a request. For a specific race (a job and a user action on the same row), write a deterministic two-transaction test with real database transactions (Django `TransactionTestCase`, two connections, or threads with barriers) that forces the bad interleaving. For questions about all interleavings, follow the formal escalation guidance.
