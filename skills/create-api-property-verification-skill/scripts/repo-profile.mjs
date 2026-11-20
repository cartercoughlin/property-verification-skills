#!/usr/bin/env node
// Write or check the cached isolation recipe (profile.json) for a generated skill.
//
//   repo-profile.mjs write --repo <dir> --skill-dir <dir> --rev <rev> --lockfile <path> --commands <json>
//   repo-profile.mjs check --repo <dir> --skill-dir <dir> --rev <rev>
//
// --commands is a JSON file: {"up": [argv], "run": [argv with {worktree} {module}], "down": [argv]}.
// The recipe is bound to the lockfile hash at --rev, so a dependency change invalidates it.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PROFILE_VERSION, checkProfile, loadProfile, lockfileHashAt } from "./lib/profile.mjs";

const [command, ...rest] = process.argv.slice(2);
const args = Object.fromEntries(
  rest.reduce((pairs, token, i) => (token.startsWith("--") ? [...pairs, [token.slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase()), rest[i + 1]]] : pairs), []),
);
const profilePath = path.join(path.resolve(args.skillDir ?? "."), "profile.json");

if (command === "write") {
  const hash = lockfileHashAt(path.resolve(args.repo), args.rev, args.lockfile);
  if (!hash) {
    console.error(`cannot read ${args.lockfile} at ${args.rev}`);
    process.exit(2);
  }
  const profile = {
    version: PROFILE_VERSION,
    lockfile: args.lockfile,
    lockfileHash: hash,
    createdAt: new Date().toISOString(),
    commands: JSON.parse(readFileSync(args.commands, "utf8")),
  };
  const verdict = checkProfile(profile, hash);
  if (!verdict.valid) {
    console.error(verdict.reason);
    process.exit(2);
  }
  mkdirSync(path.dirname(profilePath), { recursive: true });
  writeFileSync(profilePath, `${JSON.stringify(profile, null, 2)}\n`);
  console.log(`wrote ${profilePath}`);
} else if (command === "check") {
  const profile = loadProfile(profilePath);
  const verdict = checkProfile(profile, profile?.lockfile ? lockfileHashAt(path.resolve(args.repo), args.rev, profile.lockfile) : null);
  console.log(verdict.valid ? "profile valid" : `profile stale: ${verdict.reason}`);
  process.exit(verdict.valid ? 0 : 3);
} else {
  console.error("usage: repo-profile.mjs write|check ...");
  process.exit(2);
}
