# Surfaces and engines

One section per surface: how to drive it, what explores it, how to isolate it, and the mutation that usually proves the first property. When the dedicated `create-<surface>-property-verification-skill` is installed, it has the full procedure; this file is enough to generate a sound first version without it. Confirm every tool version and flag from the installed tool's own help before encoding it.

## Browser or web UI

- **Drive:** the real app at an isolated local origin, through accessible roles, labels, route paths, and existing Playwright locators.
- **Explore:** Bombadil browser (`bombadil browser test <origin> <spec.ts>`). Export the default properties, not the default actions; generic clicks and inputs can reach checkout, delete, or publish controls. Write allowlisted action generators that check their own preconditions.
- **Isolate:** a fresh browser profile (storage, IndexedDB, service workers), a test account and database, a local-only API base URL, denied outbound network.
- **First break:** disable persistence of one committed value, or skip one guard in the covered handler.

## Terminal UI or interactive CLI

- **Drive:** the program in a pseudo-terminal, through key bindings found in the source, grouped by the mode where each is valid.
- **Explore:** Bombadil terminal (`bombadil terminal test --specification <spec.ts> --time-limit <t> -- <program> [args]`), experimental in 0.8.1. `--output-path` names a trace file. Never use the default terminal specification for a program with side effects.
- **Isolate:** a temporary `HOME` and data directory, dummy credentials, no network. Exclude keys that spawn a shell, open an editor, or touch paths outside the temporary directory.
- **First break:** drop a write, skip a status-line redraw, or ignore one key.

## HTTP API

- **Drive:** the service in its test configuration, through the endpoints and roles found in the URL configuration, serializers, and permission classes.
- **Explore:** stateful property testing in the service's language: Hypothesis `RuleBasedStateMachine` for Python (Django/DRF first), fast-check `fc.commands` for TypeScript. Every rule is a call the chosen actor can really make in the current state.
- **Isolate:** a throwaway database the runner created and checks the host of, a CI or test image rather than a developer image, fakes for every outbound client, credential variables overridden.
- **First break:** remove or loosen a queryset scope or permission check. Cross-tenant access is usually the first property.

## Mobile app

- **Drive:** the app on a disposable simulator or emulator, through accessibility identifiers.
- **Explore:** a deterministic journey with Maestro or the project's driver, then a small seeded stateful runner over Appium when the target supports it. Randomized steps alone are not property-based testing; record the seed and the exact action sequence and support replay.
- **Isolate:** fresh install, cleared app storage and keychain or Keystore, test backend, no push, payments, or analytics. Never reset the user's own device or emulator.
- **First break:** lose one answer across backgrounding, or submit twice.

## Library or pure logic

- **Drive:** the functions and classes directly in the test runner.
- **Explore:** the language's property framework: fast-check, Hypothesis, proptest, rapid (Go), jqwik, StreamData. Prefer, in order: differential against a simple model or the old implementation, invariant, round trip, idempotence, metamorphic, and a stateful model test for objects with several methods. Never compute the expected value with the code under test.
- **Isolate:** fakes for clock, randomness, file system, and network. Explicit example counts and per-example deadlines.
- **First break:** an off-by-one, a dropped element, a swapped comparison, a skipped normalization.

## Background jobs and pipelines

- **Drive:** the real task functions in the test process against a throwaway database, with the queue run synchronously, time frozen and advanced by the test, and every external system a recording fake that can be told to fail.
- **Explore:** one stateful test whose rules are domain events, clock advances around each threshold, scheduled runs, queued deliveries, redeliveries, and injected failures. Check properties after every step.
- **Properties:** destructive work never runs for a protected subject; redelivery is idempotent; success is recorded only after every required remote call succeeded; due work finishes within a bounded number of runs; lifecycle states only move forward; a flag the job reads is actually set for the worker by deployment configuration.
- **First break:** remove a guard, swap a grace-period comparison, mark success before the remote call.
- **Races** between a job and a request need a deterministic two-transaction test or a formal model; a synchronous harness serializes everything and cannot find them.

## Desktop and anything else

Electron apps can be driven like a browser through their debugging port. For a surface with no engine here, generate the deterministic part (launch, doctor, drive, evidence, cleanup, feature map) and a scripted journey, say plainly that no exploration engine was set up, and do not invent one.
