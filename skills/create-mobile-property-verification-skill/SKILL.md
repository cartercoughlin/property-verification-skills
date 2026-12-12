---
name: create-mobile-property-verification-skill
description: Generate a project-local verification skill for iOS or Android apps using reproducible user journeys and stateful property exploration. Use when agents need to safely exercise mobile behavior across lifecycle and navigation changes.
---

# Create a mobile property verification skill

Inspect the target repository and generate `.agents/skills/verify-<app>/` for its iOS and/or Android app. Use the existing mobile test infrastructure when it fits. Maestro is a suitable cross-platform deterministic driver; Appium can drive a separately implemented stateful exploration runner. Neither tool automatically supplies property-based exploration. Confirm installed versions and commands from their documentation and the target environment.

Read [shared/verification-core.md](shared/verification-core.md) for the rules every surface shares: safety gate, property record, falsification, constraint ledger, evidence, and honest handoff.

## Discover the app

Find build and install commands, app identifiers, supported platforms, existing test flows, accessibility identifiers, backend configuration, seed data, and simulator or emulator requirements. Identify device and OS versions and how to establish a usable signed-in state. Ask the user when the expected behavior cannot be established from product requirements or tests.

## Establish isolation

Use a dedicated disposable simulator or emulator and synthetic account and data. Verify the app uses a test backend and that outbound messaging, payments, push, analytics, and other external effects are disabled or safely faked. Restrict exploration to explicitly allowlisted screens and actions; stop if the boundary cannot be demonstrated. Reset only resources created for the run. Do not erase or reset a user's existing device, keychain, emulator, or shared account.

Record how a fresh installation and isolated app storage, credentials, permissions, notifications, and backend data are created and cleaned up. A reinstall may not clear keychain or backend state; verify each reset rather than assuming it. Capture device identifiers and stop only processes and devices the run owns.

## Define the behavior

Select one critical journey and one to three user-observable properties. For each, identify the user harm, starting state, allowed transitions, observable outcomes, covered source locations, assumptions, and run bounds. Prefer accessibility IDs and visible outcomes. Include lifecycle events such as backgrounding, process termination, connectivity changes, or deep links only when relevant and safely controllable.

Create a deterministic witness with the project's existing driver or Maestro. It must exercise the actual app through user interactions and verify both visible state and relevant durable side effects. Preserve the exact command and evidence.

For exploration, use an existing model-based or property testing framework if available. Otherwise implement a small seeded runner using Appium only when the target supports it: define state observations, explicitly enabled actions, transition rules, and assertions evaluated after each step. Save the seed, exact action sequence, initial fixture, platform, device and OS versions, app build, and tool versions. Provide replay of the recorded sequence and distinguish a divergent replay from a passing test. Time-bound runs and fail closed on an unknown screen or unsafe action. Do not claim an Appium or Maestro flow is property-based merely because actions are randomized.

## Validate and generate

Create a project-local `SKILL.md`, feature map, constraint ledger, coverage record, deterministic flow, exploration implementation when feasible, and a single documented verification entry point. Include launch, readiness, doctor, teardown, exact commands, evidence paths, and unsupported cases. Record source revision and dirty-tree or patch identity. Keep evidence outside disposable state, gitignored, access-restricted, and free of real patient data; inspect before sharing.

Run the generated instructions against each available requested platform. First establish a deterministic passing baseline. In an isolated copy, introduce a small temporary break in covered behavior, replay the witness while the same property is evaluated, and confirm it fails. Restore only the agent-owned change, rerun the baseline, and preserve failure evidence. If a baseline already fails, report and reproduce it, and mark mutation validation pending. If a platform, driver, or safe environment is unavailable, leave that platform explicitly unverified rather than fabricating a result.

Map prose constraints to types, validation, tests, or static checks in the ledger; do not automatically remove comments. Escalate concrete concurrency or ordering invariants to a bounded formal model when useful, recording its assumptions and replaying counterexamples against the app. Neither bounded exploration nor a model proves the entire product correct.

## Handoff

Report verified platforms and versions, exact command, properties, caught mutation, evidence and replay paths, exclusions, and unverified platforms. Explain whether exploration was actually implemented and executed or remains a proposal.
