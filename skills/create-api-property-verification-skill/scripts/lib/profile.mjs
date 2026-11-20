// Repo profile: the isolation recipe discovered once and reused. It is valid
// only for the lockfile it was built against, because an image or environment
// that predates a dependency fails at import, which is not a result.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

export const PROFILE_VERSION = 1;

export function lockfileHashAt(repo, revision, lockfile) {
  try {
    const content = execFileSync("git", ["-C", repo, "show", `${revision}:${lockfile}`], {
      maxBuffer: 256 * 1024 * 1024,
    });
    return createHash("sha256").update(content).digest("hex");
  } catch {
    return null;
  }
}

export function loadProfile(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

// Returns { valid, reason }. Never repairs a profile: regenerating it needs the
// repository interview, so a stale profile is reported to the caller.
export function checkProfile(profile, currentLockfileHash) {
  if (!profile) return { valid: false, reason: "profile.json is missing or unreadable" };
  if (profile.version !== PROFILE_VERSION) {
    return { valid: false, reason: `profile version ${profile.version} != ${PROFILE_VERSION}` };
  }
  const run = profile.commands?.run;
  if (!Array.isArray(run) || !run.some((arg) => String(arg).includes("{module}"))) {
    return { valid: false, reason: "commands.run must be an argv array containing {module}" };
  }
  if (!profile.lockfile || !profile.lockfileHash) {
    return { valid: false, reason: "profile does not record its lockfile hash" };
  }
  if (currentLockfileHash !== profile.lockfileHash) {
    return {
      valid: false,
      reason: `lockfile ${profile.lockfile} changed since the profile was built`,
    };
  }
  return { valid: true, reason: "" };
}

export function expand(argv, values) {
  return argv.map((arg) =>
    String(arg).replace(/\{(\w+)\}/g, (match, key) => (key in values ? values[key] : match)),
  );
}
