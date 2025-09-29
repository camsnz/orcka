# Orcka Requirements

## Purpose

Deterministically calculate Docker image tags for a project described by a `docker-sha.yml` manifest, validate the manifest, and surface the results to Docker Buildx Bake and supporting tooling.

## Functional requirements

1. **Manifest parsing** – Load a single YAML file (`docker-sha.yml` by convention) that defines a `project` block and one or more `targets`.
2. **Context resolution** – Resolve every path referenced in the manifest relative to the declared project context or per-target Dockerfile context.
3. **Hash calculation** – Produce deterministic SHA-based tag values for each target, combining:
   - file contents (`calculate_on.files`),
   - jq-selected JSON fragments (`calculate_on.jq`), and
   - time periods (`calculate_on.period`).
4. **Dependency handling** – Respect the `resolves` graph so that dependent targets reuse upstream tags.
5. **Output generation** – Write variables to the path in `project.write` using Docker Bake compatible HCL (e.g., `SERVICE_NAME_TAG`).
6. **Validation** – Surface schema violations, missing files, unresolved bake targets, and context errors via `orcka validate`.
7. **Optional artefacts** – When requested, emit DOT graphs, ASCII trees, and verbose summaries without altering core output.
8. **Extensibility hooks** – Expose experimental `build`/`modify` commands that orchestrate calculation with bake/compose workflows without breaking the core interface.

## Non-functional requirements

- **Repeatability** – Hashes must be stable for identical inputs regardless of file ordering.
- **Transparency** – CLI output should be concise, structured, and actionable for humans and LLM agents.
- **Safety** – Validation must fail fast when files or targets are missing instead of guessing.
- **Performance** – Full calculation on typical manifests (<20 targets) should complete within a few seconds.
- **Observability** – `task health` acts as the canonical status check (deps, tests, coverage, lint, file size).

## Out of scope / legacy

- Standalone `sha`/`tag` commands were retired in favor of manifest-driven calculation.
- The manifest no longer uses `project.shas`; `project.write` is the authoritative output path.
- Ad-hoc scripts under `doc/target-behaviour/` are retained only as historical references.

## Near-term roadmap

1. Graduate `build`/`modify` from preview by finalising flag behaviour and adding covering tests.
2. Persist health-check results to spot regressions over time.
3. Enrich compose/bake integration with better diffing and override tooling once the preview commands stabilise.
