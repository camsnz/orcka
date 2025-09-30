# CLI Formatter Utility

A comprehensive, flexible console output formatting library for creating professional CLI interfaces with precise control over layout, alignment, and styling.

## Features

- ✅ **Tables** - Full-featured tables with borders, alignment, and overflow handling
- ✅ **Text Overflow** - Smart truncation at start, middle, or end with custom ellipsis
- ✅ **Alignment** - Left, right, and center alignment for all elements
- ✅ **Status Symbols** - Configurable icons for success, error, warning, info, running, etc.
- ✅ **Lists** - Numbered and bulleted lists with custom icons
- ✅ **Banners** - Bordered text boxes with padding and alignment
- ✅ **Checkboxes** - Visual checkboxes with checked/unchecked/partial states
- ✅ **Progress Bars** - Customizable progress indicators
- ✅ **Trees** - Hierarchical tree structures with proper indentation
- ✅ **Key-Value Pairs** - Aligned configuration displays
- ✅ **Dividers** - Horizontal lines with custom characters

## Installation

The formatter is available at `@/utils/formatting/cli-formatter.js`:

```typescript
import {
  CLIFormatter,
  formatTable,
  formatBanner,
  formatList,
  checkbox,
  status,
} from "@/utils/formatting/cli-formatter.js";
```

## Quick Start

### Basic Table

```typescript
const headers = ["Service", "Status", "Port"];
const rows = [
  ["audit-engine", "Running", "8080"],
  ["invoice-api", "Stopped", "8000"],
];

const table = formatTable(headers, rows, {
  columns: [
    { width: 20, align: "left" },
    { width: 10, align: "center" },
    { width: 10, align: "right" },
  ],
  borderStyle: "full",
});

table.forEach((line) => console.log(line));
```

Output:
```
|-------------------|----------|----------|
| Service           |  Status  |     Port |
|-------------------|----------|----------|
| audit-engine      | Running  |     8080 |
| invoice-api       | Stopped  |     8000 |
|-------------------|----------|----------|
```

### Overflow Handling

```typescript
const headers = ["Image", "SHA"];
const rows = [
  ["registry.io/myorg/very-long-service-name", "8e117c7a48692bde97555ec24fbd2901217a9b38"],
];

const table = formatTable(headers, rows, {
  columns: [
    {
      width: 30,
      align: "left",
      overflow: { strategy: "middle", ellipsis: "..." },
    },
    {
      width: 20,
      align: "left",
      overflow: { strategy: "end", ellipsis: "…" },
    },
  ],
});
```

Output:
```
| Image                        | SHA                  |
|------------------------------|----------------------|
| registry.io/...service-name  | 8e117c7a48692bde9…   |
```

### Status Indicators

```typescript
import { status } from "@/utils/formatting/cli-formatter.js";

console.log(status("success", "All tests passed"));   // ✓ All tests passed
console.log(status("error", "Build failed"));          // ✗ Build failed
console.log(status("warning", "3 warnings"));          // ⚠ 3 warnings
console.log(status("running", "Container active"));    // ✱ Container active
```

### Checkboxes

```typescript
import { checkbox } from "@/utils/formatting/cli-formatter.js";

console.log(checkbox(true) + " TypeScript compilation");   // [✓] TypeScript compilation
console.log(checkbox(false) + " Contract tests");          // [ ] Contract tests
console.log(checkbox(true, true) + " Partial coverage");   // [◐] Partial coverage
```

## API Reference

### CLIFormatter Class

Main formatter class with all formatting methods.

```typescript
const formatter = new CLIFormatter(customSymbols?);
```

#### Configuration

**Custom Symbols:**
```typescript
const formatter = new CLIFormatter({
  success: "PASS",
  error: "FAIL",
  warning: "WARN",
  running: "▶",
  checked: "X",
});
```

**Update Symbols:**
```typescript
formatter.setSymbols({ success: "OK" });
```

**Get Symbol:**
```typescript
const symbol = formatter.getSymbol("success");
```

### Text Operations

#### truncate(text, maxWidth, config?)

Truncate text with smart overflow handling.

```typescript
truncate("hello world", 8, { strategy: "end", ellipsis: "..." });
// "hello..."

truncate("hello world", 8, { strategy: "start", ellipsis: "..." });
// "...world"

truncate("hello beautiful world", 15, { strategy: "middle", ellipsis: "..." });
// "hello...world"
```

**Overflow Strategies:**
- `"start"` - Truncate from beginning: `"...world"`
- `"end"` - Truncate from end: `"hello..."`
- `"middle"` - Truncate from middle: `"hello...world"`
- `"none"` - Hard cut without ellipsis

#### pad(text, width, align?)

Pad text to specific width with alignment.

```typescript
pad("test", 10, "left");    // "test      "
pad("test", 10, "right");   // "      test"
pad("test", 10, "center");  // "   test   "
```

### Tables

#### formatTable(headers, rows, config?)

Create a formatted table with full customization.

```typescript
interface TableConfig {
  columns: ColumnConfig[];         // Column definitions
  borderStyle: BorderStyle;        // "full" | "header-only" | "none"
  padding: number;                 // Cell padding (default: 1)
  headerSeparator: boolean;        // Show line after header (default: true)
}

interface ColumnConfig {
  width: number;                   // Column width
  align: Alignment;                // "left" | "right" | "center"
  overflow?: OverflowConfig;       // Overflow handling
}
```

