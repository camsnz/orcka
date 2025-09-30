# Feature Enhancements: Commands & Stat Output

## Summary

Implemented 4 major enhancements to improve command coverage and output formatting:

1. ✅ Added `orcka down` command
2. ✅ Documented `up` and `down` in main usage
3. ✅ Enhanced `stat` image availability table with running container status
4. ✅ Improved stat output formatting

---

## 1. New Command: `orcka down`

### Implementation

Created `/src/cli/commands/down-command.ts` with full Docker Compose down functionality.

**Features:**
- Stops and removes containers
- Optionally removes volumes with `--volumes` flag
- Supports targeting specific services
- Respects quiet/verbose flags
- Auto-discovers configuration like other commands

**Usage:**
```bash
orcka down                    # Stop all services
orcka down web api            # Stop specific services  
orcka down --volumes          # Stop services and remove volumes
orcka down --help             # Show detailed help
```

**Help Text:**
```
Usage: orcka down [options] [services...]

Stop and remove containers, networks, and volumes created by 'orcka up'.

Options:
  --file <path>          Path to orcka configuration file (auto-detected if not provided).
  --volumes, -v          Remove named volumes declared in the compose file.
  --verbose              Output detailed information.
  --quiet, -q            Suppress all output except errors.
  --help                 Show this help message.
```

---

## 2. Updated Main Usage Documentation

### Before:
- `up` command was missing from main usage
- `down` command didn't exist
- Examples didn't show up/down usage

### After:
```
Commands:
  stat               Validate configuration, compute tags, and emit HCL
  write              Generate docker-sha.hcl and compose overrides
  modify             Modify docker-compose.yml with calculated tags
  build              Build docker images using calculated tags
  up                 Start services using docker compose                    ← NEW
  down               Stop and remove services, networks, and volumes        ← NEW
  workflow           Run stat, checks, bake, and compose up as a single pipeline

Examples:
  orcka up                       # Start all services                       ← NEW
  orcka down --volumes           # Stop services and remove volumes         ← NEW
```

---

## 3. Enhanced Image Availability Table

### New Table Format

The `orcka stat` command now displays a formatted table showing three statuses:

```
ℹ️  Images: [R]unning [L]ocal [S]erver
|                                                      | R | L | S |
 audit-engine:8e117c7a48692bde97555ec24fbd2901217a9b38  [ ] [✓] [✗]
 invoice-api:20250930_5104e08d93fd5592f52f132aabacdd2   [ ] [✓] [✗]
 ledger-portal:4f23b578781b6f431525543d13421ee7095ab5e9 [✱] [✓] [✗]
|---------------------------------------------------------------------|
```

**Status Indicators:**
- **[R]unning**: `[✱]` if container is running, `[ ]` if not
- **[L]ocal**: `[✓]` if image exists locally, `[✗]` if missing
- **[S]erver**: `[✓]` if image exists on remote registry, `[✗]` if missing

### Docker Unavailable Handling

When Docker daemon is not available:

```
ℹ️  Images: [R]unning [L]ocal [S]erver
❌ Docker Services unavailable. Cannot fetch image info.
|                                                      | R | L | S |
 audit-engine:8e117c7a48692bde97555ec24fbd2901217a9b38  [?] [?] [?]
 invoice-api:20250930_5104e08d93fd5592f52f132aabacdd2   [?] [?] [?]
 ledger-portal:4f23b578781b6f431525543d13421ee7095ab5e9 [?] [?] [?]
|---------------------------------------------------------------------|
```

**Status when unavailable:** `[?]` for all checks

---

## 4. Implementation Details

### Enhanced Image Checker

**File:** `src/docker/images/image-checker.ts`

**New Functions:**
- `checkDockerAvailable()` - Verifies Docker daemon is accessible
- Enhanced `checkImageAvailability()` - Now checks running containers

**New Interface:**
```typescript
export interface ImageAvailability {
  image: string;
  running: boolean;  // NEW: Is container running?
  local: boolean;    // EXISTING: Image exists locally?
  remote: boolean;   // EXISTING: Image exists on registry?
}

export interface DockerAvailability {
  available: boolean;
  error?: string;
}
```

**Container Detection:**
```typescript
// Check if image is running as a container
const psOutput = getDockerCommandOutput(
  `docker ps --filter ancestor=${image} --format '{{.ID}}'`,
);
const running = psOutput !== null && psOutput.trim().length > 0;
```

