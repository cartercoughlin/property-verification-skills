import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { parseFrontmatter, repositoryRoot, stripMarkdownCodeFences } from "./helpers/skill-contract.mjs";

const skillsDir = path.join(repositoryRoot, "skills");
const allSkills = readdirSync(skillsDir).filter((name) => existsSync(path.join(skillsDir, name, "SKILL.md")));
const surfaceSkills = allSkills.filter((name) => /^create-.*property-verification-skill$/.test(name));
const read = (...parts) => readFileSync(path.join(...parts), "utf8");

function markdownFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (name === "shared") return [];
    if (statSync(full).isDirectory()) return markdownFiles(full);
    return name.endsWith(".md") ? [full] : [];
  });
}

test("every surface generator is present", () => {
  assert.deepEqual(
    [...surfaceSkills].sort(),
    [
      "create-api-property-verification-skill",
      "create-library-property-verification-skill",
      "create-mobile-property-verification-skill",
      "create-property-verification-skill",
      "create-terminal-property-verification-skill",
      "create-workflow-property-verification-skill",
    ],
  );
});

for (const skill of allSkills) {
  test(`${skill}: self-contained, so a single copied folder still works`, () => {
    for (const file of markdownFiles(path.join(skillsDir, skill))) {
      const text = stripMarkdownCodeFences(read(file));
      for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
        if (/^(?:https?:|mailto:|#)/.test(target)) continue;
        const resolved = path.resolve(path.dirname(file), target.split("#")[0]);
        assert.ok(
          resolved.startsWith(path.join(skillsDir, skill) + path.sep),
          `${path.relative(repositoryRoot, file)} links outside its skill: ${target}`,
        );
        assert.ok(existsSync(resolved), `${path.relative(repositoryRoot, file)} links to a missing file: ${target}`);
      }
      assert.doesNotMatch(read(file), /\.\.\/shared\//, `${path.relative(repositoryRoot, file)} still uses ../shared`);
    }
    const markdown = read(skillsDir, skill, "SKILL.md");
    for (const [, script] of markdown.matchAll(/<skill-dir>\/shared\/scripts\/([\w-]+\.mjs)/g)) {
      assert.ok(existsSync(path.join(skillsDir, skill, "shared", "scripts", script)), `missing bundled script ${script}`);
    }
    if (markdown.includes("<skill-dir>")) assert.match(markdown, /`<skill-dir>` means the directory that holds this `SKILL.md`/);
  });

  test(`${skill}: discoverable by every agent tool`, () => {
    const frontmatter = parseFrontmatter(read(skillsDir, skill, "SKILL.md"));
    assert.equal(frontmatter.name, skill);
    assert.ok(frontmatter.description.length > 60, "description says when to use it");
    assert.ok(frontmatter.description.length <= 1024, "description fits the 1024-character limit");
    assert.doesNotMatch(frontmatter.description, /formally verifies|proof of correctness/i);
    const metadata = read(skillsDir, skill, "agents", "openai.yaml");
    assert.match(metadata, /short_description:\s*".{25,64}"/);
    assert.match(metadata, new RegExp(`default_prompt:\\s*"[^"]*\\$${skill}[^"]*"`));
  });
}

for (const skill of surfaceSkills) {
  test(`${skill}: inherits the shared core and its safety and proof rules`, () => {
    const markdown = read(skillsDir, skill, "SKILL.md");
    assert.match(markdown, /\[shared\/verification-core\.md\]\(shared\/verification-core\.md\)/);
    assert.match(markdown, /\.agents\/skills\/verify-/);
    assert.match(markdown, /(?:never|do not)[\s\S]{0,160}(?:production|shared (?:account|state|environment|database|broker))/i);
    assert.match(markdown, /mutation|deliberate break/i);
    assert.match(markdown, /bound|time limit|example count/i);
    assert.match(markdown, /not claim formal proof|never as proof|does not claim formal proof|not formal verification|Neither bounded exploration nor a model proves/i);
    assert.doesNotMatch(stripMarkdownCodeFences(markdown), /\b(?:TODO|TBD|FIXME)\b/);
  });
}

test("verify covers set up, change checks, maintenance, and formal escalation in one skill", () => {
  const dir = path.join(skillsDir, "verify");
  const markdown = read(dir, "SKILL.md");
  for (const heading of ["## Set up", "## Check a change", "## Maintain", "## Promote constraints", "## Hand off"]) {
    assert.ok(markdown.includes(heading), `missing ${heading}`);
  }
  assert.match(markdown, /\[shared\/verification-core\.md\]\(shared\/verification-core\.md\)/);
  assert.match(markdown, /Rank by harm/);
  assert.match(markdown, /ask the user to confirm/i);
  assert.match(markdown, /Never weaken a property, a model, or a journey/);
  assert.match(markdown, /Every break must be `caught`/);
  assert.match(markdown, /If you wrote the change, report results but do not record a verdict/);
  assert.match(markdown, /never merges/);
  assert.match(markdown, /Never move a review line/);
  for (const script of ["test-audit.mjs", "drift-check.mjs", "rerun-claims.mjs", "verdict.mjs"]) {
    assert.match(markdown, new RegExp(`<skill-dir>/shared/scripts/${script.replace(".", "\\.")}`), `verify does not use ${script}`);
  }
  assert.match(markdown, /pstack[\s\S]{0,200}\(MIT\)/, "credits pstack and its license");

  const surfaces = read(dir, "references", "surfaces.md");
  for (const heading of ["Browser", "Terminal", "HTTP API", "Mobile", "Library", "Background jobs"]) {
    assert.match(surfaces, new RegExp(`^## ${heading}`, "m"), `surfaces.md lacks ${heading}`);
  }
  for (const skill of surfaceSkills) {
    assert.ok(markdown.includes("create-<surface>-property-verification-skill"), "points to the dedicated generators");
    assert.ok(skill.startsWith("create-"), skill);
  }

  const formal = read(dir, "references", "formal.md");
  assert.match(formal, /Able to fail/);
  assert.match(formal, /Replay before you report/);
  assert.match(formal, /in sync, updated, bug, or blocked/);
  assert.match(formal, /tlc2\.TLC/);
});

test("the coverage example in verify's contract parses with the drift checker's parser", async () => {
  const { parseCoverage } = await import(path.join(repositoryRoot, "shared", "scripts", "lib", "coverage.mjs"));
  const contract = read(skillsDir, "verify", "references", "generated-skill.md");
  const example = contract.match(/```markdown\n([\s\S]*?)```/)[1];
  assert.deepEqual(parseCoverage(example), [
    { name: "cross-tenant-read", module: "tests/verify/test_tenant_isolation.py", lastReviewed: "5b0f9372", paths: ["accounts/views.py", "accounts/services/**"] },
  ]);
});

test("terminal guidance matches the pinned Bombadil terminal CLI", () => {
  const reference = read(skillsDir, "create-terminal-property-verification-skill", "references", "bombadil-terminal.md");
  assert.match(reference, /`0\.8\.1`/);
  assert.match(reference, /experimental/i);
  assert.match(reference, /bombadil terminal test/);
  assert.match(reference, /--output-path` names a trace \*\*file\*\*/);
  assert.match(reference, /--reproduce/);
  assert.match(reference, /from "@antithesishq\/bombadil\/terminal"/);
  assert.doesNotMatch(reference, /export \* from "@antithesishq\/bombadil\/terminal\/defaults"/, "must not export the generic default actions");
});

test("library and workflow skills prove properties with the bundled mutation audit", () => {
  for (const skill of ["create-library-property-verification-skill", "create-workflow-property-verification-skill"]) {
    const markdown = read(skillsDir, skill, "SKILL.md");
    assert.match(markdown, /<skill-dir>\/shared\/scripts\/test-audit\.mjs/);
    assert.match(markdown, /Every break must be `caught`/);
    assert.match(markdown, /never edits the user's tree/);
  }
});

test("plugin and marketplace manifests agree with the package", () => {
  const pkg = JSON.parse(read(repositoryRoot, "package.json"));
  const plugin = JSON.parse(read(repositoryRoot, ".claude-plugin", "plugin.json"));
  const marketplace = JSON.parse(read(repositoryRoot, ".claude-plugin", "marketplace.json"));
  assert.equal(plugin.name, "property-verification-skills");
  assert.equal(plugin.version, pkg.version, "bump plugin.json and package.json together");
  assert.equal(marketplace.plugins.length, 1);
  assert.equal(marketplace.plugins[0].name, plugin.name);
  assert.equal(marketplace.plugins[0].source, "./");
  assert.ok(!existsSync(path.join(skillsDir, "shared")), "shared/ lives at the repository root, not as a fake skill");
});
