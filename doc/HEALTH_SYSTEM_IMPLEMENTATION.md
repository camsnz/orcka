# Health Check Implementation

## Overview

`task health` is the single entry point for assessing project quality. It wraps a modular shell script (`cmd/health-check.sh`) that runs dependency checks, tests, coverage analysis, lint/type checks, file-complexity analysis, and dead-code scanning.

```
task health          # full streaming report
task health:summary  # concise, LLM-friendly snapshot
task health:deps     # installs, audit, outdated
task health:test     # unit + e2e + coverage signals
task health:quality  # type-check, build, lint, complexity, dead-code
```

## Signals exposed

- **Dependencies** – ensures installs succeed, `pnpm audit` is clean, and no packages are stale.
- **Testing** – executes `pnpm test`, `pnpm test:e2e`, captures coverage, and maps totals to the colour bands defined in `doc/CODE_COVERAGE_SIGNALS.md`.
- **Code quality** – runs `pnpm lint:ci`, `pnpm run type-check:ci`, `pnpm build`, and `cmd/analyze-file-complexity.sh --summary --no-color`; warns on any WARN/BAD file.
- **Dead code** – invokes `pnpm knip --include exports,types,nsExports,nsTypes --no-exit-code` and classifies totals (info/warn/error).

Exit codes:

| Code | Meaning |
| --- | --- |
| `0` | All checks succeeded; zero warnings. |
| `1` | Warnings detected (coverage gap, file size, dead-code hints, etc.). |
| `2` | Test or lint/build failure. |
| `3` | Compile or dependency failure. |

## Implementation notes

- Streaming mode sources category scripts (`cmd/health-check/{dependencies,testing,quality}.sh`) and prints as results land.
- `--summary` disables streaming and prints one line per category for LLM digestion.
- Complexity detection strips ANSI codes and treats any `[WARN]`, `[BAD]`, or `[SEVERE]` line as actionable.
- Dead-code parsing counts issues from Knip headers (`Unused exports (...)`, etc.) and maps totals to warn/error thresholds.
- Tests and installs are run via pnpm to avoid global state; no commands depend on repo-specific aliases.

## Migration guidance

- Prefer `task health` over `task ci`. The legacy task remains for compatibility but only delegates to a narrow subset of checks.
- Contributors should run `task health` (or `task health:summary`) before submitting work; CI will eventually enforce it.
- Any change that adds a new quality gate must update this doc, the Taskfile, and `cmd/health-check` modules in the same PR.
