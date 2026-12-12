// Scratch worktrees: the only place a quality script ever edits code.
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { git } from "./exec.mjs";

// Files that differ from HEAD in the user's tree (modified, staged, untracked).
export function dirtyFiles(repo) {
  return git(repo, "status", "--porcelain", "--untracked-files=all")
    .split("\n")
    .filter(Boolean)
    .filter((line) => !line.startsWith(" D") && !line.startsWith("D "))
    .map((line) => line.slice(3).split(" -> ").pop());
}

export function withWorktree(repo, rev, fn, { overlay = [] } = {}) {
  const holder = mkdtempSync(path.join(os.tmpdir(), "quality-wt-"));
  const dir = path.join(holder, "tree");
  git(repo, "worktree", "add", "--detach", dir, rev);
  try {
    for (const relative of overlay) {
      const target = path.join(dir, relative);
      mkdirSync(path.dirname(target), { recursive: true });
      cpSync(path.join(repo, relative), target, { recursive: true });
    }
    return fn(dir);
  } finally {
    try {
      git(repo, "worktree", "remove", "--force", dir);
    } catch {
      /* fall through to rm */
    }
    rmSync(holder, { recursive: true, force: true });
    try {
      git(repo, "worktree", "prune");
    } catch {
      /* ignore */
    }
  }
}
