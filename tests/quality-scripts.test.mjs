import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { repositoryRoot } from "./helpers/skill-contract.mjs";

const shared = path.join(repositoryRoot, "skills", "shared", "scripts");
const load = (name) => import(path.join(shared, name));
const { checkDrift, markReviewed } = await load("drift-check.mjs");
const { record, check, stack } = await load("verdict.mjs");
const { rerunClaims } = await load("rerun-claims.mjs");
const { proveCheck } = await load("prove-check.mjs");
const { mine } = await load("mine-mistakes.mjs");
const { audit } = await load("test-audit.mjs");

const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
const node = process.execPath;

function repo() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "quality-"));
  git(dir, "init", "-q", "-b", "main");
  git(dir, "config", "user.email", "t@example.com");
  git(dir, "config", "user.name", "t");
  return dir;
}
function commit(dir, files, message) {
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), content);
  }
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", message);
  return git(dir, "rev-parse", "HEAD").trim();
}

// ---------- drift ----------

test("drift: a property is current until a covered file changes after its review", () => {
  const dir = repo();
  const reviewed = commit(dir, { "app/views.py": "v1", "app/other.py": "x", "docs.md": "d" }, "base");
  const skill = path.join(dir, "skill");
  mkdirSync(skill);
  writeFileSync(path.join(skill, "coverage.md"), `## authz\nlast-reviewed: ${reviewed}\n- app/views.py\n\n## gone\nlast-reviewed: ${reviewed}\n- app/removed.py\n\n## new\n- app/other.py\n`);
  let result = checkDrift(dir, skill);
  const byName = Object.fromEntries(result.properties.map((p) => [p.name, p]));
  assert.equal(byName.authz.status, "current");
  assert.equal(byName.gone.status, "dead-paths");
  assert.equal(byName.new.status, "unreviewed");
  assert.equal(result.clean, false);

  commit(dir, { "app/views.py": "v2", "app/urls.py": "routes" }, "change views, add urls");
  result = checkDrift(dir, skill);
  const authz = result.properties.find((p) => p.name === "authz");
  assert.equal(authz.status, "drifted");
  assert.deepEqual(authz.changedFiles, ["app/views.py"]);
  assert.equal(authz.commitsBehind, 1);
  assert.deepEqual(result.uncoveredHighRisk, ["app/urls.py"]);
});

test("drift: mark-reviewed rewrites only that property's review line", () => {
  const dir = repo();
  const rev = commit(dir, { "a.py": "1" }, "base");
  const file = path.join(dir, "coverage.md");
  writeFileSync(file, "## one\nlast-reviewed: old\n- a.py\n\n## two\n- a.py\n");
  markReviewed(file, "two", rev);
  markReviewed(file, "one", rev);
  const text = readFileSync(file, "utf8");
  assert.match(text, new RegExp(`## one\\nlast-reviewed: ${rev}\\n- a.py`));
  assert.match(text, new RegExp(`## two\\nlast-reviewed: ${rev}\\n- a.py`));
  assert.doesNotMatch(text, /last-reviewed: old/);
});

// ---------- ship gate ----------

test("verdict: the author cannot record a verdict on its own change", () => {
  const dir = repo();
  const base = commit(dir, { "a.py": "1" }, "base");
  const head = commit(dir, { "a.py": "2" }, "change");
  assert.throws(() => record(dir, { mr: "7", base, head, verdict: "PASS", verifier: "agent-a", author: "Agent-A" }), /cannot judge/);
});

test("verdict: survives a rebase that keeps the patch, goes stale when the patch changes", () => {
  const dir = repo();
  const base = commit(dir, { "a.py": "1\n", "b.py": "1\n" }, "base");
  git(dir, "checkout", "-qb", "feature");
  const head = commit(dir, { "a.py": "2\n" }, "change");
  record(dir, { mr: "7", base, head, verdict: "PASS", verifier: "verifier", author: "author" });
  assert.equal(check(dir, { mr: "7", base, head }).status, "verified");

  // Trunk moves and the branch is rebased: new SHA, same patch.
  git(dir, "checkout", "-q", "main");
  const trunk = commit(dir, { "b.py": "2\n" }, "trunk moves");
  git(dir, "checkout", "-q", "feature");
  git(dir, "rebase", "-q", "main");
  const rebased = git(dir, "rev-parse", "HEAD").trim();
  assert.notEqual(rebased, head);
  assert.equal(check(dir, { mr: "7", base: trunk, head: rebased }).status, "verified");

  // The change itself changes: the old verdict no longer describes it.
  const amended = commit(dir, { "a.py": "3\n" }, "more");
  assert.equal(check(dir, { mr: "7", base: trunk, head: amended }).status, "stale");
  assert.equal(check(dir, { mr: "8", base: trunk, head: amended }).status, "missing");
});

