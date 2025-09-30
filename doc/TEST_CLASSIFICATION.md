# Test Classification and Structure

## Overview

The orcka project uses a three-tier test hierarchy optimized for speed, reliability, and comprehensive validation.

## Test Tiers

### 1. Unit Tests (Fast - ~20 seconds)

**Location**: `src/**/*.spec.ts` (excluding `src/contract/`)  
**Command**: `pnpm test`  
**Configuration**: `vitest.config.ts`

**Characteristics**:
- Test individual functions and modules in isolation
- All dependencies are mocked/stubbed (no file system, no external processes)
- Can sometimes pass even when TypeScript compilation fails
- Very fast execution for tight development loops

**When to Run**:
- Continuously during development (watch mode)
- Before every commit
- In CI pipeline
- During health checks

**Example**:
```typescript
// src/core/calculation/tag-builder.spec.ts
import { vi } from 'vitest';
import { buildTag } from './tag-builder';

// All dependencies are mocked
vi.mock('node:fs');
```

### 2. Contract Tests (Moderate - ~90 seconds)

**Location**: `src/contract/**/*.spec.ts`  
**Command**: `pnpm test:contract`  
**Configuration**: `vitest.contract.config.ts`

**Characteristics**:
- Test the compiled application's behavior (tests `bin/orcka.cjs`)
- Validates public CLI interface and integration between components
- Uses real file system but mocks external services (Docker, registries)
- Executes via `execSync` to test the actual binary

**When to Run**:
- Before commits (as part of `task ci`)
- In CI pipeline
- During health checks
- Before releases

**Example**:
```typescript
// src/contract/orcka.e2e.spec.ts
import { execSync } from 'node:child_process';

// Tests the real compiled binary
const result = execSync(`node ${orckaBin} stat --file orcka.yml`, {
  cwd: testDir,
  encoding: 'utf8',
});
```

**Note**: Previously called "e2e tests" but renamed to "contract tests" for clarity. These test the contract/interface of the compiled application without requiring real external systems.

### 3. System Tests (Slow - Not Yet Implemented)

**Location**: TBD (would be `src/system/**/*.spec.ts`)  
**Command**: TBD (would be `pnpm test:system`)

**Characteristics**:
- Would test against real external dependencies
- Requires real Docker daemon, real registries, actual network calls
- Validates end-to-end workflows in realistic deployment scenarios
- Slow execution (5+ minutes)

**When to Run**:
- After successful CI build
- Before production deployment
- In staging environments
- During release validation

**Status**: Not yet implemented. To be added when needed for validation against real Docker infrastructure.

## Test Execution Flow

### Development Workflow
```bash
# Fast feedback during development
pnpm test:watch

# Before committing
pnpm test && pnpm test:contract
```

### CI Pipeline
```bash
task ci
# Runs: type-check → lint → build → unit tests → contract tests
```

### Health Check
```bash
task health
# Runs: dependencies → unit tests → contract tests → coverage → file size
```

### Full Validation (Future)
```bash
# After CI passes, run system tests
pnpm test:system
```

## Migration Notes

The test structure was reorganized on 2025-09-30:

1. **Renamed `src/e2e/` → `src/contract/`**
   - Better reflects the actual purpose: testing compiled application contracts
   - Not true "end-to-end" as they don't connect to real external services

2. **Renamed `vitest.e2e.config.ts` → `vitest.contract.config.ts`**
   - Configuration file matches test type

3. **Added `test:contract` script**
   - New canonical command: `pnpm test:contract`
   - Legacy alias maintained: `pnpm test:e2e` (deprecated)

4. **Updated CI flow**
   - Now explicitly runs both unit and contract tests
   - System tests would run post-CI in the future

## Test File Naming

- Unit tests: `*.spec.ts` in `src/` (except `src/contract/`)
- Contract tests: `*.spec.ts` in `src/contract/`
- System tests (future): `*.spec.ts` in `src/system/`

## Coverage Reporting

Coverage is collected only during unit test runs to avoid confusion:

- Unit tests: Coverage enabled, reports to `etc/reports/coverage/`
- Contract tests: Coverage disabled (tests compiled binary)
- System tests: Coverage not applicable

## Best Practices

1. **Unit Tests First**: Write unit tests for all new functionality
2. **Contract Tests for CLI**: Add contract tests for new CLI commands
3. **Mock Aggressively**: Unit tests should have no real dependencies
4. **Test Compilation**: Contract tests validate the built artifact works
5. **Speed Matters**: Keep unit tests fast; move slow tests to contract tier
6. **Clear Failures**: Test names should clearly indicate what failed

## See Also

- [AGENTS.md](../AGENTS.md) - Development guidelines and test philosophy
- [CODE_HEALTH_SYSTEM.md](CODE_HEALTH_SYSTEM.md) - Health check system
- [TEST_COVERAGE_ANALYSIS.md](TEST_COVERAGE_ANALYSIS.md) - Coverage analysis
