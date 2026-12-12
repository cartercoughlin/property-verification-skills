# Bombadil terminal contract

Use Bombadil's terminal driver for bounded property-based exploration of a real terminal program. It runs the program in a pseudo-terminal, sends generated keystrokes, resizes, clicks, and scrolls, and checks temporal properties against the rendered screen after each step. This is not formal verification. A passing run covers only the executions, actions, terminal size, and time bound of that run.

## Version and status

The version researched for this skill is `@antithesishq/bombadil` `0.8.1`. Its CLI labels the terminal driver **experimental**. Pin the exact version in the target's lockfile, record it in the generated skill, and confirm every flag below with `npx bombadil terminal test --help` in the target before encoding it. When a newer version changes a flag, follow the installed help, not this file.

In `0.8.1` the CLI shape is:

```text
bombadil terminal test [--specification tui.spec.ts] [--time-limit 1m] [--exit-on-violation]
                       [--columns 100] [--rows 30] [--quiescence-timeout-ms N]
                       [--output-path runs/<run-id>/trace.bin] [--reproduce <trace>]
                       <program> [args...]
```

- Everything after the program name is passed to the program. Use `--` before the program when its arguments could be read as Bombadil flags.
- `--output-path` names a trace **file** whose parent folder must exist. (In `0.7.10` it named a folder; do not reuse browser-skill instructions here unchanged.) Bombadil refuses to replace an existing trace unless `--output-path-overwrite` is given; use a new run folder instead.
- `--reproduce <trace>` replays the recorded actions in order and cannot be combined with `--time-limit` or `--exit-on-violation`.
- `--quiescence-timeout-ms` sets how long Bombadil waits for output to stop before reading the screen. Too low reads half-drawn frames and produces false violations; raise it before blaming the program.
- The same binary has commands to print a trace's states and screens and to shrink a failing trace to a shorter one. Find their exact names with `npx bombadil --help` and record them in the generated skill.

## Specification shape

A specification is a TypeScript module that imports from `@antithesishq/bombadil/terminal` and exports properties and action generators. Without `--specification`, Bombadil uses its default terminal specification, whose generic typing can reach any key, including ones that delete or quit; never use the default for a program with side effects.

- `extract((state) => ...)` returns a cell of compact JSON derived from `state.grid` (`rowText(i)`, `size`), `state.cursor`, `state.scrollback`, `state.exitStatus`, and `state.lastAction`. Read its value with `.current`.
- `actions(() => [...])` and `weighted([[weight, action], ...])` build generators. An action template is `{ TypeText: <string generator> }`, `{ Resize: { columns, rows } }`, `{ Click: { row, column } }`, `{ ScrollUp: {} }`, or `{ ScrollDown: {} }`. `TypeText` takes a generator, not a plain string: `{ Regexp: "j" }` for one fixed key, `{ CharSet: [...] }` or `{ Text: [min, max] }` for generated text.
- `generator.when(condition)` enables a generator only while a condition holds. Use it so an action appears only in screens where a user could take it.
- Properties use `always`, `eventually`, `next`, `now`, and `.implies`, `.and`, `.or` from `@antithesishq/bombadil`. `eventually(...).within(n, "seconds")` bounds a liveness property.
- `@antithesishq/bombadil/terminal/defaults/properties` exports `exitSuccess` and `noReplacementChars`. Export them only when they describe a real promise of the program.

### Example

This pattern drives a list editor that shows `Items: N` in its status line. It allows only adding an item with `a` followed by text and Enter, moving with `j` and `k`, and resizing between two sizes. It never types the delete or quit keys. The property says the item count shown never decreases, because nothing in the allowlist removes an item. Adapt the keys, screen text, and promise only from evidence in the target repository.

```ts
import { always } from "@antithesishq/bombadil";
import { actions, extract, weighted } from "@antithesishq/bombadil/terminal";

const status = extract((state) => {
  for (let row = state.grid.size.rows - 1; row >= 0; row--) {
    const match = state.grid.rowText(row).match(/Items: (\d+)/);
    if (match) return Number(match[1]);
  }
  return null;
});

const inputOpen = extract((state) =>
  Array.from({ length: state.grid.size.rows }, (_, row) => state.grid.rowText(row)).some((line) =>
    line.includes("New item:"),
  ),
);

let highest = 0;

export const itemCountNeverDrops = always(() => {
  const count = status.current;
  if (count === null) return true;
  const ok = count >= highest;
  highest = Math.max(highest, count);
  return ok;
});

export const browse = weighted([
  [3, actions(() => [{ TypeText: { Regexp: "j" } }, { TypeText: { Regexp: "k" } }])],
  [1, actions(() => [{ TypeText: { Regexp: "a" } }])],
  [1, actions(() => [{ Resize: { columns: 80, rows: 24 } }, { Resize: { columns: 120, rows: 40 } }])],
]).when(() => !inputOpen.current);

export const typeItem = actions(() => [
  { TypeText: { Regexp: "[a-z]{1,12}" } },
  { TypeText: { Regexp: "\r" } },
]).when(() => inputOpen.current);
```

Keep state in the specification, like `highest`, to the minimum a property needs, and prefer temporal operators when they can express the same rule.

## Deterministic witness

Before exploration, write a witness specification that exports the same domain property but only one enabled action at each step of the target transition, for example "open input, type a fixed name, press Enter". Run it with a short `--time-limit` and `--exit-on-violation`. It proves the property is reachable and evaluated. In the mutation proof, the witness must fail against the broken variant.

## Evidence

Write each run's trace to `<evidence>/<run-id>/trace.bin` and record the program command, arguments, environment names (not values), terminal size, time limit, Bombadil version, and the observed action count. A failing trace is replayed with `--reproduce`, shrunk, and rendered as screens for the handoff after it has been checked for secrets.
