# Orcka Module Guidelines

Ref: [../../AGENTS.md](../../AGENTS.md)

## Rust Standards
- **Zero Panics**: No `.unwrap()` / `.expect()`. Use `?` and `Result`.
- **Idiomatic**: Pass `cargo clippy -- -D warnings` and `cargo fmt`.
- **Size Limit**: Files < 300 lines. Strict modularity.
- **Architecture**: Separate Data (`model`), State (`app`), and View (`ui`).

## Verification
- **Test**: `cargo test` for internal logic.
- **Build**: `cargo check`.
