import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, symlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { repositoryRoot } from "./helpers/skill-contract.mjs";

// Skills are installed by symlinking skill directories into ~/.claude/skills.
// Each script must still run through such a link: called with no arguments it
// reports a usage error (exit 2) instead of silently exiting 0.
const skills = path.join(repositoryRoot, "skills");
const scripts = [
  ["shared", "scripts/verdict.mjs"],
  ["shared", "scripts/drift-check.mjs"],
  ["shared", "scripts/rerun-claims.mjs"],
  ["shared", "scripts/prove-check.mjs"],
  ["shared", "scripts/mine-mistakes.mjs"],
  ["shared", "scripts/test-audit.mjs"],
  ["create-api-property-verification-skill", "scripts/verify-diff.mjs"],
];

const install = mkdtempSync(path.join(os.tmpdir(), "skills-link-"));
for (const dir of new Set(scripts.map(([d]) => d))) {
  symlinkSync(path.join(skills, dir), path.join(install, dir));
}

for (const [dir, file] of scripts) {
  test(`${dir}/${file} runs through a symlinked install`, () => {
    const result = spawnSync(process.execPath, [path.join(install, dir, file)], { encoding: "utf8" });
    assert.equal(result.status, 2, `expected usage error, got ${result.status}: ${result.stdout}${result.stderr}`);
  });
}
