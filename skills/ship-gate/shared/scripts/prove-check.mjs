#!/usr/bin/env node
// Prove a new check catches a real past mistake.
//
//   prove-check.mjs --repo <dir> --bad <rev> --check '<json argv>' [--good <rev>] [--overlay a,b] [--timeout 600]
//
// Runs the check in a scratch worktree at <bad> (the commit that contained the
// mistake) with the overlay paths copied from the current tree, since the check
// itself was written later. It must fail there. Then it runs the check in the
// current tree (or a scratch worktree at --good), where it must pass. Exit 0 proven, 1 not proven, 2 usage.
import path from "node:path";
import { cli, git, parseArgs, requireArgs, run } from "./lib/exec.mjs";
import { withWorktree } from "./lib/worktree.mjs";

export function proveCheck(repo, { bad, good, check, overlay = [], timeoutSeconds = 600 }) {
  const badRev = git(repo, "rev-parse", bad).trim();
  const onBad = withWorktree(repo, badRev, (dir) => run(check, { cwd: dir, timeoutSeconds }), { overlay });
  const onCurrent = good
    ? withWorktree(repo, git(repo, "rev-parse", good).trim(), (dir) => run(check, { cwd: dir, timeoutSeconds }), { overlay })
    : run(check, { cwd: repo, timeoutSeconds });
  let status = "proven";
  if (onBad.code === 0) status = "passes-on-bad";
  else if (onCurrent.code !== 0) status = "fails-on-current";
  return { status, bad: badRev, badExit: onBad.code, currentExit: onCurrent.code, badOutput: onBad.output.slice(-4000), currentOutput: onCurrent.output.slice(-4000) };
}

export function main(argv, { log = console.log } = {}) {
  const args = parseArgs(argv);
  requireArgs(args, ["repo", "bad", "check"]);
  const result = proveCheck(path.resolve(args.repo), {
    bad: args.bad,
    good: args.good,
    check: JSON.parse(args.check),
    overlay: args.overlay ? String(args.overlay).split(",").filter(Boolean) : [],
    timeoutSeconds: Number(args.timeout ?? 600),
  });
  const messages = {
    proven: "check fails on the past mistake and passes now",
    "passes-on-bad": "check PASSES on the past mistake, so it would not have caught it",
    "fails-on-current": "check fails on the current tree; fix the tree or the check first",
  };
  log(`${result.status}: ${messages[result.status]} (bad exit ${result.badExit}, current exit ${result.currentExit})`);
  return result.status === "proven" ? 0 : 1;
}

cli(import.meta.url, main);
