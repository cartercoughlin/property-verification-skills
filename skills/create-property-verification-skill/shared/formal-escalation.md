# Formal escalation

Most browser behavior should remain in deterministic journeys and Bombadil exploration. Do not generate a formal model for every or ordinary UI flow.

Escalate only when all of the following are true:

1. There is a concrete invariant stated in product language.
2. Its failure has a specific user impact, harm, or operational consequence.
3. The risk depends on ordering, interleaving, concurrency, retries, recovery, or a race rather than one known example.
4. The permitted state space can be modeled with honest bounds and assumptions.
5. Exhaustive exploration of that bounded model would answer a decision the team needs to make.

Typical candidates include duplicate submission across retries, ownership transfer during concurrent disconnects, notification delivery across devices, or recovery after reordered durable writes. Visual layout, ordinary form validation, and isolated rendering errors do not require this escalation.

## Handoff to a model checker

Use TLA+ or another suitable model checker to represent the relevant states and actions. Name actions and invariants with product vocabulary and map each atomic model step to the corresponding code location. Record constants, constraints, fairness assumptions, and what the model omits.

The model must be able to fail: demonstrate the invariant breaking on a temporary broken variant or weakened product guard. Never weaken the invariant merely to obtain a passing result.

When the pstack `statechart` workflow is available, use it to render the checked state graph and shortest counterexample in reader-facing language. Treat that visualization as an explanation of the model, then replay any reported counterexample against the real product. If the real product does not reproduce, investigate the model before calling it a product bug.

Bombadil and a model checker answer different questions. Bombadil explores real executions under a run bound; a model checker exhaustively explores the abstract model under its stated bounds. Neither result silently inherits guarantees from the other.
