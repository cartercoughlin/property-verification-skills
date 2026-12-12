import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { parseFrontmatter, repositoryRoot, stripMarkdownCodeFences } from "./helpers/skill-contract.mjs";

const skillsDir = path.join(repositoryRoot, "skills");
const read = (skill, file = "SKILL.md") => readFile(path.join(skillsDir, skill, file), "utf8");

const skills = {
  "maintain-property-verification-skill": [/drift-check\.mjs/, /\bclean\b[\s\S]*\bchanged\b[\s\S]*\bblocked\b/, /never edit product code/i, /regression/i, /mark-reviewed/, /(?:re-falsify|mutation proof)/i, /tautological/i],
  "ship-gate": [/verdict\.mjs/, /patch-id/, /did not write the change|independent verifier/i, /none of them is a verdict|not verdicts/i, /never merges/i, /bottom-up|from the bottom/i, /stale/],
  "adversarial-review": [/rerun-claims\.mjs/, /survives only when|only findings that a rerun/i, /style, naming/i, /no findings is a valid result/i, /FLAKY/, /intent/i, /do not apply fixes/i],
  "blast-radius-proof": [/rerun-claims\.mjs/, /one fact/i, /confidence ladder/i, /never invent a caller/i, /unproven/i, /can fail/i],
  "correct-repeat-mistakes": [/mine-mistakes\.mjs/, /prove-check\.mjs/, /architecture[\s\S]*types[\s\S]*lint[\s\S]*test[\s\S]*docs/i, /happened twice/i, /passes-on-bad/, /names the file, function, or type/i],
  "test-quality-audit": [/test-audit\.mjs/, /\*\*break:\*\*[^\n]*The test must fail/, /\*\*refactor:\*\*[^\n]*The test must pass/, /scratch worktree/i, /never edits the user's tree/i, /missed/, /pinned/, /baseline/i],
};

for (const [skill, patterns] of Object.entries(skills)) {
  test(`${skill}: discoverable, states its rules, and references scripts that exist`, async () => {
    const markdown = await read(skill);
    const frontmatter = parseFrontmatter(markdown);
    assert.equal(frontmatter.name, skill);
    assert.ok(frontmatter.description.length > 60, "description says when to use it");
    assert.doesNotMatch(frontmatter.description, /formally verifies|proof of correctness/i);
    for (const pattern of patterns) assert.match(markdown, pattern);

    for (const [, script] of markdown.matchAll(/<skill-dir>\/shared\/scripts\/([\w-]+\.mjs)/g)) {
      await assert.doesNotReject(access(path.join(skillsDir, skill, "shared", "scripts", script)), `missing script ${script}`);
    }
    assert.match(markdown, /pstack[\s\S]{0,80}\(MIT\)/, "credits the adapted source and its license");
    assert.doesNotMatch(stripMarkdownCodeFences(markdown), /\b(?:TODO|TBD|FIXME)\b/);

    const metadata = await read(skill, "agents/openai.yaml");
    assert.match(metadata, /short_description:\s*".{25,64}"/);
    assert.match(metadata, new RegExp(`default_prompt:\\s*"[^"]*\\$${skill}[^"]*"`));
  });
}

test("scripts that edit code do so only in scratch worktrees", async () => {
  for (const script of ["test-audit.mjs", "prove-check.mjs"]) {
    const source = await readFile(path.join(repositoryRoot, "shared", "scripts", script), "utf8");
    assert.match(source, /withWorktree\(/, `${script} must run in a scratch worktree`);
  }
});
