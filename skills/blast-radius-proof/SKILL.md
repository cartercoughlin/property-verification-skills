---
name: blast-radius-proof
description: Find what a change could break outside its diff, then prove the one fact the change is safe because of by running real code. Use for "what could this break", or a small diff you do not trust yet.
---

# Blast radius proof

`<skill-dir>` means the directory that holds this `SKILL.md`. Its scripts ship inside it, in `shared/scripts/`, so they work from any install location.

Listing callers is the easy part. The job is the breakage a search will not show, and a confident write-up is worthless on its own. Find the fact the change's safety rests on and prove it by running code.

## Confidence ladder

For every fact the safety depends on, get it as far down this list as is cheap, and say where it stopped:

1. Asserted. Worth nothing alone.
2. Cited: a real `file:line`, or the dependency's own source at its pinned version.
3. Walked: the failure path traced step by step and shown not to reach.
4. Ran: a script or test calls the real code and fails loudly if the fact is false.
5. Reproduced in the running system through its verification skill.

## Steps

1. **Read the change**, including what it now does that the diff does not spell out: defaults, ordering, timing, error paths.
2. **Find the one fact.** Most risky-looking changes are safe because of a single fact, such as "this queryset is always scoped before it reaches the view" or "this only runs after the row is committed". Spend the effort here, not on a long list of maybes.
3. **Look where search stops.** Read dependency source at the pinned version. Work out when code runs (transactions, signals, task queues, retries, teardown). Follow data rather than symbols: serialized responses, database columns, message payloads, feature flags, a consumer in another service.
4. **Weigh each risk.** Give each a likelihood and a cost. Cite real locations; a search that finds nothing is still an answer. Never invent a caller or an API.
5. **Prove the one fact.** Write a claim for it in the `rerun-claims.mjs` format, with an expectation describing the safe output, and run `node <skill-dir>/shared/scripts/rerun-claims.mjs --claims <file>`. The fact is proven at rung 4 only if it is `KEPT`. Then show the check can fail: run it against a scratch break of the fact (for example via `test-audit.mjs` with a `break` mutation) and confirm it fails. A check that cannot fail does not prove the fact.
6. **For a wide change,** run the analysis through `adversarial-review` so several independent attempts look for breakage.

## Hand back

- **What it does**, including the non-obvious part.
- **The one fact it is safe because of**, the rung it reached, and the proof, or "unproven".
- **Risks**, each with how it breaks, `file:line`, likelihood and cost, and how to check.
- **Cleared**, what was checked and why it is fine.
- **Before you merge**, the cheapest test or repro that would catch the real bug, including the script written.

Adapted from the blast-radius skill in Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT).
