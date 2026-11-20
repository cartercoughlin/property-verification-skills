import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  parseFrontmatter,
  repositoryRoot,
  stripMarkdownCodeFences,
} from "./helpers/skill-contract.mjs";

const skillRoot = path.join(
  repositoryRoot,
  "skills",
  "create-api-property-verification-skill",
);
const corePath = path.join(repositoryRoot, "skills", "shared", "verification-core.md");

const read = (relativePath) => readFile(path.join(skillRoot, relativePath), "utf8");

const requiredFiles = [
  "SKILL.md",
  "agents/openai.yaml",
  "references/hypothesis-api.md",
  "references/api-property-catalog.md",
  "references/generated-api-skill-contract.md",
  "references/diff-driven-mode.md",
];

test("api skill package exposes its resources and the shared core", async () => {
  await Promise.all(
    [...requiredFiles.map((f) => path.join(skillRoot, f)), corePath].map((p) =>
      assert.doesNotReject(access(p), `missing resource: ${p}`),
    ),
  );
});

test("frontmatter is discoverable and does not claim formal proof", async () => {
  const frontmatter = parseFrontmatter(await read("SKILL.md"));

  assert.equal(frontmatter.name, "create-api-property-verification-skill");
  assert.match(frontmatter.description, /project[- ]local/i);
  assert.match(frontmatter.description, /API|backend/i);
  assert.match(frontmatter.description, /property[- ]based/i);
  assert.doesNotMatch(frontmatter.description, /formally verifies|proof of correctness/i);
});

test("workflow interviews the repository and inherits the shared core", async () => {
  const markdown = await read("SKILL.md");

  assert.match(markdown, /shared\/verification-core\.md/);
  for (const concept of [/readiness|boots/i, /isolat/i, /drive/i, /observe/i, /clean up/i]) {
    assert.match(markdown, concept);
  }
  assert.match(markdown, /\.agents\/skills\/verify-/);
  assert.match(markdown, /throwaway database|disposable database/i);
});

test("workflow refuses production and shared targets and requires fakes", async () => {
  const markdown = await read("SKILL.md");

  assert.match(markdown, /(?:do not|never)[\s\S]{0,80}(?:deployed|shared|production)/i);
  assert.match(markdown, /outbound|webhook|third-party/i);
});

test("workflow requires falsification by mutation and a deterministic witness", async () => {
  const markdown = await read("SKILL.md");

  assert.match(markdown, /mutation/i);
  assert.match(markdown, /witness/i);
  assert.match(markdown, /(?:property|invariant)[\s\S]{0,60}must fail|must fail/i);
  assert.match(markdown, /(?:do not|never) weaken/i);
});

test("workflow scopes to one adapter and reports missing adapters", async () => {
  const markdown = await read("SKILL.md");

  assert.match(markdown, /missing adapter/i);
  assert.match(markdown, /Reuse before re-interviewing/);
  assert.match(markdown, /copy the shipped `scripts\/`/i);
  assert.match(markdown, /Django|DRF/);
});

test("shared core covers safety, falsification, evidence, and honest handoff", async () => {
  const core = await readFile(corePath, "utf8");

  assert.match(core, /(?:never|do not)[\s\S]{0,60}production/i);
  assert.match(core, /isolated worktree|dirty worktree/i);
  assert.match(core, /baseline[\s\S]{0,120}(?:fails|intermittent)/i);
  assert.match(core, /constraint ledger/i);
  assert.match(core, /do not delete comments wholesale/i);
  assert.match(core, /patch hash|working-tree diff/i);
  assert.match(core, /secrets|credentials|PII/i);
  assert.match(core, /never as proof|not .*proof/i);
});

test("hypothesis guidance pins the version and distinguishes exploration from proof", async () => {
  const guidance = await read("references/hypothesis-api.md");

  assert.match(guidance, /exact version/i);
  assert.match(guidance, /lockfile/i);
  assert.match(guidance, /RuleBasedStateMachine/);
  assert.match(guidance, /@precondition/);
  assert.match(guidance, /@invariant/);
  assert.match(guidance, /not formal verification|does not prove/i);
  assert.match(guidance, /witness/i);
  assert.match(guidance, /reproduce_failure|seed/);
  assert.match(guidance, /throwaway database/i);
  assert.match(guidance, /500[\s\S]{0,60}failure/i);
  assert.match(guidance, /leak[\s\S]{0,40}(?:next|example)|example[\s\S]{0,80}isolation/i);
  assert.match(guidance, /`target` is reserved/);
  assert.match(guidance, /savepoint/i);
});

test("property catalog leads with tenant isolation and rejects implementation-detail assertions", async () => {
  const catalog = await read("references/api-property-catalog.md");

  for (const property of [
    /tenant isolation/i,
    /permission matrix/i,
    /idempoten/i,
    /field exposure/i,
  ]) {
    assert.match(catalog, property);
  }
  assert.match(catalog, /implementation|internal call counts/i);
  assert.match(catalog, /independent model/i);
  assert.match(catalog, /does not cover|not cover/i);
});

test("generated contract defines the diff runner and parseable coverage", async () => {
  const contract = await read("references/generated-api-skill-contract.md");

  assert.match(contract, /verify-diff/);
  assert.match(contract, /coverage\.md/);
  assert.match(contract, /parseable/i);
  assert.match(contract, /uncovered/i);
  assert.match(contract, /throwaway database/i);
  assert.match(contract, /cleanup[\s\S]{0,120}never[\s\S]{0,40}evidence|never[\s\S]{0,40}evidence/i);
  assert.match(contract, /seed/i);
  assert.match(contract, /profile\.json/);
  assert.match(contract, /lockfileHash/);
  assert.match(contract, /repo-profile\.mjs/);
  assert.match(contract, /verify-diff\.mjs/);
});

test("diff mode compares base and head and never treats uncovered files as passing", async () => {
  const guidance = await read("references/diff-driven-mode.md");

  assert.match(guidance, /base[\s\S]{0,200}head/i);
  assert.match(guidance, /uncovered[\s\S]{0,80}(?:gap|not a pass)/i);
  assert.match(guidance, /newly failing/i);
  assert.match(guidance, /existing/i);
  assert.match(guidance, /never print or store a token/i);
  assert.match(guidance, /own throwaway database/i);
  assert.match(guidance, /never in the user's running development stack/i);
  assert.match(guidance, /cheapest first/i);
  assert.match(guidance, /base[\s\S]{0,40}only for properties that failed on head/i);
  assert.match(guidance, /exit code 4[\s\S]{0,60}nothing-checked/i);
  assert.match(guidance, /stale profile/i);
  assert.match(guidance, /lockfile/i);
});

test("metadata provides a valid explicit example prompt", async () => {
  const metadata = await read("agents/openai.yaml");

  assert.match(metadata, /display_name:\s*"[^"]+"/);
  assert.match(metadata, /short_description:\s*".{25,64}"/);
  assert.match(metadata, /default_prompt:\s*"[^"]*\$create-api-property-verification-skill[^"]*"/);
});

test("resources contain no unfinished scaffold markers", async () => {
  const contents = await Promise.all([
    ...requiredFiles.map(read),
    readFile(corePath, "utf8"),
  ]);

  for (const content of contents) {
    assert.doesNotMatch(stripMarkdownCodeFences(content), /\b(?:TODO|TBD|FIXME)\b/i);
    assert.doesNotMatch(content, /\[INSERT[^\]]*\]|replace me|your description here/i);
  }
});
