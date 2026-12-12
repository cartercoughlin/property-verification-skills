// A verdict covers a patch, not a commit. git patch-id is stable across
// rebases that do not change the change itself.
import { spawnSync } from "node:child_process";
import { git } from "./exec.mjs";

export function patchId(repo, base, head) {
  const diff = git(repo, "diff", `${base}...${head}`);
  if (!diff.trim()) return null;
  const result = spawnSync("git", ["-C", repo, "patch-id", "--stable"], {
    input: diff,
    encoding: "utf8",
  });
  return result.stdout.trim().split(/\s+/)[0] || null;
}
