import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

export const skillRoot = path.join(
  repositoryRoot,
  "skills",
  "create-property-verification-skill",
);

export async function readSkillFile(relativePath) {
  return readFile(path.join(skillRoot, relativePath), "utf8");
}

export function parseFrontmatter(markdown) {
  const match = markdown.match(/^---\n(?<frontmatter>[\s\S]*?)\n---(?:\n|$)/);

  if (!match?.groups?.frontmatter) {
    throw new Error("SKILL.md must begin with YAML frontmatter");
  }

  return Object.fromEntries(
    match.groups.frontmatter
      .split("\n")
      .filter((line) => /^[a-z][a-z0-9_-]*\s*:/.test(line))
      .map((line) => {
        const separator = line.indexOf(":");
        const key = line.slice(0, separator).trim();
        const value = line
          .slice(separator + 1)
          .trim()
          .replace(/^(["'])(.*)\1$/, "$2");
        return [key, value];
      }),
  );
}

export function assertAnyMatch(assert, text, patterns, message) {
  assert.ok(patterns.some((pattern) => pattern.test(text)), message);
}

export function stripMarkdownCodeFences(markdown) {
  return markdown.replace(/```[\s\S]*?```/g, "");
}
