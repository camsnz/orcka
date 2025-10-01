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
6. **Module import consistency**: Never use `.js` extensions in TypeScript source file imports - use extensionless or `.ts` paths
7. **Test mock updates**: After refactoring module paths, update all test mocks to match new import paths
8. **Re-export completeness**: When splitting files into directories, index.ts must re-export ALL public functions individually, not just as namespace properties

#### Refactoring Strategies

##### Code Consolidation
- **Identify repeated patterns**: Use codebase search to find similar code patterns that could be consolidated
- **Extract shared functions**: Move common code into reusable functions, especially if the pattern appears in multiple files
- **Validate reuse potential**: Before extracting, verify the pattern is truly reusable and not just coincidentally similar
- **Name for reusability**: Choose function names that encourage reuse (e.g., `formatTimestamp` vs `getLogTime`)

##### Type Optimization
- **Trust type inference**: Let TypeScript infer types where obvious; explicit types add noise
- **Remove redundant types**: Avoid specifying types that TypeScript can infer from context
- **Preserve critical types**: Keep explicit types for public APIs and complex interfaces
- **Format efficiently**: Use compact type formatting where readability isn't compromised

##### Domain-Based Organization
When a file is logically cohesive but too large:
1. **Create domain subdirectory**: Use the original filename as the directory name
2. **Split by sub-domain**: Divide into files based on sub-responsibilities
3. **Maintain context**: Keep related code together in the subdirectory
4. **Index file**: Use index.ts to re-export ALL functions individually - both as properties and as named exports
5. **Update imports**: Remove `.js` extensions from all relative imports
6. **Update tests**: Update test mocks to reference new module paths

Example:
```
Before:
  src/utils/formatter.ts (400 lines)
  import { formatText, formatNumber } from "./formatter.js"; ❌

After:
  src/utils/formatter/
    ├── index.ts         (re-exports all functions individually)
    ├── text.ts         (text formatting)
    ├── number.ts       (number formatting)
    └── date.ts         (date formatting)
  import { formatText, formatNumber } from "./formatter"; ✅
```

**Critical index.ts pattern:**
```typescript
// index.ts - MUST export both ways
import { formatText } from "./text";
import { formatNumber } from "./number";

// Export as namespace object
export const Formatter = { formatText, formatNumber };

// Export individual functions (CRITICAL - don't skip this!)
export { formatText, formatNumber };
```

### Common Refactoring Pitfalls

#### Critical Issues to Avoid
1. **Incomplete index.ts re-exports**: When splitting files into directories, failing to re-export individual functions breaks existing imports
   - **Symptom**: Tests fail with "is not a function" errors
   - **Fix**: Export functions both as namespace properties AND as individual named exports

2. **Stale test mock paths**: After moving/renaming modules, test mocks still reference old paths
   - **Symptom**: Tests fail with process.exit() or unexpected behavior despite mocked functions
   - **Fix**: Update all `vi.doMock()` calls to match new module import paths

3. **Incorrect file extensions**: Using `.js` extensions in TypeScript source imports
   - **Symptom**: Module resolution failures, especially in test environments
   - **Fix**: Use extensionless imports or `.ts` extensions in TypeScript source (TypeScript will handle resolution)

4. **Incomplete test mocks**: Test mocks missing required object properties after refactoring
   - **Symptom**: Code fails accessing expected properties, throws errors
   - **Fix**: Use test helper functions (e.g., `createStatResult()`) that provide complete mock objects

#### Validation Checklist
After any refactoring that splits or moves files:
- [ ] Run `pnpm test` - all unit tests must pass
- [ ] Run `pnpm test:contract` - all contract tests must pass  
- [ ] Run `pnpm build` - TypeScript compilation must succeed
- [ ] Search for old import paths and update them
- [ ] Check test mocks reference correct module paths
- [ ] Verify index.ts files export both namespace AND individual functions

### File Size Management
- **Token limits awareness**: Keep files within LLM context limits (~300-400 lines)
- **Automatic monitoring**: `task health` reports BAD/WARN file sizes; treat anything flagged as a must-fix
- **Smart refactoring**: Don't split files just for size - ensure logical separation exists
- **Cohesion over size**: A cohesive file that slightly exceeds limits is better than poorly separated files
- **Extract patterns**: Look for opportunities to consolidate repeated code or optimize type declarations first
- **Domain directories**: Use subdirectories to organize related files when splitting is necessary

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

#### Code Patterns to Extract
Look for these patterns that indicate helper methods should be extracted:
- **Repeated conditional logic**: Extract into `isValidCondition()` or `shouldProcessItem()` helpers
- **Complex data transformations**: Create `transformData()` or `mapToFormat()` functions
- **Validation patterns**: Consolidate into `validateInput()` or `checkRequirements()` methods
- **Error handling**: Use `handleError()` or `createErrorResponse()` utilities
- **String/path manipulation**: Extract into `buildPath()` or `formatMessage()` helpers
- **Configuration parsing**: Create `parseConfig()` or `loadSettings()` functions

#### Type Declaration Optimization
Look for these opportunities to reduce type noise:
- **Inferred return types**: Remove explicit return types when TypeScript can infer them
- **Object literals**: Let TypeScript infer types from well-structured objects
- **Array types**: Use inference for arrays with consistent element types
- **Generic constraints**: Remove redundant constraints that match the usage
- **Intermediate variables**: Let TypeScript infer types for internal transformations

Example:
```typescript
// Before - explicit everything
const processItems = <T extends Record<string, any>>(items: T[]): Array<Partial<T>> => {
  const results: Array<Partial<T>> = items.map((item: T): Partial<T> => {
    const processed: Partial<T> = { id: item.id };
    return processed;
  });
  return results;
};

// After - leveraging inference
const processItems = (items) => {
  return items.map(item => ({ id: item.id }));
};
```

#### File Organization Patterns
When splitting files, look for these natural boundaries:
- **By lifecycle**: Initialization vs runtime vs cleanup
- **By responsibility**: Data transformation vs validation vs I/O
- **By abstraction level**: Low-level utilities vs high-level operations
- **By feature area**: Different aspects of the same domain
- **By visibility**: Internal helpers vs public API

## Quality Gates

- ✅ All tests passing
- ✅ No linting errors
- ✅ Build succeeds
- ✅ Files within size thresholds
- ✅ Test coverage maintained
- ✅ Documentation updated

*Keep code modular, testable, and within cognitive limits. Let tests define the specification.*
