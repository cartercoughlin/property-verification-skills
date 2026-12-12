#!/usr/bin/env node
// Two-edit test audit, run in a scratch worktree.
//
//   test-audit.mjs --repo <dir> --test '<json argv>' --mutations <file.json>
//                  [--rev HEAD] [--with-working-tree] [--timeout 600] [--out <file.json>]
//
// mutations: [{ "id": "...", "kind": "break"|"refactor", "file": "path",
//               "find": "exact text", "replace": "text", "why": "..." }]
// A "break" changes observable behavior: the test must FAIL (caught), or it
// proves nothing (missed). A "refactor" keeps behavior: the test must PASS
// (survives), or it is pinned to the implementation (pinned). The unmutated
// baseline must pass first. --with-working-tree copies uncommitted changes
// (new tests included) into the worktree. The user's tree is never edited.
// Exit 0 when every break is caught and every refactor survives.
import { readFileSync, writeFileSync } from "node:fs";

// Test-runner lines worth showing for a failing run (Django, pytest, node:test).
const FAILURE_LINE = /^(?:FAIL|ERROR):|^FAILED|AssertionError|^not ok|^E\s/;
import path from "node:path";
import { cli, git, parseArgs, requireArgs, run } from "./lib/exec.mjs";
import { dirtyFiles, withWorktree } from "./lib/worktree.mjs";

const count = (haystack, needle) => haystack.split(needle).length - 1;

export function audit(repo, { test, mutations, rev = "HEAD", withWorkingTree = false, timeoutSeconds = 600 }) {
  const overlay = withWorkingTree ? dirtyFiles(repo) : [];
  return withWorktree(repo, git(repo, "rev-parse", rev).trim(), (dir) => {
    const baseline = run(test, { cwd: dir, timeoutSeconds });
    if (baseline.code !== 0) return { status: "baseline-failing", baselineOutput: baseline.output.slice(-4000), results: [] };
    const results = mutations.map((m) => {
      const file = path.join(dir, m.file);
      let original;
      try {
        original = readFileSync(file, "utf8");
      } catch {
        return { id: m.id, kind: m.kind, outcome: "invalid", reason: `cannot read ${m.file}` };
      }
      const occurrences = count(original, m.find);
      if (occurrences !== 1) return { id: m.id, kind: m.kind, outcome: "invalid", reason: `find text occurs ${occurrences} times in ${m.file}, expected 1` };
      writeFileSync(file, original.replace(m.find, m.replace));
      try {
        const result = run(test, { cwd: dir, timeoutSeconds });
        const failed = result.code !== 0;
        const outcome = m.kind === "break" ? (failed ? "caught" : "missed") : failed ? "pinned" : "survives";
        const failures = result.output.split("\n").filter((line) => FAILURE_LINE.test(line.trim())).slice(0, 20);
        return { id: m.id, kind: m.kind, file: m.file, why: m.why ?? "", outcome, exit: result.code, failures, output: result.output.slice(-4000) };
      } finally {
        writeFileSync(file, original);
      }
    });
    const good = results.every((r) => r.outcome === "caught" || r.outcome === "survives");
    return { status: good ? "sound" : "weak", overlay, results };
  }, { overlay });
}

export function main(argv, { log = console.log } = {}) {
  const args = parseArgs(argv);
  requireArgs(args, ["repo", "test", "mutations"]);
  const result = audit(path.resolve(args.repo), {
    test: JSON.parse(args.test),
    mutations: JSON.parse(readFileSync(args.mutations, "utf8")),
    rev: args.rev ?? "HEAD",
    withWorkingTree: Boolean(args.withWorkingTree),
    timeoutSeconds: Number(args.timeout ?? 600),
  });
  if (result.status === "baseline-failing") {
    log("baseline-failing: the unmutated tests fail, so no mutation result means anything");
    return 1;
  }
  if (args.out) writeFileSync(args.out, `${JSON.stringify(result, null, 2)}\n`);
  for (const r of result.results) {
    log(`${r.outcome.toUpperCase()} ${r.id} (${r.kind}${r.reason ? `: ${r.reason}` : ""})`);
    for (const line of (r.failures ?? []).slice(0, 3)) log(`    ${line.trim()}`);
  }
  log(result.status);
  return result.status === "sound" ? 0 : 1;
}

cli(import.meta.url, main);
