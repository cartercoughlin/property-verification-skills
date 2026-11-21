#!/usr/bin/env node
// Diff-driven verification: check a change against the properties that cover it.
//
//   node verify-diff.mjs --repo <dir> --skill-dir <dir> --base <rev> --head <rev>
//                        [--out <dir>] [--full] [--dry-run]
//
// Order of work, cheapest first:
//   1. map changed files to properties (no containers, no worktrees);
//   2. validate the cached profile against the head lockfile;
//   3. run each affected property on head;
//   4. run base only for properties that failed on head (--full: for all).
//
// Exit codes: 0 all affected properties passed; 1 a property failed;
// 3 profile missing or stale; 4 nothing was checked (no property covers the change).
import { execFileSync, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { mapChanges, parseCoverage } from "./lib/coverage.mjs";
import { checkProfile, expand, loadProfile, lockfileHashAt } from "./lib/profile.mjs";
import { classify } from "./lib/classify.mjs";

const git = (repo, ...args) =>
  execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });

// Runs a profile command. Argv only, never a shell; output goes to the evidence file.
export function defaultRunCommand(argv, ctx) {
  const result = spawnSync(argv[0], argv.slice(1), {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    timeout: (ctx.timeoutSeconds ?? 900) * 1000,
  });
  return { code: result.status ?? 1, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

function parseArgs(argv) {
  const args = { full: false, dryRun: false };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === "--full") args.full = true;
    else if (key === "--dry-run") args.dryRun = true;
    else if (key.startsWith("--")) args[key.slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = argv[++i];
  }
  return args;
}

export function main(argv, deps = {}) {
  const runCommand = deps.runCommand ?? defaultRunCommand;
  const log = deps.log ?? ((line) => console.log(line));
  const args = parseArgs(argv);
  for (const required of ["repo", "skillDir", "base", "head"]) {
    if (!args[required]) throw new Error(`missing --${required.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`);
  }
  const repo = path.resolve(args.repo);
  const skillDir = path.resolve(args.skillDir);
  const runId = `${new Date().toISOString().replace(/[:.]/g, "-")}-${randomBytes(3).toString("hex")}`;
  const outDir = path.resolve(args.out ?? path.join(repo, ".context", "verification", runId));
  mkdirSync(outDir, { recursive: true, mode: 0o700 });

  const headRev = git(repo, "rev-parse", args.head).trim();
  const baseRev = git(repo, "rev-parse", args.base).trim();
  const changed = git(repo, "diff", "--name-only", `${baseRev}...${headRev}`).split("\n").filter(Boolean);
  const patchHash = createHash("sha256").update(git(repo, "diff", `${baseRev}...${headRev}`)).digest("hex");

  const manifest = {
    runId, repo, base: baseRev, head: headRev, patchHash, changedFiles: changed,
    startedAt: new Date().toISOString(), full: args.full, dryRun: args.dryRun,
    properties: [], uncovered: [], highRisk: [], commands: [], result: null, reason: "", evidence: outDir,
  };
  const persist = () => {
    manifest.finishedAt = new Date().toISOString();
    writeFileSync(path.join(outDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  };
  const finish = (code, result, reason = "") => {
    manifest.result = result;
    manifest.reason = reason;
    persist();
    return code;
  };

  // 1. Coverage first: no property affected means nothing is checked, and that is not a pass.
  const properties = parseCoverage(readFileSync(path.join(skillDir, "coverage.md"), "utf8"));
  const { affected, uncovered, highRisk } = mapChanges(changed, properties);
  manifest.uncovered = uncovered;
  manifest.highRisk = highRisk;
  if (uncovered.length) log(`UNCOVERED (not checked): ${uncovered.join(", ")}`);
  if (highRisk.length) log(`HIGH-RISK changes (may invalidate assumptions): ${highRisk.join(", ")}`);
  if (!affected.length) {
    log("NOTHING CHECKED: no property covers this change. This is not a pass.");
    return finish(4, "nothing-checked", "no property covers the changed files");
  }

  // 2. Profile, validated against the head lockfile.
  const profile = loadProfile(path.join(skillDir, "profile.json"));
  const lockHash = profile?.lockfile ? lockfileHashAt(repo, headRev, profile.lockfile) : null;
  const status = checkProfile(profile, lockHash);
  if (!status.valid) {
    log(`PROFILE STALE: ${status.reason}. Regenerate it (repository interview) before running.`);
    return finish(3, "profile-stale", status.reason);
  }
  if (args.dryRun) {
    log(`DRY RUN: would check ${affected.map((a) => a.property.name).join(", ")} on ${headRev.slice(0, 8)}`);
    return finish(0, "dry-run");
  }

  const worktrees = {};
  const addWorktree = (role, rev) => {
    const dir = path.join(outDir, "worktrees", role);
    git(repo, "worktree", "add", "--detach", dir, rev);
    worktrees[role] = dir;
    return dir;
  };
  const exec = (phase, argvTemplate, ctx) => {
    const argv = expand(argvTemplate, { runId, evidence: outDir, ...ctx.values });
    const started = Date.now();
    const result = runCommand(argv, { phase, ...ctx, timeoutSeconds: profile.timeoutSeconds });
    manifest.commands.push({ phase, argv, code: result.code, seconds: (Date.now() - started) / 1000 });
    if (ctx.logFile) writeFileSync(path.join(outDir, ctx.logFile), result.output ?? "", { mode: 0o600 });
    return result;
  };

  let up = false;
  try {
    addWorktree("head", headRev);
    if (profile.commands.up) {
      exec("up", profile.commands.up, { values: { worktree: worktrees.head } });
      up = true;
    }
    const results = new Map();
    const runProperty = (role, entry) => {
      const name = entry.property.name;
      const result = exec("run", profile.commands.run, {
        revision: role, property: name,
        values: { worktree: worktrees[role], module: entry.property.module ?? name, property: name },
        logFile: `${name}.${role}.log`,
      });
      return result.code === 0 ? "pass" : "fail";
    };

    // 3. Head first.
    for (const entry of affected) results.set(entry.property.name, { head: runProperty("head", entry) });
    // 4. Base only where it changes the answer.
    const needBase = affected.filter((e) => args.full || results.get(e.property.name).head === "fail");
    if (needBase.length) {
      addWorktree("base", baseRev);
      for (const entry of needBase) results.get(entry.property.name).base = runProperty("base", entry);
    }

    for (const entry of affected) {
      const { head, base } = results.get(entry.property.name);
      const classification = classify(head, base);
      manifest.properties.push({
        name: entry.property.name, files: entry.files, lastReviewed: entry.property.lastReviewed,
        head, base: base ?? "not-run", classification,
      });
      log(`${entry.property.name}: head=${head} base=${base ?? "not-run"} -> ${classification}`);
    }
    const failed = manifest.properties.some((p) => p.head === "fail");
    log("A pass means the explored executions passed. Uncovered files were not checked.");
    return finish(failed ? 1 : 0, failed ? "failed" : "passed");
  } finally {
    // Always clean up what this run created, and never the evidence.
    if (up && profile.commands.down) {
      try { exec("down", profile.commands.down, { values: { worktree: worktrees.head } }); } catch { /* keep going */ }
    }
    for (const dir of Object.values(worktrees)) {
      try { git(repo, "worktree", "remove", "--force", dir); } catch { rmSync(dir, { recursive: true, force: true }); }
    }
    try { git(repo, "worktree", "prune"); } catch { /* ignore */ }
    // Rewrite once cleanup has run so the manifest lists every command, including teardown.
    if (manifest.result === null) manifest.result = "error";
    persist();
  }
}

// realpath both sides: import.meta.url is symlink-resolved, argv[1] is not,
// so a symlinked install would otherwise skip main and exit 0.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
