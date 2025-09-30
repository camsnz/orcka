# CLI Formatter Usage Guide

## Quick Migration from Manual Formatting

If you're currently building tables or formatted output manually, here's how to migrate to the CLI formatter:

### Before: Manual Table Formatting

```typescript
// Manual padding and alignment
const maxLength = Math.max(...items.map(i => i.length));
for (const item of items) {
  const padding = " ".repeat(maxLength - item.length);
  console.log(`${item}${padding} | ${status}`);
}
```

### After: Using CLI Formatter

```typescript
import { formatTable } from "@/utils/formatting/cli-formatter.js";

const table = formatTable(
  ["Item", "Status"],
  items.map(item => [item, status]),
  {
    columns: [
      { width: 30, align: "left" },
      { width: 10, align: "center" },
    ],
  }
);

table.forEach(line => console.log(line));
```

---

## Common Use Cases

### 1. Service Status Table

```typescript
import { CLIFormatter } from "@/utils/formatting/cli-formatter.js";

const formatter = new CLIFormatter();

const services = [
  { name: "api", port: 8080, running: true },
  { name: "web", port: 3000, running: false },
];

const headers = ["Service", "Port", "Status"];
const rows = services.map(s => [
  s.name,
  s.port.toString(),
  formatter.checkbox(s.running),
]);

const table = formatter.table(headers, rows, {
  columns: [
    { width: 20, align: "left" },
    { width: 10, align: "right" },
    { width: 10, align: "center" },
  ],
});

table.forEach(line => console.log(line));
```

### 2. Error/Warning/Success Messages

```typescript
import { status } from "@/utils/formatting/cli-formatter.js";

console.log(status("success", "Build completed"));
console.log(status("warning", "3 lint warnings"));
console.log(status("error", "Failed to start service"));
```

### 3. Progress Indicators

```typescript
import { progress } from "@/utils/formatting/cli-formatter.js";

const completed = 7;
const total = 10;

console.log(`Building: ${progress(completed, total, 20)}`);
// Output: Building: ██████████████░░░░░░ 70%
```

### 4. Configuration Display

```typescript
import { keyValue } from "@/utils/formatting/cli-formatter.js";

console.log(keyValue("Environment", "production", 20));
console.log(keyValue("Region", "us-east-1", 20));
console.log(keyValue("Version", "1.2.3", 20));
// Output:
// Environment         : production
// Region              : us-east-1
// Version             : 1.2.3
```

### 5. Lists with Custom Bullets

```typescript
import { formatList } from "@/utils/formatting/cli-formatter.js";

const steps = ["Install deps", "Run tests", "Build project"];

// Numbered list
formatList(steps, { numbered: true })
  .forEach(line => console.log(line));

// Custom bullets
formatList(steps, { bullet: "→" })
  .forEach(line => console.log(line));
```

### 6. Section Headers

```typescript
import { formatBanner, divider } from "@/utils/formatting/cli-formatter.js";

// Banner
formatBanner("Test Results", { width: 60, char: "=" })
  .forEach(line => console.log(line));

// Simple divider
console.log(divider(60, "-"));
```

### 7. Dependency Trees

```typescript
import { tree } from "@/utils/formatting/cli-formatter.js";

console.log(tree("root-package", 0));
console.log(tree("dependency-a", 1, false));
console.log(tree("sub-dep", 2, true, [false]));
console.log(tree("dependency-b", 1, true));
// Output:
// root-package
// ├── dependency-a
// │   └── sub-dep
// └── dependency-b
```

---

## Advanced Features

### Overflow Handling

Control how long text is truncated:

```typescript
const longText = "registry.io/organization/very-long-service-name";

// Truncate at end
formatter.truncate(longText, 30, { strategy: "end", ellipsis: "..." });
// "registry.io/organization/v..."

// Truncate at start
formatter.truncate(longText, 30, { strategy: "start", ellipsis: "..." });
// "...very-long-service-name"

// Truncate in middle (best for paths/URLs)
formatter.truncate(longText, 30, { strategy: "middle", ellipsis: "..." });
// "registry.io/... service-name"
```

### Custom Symbols

Create formatter instances with domain-specific symbols:

```typescript
const testFormatter = new CLIFormatter({
  success: "PASS",
  error: "FAIL",
  warning: "SKIP",
});

console.log(testFormatter.status("success", "test-auth.ts"));
// "PASS test-auth.ts"
```

### Multi-Column Alignment

Mix alignment types in a single table:

```typescript
const table = formatTable(
  ["Name", "Count", "Percentage", "Status"],
  [
    ["Item A", "15", "75.0%", "OK"],
    ["Item B", "5", "25.0%", "LOW"],
  ],
  {
    columns: [
      { width: 20, align: "left" },    // Names left-aligned
      { width: 10, align: "right" },   // Numbers right-aligned
      { width: 12, align: "right" },   // Percentages right-aligned
      { width: 10, align: "center" },  // Status centered
    ],
  }
);
```

### Border Styles

Choose the right border style for your context:

```typescript
// Full borders - formal tables
borderStyle: "full"
// |---------|---------|
// | Header1 | Header2 |
// |---------|---------|
// | Data1   | Data2   |
// |---------|---------|

// Header only - cleaner look
borderStyle: "header-only"
// | Header1 | Header2 |
// |---------|---------|
// | Data1   | Data2   |
// | Data3   | Data4   |

// No borders - minimal style
borderStyle: "none"
//  Header1   Header2
//  Data1     Data2
//  Data3     Data4
```

---

## Real-World Example: Image Availability Table

This is how the image availability table in `orcka stat` was refactored:

### Before (Manual)