**Example:**
```typescript
const table = formatTable(["Name", "Value"], [["Key", "123"]], {
  columns: [
    { width: 20, align: "left" },
    { width: 10, align: "right" },
  ],
  borderStyle: "header-only",
  padding: 2,
});
```

### Lists

#### formatList(items, config?)

Create numbered or bulleted lists.

```typescript
interface ListConfig {
  numbered: boolean;      // Use numbers instead of bullets
  bullet?: string;        // Custom bullet character (default: "•")
  indent: number;         // Indentation spaces (default: 2)
  startIndex?: number;    // Starting number for numbered lists
}
```

**Examples:**
```typescript
// Bulleted list
formatList(["Item 1", "Item 2"], { bullet: "→" });
//   → Item 1
//   → Item 2

// Numbered list
formatList(["First", "Second"], { numbered: true, startIndex: 1 });
//   1. First
//   2. Second
```

### Banners

#### formatBanner(text, config?)

Create decorative banners for section headers.

```typescript
interface BannerConfig {
  width: number;          // Total width (default: 70)
  padding: number;        // Padding lines above/below (default: 1)
  char: string;           // Border character (default: "-")
  align: Alignment;       // Text alignment (default: "center")
}
```

**Example:**
```typescript
formatBanner("Success", { width: 40, char: "=", padding: 1 });
// ========================================
// =                                      =
// =              Success                 =
// =                                      =
// ========================================
```

### Progress Bars

#### progress(current, total, width?, fillChar?, emptyChar?)

Create visual progress indicators.

```typescript
progress(50, 100, 20);              // "██████████░░░░░░░░░░ 50%"
progress(75, 100, 20, "#", "-");    // "###############----- 75%"
```

### Tree Structures

#### tree(text, level, isLast?, parentIsLast?)

Create hierarchical tree displays.

```typescript
console.log(tree("root", 0));
console.log(tree("child1", 1, false));
console.log(tree("child2", 1, true));
// root
// ├── child1
// └── child2
```

### Status & Checkboxes

#### checkbox(checked, partial?)

```typescript
checkbox(true);        // [✓]
checkbox(false);       // [ ]
checkbox(true, true);  // [◐]
```

#### status(type, label?)

```typescript
status("success");              // ✓
status("error", "Failed");      // ✗ Failed
```

**Status Types:**
- `success`, `error`, `warning`, `info`
- `running`, `stopped`, `unknown`
- `checked`, `unchecked`, `partial`

### Key-Value Pairs

#### keyValue(key, value, keyWidth?, separator?)

Align key-value pairs.

```typescript
keyValue("Name", "John", 15);          // "Name           : John"
keyValue("Version", "1.0.0", 15, "="); // "Version        = 1.0.0"
```

### Dividers

#### divider(width, char?)

Create horizontal lines.

```typescript
divider(50, "-");    // --------------------------------------------------
divider(50, "=");    // ==================================================
divider(50, "·");    // ··················································
```

## Default Symbols

```typescript
{
  success: "✓",
  error: "✗",
  warning: "⚠",
  info: "ℹ",
  running: "✱",
  stopped: " ",
  unknown: "?",
  checked: "✓",
  unchecked: " ",
  partial: "◐",
}
```

## Usage Patterns

### Image Availability Table (Real-World Example)

```typescript
const formatter = new CLIFormatter();

console.log("ℹ️  Images: [R]unning [L]ocal [S]erver");

const headers = ["", "R", "L", "S"];
const rows = images.map((image) => [
  image.name,
  formatter.checkbox(image.running),
  formatter.checkbox(image.local),
  formatter.checkbox(image.remote),
]);

const table = formatter.table(headers, rows, {
  columns: [
    {
      width: 50,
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

### Health Check Report

```typescript
console.log(formatBanner("Code Health Assessment", { width: 60, char: "=" }));

console.log("\n" + status("success", "Dependencies: All up to date"));
console.log(status("warning", "Coverage: 78% (below target)"));
console.log(status("error", "Lint: 3 errors found"));

console.log("\n" + divider(60, "-"));

const recommendations = [
  "Update outdated packages",
  "Add tests for uncovered modules",
  "Fix linting errors in src/core",
];

console.log("\nRecommendations:");
formatList(recommendations, { bullet: "→", indent: 2 })
  .forEach((line) => console.log(line));
```

## Best Practices

1. **Use Overflow Handling** - Always specify overflow strategy for columns with variable-length content
2. **Consistent Width** - Use consistent widths across related tables for visual alignment
3. **Custom Symbols** - Create domain-specific formatters with custom symbols for your application
4. **Reuse Instances** - Create formatter instances for different contexts (test output, logs, reports)
5. **Borderless for Simple Data** - Use `borderStyle: "none"` for clean, minimal output

## Examples

See `src/utils/formatting/cli-formatter-examples.ts` for comprehensive usage examples.

## Testing

The formatter includes comprehensive tests covering all features:

```bash
pnpm test src/utils/formatting/cli-formatter.spec.ts
```

Coverage: **96.94%** (statements)
