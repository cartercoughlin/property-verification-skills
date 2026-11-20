import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  assertAnyMatch,
  parseFrontmatter,
  readSkillFile,
  skillRoot,
  stripMarkdownCodeFences,
} from "./helpers/skill-contract.mjs";

const requiredFiles = [
  "SKILL.md",
  "agents/openai.yaml",
  "references/bombadil-browser.md",
  "references/generated-skill-contract.md",
  "references/property-design.md",
  "references/formal-escalation.md",
];

test("skill package exposes the focused browser verification resources", async () => {
  await Promise.all(
    requiredFiles.map(async (relativePath) => {
      await assert.doesNotReject(
        access(path.join(skillRoot, relativePath)),
        `missing required skill resource: ${relativePath}`,
      );
    }),
  );
});

test("frontmatter makes the capability discoverable without claiming formal proof", async () => {
  const markdown = await readSkillFile("SKILL.md");
  const frontmatter = parseFrontmatter(markdown);

  assert.equal(frontmatter.name, "create-property-verification-skill");
  assert.match(frontmatter.description, /project[- ]local/i);
  assert.match(frontmatter.description, /browser|web UI/i);
  assert.match(frontmatter.description, /Bombadil|property[- ]based/i);
  assert.doesNotMatch(frontmatter.description, /formally verifies|proof of correctness/i);
});

test("workflow interviews the repository before choosing generated actions", async () => {
  const markdown = await readSkillFile("SKILL.md");

  for (const concept of [
    /launch|start command/i,
    /readiness|ready check/i,
    /drive|action generator/i,
    /observe|observable state|extractor/i,
    /isolat|dedicated account|data director/i,
  ]) {
    assert.match(markdown, concept);
  }

  assert.match(markdown, /semantic|accessible|ARIA|role|label/i);
  assert.match(markdown, /\.agents\/skills\/verify-/i);
});

test("workflow gates generative exploration away from shared and production state", async () => {
  const markdown = await readSkillFile("SKILL.md");

  assertAnyMatch(
    assert,
    markdown,
    [
      /(?:never|do not|must not)[\s\S]{0,100}(?:production|shared (?:account|state|environment))/i,
      /(?:production|shared (?:account|state|environment))[\s\S]{0,100}(?:forbidden|refuse|unsafe)/i,
    ],
    "the skill must explicitly forbid unsafe exploration of production or shared state",
  );
  assert.match(markdown, /destructive|side effect|allowlist|denylist/i);
  assert.match(markdown, /bounded|time limit|action limit/i);
  assert.match(markdown, /outbound|network|API base URL/i);
  assert.match(markdown, /localStorage|IndexedDB|service worker|browser profile/i);
});

test("generated properties are observable, harm-oriented, and demonstrated non-tautological", async () => {
  const markdown = await readSkillFile("SKILL.md");

  assert.match(markdown, /user[- ]observable|observable (?:state|behavior|outcome)/i);
  assert.match(markdown, /harm|user impact|why it matters/i);
  assert.match(markdown, /scratch|temporary|mutation|broken variant/i);
  assertAnyMatch(
    assert,
    markdown,
    [
      /(?:property|invariant)[\s\S]{0,120}(?:must|should)[\s\S]{0,80}(?:fail|catch)/i,
      /(?:fail|catch)[\s\S]{0,120}(?:property|invariant)[\s\S]{0,100}(?:mutation|broken)/i,
    ],
    "the workflow must require observing a domain property fail on a deliberate break",
  );
  assert.match(markdown, /restore|revert|drop the (?:scratch|temporary)/i);
  assert.match(markdown, /isolated (?:worktree|copy)|dirty worktree|overlap/i);
  assert.match(markdown, /existing|intermittent|baseline failure/i);
  assert.match(markdown, /deterministic (?:witness|reproduction|probe)/i);
});

test("generated skill contract preserves reproducible evidence and drift metadata", async () => {
  const contract = await readSkillFile("references/generated-skill-contract.md");

  for (const artifact of [
    /SKILL\.md/,
    /specification\.ts/,
    /features/,
    /constraint/i,
    /scripts|verify command/i,
  ]) {
    assert.match(contract, artifact);
  }

  assert.match(contract, /seed|trace/i);
  assert.match(contract, /screenshot|evidence|artifact/i);
  assert.match(contract, /cleanup[\s\S]{0,160}(?:preserve|retain|must not (?:delete|remove))/i);
  assert.match(contract, /source (?:file|location)|covered (?:file|code)|coverage record/i);
  assert.match(contract, /commit|revision|sync record/i);
  assert.match(contract, /assumption|bound|not cover/i);
  assert.match(contract, /synthetic|non-production/i);
  assert.match(contract, /secret|credential|PII|sensitive/i);
  assert.match(contract, /redact|inspect artifacts/i);
  assert.match(contract, /gitignore|gitignored/i);
  assert.match(contract, /working[- ]tree|diff|patch hash/i);
  assert.match(contract, /PID|process group/i);
  assert.match(contract, /signal|trap/i);
  assert.match(contract, /readiness timeout/i);
});

