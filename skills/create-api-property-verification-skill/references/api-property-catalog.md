# API property catalog

Choose one to three properties. Express each in the repository's own vocabulary, state its user harm, and prefer the one whose failure is most damaging. Each is a candidate until the repository's code and product promises confirm it.

| Property | Promise | Harm if violated |
| --- | --- | --- |
| Tenant isolation | An actor in one tenant never reads or changes another tenant's data, across any call sequence, including list, search, export, and nested routes. | Data exposure across customers. |
| Permission matrix | Each role on each endpoint gets the intended outcome (allowed, forbidden, or not found), and an actor never gains a capability by call order. | Privilege escalation or lockout. |
| Workflow lifecycle | State transitions follow the allowed graph; terminal states do not regress; history is append-only where promised. | Wrong or lost records. |
| Idempotency and replay | Repeating or reordering a webhook, retry, or task leaves the same final state and no duplicates. | Duplicate or inconsistent data. |
| Conservation and bounds | Computed values stay in range and totals equal the sum of their parts across valid transitions. | Misleading numbers shown to users. |
| Field exposure | Sensitive fields never appear in a response where the promise excludes them, for any actor. | Leak of sensitive data. |
| Input robustness | Any input that validation accepts is handled without a 500, and any it rejects yields a 4xx with no side effect. | Outages and corrupt writes. |

## Rules for good properties

- Observe outcomes a client or user can see, plus durable state. Do not assert on internal call counts, query shapes, or implementation structure unless that structure is itself the promise.
- A property about a transition applies only after that transition is attempted. Gate it on an observed call, not on the service merely existing.
- A property you cannot make fail on a deliberate break may be tautological, unreachable, or observing the wrong state.
- Derive the expected outcome for a permission or scoping property from an independent model in the machine, not by re-running the code under test.

## Actions

Treat each rule as a state-dependent capability. Before emitting a call, confirm the actor exists, holds the role, the target exists in the model, and the call is inside the allowlisted route set. Exclude destructive, paid, credential-changing, and externally communicating endpoints, or replace them with a fake whose skipped effect is independently verified.

## Bounds and assumptions

Record example count, step count, wall-clock limit, fixture size, seed, and excluded endpoints. Record what the run does not cover: real third parties, production data volume, concurrency between processes, and deployment configuration.