test("verdict: a stack lands only the contiguous verified run from the bottom", () => {
  const dir = repo();
  const r0 = commit(dir, { "a.py": "0" }, "base");
  const r1 = commit(dir, { "a.py": "1" }, "mr1");
  const r2 = commit(dir, { "b.py": "2" }, "mr2");
  const r3 = commit(dir, { "c.py": "3" }, "mr3");
  const r4 = commit(dir, { "d.py": "4" }, "mr4");
  const items = [{ mr: "1", base: r0, head: r1 }, { mr: "2", base: r1, head: r2 }, { mr: "3", base: r2, head: r3 }, { mr: "4", base: r3, head: r4 }];
  record(dir, { ...items[0], verdict: "PASS", verifier: "v", author: "a" });
  record(dir, { ...items[2], verdict: "PASS", verifier: "v", author: "a" }); // above a gap
  record(dir, { ...items[3], verdict: "FAIL", verifier: "v", author: "a" }); // a second gap at the top
  const result = stack(dir, items);
  assert.deepEqual(result.run, ["1"]);
  assert.equal(result.ceiling, "1");
  assert.equal(result.firstGap.mr, "2");
  assert.equal(result.firstGap.status, "missing");
});

test("verdict: a FAIL verdict blocks", () => {
  const dir = repo();
  const base = commit(dir, { "a.py": "1" }, "base");
  const head = commit(dir, { "a.py": "2" }, "change");
  record(dir, { mr: "9", base, head, verdict: "FAIL", verifier: "v", author: "a", notes: "404 on own data" });
  assert.equal(check(dir, { mr: "9", base, head }).status, "failed");
});

// ---------- rerun-proven claims ----------

test("rerun: keeps reproducing claims, drops unproven ones, flags flaky ones", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "claims-"));
  const counter = path.join(dir, "n");
  writeFileSync(counter, "0");
  const flip = `const fs=require("fs");const n=+fs.readFileSync(${JSON.stringify(counter)},"utf8");fs.writeFileSync(${JSON.stringify(counter)},String(n+1));process.exit(n%2)`;
  const result = rerunClaims([
    { id: "real", title: "returns 202 for another tenant", argv: [node, "-e", "console.log('status 202');process.exit(1)"], expect: { exitNonZero: true, outputIncludes: "202" }, rootCause: "scope" },
    { id: "real2", title: "same root", argv: [node, "-e", "process.exit(3)"], expect: { exitCode: 3 }, rootCause: "scope" },
    { id: "wrong", title: "claimed crash that does not happen", argv: [node, "-e", "process.exit(0)"], expect: { exitNonZero: true } },
    { id: "prose", title: "style opinion", argv: [], expect: { exitNonZero: true } },
    { id: "vague", title: "no expectation", argv: [node, "-e", "1"] },
    { id: "flaky", title: "sometimes", argv: [node, "-e", flip], expect: { exitNonZero: true } },
  ], { runs: 2 });
  assert.deepEqual(result.kept.map((c) => c.id), ["real", "real2"]);
  assert.deepEqual(result.dropped.map((c) => c.id).sort(), ["prose", "vague", "wrong"]);
  assert.deepEqual(result.flaky.map((c) => c.id), ["flaky"]);
  assert.deepEqual(result.sharedRootCauses, { scope: ["real", "real2"] });
  assert.match(result.dropped.find((c) => c.id === "wrong").reason, /exited 0/);
});

// ---------- structural fixes ----------

const checkScript = `const s=require("fs").readFileSync("app.py","utf8");if(/print\\(/.test(s)){console.error("use logger, not print");process.exit(1)}`;

test("prove-check: a new check must fail on the past mistake and pass now", () => {
  const dir = repo();
  const bad = commit(dir, { "app.py": "print('debug')\n" }, "add debug print");
  commit(dir, { "app.py": "logger.info('x')\n" }, "fix: remove print");
  writeFileSync(path.join(dir, "check.js"), checkScript); // written later, uncommitted
  const proven = proveCheck(dir, { bad, check: [node, "check.js"], overlay: ["check.js"] });
  assert.equal(proven.status, "proven");
  assert.equal(proven.currentExit, 0);
  assert.notEqual(proven.badExit, 0);

  const againstRev = proveCheck(dir, { bad, good: "HEAD", check: [node, "check.js"], overlay: ["check.js"] });
  assert.equal(againstRev.status, "proven");
  const goodIsBad = proveCheck(dir, { bad, good: bad, check: [node, "check.js"], overlay: ["check.js"] });
  assert.equal(goodIsBad.status, "fails-on-current");

  const useless = proveCheck(dir, { bad, check: [node, "-e", "process.exit(0)"] });
  assert.equal(useless.status, "passes-on-bad");
  assert.equal(git(dir, "worktree", "list").trim().split("\n").length, 1);
});

