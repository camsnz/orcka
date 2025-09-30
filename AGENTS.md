# Agent Development Guidelines

## Core Principles

### Test-Driven Development
- **Requirements → Tests → Implementation**: When implementing new features, create comprehensive test expectations first to define the specification
- **Test coverage is documentation**: Tests serve as living documentation of application behavior and requirements
- **No untested code**: All new functionality must have corresponding test coverage before being considered complete

### Test Classification

Tests are organized in a three-tier hierarchy optimized for speed and reliability:

#### Unit Tests (`pnpm test`)
- **Scope**: Individual functions, modules, and components in isolation
- **Dependencies**: Fully mocked/stubbed; no file system, no external processes
- **Speed**: Very fast (< 20 seconds for full suite)
- **Resilience**: Can sometimes pass even when TypeScript compilation fails
- **Purpose**: Validate internal logic, algorithms, and data transformations
- **When to run**: Continuously during development, in CI, and health checks

#### Contract Tests (`pnpm test:contract`)
- **Scope**: Compiled application behavior testing the public interface
- **Dependencies**: Requires built artifacts (`bin/orcka.cjs`); file system allowed; external services mocked/simulated
- **Speed**: Moderate (1-3 minutes)
- **Purpose**: Validate functional requirements, CLI behavior, and integration between internal components
- **Examples**: CLI command execution, file I/O operations, configuration parsing
- **When to run**: Before commits, in CI, and health checks
- **Note**: Previously called "e2e tests" but renamed for clarity

#### System Tests (`pnpm test:system`)
- **Scope**: Full system validation against real external dependencies
- **Dependencies**: Real Docker daemon, real container registries, real file systems, actual network calls
- **Speed**: Slow (5+ minutes)
- **Purpose**: Validate end-to-end workflows in realistic deployment scenarios
- **Examples**: Building real Docker images, pushing to registries, running containers
- **When to run**: After successful CI build, before deployment
- **Note**: Not yet implemented; to be added when needed

#### Code Coverage Signals
Code coverage is a useful data tool, but not an absolute quality metric. Coverage should be seen as a signal for investigating whether feature functionality is captured effectively and documented concretely by test expectations.

**Coverage Signal Interpretation:**
- **100% MAX** (GREEN): Comprehensive test coverage
- **90% HIGH** (BLUE): Excellent coverage with minor gaps
- **80% GOOD** (CYAN): Strong coverage, investigate gaps
- **70% SOLID** (WHITE): Adequate coverage, room for improvement
- **60% OK** (YELLOW): Moderate coverage, needs attention
- **50% LOW** (ORANGE): Poor coverage, significant gaps
- **40% POOR** (RED): Critical coverage issues
- **30% AWFUL** (PURPLE): Unacceptable coverage levels

Use coverage signals to identify areas needing better test documentation and requirements capture.

### Build Validation
- **Code Health Assessment**: Run `task health` before completing any block of work to validate stable build criteria
- **Zero tolerance for broken builds**: All tests must pass, linting must be clean, and builds must succeed
- **Early validation**: Run health checks frequently during development, not just at completion

#### Issue Resolution Priority Order
When addressing code quality issues, follow this precedence order:
1. **Compile Errors**: Fix TypeScript compilation issues first - nothing else works without a successful build
2. **File Size Management**: Address files exceeding LLM context limits (~350 lines) to maintain development efficiency
3. **Failing Tests**: Ensure all tests pass to maintain behavioral correctness
4. **Linting Concerns**: Clean up code style and quality issues

*Note: Some flexibility is allowed if an agent encounters serious difficulty resolving higher-priority issues. Tidying up lower-priority metrics may improve the agent's ability to fix concerns on subsequent iterations.*

### Code Quality Standards

#### Modularity & Testability
- **Single Responsibility**: Each module/function should do one thing well
- **Testable design**: Code should be structured to enable easy unit testing
- **Clear interfaces**: Public APIs should be well-defined and documented
- **Minimal dependencies**: Reduce coupling between modules where possible

#### Code Readability & Reusability
- **Extract helper methods**: When you see repeated code patterns, extract them into well-named helper functions
- **Declarative over imperative**: Prefer declarative approaches that express *what* rather than *how*
- **Meaningful abstractions**: Create helper methods that capture business logic and improve code expressiveness
- **DRY principle**: Don't repeat yourself - common operations should be centralized in reusable functions
- **Self-documenting code**: Helper method names should clearly communicate their purpose and behavior

#### Refactoring Process
1. **Pre-refactoring validation**: Ensure comprehensive test coverage exists for target files
2. **Test-first refactoring**: Tests become the specification - they must continue to pass
3. **Behavior preservation**: Refactoring must not change program behavior
4. **Incremental changes**: Make small, focused changes that can be easily validated
5. **Post-refactoring validation**: Run full test suite and CI to confirm stability

### File Size Management
- **Token limits awareness**: Keep files within LLM context limits (~300-400 lines)
- **Automatic monitoring**: `task health` reports BAD/WARN file sizes; treat anything flagged as a must-fix
- **Proactive refactoring**: Address oversized files before they become problematic
- **Extract patterns**: Large files often indicate missing abstractions or reusable components

### Dead Code Management
- **Detection**: Use automated dead code analysis to identify potentially unused files
- **Validation Required**: Dead code analysis is heuristic-based and requires validation
- **Removal Contract**: Dead code should ONLY be removed when ALL of the following conditions are met:
  1. **✅ Code compiles successfully** - No TypeScript compilation errors
  2. **✅ All unit tests pass** - No failing test suites
  3. **✅ E2E tests pass** - End-to-end functionality verified
  4. **✅ Manual verification** - Confirmed the file is not used via dynamic imports, configuration, or runtime loading
- **Safety First**: When in doubt, keep the code and mark with TODO for future investigation
- **Documentation**: Always document why code was removed in commit messages

## Development Workflow

1. **Define requirements** through test specifications
2. **Implement** to satisfy test expectations using helper methods and declarative patterns
3. **Extract common patterns** into reusable helper functions during implementation
4. **Validate** with `task health` throughout development
5. **Refactor** when files exceed size thresholds or complexity grows
6. **Maintain** test coverage as the source of truth for behavior

### Implementation Guidelines
- **Identify repetition early**: Look for repeated code patterns and extract them immediately
- **Name helpers descriptively**: Use clear, intention-revealing names like `validateRequiredFields()` or `buildErrorMessage()`
- **Prefer composition**: Build complex functionality by composing simple, well-tested helper functions
- **Use declarative data structures**: Define configurations, mappings, and rules as data rather than procedural code
- **Abstract common operations**: File I/O, validation, formatting, and error handling should use shared utilities

### Refactoring Opportunities
Look for these patterns that indicate helper methods should be extracted:
- **Repeated conditional logic**: Extract into `isValidCondition()` or `shouldProcessItem()` helpers
- **Complex data transformations**: Create `transformData()` or `mapToFormat()` functions
- **Validation patterns**: Consolidate into `validateInput()` or `checkRequirements()` methods
- **Error handling**: Use `handleError()` or `createErrorResponse()` utilities
- **String/path manipulation**: Extract into `buildPath()` or `formatMessage()` helpers
- **Configuration parsing**: Create `parseConfig()` or `loadSettings()` functions

## Quality Gates

- ✅ All tests passing
- ✅ No linting errors
- ✅ Build succeeds
- ✅ Files within size thresholds
- ✅ Test coverage maintained
- ✅ Documentation updated

*Keep code modular, testable, and within cognitive limits. Let tests define the specification.*
