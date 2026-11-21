// Process helpers shared by the quality scripts. Argv only, never a shell.
import { execFileSync, spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

const MAX_BUFFER = 256 * 1024 * 1024;

export function run(argv, { cwd, input, timeoutSeconds = 600 } = {}) {
  const result = spawnSync(argv[0], argv.slice(1), {
    cwd,
    input,
    encoding: "utf8",
    maxBuffer: MAX_BUFFER,
    timeout: timeoutSeconds * 1000,
  });
  return {
    code: result.status ?? (result.error?.code === "ENOENT" ? 127 : 1),
    output: `${result.stdout ?? ""}${result.stderr ?? ""}`,
    timedOut: result.error?.code === "ETIMEDOUT",
  };
}

export const git = (repo, ...args) =>
  execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", maxBuffer: MAX_BUFFER });

export function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      args._.push(token);
      continue;
    }
    const key = token.slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase());
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) args[key] = true;
    else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

export function requireArgs(args, names) {
  for (const name of names) {
    if (args[name] === undefined || args[name] === true) {
      throw new UsageError(`missing --${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`);
    }
  }
}

export class UsageError extends Error {}

// True when the module at metaUrl is the script node was started with.
// Node resolves symlinks for import.meta.url but not for argv[1], so both
// sides go through realpath; otherwise a symlinked install silently no-ops.
export function isMain(metaUrl) {
  if (!process.argv[1]) return false;
  try {
    return metaUrl === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
}

// Runs main(argv) when the file is executed directly. Usage errors exit 2.
export function cli(metaUrl, main) {
  if (!isMain(metaUrl)) return;
  try {
    process.exitCode = main(process.argv.slice(2), { log: (line) => console.log(line) });
  } catch (error) {
    console.error(error.message);
    process.exitCode = error instanceof UsageError ? 2 : 1;
  }
}
