# Knip Integration Guide

## Overview

This project has been upgraded from the deprecated `unimported` package to **Knip**, a modern and comprehensive dead code analysis tool. Knip provides superior analysis capabilities and is actively maintained.

## What is Knip?

Knip is a comprehensive tool for finding unused files, dependencies, and exports in JavaScript/TypeScript projects. It offers:

- **🔍 Comprehensive Analysis**: 7 different types of dead code detection
- **⚡ Better Performance**: Single tool vs multiple custom scripts
- **🎯 More Accurate**: Uses TypeScript compiler analysis
- **🔧 Zero Configuration**: Works with existing `knip.ts` config
- **🏗️ Actively Maintained**: Modern replacement for deprecated tools

## Migration from `unimported`

The deprecated `unimported` package has been replaced with Knip. The equivalent commands are:

```bash
# Old (deprecated)
unimported

# New (recommended)
pnpm knip --production --dependencies --files
```

## Available Commands

### Task Commands

```bash
# Full Knip analysis
task knip

# Dependencies analysis only (equivalent to old unimported)
task knip:deps

# Exports analysis only
task knip:exports

# Automatic fixes (use with caution)
task knip:fix

# Dead code analysis with enhanced reporting
task analyze-dead-code
```

### Direct pnpm Commands

```bash
# Full analysis
pnpm knip

# Production mode (dependencies and files only)
pnpm knip --production --dependencies --files

# Exports and types only
pnpm knip --include exports,types,nsExports,nsTypes

# Automatic fixes (DANGEROUS - validate first!)
pnpm knip --fix
```

## Analysis Categories

Knip analyzes 7 different categories of potential dead code:

### 1. **Unused Files** (High Priority)
Files not imported or referenced anywhere in the codebase.
- **Impact**: High - entire files can be removed
- **Action**: Review and delete if truly unused

### 2. **Unused Dependencies** (High Priority)
Dependencies listed in `package.json` but not used in code.
- **Impact**: High - reduces bundle size and security surface
- **Action**: Remove from `package.json`

### 3. **Unused devDependencies** (Medium Priority)
Development dependencies not used in build process.
- **Impact**: Medium - affects development environment only
- **Action**: Remove from `devDependencies`

### 4. **Unlisted Dependencies** (Medium Priority)
Dependencies used in code but not declared in `package.json`.
- **Impact**: Medium - can cause runtime errors
- **Action**: Add to `package.json`

### 5. **Unlisted Binaries** (Low Priority)
Binary commands used but not declared as dependencies.
- **Impact**: Low - may work due to global installs
- **Action**: Add proper dependency or use npx

### 6. **Unused Exports** (Medium Priority)
Functions, classes, or variables exported but never imported.
- **Impact**: Medium - reduces API surface
- **Action**: Remove export or entire declaration

### 7. **Unused Exported Types** (Low Priority)
TypeScript types/interfaces exported but never used.
- **Impact**: Low - no runtime impact
- **Action**: Remove export or entire type definition

## Current Project Status

Based on the latest analysis:

```
📊 Dead Code Analysis Results:
❌ Unused files: 4
❌ Unused dependencies: 1 (minimist)
❌ Unused devDependencies: 1 (@types/minimist)
ℹ️  Unlisted dependencies: 1 (@vitest/coverage-v8)
ℹ️  Unlisted binaries: 1 (open)
⚠️  Unused exports: 17
⚠️  Unused types: 35

📈 Summary:
📦 Dependency issues: 4
💻 Code issues: 56
📊 Total issues: 60
🧹 Dead code ratio: 24%
```

## Integration with Health Check

The health check system now uses Knip for dead code analysis:

```bash
# Run health check with dead code analysis
task health

# Run only code quality checks (includes Knip)
task health:quality
```

### Health Check Thresholds

- **🔥 Critical (>30%)**: Major dead code issues requiring immediate attention
- **⚠️ Warning (>20%)**: Significant dead code that should be addressed
- **ℹ️ Info (>10%)**: Minor dead code issues
- **✅ Good (<10%)**: Minimal dead code, healthy codebase

## Configuration

The Knip configuration is defined in `knip.ts`:

```typescript
import type { KnipConfig } from 'knip';

const config: KnipConfig = {
    entry: ["src/orcka.ts"],
    project: ["src/**/*.{js,ts}"]
};

export default config;
```

## Best Practices

### 1. **Regular Analysis**
Run Knip analysis regularly as part of your development workflow:

```bash
# Quick dependency check
task knip:deps

# Full analysis before major releases
task knip
```

### 2. **Validation Before Removal**
Always validate before removing code identified by Knip:

1. ✅ **Code compiles successfully**
2. ✅ **All unit tests pass**
3. ✅ **E2E tests pass**
4. ✅ **Manual verification** (dynamic imports, runtime loading)

### 3. **Incremental Cleanup**
Address issues in priority order:

1. **Unused files** (highest impact)
2. **Unused dependencies** (security and performance)
3. **Unlisted dependencies** (reliability)
4. **Unused exports** (API clarity)
5. **Unused types** (code cleanliness)

### 4. **Automatic Fixes (Use with Caution)**
Knip can automatically fix some issues:

```bash
# Preview what would be fixed
pnpm knip --fix --dry-run

# Apply fixes (DANGEROUS - backup first!)
pnpm knip --fix
```

**⚠️ Warning**: Always review and test automatic fixes before committing!

## Troubleshooting

### False Positives

If Knip reports false positives:

1. **Dynamic imports**: Add to `entry` or `project` patterns
2. **Runtime dependencies**: Use `ignore` patterns in config
3. **Plugin dependencies**: Configure appropriate plugins

### Performance Issues

For large codebases:

1. Use specific analysis modes (`--dependencies`, `--exports`)
2. Configure `ignore` patterns for large directories
3. Use `--production` mode for faster dependency-only analysis

## Migration Benefits

### Before (unimported)
- ❌ Deprecated and unmaintained
- ❌ Limited to dependencies and files only
- ❌ No TypeScript-specific analysis
- ❌ Basic reporting
- ❌ No automatic fixes

### After (Knip)
- ✅ Actively maintained and modern
- ✅ Comprehensive 7-category analysis
- ✅ Advanced TypeScript support
- ✅ Rich reporting and formatting options
- ✅ Automatic fix capabilities
- ✅ Better integration with development workflow

## Resources

- **Knip Documentation**: [knip.dev](https://knip.dev)
- **Configuration Guide**: `doc/knip/packages/docs/`
- **Migration Guide**: `doc/knip/packages/docs/src/content/docs/explanations/comparison-and-migration.md`
- **Project Configuration**: `knip.ts`
- **Analysis Script**: `cmd/analyze-dead-code-knip.sh`

## Commands Quick Reference

| Task | Command | Purpose |
|------|---------|---------|
| Full analysis | `task knip` | Complete dead code analysis |
| Dependencies only | `task knip:deps` | Check unused/missing dependencies |
| Exports only | `task knip:exports` | Check unused exports and types |
| Enhanced reporting | `task analyze-dead-code` | Detailed analysis with recommendations |
| Health check | `task health` | Full codebase health including dead code |
| Auto-fix | `task knip:fix` | Automatic fixes (use with caution) |

The Knip integration provides a modern, comprehensive approach to dead code analysis that significantly improves upon the previous `unimported` solution.
