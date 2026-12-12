#!/usr/bin/env node
// Keep only claims that a rerun reproduces.
//
//   rerun-claims.mjs --claims <file.json> [--runs 2] [--timeout 600] [--out <file.json>]
//
// A claim is a review finding ("this breaks") or a safety fact ("this holds"):
//   { "id": "...", "title": "...", "argv": ["cmd", "arg"], "cwd": "dir",
//     "expect": { "exitCode": 1, "exitNonZero": true, "outputIncludes": "...", "outputMatches": "regex" },
//     "rootCause": "optional key to merge claims" }
// expect describes the output the claim says you will see. Every listed
// expectation must hold on every run. A claim with no command or no
// expectation is dropped; one that reproduces on some runs only is flaky.
// Exit 0 when every claim was kept, 1 when any was dropped or flaky.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { cli, parseArgs, requireArgs, run } from "./lib/exec.mjs";

function matches(expect, result) {
  const failures = [];
  if (expect.exitCode !== undefined && result.code !== expect.exitCode) failures.push(`exit ${result.code} != ${expect.exitCode}`);
  if (expect.exitNonZero && result.code === 0) failures.push("exited 0");
  if (expect.outputIncludes !== undefined && !result.output.includes(expect.outputIncludes)) failures.push(`output lacks ${JSON.stringify(expect.outputIncludes)}`);
  if (expect.outputMatches !== undefined && !new RegExp(expect.outputMatches, "m").test(result.output)) failures.push(`output does not match /${expect.outputMatches}/`);
  if (result.timedOut) failures.push("timed out");
  return failures;
}

export function rerunClaims(claims, { runs = 2, timeoutSeconds = 600, baseDir = process.cwd() } = {}) {
  const kept = [];
  const dropped = [];
  const flaky = [];
  for (const claim of claims) {
    const expect = claim.expect ?? {};
    if (!Array.isArray(claim.argv) || !claim.argv.length) {
      dropped.push({ id: claim.id, title: claim.title, reason: "no runnable command" });
      continue;
    }
    if (!Object.keys(expect).length) {
      dropped.push({ id: claim.id, title: claim.title, reason: "no expected output to check" });
      continue;
    }
    const attempts = [];
    for (let i = 0; i < runs; i += 1) {
      const result = run(claim.argv, { cwd: path.resolve(baseDir, claim.cwd ?? "."), timeoutSeconds });
      attempts.push({ code: result.code, failures: matches(expect, result), output: result.output.slice(-4000) });
    }
    const reproduced = attempts.filter((a) => !a.failures.length).length;
    const summary = { id: claim.id, title: claim.title, argv: claim.argv, rootCause: claim.rootCause ?? null, runs, reproduced, lastOutput: attempts.at(-1).output };
    if (reproduced === runs) kept.push(summary);
    else if (reproduced === 0) dropped.push({ ...summary, reason: attempts[0].failures.join("; ") });
    else flaky.push({ ...summary, reason: `reproduced ${reproduced} of ${runs} runs` });
  }
  const groups = {};
  for (const claim of kept) if (claim.rootCause) (groups[claim.rootCause] ??= []).push(claim.id);
  return { kept, dropped, flaky, sharedRootCauses: Object.fromEntries(Object.entries(groups).filter(([, ids]) => ids.length > 1)) };
}

export function main(argv, { log = console.log } = {}) {
  const args = parseArgs(argv);
  requireArgs(args, ["claims"]);
  const claimsPath = path.resolve(args.claims);
  const result = rerunClaims(JSON.parse(readFileSync(claimsPath, "utf8")), {
    runs: Number(args.runs ?? 2), timeoutSeconds: Number(args.timeout ?? 600), baseDir: path.dirname(claimsPath),
  });
  if (args.out) writeFileSync(args.out, `${JSON.stringify(result, null, 2)}\n`);
  for (const c of result.kept) log(`KEPT ${c.id}: ${c.title}`);
  for (const c of result.flaky) log(`FLAKY ${c.id}: ${c.title} (${c.reason})`);
  for (const c of result.dropped) log(`DROPPED ${c.id}: ${c.title} (${c.reason})`);
  return result.dropped.length || result.flaky.length ? 1 : 0;
}

cli(import.meta.url, main);
