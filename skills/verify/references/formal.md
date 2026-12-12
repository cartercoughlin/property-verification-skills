# Formal models

Exploration samples executions. A model checker covers every ordering of steps in a model within stated bounds; a code-level verifier covers every input to real code within its bounds. Use one only where that difference decides something.

## When to add one

All of these hold:

1. A concrete promise stated in product language ("a re-enrolled patient's data is never purged", "a payment is captured at most once").
2. A specific harm when it breaks.
3. The risk depends on ordering: concurrency, retries, redelivery, recovery after a crash, a job racing a request, a protocol between services.
4. The states and steps involved can be modeled with honest bounds.
5. Checking every ordering in that bound answers a question the team needs answered.

Ordinary UI behavior, form validation, and single-example bugs stay with tests and exploration.

## Let the question pick the tool

- **Can events happen in a bad order?** A model checker over a small model of the design. TLA+ with TLC is the default in any language. Pin the `tla2tools.jar` version and run `java -cp tla2tools.jar tlc2.TLC -config <Spec>.cfg <Spec>.tla`.
- **Does the code itself behave for every input?** A verifier that runs on the code: Kani for Rust, CBMC for C, Dafny or Verus where the code is written in them, or the language's bounded model checker. If none runs on this language, say so and use property-based tests on the real code instead of a hand-written model of the function.
- **Must it hold at every size, where a bound is not enough?** A proof assistant such as Lean. Use this rarely, and only when a bounded answer would not settle the decision.

Prefer a tool the repository's developers can install and run, and say why you chose it.

## What makes a model trustworthy

- **True to the code.** Each action in the model points to the function or line it represents, so a reviewer can check it. What the model treats as one atomic step is one atomic step in the code: one transaction, one locked section, one message. Names come from the repository.
- **Able to fail.** Break the real guard the property depends on (remove a check, move it after the write, drop a lock), mirror that break in the model, and show the checker finds it. A model never seen failing proves nothing.
- **Findings stay findings.** When the current code breaks the property, report it. Do not weaken the property, shrink the bounds, or add fairness assumptions until it passes.
- **Readable without the tool.** State the property and its harm in one sentence each. Tell every counterexample as a short numbered list of steps in the code's words ("1. Nightly purge reads the ledger row. 2. The patient re-enrolls and the request commits. 3. The purge deletes the connection."). When pstack's `statechart` skill is installed, it can draw the state graph and the shortest counterexample; refer to it by name and copy none of its commands.
- **Honest about scope.** List the constants, bounds, fairness assumptions, and everything the model leaves out. A pass covers the model, not the system.
- **Cheap to rerun.** One command in the verify skill, a pinned tool version, a run short enough to use on every relevant change.
- **Kept in step.** Add the model to `coverage.md` as its own section, with `module:` pointing at the spec, the code paths it describes, and `last-reviewed` set to the commit where you confirmed it matches the code.

## Replay before you report

Replay each counterexample against the real code, step by step, with a deterministic test (two transactions, threads with barriers, a fake clock). If a step cannot happen in the code, the model is wrong: fix it and say what was wrong. If every step happens, it is a bug: name the commit that introduced it when you can find it, and attach the reproduction as evidence without committing it to product code.

## Keeping a model true

When covered code changes, the model can keep passing while it describes code that no longer exists. That pass is the dangerous case. For each commit since `last-reviewed` that touched covered code, or moved it, or added code that writes the guarded state, decide:

- **No effect:** checked against the model, not the commit message.
- **The model no longer describes the code:** a step split in two, a branch added, a check moved, a new path to the guarded state. Update the model from the code before rerunning.
- **The promise changed on purpose:** change the property and cite the evidence (tests, docs, changelog, commit message), recording old and new wording.
- **The promise may be broken:** treat a following failure as a bug candidate.

After updating, rerun. A pass needs a fresh break to show the model can still fail. A failure needs replay against the code to decide drift or bug. Give each model one outcome: in sync, updated, bug, or blocked; updated and bug can both apply. Keep model updates in a change of their own, separate from any product fix.