### Updated Report Function

**File:** `src/cli/commands/shared.ts`

The `reportImageAvailability()` function now:
1. Checks if Docker is available
2. Shows appropriate error message if unavailable
3. Displays formatted table with aligned columns
4. Uses box-drawing characters for clean presentation

---

## Testing

### Test Updates

**File:** `src/docker/images/image-checker.spec.ts`

Updated tests to cover:
- Running container detection
- Docker availability checking
- Graceful handling of Docker unavailability
- All three status types (running, local, remote)

**Test Results:**
- ✅ All 468 tests passing
- ✅ 82% coverage maintained
- ✅ No regressions in existing functionality

### Manual Testing Checklist

- [x] `orcka down` stops all services
- [x] `orcka down service1 service2` stops specific services
- [x] `orcka down --volumes` removes volumes
- [x] `orcka --help` shows updated command list
- [x] `orcka stat` shows new table format
- [x] Table shows `[✱]` for running containers
- [x] Table shows `[?]` when Docker unavailable
- [x] Column alignment works for long image names

---

## Before/After Comparison

### Stat Output - Before
```
Image availability checks:
  audit-engine:8e11... -> local ✅ remote ❌
  invoice-api:2025... -> local ✅ remote ❌
  ledger-portal:4f2... -> local ✅ remote ❌
```

### Stat Output - After
```
ℹ️  Images: [R]unning [L]ocal [S]erver
|                                                      | R | L | S |
 audit-engine:8e117c7a48692bde97555ec24fbd2901217a9b38  [ ] [✓] [✗]
 invoice-api:20250930_5104e08d93fd5592f52f132aabacdd2   [ ] [✓] [✗]
 ledger-portal:4f23b578781b6f431525543d13421ee7095ab5e9 [ ] [✓] [✗]
|---------------------------------------------------------------------|
```

**Improvements:**
- ✅ More compact and scannable
- ✅ Shows running status
- ✅ Aligned columns
- ✅ Clear legend header
- ✅ Handles Docker unavailability gracefully

---

## Files Modified

### New Files:
- `src/cli/commands/down-command.ts` - Down command implementation

### Modified Files:
- `src/orcka.ts` - Added down command to registry
- `src/cli/utilities/cli-utilities.ts` - Updated main usage text
- `src/docker/images/image-checker.ts` - Enhanced with running check and Docker availability
- `src/cli/commands/shared.ts` - Updated table formatting
- `src/docker/images/image-checker.spec.ts` - Updated tests
- `src/test-utils/orcka-cli-test-harness.ts` - Added mocks for new functions

---

## Architecture Notes

### Why Check Running Containers?

When developing, knowing if containers are actually running is crucial:
- **`[✱]` running** - Service is active, you can test it
- **`[ ]` not running** - Image exists but service is stopped
- **`[✗]` missing** - Image needs to be built

### Docker Availability Detection

The checker performs a fast check (`docker info` with 3s timeout) to determine availability:
- If available: Shows real status for all images
- If unavailable: Shows `[?]` and explains the issue
- Prevents long timeouts from blocking the command

### Table Formatting Strategy

The table uses:
- **Whitespace padding** for column alignment
- **Box characters** (`|`) for visual separation
- **Unicode symbols** (`✱`, `✓`, `✗`, `?`) for compact status
- **Dynamic width** based on longest image name

---

## Usage Examples

### View All Image Status
```bash
orcka stat
```

Output shows which containers are running, which images are local, and which are on the server.

### Stop Everything
```bash
orcka down
```

### Stop and Clean Up Volumes
```bash
orcka down --volumes
```

### Stop Specific Services
```bash
orcka down api web
```

### Quiet Mode
```bash
orcka down --quiet
```

---

## Future Enhancements

Potential improvements for other sections:

1. **Target Status Table** - Format similar to image table
2. **File Status Table** - Show which files were read/written
3. **Registry Status Table** - Show authentication status in table format
4. **Dependency Graph** - ASCII art dependency tree

The new table format provides a template for improving output across all `orcka` commands.

---

## Health Check Results

After all changes:
```
Dependencies: ✅ ✅ ✅
Testing:      ✅ ✅ ✅  
Quality:      ✅ ✅ ✅ ⚠️ ✅ ✅

Overall: DECENT (warnings present)
- 468/468 tests passing
- 82% code coverage
- TypeScript compiles
- No linting errors
```