test("generated layout treats split property and action modules consistently", async () => {
  const contract = await readSkillFile("references/generated-skill-contract.md");

  assert.match(contract, /properties\/.*optional|optional.*properties\//is);
  assert.match(contract, /actions\/.*optional|optional.*actions\//is);
});

test("constraint ledger routes prose claims to enforceable mechanisms without deleting comments wholesale", async () => {
  const markdown = await readSkillFile("SKILL.md");
  const prose = stripMarkdownCodeFences(markdown);

  assert.match(markdown, /constraint ledger|constraints\.md/i);
  assert.match(markdown, /type|schema|runtime validation/i);
  assert.match(markdown, /lint|static check/i);
  assert.match(markdown, /test|Bombadil property/i);
  assertAnyMatch(
    assert,
    prose,
    [
      /do not (?:automatically )?delete (?:all |every )?comments/i,
      /never delete comments wholesale/i,
      /comment removal[\s\S]{0,80}(?:out of scope|requires)/i,
    ],
    "the skill must not inherit an automatic comment-deletion policy",
  );
});

test("Bombadil guidance pins execution and distinguishes exploration from proof", async () => {
  const guidance = await readSkillFile("references/bombadil-browser.md");

  assert.match(guidance, /@antithesishq\/bombadil/);
  assert.match(guidance, /pin|exact version|locked version/i);
  assert.match(guidance, /default propert|browser\/defaults/i);
  assert.match(guidance, /extract/i);
  assert.match(guidance, /action generator|actions/i);
  assert.match(guidance, /seed|reproduc/i);
  assert.match(guidance, /trace|inspect/i);
  assert.match(guidance, /browser\/defaults\/properties/);
  assert.doesNotMatch(
    guidance,
    /export\s+\*\s+from\s+["']@antithesishq\/bombadil\/browser\/defaults["']/,
  );
  assert.match(guidance, /output (?:path|directory)[\s\S]{0,100}trace\.jsonl/i);
  assert.doesNotMatch(guidance, /`bombadil trace\b/);
  assert.match(guidance, /Bombadil[\s\S]{0,80}witness/i);
  assert.match(guidance, /(?:back|history)[\s\S]{0,160}allow(?:list|ed|edPath)/i);
  assert.match(guidance, /visible[\s\S]{0,100}(?:enabled|disabled)/i);
  assertAnyMatch(
    assert,
    guidance,
    [
      /not formal verification/i,
      /does not prove (?:the )?absence/i,
      /exploration[\s\S]{0,80}(?:not|rather than)[\s\S]{0,80}proof/i,
    ],
    "Bombadil must be described as bounded exploration rather than formal proof",
  );
});

test("formal escalation is limited to concrete exhaustive ordering questions", async () => {
  const guidance = await readSkillFile("references/formal-escalation.md");

  assert.match(guidance, /ordering|interleaving|race|concurren|retry/i);
  assert.match(guidance, /invariant|property/i);
  assert.match(guidance, /user impact|harm|consequence/i);
  assert.match(guidance, /TLA\+|model checker/i);
  assert.match(guidance, /statechart/i);
  assertAnyMatch(
    assert,
    guidance,
    [
      /do not[\s\S]{0,100}(?:escalate|generate)[\s\S]{0,100}(?:ordinary|every|all) UI/i,
      /(?:ordinary|example[- ]based|runtime) UI[\s\S]{0,100}(?:Bombadil|remain|does not require)/i,
    ],
    "ordinary runtime UI behavior should not automatically escalate to formal methods",
  );
});

test("property design rejects DOM-shape assertions and records honest bounds", async () => {
  const guidance = await readSkillFile("references/property-design.md");

  assert.match(guidance, /user[- ]observable|user can (?:see|experience)/i);
  assert.match(guidance, /DOM shape|CSS class|implementation detail/i);
  assert.match(guidance, /temporal|always|eventually|transition/i);
  assert.match(guidance, /precondition|enabled action|valid action/i);
  assert.match(guidance, /bound|time limit|action count/i);
  assert.match(guidance, /assumption|does not cover|out of scope/i);
});

test("UI metadata provides a valid explicit example prompt", async () => {
  const metadata = await readSkillFile("agents/openai.yaml");

  assert.match(metadata, /display_name:\s*"[^"]+"/);
  assert.match(metadata, /short_description:\s*".{25,64}"/);
  assert.match(
    metadata,
    /default_prompt:\s*"[^"]*\$create-property-verification-skill[^"]*"/,
  );
});

test("skill resources contain no unfinished scaffold markers", async () => {
  const contents = await Promise.all(requiredFiles.map(readSkillFile));

  for (const content of contents) {
    assert.doesNotMatch(content, /\b(?:TODO|TBD|FIXME)\b/i);
    assert.doesNotMatch(content, /\[INSERT[^\]]*\]|replace me|your description here/i);
  }
});
