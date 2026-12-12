#!/usr/bin/env node
// Drift check for a verification skill's coverage.md.
//
//   drift-check.mjs --repo <dir> --skill-dir <dir> [--head <rev>] [--json]
//   drift-check.mjs --repo <dir> --skill-dir <dir> --mark-reviewed <property> --rev <rev>
//
// For each property: was it ever reviewed, does its review revision exist,
// do its covered paths still match files, and which covered files changed
// since it was last reviewed. Also lists high-risk files changed since the
// oldest review that no property covers.
//
// Exit 0 current, 1 drift found, 2 usage error. --mark-reviewed only rewrites
// the review line; run it after the property was re-run and shown to fail on a break.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { globToRegExp, mapChanges, parseCoverage } from "./lib/coverage.mjs";
import { UsageError, cli, git, parseArgs, requireArgs } from "./lib/exec.mjs";

const isAncestor = (repo, a, b) => {
  try {
    git(repo, "merge-base", "--is-ancestor", a, b);
    return true;
  } catch {
    return false;
  }
};

const commitExists = (repo, rev) => {
  try {
    git(repo, "cat-file", "-e", `${rev}^{commit}`);
    return true;
  } catch {
    return false;
  }
};

export function checkDrift(repo, skillDir, head = "HEAD") {
  const properties = parseCoverage(readFileSync(path.join(skillDir, "coverage.md"), "utf8"));
  const headRev = git(repo, "rev-parse", head).trim();
  const tracked = git(repo, "ls-tree", "-r", "--name-only", headRev).split("\n").filter(Boolean);
  const reports = [];
  const reviewed = [];
  for (const property of properties) {
    const report = { name: property.name, lastReviewed: property.lastReviewed, status: "current", deadPaths: [], changedFiles: [], commitsBehind: 0 };
    report.deadPaths = property.paths.filter((glob) => !tracked.some((file) => globToRegExp(glob).test(file)));
    if (!property.paths.length) report.status = "no-paths";
    else if (!property.lastReviewed) report.status = "unreviewed";
    else if (!commitExists(repo, property.lastReviewed)) report.status = "unknown-revision";
    else {
      reviewed.push(property.lastReviewed);
      const changed = git(repo, "diff", "--name-only", `${property.lastReviewed}..${headRev}`).split("\n").filter(Boolean);
      report.changedFiles = mapChanges(changed, [property]).affected[0]?.files ?? [];
      report.commitsBehind = Number(git(repo, "rev-list", "--count", `${property.lastReviewed}..${headRev}`).trim());
      if (report.changedFiles.length) report.status = "drifted";
    }
    if (report.status === "current" && report.deadPaths.length) report.status = "dead-paths";
    reports.push(report);
  }
  let uncoveredHighRisk = [];
  if (reviewed.length) {
    const oldest = reviewed.reduce((a, b) => (isAncestor(repo, a, b) ? a : b));
    const changed = git(repo, "diff", "--name-only", `${oldest}..${headRev}`).split("\n").filter(Boolean);
    const mapped = mapChanges(changed, properties);
    uncoveredHighRisk = mapped.highRisk.filter((file) => mapped.uncovered.includes(file));
  }
  const clean = reports.every((r) => r.status === "current") && !uncoveredHighRisk.length;
  return { head: headRev, clean, properties: reports, uncoveredHighRisk };
}

export function markReviewed(coveragePath, propertyName, rev) {
  const lines = readFileSync(coveragePath, "utf8").split("\n");
  const start = lines.findIndex((line) => line.trim() === `## ${propertyName}`);
  if (start === -1) throw new UsageError(`no property "${propertyName}" in ${coveragePath}`);
  let end = lines.findIndex((line, i) => i > start && /^##\s/.test(line.trim()));
  if (end === -1) end = lines.length;
  const existing = lines.findIndex((line, i) => i > start && i < end && /^last-reviewed\s*:/i.test(line.trim()));
  if (existing !== -1) lines[existing] = `last-reviewed: ${rev}`;
  else lines.splice(start + 1, 0, `last-reviewed: ${rev}`);
  writeFileSync(coveragePath, lines.join("\n"));
}

export function main(argv, { log = console.log } = {}) {
  const args = parseArgs(argv);
  requireArgs(args, ["repo", "skillDir"]);
  const repo = path.resolve(args.repo);
  const skillDir = path.resolve(args.skillDir);
  if (args.markReviewed) {
    requireArgs(args, ["rev"]);
    const rev = git(repo, "rev-parse", args.rev).trim();
    markReviewed(path.join(skillDir, "coverage.md"), args.markReviewed, rev);
    log(`marked ${args.markReviewed} reviewed at ${rev}`);
    return 0;
  }
  const result = checkDrift(repo, skillDir, args.head ?? "HEAD");
  if (args.json) log(JSON.stringify(result, null, 2));
  else {
    for (const p of result.properties) {
      const detail = p.status === "drifted" ? ` (${p.commitsBehind} commits behind; changed: ${p.changedFiles.join(", ")})` : "";
      const dead = p.deadPaths.length ? ` dead paths: ${p.deadPaths.join(", ")}` : "";
      log(`${p.name}: ${p.status}${detail}${dead}`);
    }
    if (result.uncoveredHighRisk.length) log(`uncovered high-risk changes: ${result.uncoveredHighRisk.join(", ")}`);
    log(result.clean ? "clean" : "drift found");
  }
  return result.clean ? 0 : 1;
}

cli(import.meta.url, main);
