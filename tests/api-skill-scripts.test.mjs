import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { repositoryRoot } from "./helpers/skill-contract.mjs";

const scripts = path.join(repositoryRoot, "skills", "create-api-property-verification-skill", "scripts");
const { main } = await import(path.join(scripts, "verify-diff.mjs"));
const { parseCoverage, mapChanges } = await import(path.join(scripts, "lib", "coverage.mjs"));
const { classify } = await import(path.join(scripts, "lib", "classify.mjs"));
const { lockfileHashAt, PROFILE_VERSION } = await import(path.join(scripts, "lib", "profile.mjs"));

const COVERAGE = `# Coverage

## tenant-isolation
module: pvs.tenant
last-reviewed: abc123
- activity/views.py
- activity/services/**

## lifecycle
module: pvs.lifecycle
- program/
`;

const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" });

function fixture({ changed, lockChanges = false } = {}) {
  const root = mkdtempSync(path.join(os.tmpdir(), "pvs-"));
  const repo = path.join(root, "repo");
  const skill = path.join(root, "skill");
  mkdirSync(repo);
  mkdirSync(skill);
  git(repo, "init", "-q");
  git(repo, "config", "user.email", "t@example.com");
  git(repo, "config", "user.name", "t");
  mkdirSync(path.join(repo, "activity", "services"), { recursive: true });
  mkdirSync(path.join(repo, "program"));
  for (const f of ["activity/views.py", "activity/services/retention.py", "program/x.py", "docs.md"]) {
    writeFileSync(path.join(repo, f), "v1\n");
  }
  writeFileSync(path.join(repo, "uv.lock"), "lock1\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "base");
  const base = git(repo, "rev-parse", "HEAD").trim();
  for (const f of changed) writeFileSync(path.join(repo, f), "v2\n");
  if (lockChanges) writeFileSync(path.join(repo, "uv.lock"), "lock2\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "head");
  const head = git(repo, "rev-parse", "HEAD").trim();
  writeFileSync(path.join(skill, "coverage.md"), COVERAGE);
  return { root, repo, skill, base, head };
}

function writeProfile(skill, repo, rev, overrides = {}) {
  writeFileSync(
    path.join(skill, "profile.json"),
    JSON.stringify({
      version: PROFILE_VERSION,
      lockfile: "uv.lock",
      lockfileHash: lockfileHashAt(repo, rev, "uv.lock"),
      commands: { up: ["db-up"], run: ["run", "{worktree}", "{module}"], down: ["db-down"] },
      ...overrides,
    }),
  );
}

function run(f, outcomes, extra = []) {
  const calls = [];
  const out = path.join(f.root, "out");
  const code = main(
    ["--repo", f.repo, "--skill-dir", f.skill, "--base", f.base, "--head", f.head, "--out", out, ...extra],
    {
      log: () => {},
      runCommand: (argv, ctx) => {
        calls.push({ phase: ctx.phase, revision: ctx.revision, property: ctx.property });
        if (ctx.phase === "run") {
          const outcome = outcomes[`${ctx.property}:${ctx.revision}`] ?? "pass";
          if (outcome === "throw") throw new Error("runner crashed");
          return { code: outcome === "pass" ? 0 : 1, output: outcome };
        }
        return { code: 0, output: "" };
      },
    },
  );
  const manifest = JSON.parse(readFileSync(path.join(out, "manifest.json"), "utf8"));
  return { code, calls, manifest, out };
}

test("coverage parser reads module, review revision, and one path per line", () => {
  const [tenant, lifecycle] = parseCoverage(COVERAGE);
  assert.equal(tenant.name, "tenant-isolation");
  assert.equal(tenant.module, "pvs.tenant");
  assert.equal(tenant.lastReviewed, "abc123");
  assert.deepEqual(tenant.paths, ["activity/views.py", "activity/services/**"]);
  assert.deepEqual(lifecycle.paths, ["program/"]);
});

test("change mapping handles globs, directory prefixes, uncovered, and high-risk files", () => {
  const props = parseCoverage(COVERAGE);
  const result = mapChanges(
    ["activity/views.py", "activity/services/deep/a.py", "program/migrations/0002.py", "docs.md"],
    props,
  );
  assert.deepEqual(result.affected.map((a) => a.property.name).sort(), ["lifecycle", "tenant-isolation"]);
  assert.deepEqual(result.uncovered, ["docs.md"]);
  assert.deepEqual(result.highRisk, ["program/migrations/0002.py"]);
});

test("classification separates new failures from existing ones", () => {
  assert.equal(classify("pass"), "passing");
  assert.equal(classify("fail", "pass"), "newly-failing");
  assert.equal(classify("fail", "fail"), "failing-on-both");
  assert.equal(classify("pass", "fail"), "newly-passing");
  assert.equal(classify("fail"), "failing-base-not-run");
});

test("nothing affected: no container, worktree, or profile work, and not reported as a pass", () => {
  const f = fixture({ changed: ["docs.md"] });
  const r = run(f, {});
  assert.equal(r.code, 4);
  assert.equal(r.manifest.result, "nothing-checked");
  assert.deepEqual(r.manifest.uncovered, ["docs.md"]);
  assert.equal(r.calls.length, 0);
  assert.equal(existsSync(path.join(r.out, "worktrees")), false);
});

test("stale profile stops the run before any command executes", () => {
  const f = fixture({ changed: ["activity/views.py"], lockChanges: true });
  writeProfile(f.skill, f.repo, f.base); // built against the old lockfile
  const r = run(f, {});
  assert.equal(r.code, 3);
  assert.equal(r.manifest.result, "profile-stale");
  assert.match(r.manifest.reason, /lockfile/);
  assert.equal(r.calls.length, 0);
});

test("head passes: base is never run and the stack is torn down", () => {
  const f = fixture({ changed: ["activity/views.py", "program/x.py"] });
  writeProfile(f.skill, f.repo, f.head);
  const r = run(f, {});
  assert.equal(r.code, 0);
  assert.equal(r.manifest.result, "passed");
  assert.equal(r.calls.filter((c) => c.revision === "base").length, 0);
  assert.deepEqual(r.calls.map((c) => c.phase), ["up", "run", "run", "down"]);
  assert.ok(r.manifest.properties.every((p) => p.base === "not-run" && p.classification === "passing"));
});

test("head failure runs base only for the failing property and classifies it", () => {
  const f = fixture({ changed: ["activity/views.py", "program/x.py"] });
  writeProfile(f.skill, f.repo, f.head);
  const r = run(f, { "tenant-isolation:head": "fail", "tenant-isolation:base": "pass" });
  assert.equal(r.code, 1);
  const baseRuns = r.calls.filter((c) => c.revision === "base");
  assert.deepEqual(baseRuns.map((c) => c.property), ["tenant-isolation"]);
  const byName = Object.fromEntries(r.manifest.properties.map((p) => [p.name, p.classification]));
  assert.equal(byName["tenant-isolation"], "newly-failing");
  assert.equal(byName.lifecycle, "passing");
});

test("a failure that also fails on base is reported as existing", () => {
  const f = fixture({ changed: ["activity/views.py"] });
  writeProfile(f.skill, f.repo, f.head);
  const r = run(f, { "tenant-isolation:head": "fail", "tenant-isolation:base": "fail" });
  assert.equal(r.manifest.properties[0].classification, "failing-on-both");
});

test("--full also runs base for passing properties to report newly passing", () => {
  const f = fixture({ changed: ["activity/views.py"] });
  writeProfile(f.skill, f.repo, f.head);
  const r = run(f, { "tenant-isolation:base": "fail" }, ["--full"]);
  assert.equal(r.code, 0);
  assert.equal(r.manifest.properties[0].classification, "newly-passing");
});

test("teardown and worktree removal happen even when the runner crashes, and evidence survives", () => {
  const f = fixture({ changed: ["activity/views.py"] });
  writeProfile(f.skill, f.repo, f.head);
  assert.throws(() => run(f, { "tenant-isolation:head": "throw" }), /runner crashed/);
  const worktrees = git(f.repo, "worktree", "list");
  assert.doesNotMatch(worktrees, /worktrees\/head/);
  assert.ok(existsSync(path.join(f.root, "out")));
});

test("manifest records revision, patch hash, commands, and owner-only evidence", () => {
  const f = fixture({ changed: ["activity/views.py"] });
  writeProfile(f.skill, f.repo, f.head);
  const r = run(f, {});
  assert.equal(r.manifest.head, f.head);
  assert.equal(r.manifest.base, f.base);
  assert.match(r.manifest.patchHash, /^[0-9a-f]{64}$/);
  assert.ok(r.manifest.commands.length >= 3);
  assert.equal(statMode(r.out), 0o700);
});

function statMode(p) {
  return execFileSync("stat", ["-f", "%Lp", p], { encoding: "utf8" }).trim() === "700" ? 0o700 : -1;
}
