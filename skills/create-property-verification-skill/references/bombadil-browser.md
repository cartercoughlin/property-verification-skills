# Bombadil browser contract

Use Bombadil for bounded property-based exploration of a real browser UI. This is not formal verification and does not prove the absence of bugs. A passing run covers the executions, actions, environment, and time bound used by that run.

## Dependency and runtime

Install `@antithesishq/bombadil` as a development dependency at an exact version. The version researched for this skill is `0.7.10`; confirm that it remains installable, pin it exactly in the target lockfile, and record the tested version in the generated skill. In a monorepo, use the manifest and package manager of the workspace that owns the browser app. Do not copy Bombadil source into the target repository.

The target browser app must already be running at an isolated local origin. In `0.7.10`, `--output-path` names an output directory containing `trace.jsonl` and screenshots. Use a new run directory, or pass `--output-path-overwrite` only for an explicitly disposable prior run.

Export the default properties without importing the broad default action generators:

```ts
export * from "@antithesishq/bombadil/browser/defaults/properties";
```

Define only allowlisted repository-specific actions. Do not also export `@antithesishq/bombadil/browser/defaults` or its generic `clicks`, `inputs`, or `navigation`; those can reach unsafe same-origin controls. The specification runtime is restricted, so avoid Node-only APIs and dependencies unless a local proof confirms they work there.

## Specification shape

An extractor returns compact JSON-serializable user-visible state. Domain properties reference extractor cells and use temporal operators such as `always` and `eventually`. Action generators use semantic controls and must check their preconditions before emitting an action.

Keep the top-level specification exports limited to Bombadil properties and action generators. Split helpers into imported modules when that improves clarity.

### History-sensitive pattern

This `0.7.10` pattern starts from a fixture whose visible quantity is `1`, then weights one semantic increment and safe history navigation without enabling generic clicks. The increment control must be visible and enabled. It checks that the committed quantity remains `2` whenever the user returns to the cart. Adapt selectors, allowed paths, and the product promise only from target-repository evidence.

```ts
import { always, eventually, now } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
  weighted,
} from "@antithesishq/bombadil/browser";

export * from "@antithesishq/bombadil/browser/defaults/properties";

const allowedPaths = new Set(["/catalog", "/cart"]);
const isAllowed = (url: string) => allowedPaths.has(new URL(url).pathname);

const cart = extract((state) => {
  const route = new URL(state.navigationHistory.current.url).pathname;
  const quantity = Number(
    state.document.querySelector('[data-testid="cart-count"]')?.textContent ??
      "0",
  );
  const button = state.document.querySelector<HTMLButtonElement>(
    'button[aria-label="Increase quantity"]',
  );
  const rect = button?.getBoundingClientRect();
  const style = button ? state.window.getComputedStyle(button) : null;
  const point = rect
    ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    : null;
  const target =
    route === "/cart" &&
    button !== null &&
    !button.disabled &&
    rect !== undefined &&
    rect.width > 0 &&
    rect.height > 0 &&
    style?.display !== "none" &&
    style?.visibility !== "hidden" &&
    point !== null &&
    point.x >= 0 &&
    point.y >= 0 &&
    point.x <= state.window.innerWidth &&
    point.y <= state.window.innerHeight
      ? { fingerprint: getFingerprint(button), point }
      : null;
  return {
    onCart: route === "/cart",
    quantity,
    incrementTarget: target,
    lastAction: state.lastAction,
    canGoBack:
      state.navigationHistory.back.length > 0 &&
      state.navigationHistory.back.every((entry) => isAllowed(entry.url)),
    canGoForward:
      state.navigationHistory.forward.length > 0 &&
      state.navigationHistory.forward.every((entry) => isAllowed(entry.url)),
  };
});

const increment = actions(() =>
  cart.current.onCart &&
  cart.current.quantity === 1 &&
  cart.current.incrementTarget !== null
    ? [{ Click: cart.current.incrementTarget }]
    : [],
);
const history = actions(() => {
  const available: Array<"Back" | "Forward"> = [];
  if (cart.current.canGoBack) available.push("Back");
  if (cart.current.canGoForward) available.push("Forward");
  return available;
});

export const cartActions = weighted([
  [8, increment],
  [2, history],
]);

const incrementWasClicked = now(() => {
  const action = cart.current.lastAction;
  return (
    action !== null &&
    typeof action === "object" &&
    "Click" in action &&
    action.Click.fingerprint.accessibleName === "Increase quantity"
  );
});
const committedQuantityRemainsVisible = always(
  () => !cart.current.onCart || cart.current.quantity === 2,
);

export const incrementSurvivesHistory = always(
  incrementWasClicked.implies(
    eventually(committedQuantityRemainsVisible).within(2, "seconds"),
  ),
);
```

Move the shared extractor and `incrementSurvivesHistory` property into a helper module, then generate two top-level specifications that import them. Each top-level file exports only formulas and action generators. The dedicated Bombadil witness specification must expose exactly one eligible action per observable phase: increment from the seeded cart, go back only when every back entry is allowlisted, then go forward only when every forward entry is allowlisted. Run that witness with `bombadil browser test` and require its trace to contain all three actions while the property is active. An existing Playwright test may prepare the starting history, but it does not prove the Bombadil property. Run the weighted generator only after this witness succeeds.

## Bounded local run

The generated runner must specify:

- the isolated local origin;
- the exact specification path;
- a short time limit, plus the observed action count in the manifest;
- a persistent output directory containing `trace.jsonl`;
- failure behavior suitable for verification;
- the pinned Bombadil executable from the project's package manager.

Do not hardcode a universal command when the installed version's `--help` disagrees. Capture the final command verbatim in the generated skill.

## Reproduction and evidence

For a violation, retain the original output directory and Bombadil's printed reproduction command. Reproduce against the same build, fixture data, origin, and options, passing `--reproduce <run-directory>/trace.jsonl`. The trace is the primary replay artifact.

Use `bombadil browser inspect <run-directory>` or `bombadil browser inspect <run-directory>/trace.jsonl` for interactive review. `0.7.10` has no top-level textual trace command. Screenshots are evidence, not a substitute for preserving `trace.jsonl`. If the installed version offers shrinking, treat it as experimental, retain both outputs, and record the exact command.

Treat a reproduction that diverges as a distinct result. Do not silently relabel it as the original bug or as a pass.

## Safety

Run only on an isolated local or disposable environment. Start with a fresh browser profile and product data stores. Use allowlisted actions and routes, local API endpoints, fake payment boundaries, and outbound-network containment. Exclude unclear, destructive, paid, credential-changing, publishing, or externally communicating controls. Cleanup stops the owned process and removes owned scratch state; it must not delete traces or screenshots.

Authoritative references:

- [Bombadil repository](https://github.com/antithesishq/bombadil)
- [Bombadil manual](https://antithesishq.github.io/bombadil/)
