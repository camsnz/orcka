# Orcka Feature Snapshot

## CLI surface

| Command | Status | Highlights |
| --- | --- | --- |
| `orcka calculate` | Stable | Parses `docker-sha.yml`, resolves project/target contexts, hashes inputs, and writes an HCL variables file. Optional DOT + ASCII output visualise dependencies. |
| `orcka validate` | Stable | Performs schema validation, confirms file existence (bake, Dockerfile, calculate_on entries), resolves paths, and reports warnings. |
| `orcka build` | Preview | Chains environment validation, `calculate`, and a bake invocation. Still evolving—treat as experimental. |
| `orcka modify` | Preview | Applies manifest-driven overrides to docker-compose manifests. Experimental and disabled in production pipelines. |

## Manifest model

- **Project block** – `context`, `write`, and `bake` fields drive path resolution and output targets.
- **Targets** – Hash inputs using `calculate_on.files`, `calculate_on.period`, and `calculate_on.jq`. `resolves` encodes dependency ordering.
- **Bake integration** – Target names map directly onto Docker Bake targets; calculated tags are written as `SERVICE_NAME_TAG` variables in the HCL file.
- **Context resolver** – Every file path is resolved relative to manifest context or Dockerfile context, protecting against incorrect relative paths.

## Output artefacts

- **HCL file** – Deterministic variables ready for `docker buildx bake --file docker-sha.hcl`.
- **DOT graph (optional)** – `--dotfile` emits GraphViz-compatible dependency graphs.
- **ASCII tree (optional)** – `--ascii` prints a readable dependency outline.
- **Verbose report** – `--verbose` on `validate` prints a resolved manifest summary.

## Quality systems

- **`task health`** – Single entrypoint for deps, tests (with coverage signals), lint/type checking, and file-size monitoring.
- **Coverage signals** – `doc/CODE_COVERAGE_SIGNALS.md` maps percentages to guidance (`GOOD` ≥ 80%, etc.).
- **File complexity** – Health check warns whenever files move beyond the 350-line LLM-friendly baseline.

## Roadmap (Q2 2025)

- Harden `build`/`modify` and document accepted flags before advertising broadly.
- Persist health-check results for historical trend analysis.
- Add richer compose/bake override tooling once preview commands stabilise.
