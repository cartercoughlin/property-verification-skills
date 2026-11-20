# Hypothesis API contract

Use Hypothesis stateful testing for bounded, property-based exploration of an API through its real request handling. This is not formal verification and does not prove the absence of bugs; a passing run covers the sequences, actors, fixtures, and bounds it used.

## Dependency and runtime

Add `hypothesis` as a development dependency at an exact version taken from the target repository's lockfile after installation, and record that version in the generated skill. Use the project's own package manager and test runner. Do not vendor Hypothesis. Confirm the API names below against the installed version before relying on them.

Run against test settings and a throwaway database. Never point at a development, staging, or shared database. Fail closed if the configured database name does not match the runner's own throwaway name.

## State machine shape

A `RuleBasedStateMachine` holds a model of what the actors should be able to do. Each `@rule` is one API call by one actor, guarded by `@precondition` so it is emitted only when real users could make it. Each `@invariant` is a property checked after every step.

```python
from hypothesis import settings
from hypothesis.stateful import (
    Bundle, RuleBasedStateMachine, invariant, precondition, rule,
)
import hypothesis.strategies as st

class TenantIsolation(RuleBasedStateMachine):
    records = Bundle("records")

    def __init__(self):
        super().__init__()
        self.tenants = make_two_tenants()      # fixture factories, synthetic data
        self.owner = {}                        # record id -> tenant key

    @rule(target=records, tenant=st.sampled_from(["a", "b"]), body=valid_payload())
    def create(self, tenant, body):
        resp = self.tenants[tenant].client.post(CREATE_URL, body, format="json")
        assert resp.status_code == 201
        self.owner[resp.data["id"]] = tenant
        return resp.data["id"]

    @rule(record=records, tenant=st.sampled_from(["a", "b"]))
    def read(self, record, tenant):
        resp = self.tenants[tenant].client.get(detail_url(record))
        allowed = self.owner[record] == tenant
        assert resp.status_code == (200 if allowed else 404)

    @invariant()
    def lists_contain_only_own_records(self):
        for key, ctx in self.tenants.items():
            ids = {r["id"] for r in ctx.client.get(LIST_URL).data["results"]}
            assert all(self.owner[i] == key for i in ids)

    def teardown(self):
        rollback_machine_data()

TenantIsolation.TestCase.settings = settings(
    max_examples=50, stateful_step_count=30, deadline=None,
)
```

Notes on this pattern:

- `target` is reserved by `@rule` for Bundles. Name a rule argument anything else (`subject`, `victim`); a strategy passed as `target=` raises `InvalidArgument` at import time.
- Run the machine from a framework test case with `run_state_machine_as_test(Machine, settings=...)`. Take a savepoint in `__init__` and roll it back in `teardown`; this isolated each example in a Django `TestCase` without leaking rows between examples. Pass `database=None` and `derandomize=True` so the run leaves no example database in the tree and is repeatable.
- Keep the machine and its witnesses outside the target repository (mounted read-only and added to the import path) when exploring someone else's branch, so the change under test is never modified.
- Names such as `make_two_tenants`, `valid_payload`, `CREATE_URL`, and `rollback_machine_data` are placeholders for repository-specific helpers; derive them from the repository's factories and URL configuration.
- State machines run many examples in one process, so each example needs database isolation. Use the framework's transaction-per-example support or a savepoint rolled back in `teardown`, and validate locally that data from one example never leaks into the next before trusting any result.
- Use a response check that distinguishes the intended denial (for example 404 versus 403) from an incidental error. A 500 is always a failure, whatever the actor.
- `deadline=None` avoids false failures from slow database calls; the run is bounded by `max_examples`, `stateful_step_count`, and an overall wall-clock timeout in the runner.

## Deterministic witness

Before random exploration, run a witness machine that exposes exactly one eligible rule per phase, for example create as tenant A, then read as tenant B. It must fail on the mutated variant, and the failing sequence is the minimal evidence. Random exploration runs only after the witness passes on the baseline.

## Reproduction and evidence

Hypothesis prints the minimal failing rule sequence and a `@reproduce_failure` blob or seed when a property fails. Capture them verbatim in the run manifest, and keep the Hypothesis example database out of the working tree or gitignored. Set a fixed seed in the runner when reproducibility matters, and record it. Replay against the same commit, fixture data, and settings. A reproduction that diverges is a distinct result, not a pass.

Shrunk sequences are evidence; keep both the original failure output and the shrunk one.

## Bounded local run

The runner must specify the test settings, the throwaway database name, the example and step limits, a wall-clock timeout, a persistent evidence directory, and failure behavior that propagates a non-zero exit. Capture the final command verbatim in the generated skill rather than hardcoding a universal one.

## Safety

Mock or fake every outbound HTTP client, webhook sender, task queue broker, email backend, and storage backend. Run tasks eagerly against fakes or assert they were enqueued, but never reach a real queue or third party. Use synthetic fixtures with no real patient or customer data, and keep credentials out of fixtures and logs.
