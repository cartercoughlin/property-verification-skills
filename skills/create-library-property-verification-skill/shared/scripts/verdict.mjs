#!/usr/bin/env node
// Ship gate verdicts, bound to the patch rather than the commit.
//
//   verdict.mjs record --repo <dir> --mr <id> --base <rev> --head <rev>
//                      --verdict PASS|PASS+NOTES|FAIL --verifier <who> --author <who>
//                      [--evidence <path>] [--notes <text>] [--store <dir>]
//   verdict.mjs check  --repo <dir> --mr <id> --base <rev> --head <rev> [--store <dir>]
//   verdict.mjs stack  --repo <dir> --stack <file.json> [--store <dir>]
//
// A verdict counts only when its verifier is not the author and its patch-id
// matches the change as it stands now. check exits 0 only for "verified".
// stack reads [{mr, base, head}] bottom-up and reports the contiguous verified
// run from the bottom and the first gap. It never merges anything.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { UsageError, cli, git, parseArgs, requireArgs } from "./lib/exec.mjs";
import { patchId } from "./lib/patchid.mjs";

const VERDICTS = new Set(["PASS", "PASS+NOTES", "FAIL"]);
const storeDir = (repo, store) => path.resolve(store ?? path.join(repo, ".context", "verdicts"));
const fileFor = (store, mr) => path.join(store, `${String(mr).replace(/[^\w.-]/g, "_")}.json`);

export function record(repo, { mr, base, head, verdict, verifier, author, evidence = null, notes = "", store }) {
  if (!VERDICTS.has(verdict)) throw new UsageError(`--verdict must be one of ${[...VERDICTS].join(", ")}`);
  if (verifier.trim().toLowerCase() === author.trim().toLowerCase()) {
    throw new UsageError("the author cannot judge its own change; a verdict needs an independent verifier");
  }
  const id = patchId(repo, base, head);
  if (!id) throw new UsageError("no change between base and head");
  const dir = storeDir(repo, store);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const entry = {
    mr: String(mr), patchId: id, base: git(repo, "rev-parse", base).trim(), head: git(repo, "rev-parse", head).trim(),
    verdict, verifier, author, evidence, notes, recordedAt: new Date().toISOString(),
  };
  writeFileSync(fileFor(dir, mr), `${JSON.stringify(entry, null, 2)}\n`, { mode: 0o600 });
  return entry;
}

export function check(repo, { mr, base, head, store }) {
  const file = fileFor(storeDir(repo, store), mr);
  if (!existsSync(file)) return { status: "missing", reason: `no verdict recorded for ${mr}` };
  const entry = JSON.parse(readFileSync(file, "utf8"));
  const current = patchId(repo, base, head);
  if (entry.verifier.trim().toLowerCase() === entry.author.trim().toLowerCase()) {
    return { status: "invalid", reason: "verdict was recorded by the author", entry };
  }
  if (entry.patchId !== current) {
    return { status: "stale", reason: `verdict covers patch ${entry.patchId.slice(0, 12)}, change is now ${String(current).slice(0, 12)}`, entry };
  }
  if (entry.verdict === "FAIL") return { status: "failed", reason: entry.notes || "verifier reported FAIL", entry };
  return { status: "verified", reason: entry.verdict, entry };
}

export function stack(repo, items, store) {
  const results = items.map((item) => ({ mr: String(item.mr), ...check(repo, { ...item, store }) }));
  const gap = results.findIndex((r) => r.status !== "verified");
  const run = gap === -1 ? results : results.slice(0, gap);
  return { run: run.map((r) => r.mr), ceiling: run.at(-1)?.mr ?? null, firstGap: gap === -1 ? null : results[gap], results };
}

export function main(argv, { log = console.log } = {}) {
  const args = parseArgs(argv);
  const [command] = args._;
  requireArgs(args, ["repo"]);
  const repo = path.resolve(args.repo);
  if (command === "record") {
    requireArgs(args, ["mr", "base", "head", "verdict", "verifier", "author"]);
    const entry = record(repo, args);
    log(`recorded ${entry.verdict} for ${entry.mr} by ${entry.verifier} on patch ${entry.patchId.slice(0, 12)}`);
    return 0;
  }
  if (command === "check") {
    requireArgs(args, ["mr", "base", "head"]);
    const result = check(repo, args);
    log(`${args.mr}: ${result.status} (${result.reason})`);
    return result.status === "verified" ? 0 : 1;
  }
  if (command === "stack") {
    requireArgs(args, ["stack"]);
    const result = stack(repo, JSON.parse(readFileSync(args.stack, "utf8")), args.store);
    log(`verified run: ${result.run.join(" -> ") || "(none)"}; ceiling: ${result.ceiling ?? "(none)"}`);
    if (result.firstGap) log(`first gap: ${result.firstGap.mr} is ${result.firstGap.status} (${result.firstGap.reason})`);
    return result.firstGap ? 1 : 0;
  }
  throw new UsageError("usage: verdict.mjs record|check|stack ...");
}

cli(import.meta.url, main);
