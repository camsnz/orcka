# Orcka Module Guidelines

## Core Principles
- **TDD Requirement**: Requirements → Tests → Implementation. No untested code.
- **Zero Tolerance**: All tests pass, linting clean (`cargo clippy`, `cargo fmt`), builds succeed.
- **Strict Modularity**: Separate Data (`model`), State (`app`), View (`ui`).
- **File Limits**: Files < 300 lines. Split by domain logic.

## Rust Standards
- **Reliability**: No `unwrap()` / `expect()`. Use `Result` and `?`.
- **Quality**: Trust inference. Explicit public APIs.
- **Verification**: `cargo test` (Logic), `cargo check` (Build).

## Workflow
1. **Define**: Write unit tests for matching logic.
2. **Implement**: Code features.
3. **Refactor**: Split files before hitting limits.
4. **Verify**: Ensure behavior correctness.
