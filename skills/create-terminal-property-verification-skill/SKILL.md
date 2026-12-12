---
name: create-terminal-property-verification-skill
description: Create a project-local verification skill for a terminal UI or interactive CLI that uses Bombadil's terminal driver for property-based exploration, with a safety gate, a mutation proof, and replayable traces. Use when a repository ships a TUI, REPL, prompt-driven CLI, or full-screen terminal app whose behavior over keystroke sequences matters.
---

# Create a terminal property verification skill

Turn a terminal program into something another agent can safely drive, falsify, and review. Generate `.agents/skills/verify-<app>/` for the target repository. The result complements unit tests and snapshot tests; it does not claim formal proof.

Read [shared/verification-core.md](shared/verification-core.md) first. It defines the safety gate, property record, falsification procedure, constraint ledger, evidence rules, and honest handoff that this skill inherits.

## Scope

Support one terminal program per generated skill: a full-screen TUI, a REPL, or an interactive prompt flow. A non-interactive command whose behavior is a function of its arguments and input files is a library-style target; use `create-library-property-verification-skill` for it and drive it with generated arguments instead. Do not target a program that talks to production services or a shared account.

Read the relevant guidance before generating files:

- [references/bombadil-terminal.md](references/bombadil-terminal.md) for the pinned Bombadil terminal contract and specification pattern.
- [shared/formal-escalation.md](shared/formal-escalation.md) only for a concrete ordering or concurrency question.

## Interview the repository

Infer the following from the code, its argument parser, key bindings, help text, existing tests, and the repository's agent guidance. Ask the user only for facts the repository cannot answer.

1. **Launch and readiness:** the exact build and run command, required arguments, and the screen text that proves the program is ready for input rather than still starting.
2. **Isolation:** where the program reads and writes state (configuration, data files, history, caches, sockets, keychains) and how to point every one of them at a fresh temporary directory, usually through `HOME`, `XDG_*` variables, a `--config` or `--data-dir` flag, or the working directory.
3. **Drive:** the key bindings and commands from the source, grouped by the screen or mode in which each is valid. Name destructive keys (delete, overwrite, quit without saving, shell escape, network sync) explicitly.
4. **Observe:** the screen text that shows state the user relies on (status lines, counts, selected item, error messages), the exit status, and durable effects in the temporary directory.
5. **Clean up:** how to stop only the process the runner started and remove only its temporary directory.

If the program cannot start inside a temporary home with no network, report that blocker precisely. Do not encode guessed setup.

## Establish the safety gate

Generated keystrokes reach every binding the allowlist permits, including ones the author forgot. Never run exploration against the user's real home directory, configuration, data files, or a shared or production account or environment; refuse until isolation is demonstrated by listing the paths the program opened.

- Run with a fresh temporary `HOME` and data directory, and pass only the environment variables the program needs, with dummy values for credentials.
- Deny or fake outbound network access. A program that syncs, uploads, or sends messages needs a local fake or a disabled mode before exploration.
- Exclude keys and commands that spawn a shell, open an editor, run user commands, or touch paths outside the temporary directory. Do not use Bombadil's default terminal specification or generic `typeBasicInput` generator for such programs.
- Bound every run with `--time-limit` and record the observed action count.

## Design the verification

Keep existing deterministic tests as the baseline and run them first. Add exploration for key sequences, resizes, and timing that examples do not enumerate.

Choose one to three domain properties and record the property record fields from the core. Good terminal properties are about what the user relies on: input is never silently lost, a saved item survives navigation and resize, the status line agrees with the content, an error is shown instead of a crash, the program exits cleanly only when asked. Use the program's own vocabulary.

Every action generator must be enabled only in the mode where a user could press that key, using `.when(...)` with a screen observation.

## Generate and prove the skill

Create a project-local `SKILL.md`, specification, witness specification, feature map, `constraints.md`, `coverage.md`, and a single verify command that creates the temporary home, runs a bounded exploration, keeps the trace, and cleans up only what it created. Pin the tested Bombadil version.

Validate that the specification type-checks against the pinned package, the witness reaches the target transition, and a short smoke run writes a trace. Then prove one property is non-tautological with the core falsification procedure. A good first mutation drops a write, skips a redraw of the status line, or ignores one key in the covered handler; the witness must fail against it. Do not weaken a property to make a run pass.

## Hand off

Report the generated path, the verify command, properties and their user impact, terminal sizes and time bounds, the caught mutation, trace and replay commands, excluded keys, and known gaps. Note that the Bombadil terminal driver is experimental in the pinned version.

## Sources

Built on [Bombadil](https://github.com/antithesishq/bombadil)'s terminal driver and structured after the sibling browser skill, `create-property-verification-skill`.
