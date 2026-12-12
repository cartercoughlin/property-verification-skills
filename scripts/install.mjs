#!/usr/bin/env node
// Links every skill in this repository into the personal skills folder of each
// agent tool on this machine, so a `git pull` here updates all of them.
//
//   node scripts/install.mjs                 link into every tool that is installed
//   node scripts/install.mjs --target claude,codex
//   node scripts/install.mjs --dry-run       print what would change
//   node scripts/install.mjs --uninstall     remove only links that point into this repository
//
// It never replaces a real folder or a link that points somewhere else; it reports
// them instead. A tool counts as installed when its home folder (~/.claude,
// ~/.codex, ~/.agents, ~/.cursor) exists; --target links into a tool regardless.

import { existsSync, lstatSync, mkdirSync, readdirSync, readlinkSync, realpathSync, symlinkSync, unlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."));
const skillsDir = path.join(root, "skills");

export const TOOLS = {
  claude: ".claude",
  codex: ".codex",
  agents: ".agents",
  cursor: ".cursor",
};

function parseArgs(argv) {
  const options = { dryRun: false, uninstall: false, targets: null, home: os.homedir() };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") options.dryRun = true;
    else if (arg === "--uninstall") options.uninstall = true;
    else if (arg === "--target") options.targets = (argv[++i] ?? "").split(",").filter(Boolean);
    else if (arg === "--home") options.home = argv[++i];
    else if (arg === "--help" || arg === "-h") options.help = true;
    else throw new UsageError(`unknown argument: ${arg}`);
  }
  if (options.targets) {
    const unknown = options.targets.filter((t) => !(t in TOOLS));
    if (unknown.length || !options.targets.length) {
      throw new UsageError(`--target takes a comma-separated list of: ${Object.keys(TOOLS).join(", ")}`);
    }
  }
  return options;
}

class UsageError extends Error {}

function pointsIntoRepo(linkPath) {
  const target = path.resolve(path.dirname(linkPath), readlinkSync(linkPath));
  if (target === root || target.startsWith(root + path.sep)) return true;
  try {
    const real = realpathSync(linkPath);
    return real === root || real.startsWith(root + path.sep);
  } catch {
    return false;
  }
}

function isLink(p) {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}

export function plan({ home, targets, uninstall }) {
  const skills = readdirSync(skillsDir).filter((name) => existsSync(path.join(skillsDir, name, "SKILL.md")));
  const chosen = targets ?? Object.keys(TOOLS).filter((t) => existsSync(path.join(home, TOOLS[t])));
  const actions = [];

  for (const tool of chosen) {
    const dir = path.join(home, TOOLS[tool], "skills");
    const entries = existsSync(dir) ? readdirSync(dir) : [];

    // Links into this repository that no longer name a current skill, such as an
    // old link to skills/shared, or every link when uninstalling.
    for (const name of entries) {
      const p = path.join(dir, name);
      if (!isLink(p) || !pointsIntoRepo(p)) continue;
      if (uninstall || !skills.includes(name)) actions.push({ tool, op: "remove", path: p });
    }
    if (uninstall) continue;

    if (!existsSync(dir)) actions.push({ tool, op: "mkdir", path: dir });
    for (const skill of skills) {
      const p = path.join(dir, skill);
      const want = path.join(skillsDir, skill);
      if (isLink(p)) {
        if (pointsIntoRepo(p)) {
          let current = null;
          try {
            current = realpathSync(p);
          } catch {}
          if (current === want) actions.push({ tool, op: "ok", path: p });
          else actions.push({ tool, op: "relink", path: p, target: want });
        } else {
          actions.push({ tool, op: "skip", path: p, reason: `links to ${readlinkSync(p)}, not this repository` });
        }
      } else if (existsSync(p)) {
        actions.push({ tool, op: "skip", path: p, reason: "a real folder is already there" });
      } else {
        actions.push({ tool, op: "link", path: p, target: want });
      }
    }
  }
  return { tools: chosen, actions };
}

export function apply(actions) {
  for (const action of actions) {
    if (action.op === "mkdir") mkdirSync(action.path, { recursive: true });
    else if (action.op === "remove") unlinkSync(action.path);
    else if (action.op === "relink") {
      unlinkSync(action.path);
      symlinkSync(action.target, action.path, "dir");
    } else if (action.op === "link") symlinkSync(action.target, action.path, "dir");
  }
}

function main(argv) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`${error.message}\nUsage: node scripts/install.mjs [--target claude,codex,agents,cursor] [--dry-run] [--uninstall]`);
      return 2;
    }
    throw error;
  }
  if (options.help) {
    console.log("Usage: node scripts/install.mjs [--target claude,codex,agents,cursor] [--dry-run] [--uninstall]");
    return 0;
  }

  const { tools, actions } = plan(options);
  if (!tools.length) {
    console.error(`No agent tool folders found in ${options.home}. Name one with --target.`);
    return 1;
  }
  if (!options.dryRun) apply(actions);

  const verb = options.dryRun ? "would" : "did";
  for (const a of actions) {
    if (a.op === "ok") continue;
    const detail = a.op === "skip" ? ` (${a.reason})` : "";
    console.log(`${a.tool}: ${verb} ${a.op} ${a.path}${detail}`);
  }
  const counts = actions.reduce((acc, a) => ({ ...acc, [a.op]: (acc[a.op] ?? 0) + 1 }), {});
  console.log(`${options.dryRun ? "Dry run" : "Done"} for ${tools.join(", ")}: ${JSON.stringify(counts)}`);
  return counts.skip ? 3 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
