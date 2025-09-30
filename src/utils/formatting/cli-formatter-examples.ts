/**
 * CLI Formatter Examples
 * 
 * Demonstrates usage patterns for the CLIFormatter utility
 */

import {
  CLIFormatter,
  formatTable,
  formatBanner,
  formatList,
  checkbox,
  status,
  keyValue,
  progress,
  tree,
  divider,
} from "./cli-formatter.js";

/**
 * Example 1: Basic Table
 */
export function exampleBasicTable(): void {
  console.log("\n=== Basic Table ===\n");

  const headers = ["Service", "Status", "Port"];
  const rows = [
    ["audit-engine", "Running", "8080"],
    ["invoice-api", "Stopped", "8000"],
    ["ledger-portal", "Running", "4173"],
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
}

/**
 * Example 2: Table with Overflow Handling
 */
export function exampleOverflowTable(): void {
  console.log("\n=== Table with Overflow ===\n");

  const headers = ["Image", "SHA", "Status"];
  const rows = [
    [
      "registry.io/myorg/audit-engine",
      "8e117c7a48692bde97555ec24fbd2901217a9b38",
      "[✓]",
    ],
    [
      "registry.io/myorg/invoice-api",
      "20250930_5104e08d93fd5592f52f132aabacdd2",
      "[✗]",
    ],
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
      { width: 8, align: "center" },
    ],
    borderStyle: "header-only",
  });

  table.forEach((line) => console.log(line));
}

/**
 * Example 3: Status Indicators
 */
export function exampleStatuses(): void {
  console.log("\n=== Status Indicators ===\n");

  console.log(status("success", "All tests passed"));
  console.log(status("error", "Build failed"));
  console.log(status("warning", "3 warnings detected"));
  console.log(status("info", "Configuration loaded"));
  console.log(status("running", "Container active"));
  console.log(status("stopped", "Service stopped"));
  console.log(status("unknown", "Status unavailable"));
}

/**
 * Example 4: Checkboxes
 */
export function exampleCheckboxes(): void {
  console.log("\n=== Checkboxes ===\n");

  console.log(checkbox(true) + " TypeScript compilation");
  console.log(checkbox(true) + " Unit tests");
  console.log(checkbox(false) + " Contract tests");
  console.log(checkbox(true, true) + " Code coverage (partial)");
}

/**
 * Example 5: Lists
 */
export function exampleLists(): void {
  console.log("\n=== Bulleted List ===\n");

  const bulletedItems = ["First item", "Second item", "Third item"];
  formatList(bulletedItems, {
    bullet: "→",
    indent: 2,
  }).forEach((line) => console.log(line));

  console.log("\n=== Numbered List ===\n");

  const numberedItems = ["Install dependencies", "Run tests", "Build project"];
  formatList(numberedItems, {
    numbered: true,
    startIndex: 1,
  }).forEach((line) => console.log(line));
}

/**
 * Example 6: Banners
 */
export function exampleBanners(): void {
  console.log("\n=== Banner ===\n");

  formatBanner("Code Health Assessment", {
    width: 60,
    padding: 1,
    char: "=",
    align: "center",
  }).forEach((line) => console.log(line));

  console.log();

  formatBanner("Build Successful", {
    width: 40,
    padding: 0,
    char: "*",
    align: "center",
  }).forEach((line) => console.log(line));
}

/**
 * Example 7: Key-Value Pairs
 */
export function exampleKeyValue(): void {
  console.log("\n=== Configuration ===\n");

  console.log(keyValue("Version", "1.0.0", 20));
  console.log(keyValue("Build Time", "2025-09-30T10:00:00Z", 20));
  console.log(keyValue("Git SHA", "5b5bd1ad", 20));
  console.log(keyValue("Environment", "production", 20));
}

/**
 * Example 8: Progress Bars
 */
export function exampleProgress(): void {
  console.log("\n=== Progress ===\n");

  console.log("Tests:  " + progress(15, 20, 20));
  console.log("Build:  " + progress(100, 100, 20));
  console.log("Deploy: " + progress(0, 10, 20));
  console.log("Custom: " + progress(7, 10, 20, "#", "-"));
}

/**
 * Example 9: Tree Structure
 */
export function exampleTree(): void {
  console.log("\n=== Dependency Tree ===\n");

  console.log(tree("project", 0));
  console.log(tree("src", 1, false, []));
  console.log(tree("cli", 2, false, [false]));
  console.log(tree("commands", 3, false, [false, false]));
  console.log(tree("build.ts", 4, false, [false, false, false]));
  console.log(tree("up.ts", 4, true, [false, false, false]));
  console.log(tree("utils", 2, true, [false]));
  console.log(tree("formatter.ts", 3, true, [false, true]));
}

/**
 * Example 10: Custom Formatter with Custom Symbols
 */
export function exampleCustomFormatter(): void {
  console.log("\n=== Custom Symbols ===\n");

  const customFormatter = new CLIFormatter({
    success: "PASS",
    error: "FAIL",
    warning: "WARN",
    info: "INFO",
    running: "▶",
    stopped: "■",
    checked: "X",
    unchecked: "_",
  });

  console.log(customFormatter.status("success", "Tests passed"));
  console.log(customFormatter.status("error", "Build failed"));
  console.log(customFormatter.status("running", "Service active"));
  console.log(customFormatter.checkbox(true) + " Enabled");
  console.log(customFormatter.checkbox(false) + " Disabled");
}

/**
 * Example 11: Complex Table (Image Availability)
 */
export function exampleImageAvailabilityTable(): void {
  console.log("\n=== Image Availability ===\n");

  const formatter = new CLIFormatter({
    running: "✱",
    checked: "✓",
    unchecked: "✗",
    unknown: "?",
  });

  console.log("ℹ️  Images: [R]unning [L]ocal [S]erver");

  const headers = ["", "R", "L", "S"];
  const rows = [
    [
      "audit-engine:8e117c7a48...",
      formatter.checkbox(false),
      formatter.checkbox(true),
      formatter.checkbox(false),
    ],
    [
      "invoice-api:20250930_51...",
      formatter.checkbox(false),
      formatter.checkbox(true),
      formatter.checkbox(false),
    ],
    [
      "ledger-portal:4f23b5787...",
      formatter.checkbox(true),
      formatter.checkbox(true),
      formatter.checkbox(false),
    ],
  ];

  const table = formatter.table(headers, rows, {
    columns: [
      {
        width: 40,
        align: "left",
        overflow: { strategy: "middle", ellipsis: "..." },
      },
      { width: 3, align: "center" },
      { width: 3, align: "center" },
      { width: 3, align: "center" },
    ],
    borderStyle: "header-only",
    padding: 1,
  });

  table.forEach((line) => console.log(line));
}

/**
 * Example 12: Dividers
 */
export function exampleDividers(): void {
  console.log("\n=== Dividers ===\n");

  console.log(divider(50, "-"));
  console.log("Section 1");
  console.log(divider(50, "="));
  console.log("Section 2");
  console.log(divider(50, "─"));
  console.log("Section 3");
  console.log(divider(50, "·"));
}

/**
 * Run all examples
 */
export function runAllExamples(): void {
  exampleBasicTable();
  exampleOverflowTable();
  exampleStatuses();
  exampleCheckboxes();
  exampleLists();
  exampleBanners();
  exampleKeyValue();
  exampleProgress();
  exampleTree();
  exampleCustomFormatter();
  exampleImageAvailabilityTable();
  exampleDividers();
}

// Run examples if executed directly
if (require.main === module) {
  runAllExamples();
}
