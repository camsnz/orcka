# Code Health System Design

## Overview
The Code Health System provides comprehensive codebase quality assessment with LLM-friendly output and actionable insights.

## Health Check Categories

### 1. **Dependencies** (`deps`)
- **Install**: `pnpm install` - Ensure all dependencies are installed
- **Audit**: `pnpm audit` - Security vulnerability assessment
- **Outdated**: `pnpm outdated` - Package freshness analysis

### 2. **Testing** (`test`)
- **Unit Tests**: Fast, isolated component tests
- **E2E Tests**: Local integration tests (no external services)
- **Coverage**: Code coverage analysis with signal interpretation

### 3. **Code Quality** (`quality`)
- **Type Check**: TypeScript compilation validation
- **Build**: Production build verification
- **Lint**: Code style and quality analysis (Biome)
- **Complexity**: File size and LLM-parseability analysis

## Health Check Execution Order

```mermaid
graph TD
    A[Dependencies] --> B[Testing]
    B --> C[Code Quality]
    
    A1[Install] --> A2[Audit] --> A3[Outdated]
    B1[Unit Tests] --> B2[E2E Tests] --> B3[Coverage]
    C1[Type Check] --> C2[Build] --> C3[Lint] --> C4[Complexity]
```

## Output Format

### Detailed Mode
Each check provides:
- ✅/❌ Status indicator
- Detailed metrics and findings
- Actionable recommendations

### Summary Mode
Single-line summaries optimized for LLM consumption:
```
Dependencies: ✅ installed | 🔍 3 medium, 1 severe | 📅 5 outdated
Testing: ❌ 34 failing, 125 passing | 📊 80% coverage (5 POOR, 11 OK)
Quality: ✅ compile | ✅ build | ❌ 9 errors, 26 warnings | 📏 3 oversized files
```

## Integration Points

### AGENTS.md Integration
- Code coverage signals documentation
- Health check interpretation guidelines
- LLM-friendly quality metrics

### Task Runner Integration
- `task health` - Full health assessment
- `task health:deps` - Dependencies only
- `task health:test` - Testing only
- `task health:quality` - Code quality only
- `task health:summary` - Summary output only

## Implementation Strategy

### Phase 1: Core Infrastructure
1. Create health check framework
2. Implement individual check modules
3. Design output formatting system

### Phase 2: Integration
1. Update Taskfile.yml
2. Integrate coverage signals
3. Update AGENTS.md documentation

### Phase 3: Enhancement
1. Add trend tracking
2. Implement threshold configuration
3. Add CI/CD integration hooks
