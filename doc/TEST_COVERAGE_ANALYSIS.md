# Test Coverage Analysis for New Requirements

## Requirements Implemented:
1. **Enhanced Datetime Format**: `YYYYMMDD_hhmmss` (4-digit year + seconds)
2. **HCL Variable Alignment**: Padding for neat left-alignment
3. **Default Target Generation**: TAG_VER for ALL bake targets
4. **Context TAG_VER Integration**: Include context dependencies in hash
5. **HCL Parser Bug Fix**: Filter invalid target names with parentheses

## Current Test Coverage:

### ✅ **Covered Requirements:**

#### 1. Default Target Generation
- **Test**: `should calculate all services, including those without calculate_on criteria`
- **Location**: `src/lib/docker-sha-calculator.spec.ts:93`
- **Coverage**: ✅ Tests that targets without `calculate_on` are processed

#### 2. Enhanced Datetime Format (Partial)
- **Test**: E2E tests check for new format pattern
- **Location**: `src/e2e/orcka.e2e.spec.ts:112-113`
- **Coverage**: ✅ Regex pattern updated to `\\d{8}_\\w{6}_[a-f0-9]{40}`

### ❌ **Missing Test Coverage:**

#### 1. HCL Variable Alignment
- **Missing**: No tests verify proper padding/alignment in generated HCL
- **Need**: Test that checks variable names are properly aligned with spaces

#### 2. Context TAG_VER Integration  
- **Missing**: No tests for context dependency hash inclusion
- **Need**: Test with bake targets that have `contexts` referencing other targets

#### 3. HCL Parser Bug Fix (Parentheses Filtering)
- **Missing**: No tests for filtering invalid target names with parentheses
- **Need**: Test with malformed HCL that includes parentheses in target names

#### 4. Seconds Unit Support
- **Missing**: No tests for new "seconds" period unit
- **Need**: Test period configuration with `{ unit: "seconds", number: 30 }`

#### 5. Full Datetime Format Testing
- **Missing**: No comprehensive tests for all datetime format variations
- **Need**: Tests for different period units producing correct timestamp masks

## Recommended Test Additions:

### 1. HCL Alignment Test
```typescript
it("should generate properly aligned HCL variables", async () => {
  // Test that variable names are padded for alignment
  const hclContent = readFileSync(outputFile, "utf-8");
  const lines = hclContent.split('\n').filter(line => line.includes('_TAG_VER'));
  
  // Check that all equals signs are aligned
  const equalsPositions = lines.map(line => line.indexOf(' = '));
  const maxPosition = Math.max(...equalsPositions);
  expect(equalsPositions.every(pos => pos === maxPosition)).toBe(true);
});
```

### 2. Context Dependency Test
```typescript
it("should include context TAG_VER values in hash calculation", async () => {
  // Create bake file with context dependencies
  // Verify that context changes affect hash values
});
```

### 3. Parentheses Filtering Test
```typescript
it("should filter out invalid target names with parentheses", async () => {
  // Create malformed HCL with parentheses in target names
  // Verify these are excluded from processing
});
```

### 4. Seconds Unit Test
```typescript
it("should support seconds unit in period configuration", async () => {
  // Test period: { unit: "seconds", number: 30 }
  // Verify correct timestamp format generation
});
```

## Test Priority:
1. **High**: HCL Parser Bug Fix test (critical for production reliability)
2. **High**: Context TAG_VER Integration test (core functionality)
3. **Medium**: HCL Alignment test (user experience)
4. **Medium**: Seconds unit test (completeness)
5. **Low**: Additional datetime format tests (edge cases)
