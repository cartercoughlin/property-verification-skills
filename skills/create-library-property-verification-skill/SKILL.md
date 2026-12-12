---
name: create-library-property-verification-skill
description: Create project-local property-based tests for library code and pure logic (parsers, serializers, calculators, reducers, data structures, state machines) using fast-check, Hypothesis, proptest, or the language's established framework, each proven to fail on a deliberate break. Use when a repository's core logic has example tests only, or when a rewrite needs a differential check against the old behavior.
---

# Create a library property verification skill

`<skill-dir>` means the directory that holds this `SKILL.md`. Its scripts ship inside it, in `shared/scripts/`, so they work from any install location.

Turn the important functions and modules of a codebase into properties that a framework checks against many generated inputs, and leave a project-local skill that reruns them. Generate `.agents/skills/verify-<package>/` for the target repository, plus property test files placed where the repository keeps its tests. The result complements example tests; it does not claim formal proof.

Read [shared/verification-core.md](shared/verification-core.md) first. It defines the property record, falsification procedure, constraint ledger, evidence rules, and honest handoff that this skill inherits.

## Scope

Target code that can run in a test process without a live service: pure functions, modules with injected dependencies, and in-memory state. Code whose behavior depends on a database, a queue, or a scheduler belongs to `create-workflow-property-verification-skill`; code reached through HTTP belongs to `create-api-property-verification-skill`.

Read [references/property-patterns.md](references/property-patterns.md) to choose a framework and pattern before writing tests.

## Interview the repository

Infer from the code, types, docstrings, existing tests, and issue history. Ask the user only for facts the repository cannot answer.

1. **Run:** the test command, the framework and runner already in use, and how to run one test file.
2. **Candidates:** exported functions and classes with a contract that can be stated for every input: parsers and printers, conversions, money and date arithmetic, scoring and eligibility rules, permissions logic, reducers, caches, and anything with a history of bug fixes. `node <skill-dir>/shared/scripts/mine-mistakes.mjs --repo <repo>` lists files that needed repeated fixes.
3. **Inputs:** the types, schemas, and validators that define valid input, so generators can be built from them.
4. **Side effects:** every dependency on the clock, randomness, file system, environment, or network, and how the code lets a test replace it.

When documentation, tests, and behavior disagree about what a function promises, ask the user which is intended before encoding it.

## Establish the safety gate

Most library code needs no isolation, but generated inputs reach paths that examples do not. Before running, confirm that the code under test cannot write outside a temporary directory, open network connections, read real credentials, or change global state shared with other tests. Replace each such dependency with a fake; if the code offers no seam, report that as a finding rather than running against real resources. Never point a property test at production or shared data. Bound every property with an explicit example count and a per-example deadline.

## Design the properties

Choose one to three properties for the highest-harm module first and record the property record fields from the core. Prefer, in order: a differential check against a simple model or the previous implementation, an invariant, a round trip, idempotence, then metamorphic relations. Use a stateful model test when the module has several methods whose order matters.

A property must not compute its expected value with the code under test or a copy of its logic. Name each property after the promise it checks, in the repository's vocabulary.

## Generate and prove

Write the property tests in the repository's test layout and style, pin the framework version, and make failures replayable (seed, example database, or regression file, per the patterns reference). Create the project-local `SKILL.md` with the exact command, `constraints.md`, and `coverage.md` listing the files and functions each property covers.

Run the properties until the baseline is stable. Then prove each one is non-tautological: write `break` mutations in the covered code (an off-by-one, a dropped element, a swapped comparison, a skipped normalization) and run `node <skill-dir>/shared/scripts/test-audit.mjs --repo <repo> --test '<json argv>' --mutations <file.json> --with-working-tree`. It works in a scratch worktree and never edits the user's tree. Every break must be `caught`. A `missed` break means the property is too weak; strengthen it rather than dropping the mutation. If the baseline already fails, the framework found a real bug: shrink it, replay it, and report it before attributing a cause. Do not weaken a property to make it pass.

## Hand off

Report the generated path and command, each property and the promise it checks, example counts and deadlines, the caught mutations, replay instructions for any failure, side effects that were faked, and modules left uncovered. Describe results as checks over the examples that were generated, never as proof.

## Sources

Built on the property-based testing practice of [QuickCheck](https://hackage.haskell.org/package/QuickCheck), [Hypothesis](https://hypothesis.readthedocs.io/), [fast-check](https://fast-check.dev/), and [proptest](https://proptest-rs.github.io/proptest/), and structured after the sibling surface skills in this repository.
