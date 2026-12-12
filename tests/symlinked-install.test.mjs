import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readlinkSync, realpathSync, symlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { repositoryRoot } from "./helpers/skill-contract.mjs";

// Skills reach users three ways: a symlink into a tool's skills folder (scripts/install.mjs),
// a copy of one skill folder (npx skills, a plugin cache), or the plugin itself. Each script
// must run from every one of those: called with no arguments it reports a usage error
// (exit 2) instead of failing to import or silently exiting 0.
const skills = path.join(repositoryRoot, "skills");
const scripts = [
  ["ship-gate", "shared/scripts/verdict.mjs"],
  ["maintain-property-verification-skill", "shared/scripts/drift-check.mjs"],
  ["adversarial-review", "shared/scripts/rerun-claims.mjs"],
  ["correct-repeat-mistakes", "shared/scripts/prove-check.mjs"],
  ["correct-repeat-mistakes", "shared/scripts/mine-mistakes.mjs"],
  ["test-quality-audit", "shared/scripts/test-audit.mjs"],
  ["create-api-property-verification-skill", "scripts/verify-diff.mjs"],
];

const linked = mkdtempSync(path.join(os.tmpdir(), "skills-link-"));
const copied = mkdtempSync(path.join(os.tmpdir(), "skills-copy-"));
for (const dir of new Set(scripts.map(([d]) => d))) {
  symlinkSync(path.join(skills, dir), path.join(linked, dir));
  // A copy holds only this one skill: no sibling folders and no repository around it.
  cpSync(path.join(skills, dir), path.join(copied, dir), { recursive: true });
}

for (const [label, install] of [["symlinked", linked], ["copied single-skill", copied]]) {
  for (const [dir, file] of scripts) {
    test(`${dir}/${file} runs through a ${label} install`, () => {
      const result = spawnSync(process.execPath, [path.join(install, dir, file)], { encoding: "utf8" });
      assert.equal(result.status, 2, `expected usage error, got ${result.status}: ${result.stdout}${result.stderr}`);
    });
  }
}

const installer = path.join(repositoryRoot, "scripts", "install.mjs");
const runInstaller = (home, ...args) =>
  spawnSync(process.execPath, [installer, "--home", home, ...args], { encoding: "utf8" });

test("installer links every skill into each installed tool and leaves foreign entries alone", () => {
  const home = mkdtempSync(path.join(os.tmpdir(), "skills-home-"));
  mkdirSync(path.join(home, ".claude", "skills"), { recursive: true });
  mkdirSync(path.join(home, ".codex", "skills", "ship-gate"), { recursive: true }); // a real folder
  const elsewhere = mkdtempSync(path.join(os.tmpdir(), "elsewhere-"));
  symlinkSync(elsewhere, path.join(home, ".claude", "skills", "adversarial-review")); // a foreign link
  symlinkSync(path.join(skills, "missing-old-skill"), path.join(home, ".claude", "skills", "shared")); // stale link into repo

  const dry = runInstaller(home, "--dry-run");
  assert.equal(dry.status, 3, dry.stdout + dry.stderr);
  assert.ok(!existsSync(path.join(home, ".claude", "skills", "verify")), "dry run changes nothing");

  const result = runInstaller(home);
  assert.equal(result.status, 3, "reports skipped entries with exit 3");
  assert.match(result.stdout, /adversarial-review \(links to /);
  assert.match(result.stdout, /ship-gate \(a real folder is already there\)/);
  assert.ok(!existsSync(path.join(home, ".cursor")), "tools that are not installed are left alone");

  const link = path.join(home, ".claude", "skills", "verify");
  assert.ok(lstatSync(link).isSymbolicLink());
  assert.equal(realpathSync(link), realpathSync(path.join(skills, "verify")));
  assert.equal(readlinkSync(path.join(home, ".claude", "skills", "adversarial-review")), elsewhere);
  assert.ok(!lstatSafe(path.join(home, ".claude", "skills", "shared")), "stale link into the repository is removed");
  assert.ok(lstatSync(path.join(home, ".codex", "skills", "ship-gate")).isDirectory());

  assert.equal(runInstaller(home, "--uninstall").status, 0);
  assert.ok(!existsSync(link));
  assert.equal(readlinkSync(path.join(home, ".claude", "skills", "adversarial-review")), elsewhere, "uninstall keeps foreign links");
});

test("installer rejects unknown targets with a usage error", () => {
  const home = mkdtempSync(path.join(os.tmpdir(), "skills-home-"));
  assert.equal(runInstaller(home, "--target", "vim").status, 2);
});

function lstatSafe(p) {
  try {
    return lstatSync(p);
  } catch {
    return null;
  }
}
