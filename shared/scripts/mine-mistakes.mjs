#!/usr/bin/env node
// Collect evidence of repeated mistakes. It gathers; a human or agent judges.
//
//   mine-mistakes.mjs --repo <dir> [--rev HEAD] [--since <rev>|--max-commits 500] [--comments <file.json>]
//
// Reports reverts, files that needed two or more fix commits, and (from an
// exported list of review comments [{body, path}]) paths that drew two or more
// comments. A class counts once it happened twice.
import { readFileSync } from "node:fs";
import path from "node:path";
import { cli, git, parseArgs, requireArgs } from "./lib/exec.mjs";

const FIX = /^(?:fix|fixup|hotfix|bugfix)(?:\(([^)]*)\))?!?:|^fix\b|\bfix(?:es|ed)?\b/i;

export function mine(repo, { rev = "HEAD", since, maxCommits = 500, comments = [] } = {}) {
  const range = since ? [`${since}..${rev}`] : ["-n", String(maxCommits), rev];
  const log = git(repo, "log", ...range, "--no-merges", "--name-only", "--format=%x00%H%x1f%s").split("\0").filter(Boolean);
  const commits = log.map((block) => {
    const [header, ...rest] = block.split("\n");
    const [sha, subject] = header.split("\x1f");
    return { sha, subject, files: rest.map((l) => l.trim()).filter(Boolean) };
  });
  const reverts = commits.filter((c) => /^revert\b/i.test(c.subject)).map(({ sha, subject }) => ({ sha, subject }));
  const fixesByFile = {};
  const fixesByScope = {};
  for (const commit of commits) {
    const match = commit.subject.match(FIX);
    if (!match) continue;
    if (match[1]) (fixesByScope[match[1]] ??= []).push(commit.sha);
    for (const file of commit.files) (fixesByFile[file] ??= []).push({ sha: commit.sha, subject: commit.subject });
  }
  const commentsByPath = {};
  for (const comment of comments) if (comment.path) (commentsByPath[comment.path] ??= []).push(comment.body);
  const repeated = (map) => Object.fromEntries(Object.entries(map).filter(([, list]) => list.length >= 2).sort((a, b) => b[1].length - a[1].length));
  return {
    commitsScanned: commits.length,
    reverts,
    repeatedFixFiles: repeated(fixesByFile),
    repeatedFixScopes: repeated(fixesByScope),
    repeatedCommentPaths: repeated(commentsByPath),
  };
}

export function main(argv, { log = console.log } = {}) {
  const args = parseArgs(argv);
  requireArgs(args, ["repo"]);
  const comments = args.comments ? JSON.parse(readFileSync(args.comments, "utf8")) : [];
  const result = mine(path.resolve(args.repo), { rev: args.rev ?? "HEAD", since: args.since, maxCommits: Number(args.maxCommits ?? 500), comments });
  log(JSON.stringify(result, null, 2));
  return 0;
}

cli(import.meta.url, main);
