// Classify one property's head result against its (optional) base result.
// base is undefined when it was not run; that is only valid when head passed.
export function classify(head, base) {
  if (head === "pass") {
    if (base === undefined) return "passing";
    return base === "pass" ? "passing" : "newly-passing";
  }
  if (base === undefined) return "failing-base-not-run";
  return base === "pass" ? "newly-failing" : "failing-on-both";
}
