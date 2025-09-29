# Code Review Plan

## Scope

1. **Manifest handling** – `src/core/config`, `src/core/validation`, `src/core/calculation`
2. **CLI surface** – `src/orcka.ts`, `src/cli/**`
3. **Tooling + quality** – `cmd/health-check/**`, Taskfile targets, doc alignment
4. **Tests** – `src/**/*.spec.ts`, `src/e2e/**/*.spec.ts`, fixtures in `src/test-utils`

## Review focus

- **Single responsibility** – Functions/classes should do one thing; reuse helpers where logic repeats.
- **Path safety** – Confirm every user-supplied path is resolved via the context resolver and guarded for existence.
- **Determinism** – Hash inputs must be sorted/normalised before digesting; verify regression tests exist for tricky ordering.
- **Error clarity** – CLI errors should be actionable and reference the manifest path/target involved.
- **Preview boundaries** – `build`/`modify` changes must remain behind explicit flags and avoid surprising side effects.

## Quick checklist

- Typescript hygiene: no stray `any`, exhaustive switch statements, narrow `unknown` with guards.
- Tests mirror requirements: add or update specs before implementation edits.
- Health stays green: `task health` must pass; new warnings need justification and a follow-up issue.
- Docs updated: README, FEATURES, REQUIREMENTS, and relevant `doc/` pages reflect the changes being reviewed.

## Suggested workflow

1. Skim README + doc/FEATURES for intended behaviour.
2. Walk the implementation path (CLI → config → validation → calculation).
3. Run `pnpm test`, `pnpm test:e2e`, and `task health`.
4. Review docs + changelog entries before merge.

## Success criteria

- Smaller, focused diffs anchored by tests.
- Manifest changes include validation coverage.
- No net increase in BAD/WARN file size alerts.
- Documentation and health tooling stay in sync with new behaviour.
