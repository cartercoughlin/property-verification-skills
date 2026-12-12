#!/usr/bin/env node
// Copies the repository's shared/ folder into every skill as <skill>/shared/,
// so each skill directory is self-contained: an installer that copies a single
// skill (npx skills, a plugin cache, a manual copy) still gets the scripts and
// rules it references. shared/ at the repository root is the only place to edit.
//
//   node scripts/sync-shared.mjs          rewrite every skill's copy
//   node scripts/sync-shared.mjs --check  exit 1 if any copy differs

import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "shared");
const skillsDir = path.join(root, "skills");
const NOTICE = "DO-NOT-EDIT.md";
const noticeText =
  "# Generated copy\n\nThis folder is copied from `shared/` at the repository root by `npm run sync`. Edit the files there, not here.\n";

export function skillDirs() {
  return readdirSync(skillsDir)
    .map((name) => path.join(skillsDir, name))
    .filter((dir) => existsSync(path.join(dir, "SKILL.md")));
}

function listFiles(dir, base = dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full, base) : [path.relative(base, full)];
  });
}

export function differences() {
  const expected = new Map(listFiles(source).map((rel) => [rel, readFileSync(path.join(source, rel))]));
  expected.set(NOTICE, Buffer.from(noticeText));
  const problems = [];
  for (const dir of skillDirs()) {
    const copy = path.join(dir, "shared");
    const name = path.basename(dir);
    const actual = new Set(listFiles(copy));
    for (const [rel, bytes] of expected) {
      if (!actual.has(rel)) problems.push(`${name}/shared/${rel} is missing`);
      else if (!readFileSync(path.join(copy, rel)).equals(bytes)) problems.push(`${name}/shared/${rel} differs`);
    }
    for (const rel of actual) if (!expected.has(rel)) problems.push(`${name}/shared/${rel} is not in shared/`);
  }
  return problems;
}

function sync() {
  for (const dir of skillDirs()) {
    const copy = path.join(dir, "shared");
    rmSync(copy, { recursive: true, force: true });
    cpSync(source, copy, { recursive: true });
    writeFileSync(path.join(copy, NOTICE), noticeText);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) {
    const problems = differences();
    if (problems.length) {
      console.error(`Skill copies of shared/ are out of date. Run: npm run sync\n  ${problems.join("\n  ")}`);
      process.exit(1);
    }
    console.log(`All ${skillDirs().length} skill copies of shared/ match.`);
  } else {
    sync();
    console.log(`Copied shared/ into ${skillDirs().length} skills.`);
  }
}
