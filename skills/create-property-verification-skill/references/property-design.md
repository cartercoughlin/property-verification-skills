# Property design

Choose properties that a user can see or experience and that can fail under varied inputs, timing, or action sequences. Avoid assertions about DOM shape, CSS classes, component names, or other implementation details unless that structure is itself an accessibility or compatibility promise.

## Property record

For each property, write down:

- **Promise:** the user-observable rule in one sentence.
- **Harm:** the user impact when the rule fails.
- **Extractor:** the smallest rendered or durable state needed to evaluate it.
- **Scope:** the screens and feature states in which it applies.
- **Bounds:** enforced time limit, observed action count, generated input domain, and seed data.
- **Assumptions:** services, clock behavior, authentication, and excluded actions.
- **Not covered:** side effects or environments the run cannot observe.
- **Source coverage:** files, routes, or existing tests that establish the promise.

## Useful shapes

- **Always:** an invalid or harmful observable state never appears within the run.
- **Eventually:** after a visible trigger, the promised outcome appears within a meaningful bound.
- **Transition:** when a user action is enabled in state A, the next observable state is one of the allowed outcomes.
- **Conservation:** a user-visible quantity or durable record is not lost or duplicated across valid transitions.

Temporal syntax is only useful when its precondition is real. A property about submission should activate after an observable submission attempt, not merely whenever the page exists.

## Actions

Treat every action generator as a state-dependent capability. Before generating an action, confirm the semantic control is visible, enabled, inside the allowlisted surface, and safe in the isolated fixture. Prefer roles, accessible names, labels, and real routes. Do not generate clicks by coordinate or broad selectors.

If an action has a destructive or external effect, exclude it or replace the boundary with an existing product test mode whose skipped effects are independently verified.

## Falsification check

At least one domain property needs one deliberate break that it catches in the first milestone. Work in an isolated worktree or temporary copy; do not mutate a dirty worktree or overlap user changes. Mutate the covered application behavior, not the assertion text. Run a deterministic witness before random exploration, preserve the failing trace, reverse only the agent-owned patch, and rerun the baseline. A property that cannot be made to fail may be tautological, unreachable, or observing the wrong state.

If the baseline already fails or is intermittent, preserve and reproduce that finding first. Defer the synthetic mutation until the baseline is stable; do not weaken the property or call the provisional skill proven.

Do not generalize beyond the tested bound. Property-based exploration increases the diversity of executions; it does not establish an exhaustive proof.