```typescript
const maxLength = Math.max(...images.map((img) => img.length));
console.log(`|${" ".repeat(maxLength)}| R | L | S |`);

for (const entry of availability) {
  const padding = " ".repeat(maxLength - entry.image.length);
  const runningStatus = entry.running ? "✱" : " ";
  const localStatus = entry.local ? "✓" : "✗";
  const remoteStatus = entry.remote ? "✓" : "✗";
  console.log(
    ` ${entry.image}${padding} [${runningStatus}] [${localStatus}] [${remoteStatus}]`
  );
}
```

### After (Using Formatter)

```typescript
const formatter = new CLIFormatter({
  checked: "✓",
  unchecked: " ",
  running: "✱",
});

const headers = ["", "R", "L", "S"];
const rows = availability.map((entry) => [
  entry.image,
  formatter.checkbox(entry.running),
  formatter.checkbox(entry.local),
  formatter.checkbox(entry.remote),
]);

const table = formatter.table(headers, rows, {
  columns: [
    {
      width: Math.max(...images.map(i => i.length), 40),
      align: "left",
      overflow: { strategy: "middle", ellipsis: "..." },
    },
    { width: 3, align: "center" },
    { width: 3, align: "center" },
    { width: 3, align: "center" },
  ],
  borderStyle: "header-only",
});

table.forEach((line) => console.log(line));
```

**Benefits:**
- ✅ Cleaner, more readable code
- ✅ Automatic alignment and padding
- ✅ Built-in overflow handling
- ✅ Consistent symbol usage
- ✅ Easy to adjust column widths
- ✅ Maintainable and testable

---

## Integration Patterns

### 1. With Logger

```typescript
import { Logger } from "@/utils/logging/logger.js";
import { status, formatList } from "@/utils/formatting/cli-formatter.js";

const logger = new Logger({ verbose: true });

logger.info(status("success", "Tests completed"));

const errors = ["Error 1", "Error 2"];
if (errors.length > 0) {
  logger.error("Found errors:");
  formatList(errors, { bullet: "→" })
    .forEach(line => logger.error(line));
}
```

### 2. With Conditional Output

```typescript
if (!quiet) {
  const table = formatTable(headers, rows, config);
  table.forEach(line => console.log(line));
}
```

### 3. Reusable Formatter Instance

```typescript
// Create once, use everywhere
export const appFormatter = new CLIFormatter({
  success: "✓",
  error: "✗",
  warning: "⚠",
  info: "ℹ",
});

// Use across modules
import { appFormatter } from "@/config/formatter.js";

console.log(appFormatter.status("success", "Ready"));
```

---

## Best Practices

### 1. Choose Appropriate Overflow Strategy

- **File paths/URLs**: Use `"middle"` to preserve start and end
- **Names/identifiers**: Use `"end"` to keep the beginning
- **Hash values**: Use `"end"` for consistent display

### 2. Set Minimum Column Widths

```typescript
// Prevent columns from being too narrow
const minWidth = 20;
const width = Math.max(minWidth, ...items.map(i => i.length));
```

### 3. Use Consistent Symbols Across Commands

Define symbols once and reuse them:

```typescript
export const CLI_SYMBOLS = {
  checked: "✓",
  unchecked: " ",
  running: "✱",
  stopped: " ",
};
```

### 4. Test Your Tables

```typescript
it("formats service table correctly", () => {
  const table = formatTable(["Name"], [["test"]], {
    columns: [{ width: 10, align: "left" }],
  });

  expect(table[0]).toContain("Name");
  expect(table.length).toBeGreaterThan(1);
});
```

### 5. Consider Terminal Width

```typescript
// Get terminal width if available
const terminalWidth = process.stdout.columns || 80;
const tableWidth = terminalWidth - 4; // Leave margin
```

---

## Migration Checklist

When refactoring existing formatted output:

- [ ] Identify manual padding/alignment code
- [ ] Replace with appropriate formatter function
- [ ] Add overflow handling for variable-length content
- [ ] Use consistent symbols across the application
- [ ] Test with edge cases (empty data, long text, special chars)
- [ ] Verify output in different terminal sizes
- [ ] Update tests to match new format

---

## Performance Considerations

The formatter is designed for CLI output (hundreds of rows, not thousands):

- ✅ **Good**: Formatting 100 rows for display
- ✅ **Good**: Progress updates in loops
- ⚠️ **Careful**: Formatting thousands of rows in tight loops
- ❌ **Avoid**: Using for log processing or data transformation

For large datasets, consider:
- Pagination
- Summary statistics instead of full tables
- Streaming output instead of building entire tables in memory

---

## Troubleshooting

### Table Columns Don't Align

**Problem**: Columns look misaligned
**Solution**: Ensure all rows have the same number of cells as columns defined

```typescript
// BAD
const rows = [["A", "B"], ["C"]]; // Different lengths

// GOOD
const rows = [["A", "B"], ["C", "D"]]; // Same length
```

### Text Gets Cut Off

**Problem**: Long text is truncated unexpectedly
**Solution**: Increase column width or use appropriate overflow strategy

```typescript
{
  width: 50, // Increase if needed
  overflow: { strategy: "middle", ellipsis: "..." }
}
```

### Unicode Symbols Look Wrong

**Problem**: Checkboxes or symbols display as `?` or boxes
**Solution**: Ensure terminal supports UTF-8:

```bash
export LANG=en_US.UTF-8
export LC_ALL=en_US.UTF-8
```

---

## See Also

- [CLI_FORMATTER.md](./CLI_FORMATTER.md) - Full API reference
- [cli-formatter-examples.ts](../src/utils/formatting/cli-formatter-examples.ts) - Comprehensive examples
- [CLI_OUTPUT.md](./CLI_OUTPUT.md) - Output standardization guide
