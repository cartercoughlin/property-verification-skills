// Parse coverage.md and map a change set onto the properties that cover it.
//
// coverage.md format (one repository-relative path or glob per line):
//   ## tenant-isolation
//   module: pvs.machines.tenant_isolation
//   last-reviewed: 5b0f9372
//   - activity/views.py
//   - activity/services/**

const HIGH_RISK = [
  /(^|\/)migrations\//,
  /(^|\/)settings(\/|\.py$)/,
  /permission/i,
  /serializers?(\/|\.py$)/,
  /(^|\/)urls\.py$/,
];

export function parseCoverage(markdown) {
  const properties = [];
  let current = null;
  for (const raw of markdown.split("\n")) {
    const line = raw.trim();
    const heading = line.match(/^##\s+(.+)$/);
    if (heading) {
      current = { name: heading[1].trim(), module: null, lastReviewed: null, paths: [] };
      properties.push(current);
      continue;
    }
    if (!current) continue;
    const meta = line.match(/^(module|last-reviewed)\s*:\s*`?([^`\s]+)`?\s*$/i);
    if (meta) {
      if (meta[1].toLowerCase() === "module") current.module = meta[2];
      else current.lastReviewed = meta[2];
      continue;
    }
    const item = line.match(/^[-*]\s+`?([^`\s]+)`?\s*$/);
    if (item) current.paths.push(item[1]);
  }
  return properties;
}

export function globToRegExp(glob) {
  if (glob.endsWith("/")) glob += "**";
  let out = "";
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      if (glob[i + 2] === "/") {
        out += "(?:.*/)?";
        i += 2;
      } else {
        out += ".*";
        i += 1;
      }
    } else if (c === "*") out += "[^/]*";
    else if (c === "?") out += "[^/]";
    else out += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${out}$`);
}

export function mapChanges(changedFiles, properties) {
  const matchers = properties.map((property) => ({
    property,
    regexes: property.paths.map(globToRegExp),
  }));
  const affected = new Map();
  const uncovered = [];
  for (const file of changedFiles) {
    let covered = false;
    for (const { property, regexes } of matchers) {
      if (regexes.some((re) => re.test(file))) {
        covered = true;
        if (!affected.has(property.name)) affected.set(property.name, { property, files: [] });
        affected.get(property.name).files.push(file);
      }
    }
    if (!covered) uncovered.push(file);
  }
  return {
    affected: [...affected.values()],
    uncovered,
    highRisk: changedFiles.filter((f) => HIGH_RISK.some((re) => re.test(f))),
  };
}
