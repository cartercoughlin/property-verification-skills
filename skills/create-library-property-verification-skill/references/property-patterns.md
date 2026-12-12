# Property patterns for code

Pick the pattern that states a real promise of the code. A property that restates the implementation (computing the expected value the same way the code does) passes every mutation of the shared logic and proves nothing.

## Framework per language

Use the framework the repository already depends on. Otherwise pick the established one for the language and pin it.

| Language | Framework | Stateful testing | Failure replay |
| --- | --- | --- | --- |
| TypeScript / JavaScript | fast-check | `fc.commands` with `fc.modelRun` or `fc.asyncModelRun` | the printed `seed` and `path`, passed back to `fc.assert` |
| Python | Hypothesis | `RuleBasedStateMachine` with `@rule`, `@precondition`, `@invariant` | the example database and `@reproduce_failure`; pin `derandomize` or a seed in CI |
| Rust | proptest | `proptest-state-machine` | the `proptest-regressions/` files, committed |
| Go | `pgregory.net/rapid` | `rapid.StateMachine` style actions with `t.Repeat` | the printed failure file passed back with `-rapid.failfile` |
| Java / Kotlin | jqwik, or Kotest property testing | jqwik `ActionChain` | the printed seed |
| Elixir | StreamData | not built in; model with generated command lists | the printed seed |

Confirm the API of the pinned version from its documentation before writing tests; these names drift between major versions.

## Patterns

- **Round trip.** `decode(encode(x)) == x` for every valid `x`: serializers, parsers with printers, compression, URL and date formatting. Generate `x` from the full domain, including empty, unicode, extreme numbers, and nesting.
- **Oracle or differential.** The code agrees with a simpler, obviously correct model: a sorted list for a priority queue, a dictionary for a cache, the previous version of a function during a rewrite, or a reference implementation. The model must not share code with the implementation.
- **Invariant.** A fact that holds for every output: totals equal the sum of parts, a balanced tree stays balanced, a schedule never overlaps, output is sorted and a permutation of input, a percentage stays within 0 to 100.
- **Idempotence.** Applying twice equals applying once: normalization, deduplication, migrations, "mark as read", retryable handlers.
- **Metamorphic.** A known change to the input makes a predictable change to the output, when the exact output is hard to compute: adding an unrelated record does not change a filtered result; scaling every input scales a score; reordering independent inputs does not change the result.
- **Robustness.** For any input the function returns a value or raises the documented error, never crashes, hangs, or returns a malformed value. Use it for parsers and input validation, with a time bound per example.
- **Stateful model.** A sequence of operations on an object or module keeps it in agreement with a model after every step. Each command has a precondition on the model state, runs against both, and checks the observable results. Use it for caches, stores, reducers, state machines, and anything with an API of several methods.

## Generators

- Build inputs from the same types, schemas, and validators the code accepts, so failures are about behavior and not about input the code rejects by contract. Generate invalid input on purpose only for robustness properties.
- Prefer composing generators over filtering. Heavy `filter` or `assume` use makes the framework give up or test a narrow corner.
- Keep a test's example count and per-example deadline explicit, and record them in the property record.
- Never let a generator reach the network, the real file system outside a temporary directory, the system clock, or global random state. Inject fakes for each.