test("mine: reverts and files that needed repeated fixes are surfaced", () => {
  const dir = repo();
  commit(dir, { "perm.py": "1" }, "feat: permissions");
  commit(dir, { "perm.py": "2" }, "fix(authz): scope patients to facility");
  commit(dir, { "perm.py": "3" }, "fix(authz): pin codename to facility");
  commit(dir, { "x.py": "1" }, "Revert \"feat: x\"");
  assert.equal(mine(dir, { rev: "HEAD~1" }).reverts.length, 0, "--rev scopes the history scanned");
  const result = mine(dir, { comments: [{ path: "views.py", body: "missing scope" }, { path: "views.py", body: "scope again" }, { path: "a.py", body: "once" }] });
  assert.equal(result.reverts.length, 1);
  assert.equal(result.repeatedFixFiles["perm.py"].length, 2);
  assert.equal(result.repeatedFixScopes.authz.length, 2);
  assert.deepEqual(Object.keys(result.repeatedCommentPaths), ["views.py"]);
});

// ---------- test-quality audit ----------

test("test-audit: breaks must be caught and refactors must survive, in a scratch worktree", () => {
  const dir = repo();
  commit(dir, {
    "lib.js": "function total(xs){let s=0;for(const x of xs)s+=x;return s}\nmodule.exports={total}\n",
    "good.test.js": "const {total}=require('./lib');if(total([1,2,3])!==6)process.exit(1)\n",
    "weak.test.js": "const {total}=require('./lib');if(typeof total([1])!=='number')process.exit(1)\n",
  }, "base");
  const mutations = [
    { id: "off-by-one", kind: "break", file: "lib.js", find: "return s}", replace: "return s+1}" },
    { id: "reduce", kind: "refactor", file: "lib.js", find: "let s=0;for(const x of xs)s+=x;return s}", replace: "return xs.reduce((a,b)=>a+b,0)}" },
    { id: "ambiguous", kind: "break", file: "lib.js", find: "s", replace: "t" },
  ];
  const good = audit(dir, { test: [node, "good.test.js"], mutations });
  assert.deepEqual(good.results.map((r) => r.outcome), ["caught", "survives", "invalid"]);
  assert.ok(Array.isArray(good.results[0].failures));
  const weak = audit(dir, { test: [node, "weak.test.js"], mutations: mutations.slice(0, 2) });
  assert.equal(weak.status, "weak");
  assert.equal(weak.results[0].outcome, "missed");
  assert.equal(readFileSync(path.join(dir, "lib.js"), "utf8").includes("return s}"), true);
  assert.equal(git(dir, "status", "--porcelain").trim(), "");
});

test("test-audit: uncommitted tests are audited via --with-working-tree, and a failing baseline aborts", () => {
  const dir = repo();
  commit(dir, { "lib.js": "module.exports={one:()=>1}\n" }, "base");
  writeFileSync(path.join(dir, "new.test.js"), "if(require('./lib').one()!==1)process.exit(1)\n");
  const result = audit(dir, { test: [node, "new.test.js"], withWorkingTree: true, mutations: [{ id: "b", kind: "break", file: "lib.js", find: "()=>1", replace: "()=>2" }] });
  assert.equal(result.results[0].outcome, "caught");
  writeFileSync(path.join(dir, "new.test.js"), "process.exit(1)\n");
  assert.equal(audit(dir, { test: [node, "new.test.js"], withWorkingTree: true, mutations: [] }).status, "baseline-failing");
});

test("the API skill vendors an identical copy of the shared coverage parser", () => {
  const sharedCopy = readFileSync(path.join(shared, "lib", "coverage.mjs"), "utf8");
  const vendored = readFileSync(path.join(repositoryRoot, "skills", "create-api-property-verification-skill", "scripts", "lib", "coverage.mjs"), "utf8");
  assert.equal(vendored, sharedCopy, "edit skills/shared/scripts/lib/coverage.mjs and copy it to the API skill");
});
