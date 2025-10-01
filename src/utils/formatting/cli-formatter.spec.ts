import { describe, expect, it } from "vitest";
import {
  CLIFormatter,
  DEFAULT_SYMBOLS,
  truncate,
  pad,
  checkbox,
  status,
  formatTable,
  formatBanner,
  formatList,
  keyValue,
  progress,
  tree,
} from "./cli-formatter.js";

describe("CLIFormatter", () => {
  describe("truncate", () => {
    it("returns text unchanged if within max width", () => {
      expect(truncate("hello", 10)).toBe("hello");
    });

    it("truncates at end by default", () => {
      expect(truncate("hello world", 8)).toBe("hello...");
    });

    it("truncates at start", () => {
      expect(
        truncate("hello world", 8, { strategy: "start", ellipsis: "..." }),
      ).toBe("...world");
    });

    it("truncates in middle", () => {
      expect(
        truncate("hello beautiful world", 15, {
          strategy: "middle",
          ellipsis: "...",
        }),
      ).toBe("hello ... world");
    });

    it("uses custom ellipsis", () => {
      expect(
        truncate("hello world", 8, { strategy: "end", ellipsis: "…" }),
      ).toBe("hello w…");
    });

    it("handles ellipsis longer than available space", () => {
      expect(truncate("hello", 3, { strategy: "end", ellipsis: "..." })).toBe(
        "...",
      );
    });
  });

  describe("pad", () => {
    it("pads left by default", () => {
      expect(pad("test", 10)).toBe("test      ");
    });

    it("pads right", () => {
      expect(pad("test", 10, "right")).toBe("      test");
    });

    it("pads center", () => {
      expect(pad("test", 10, "center")).toBe("   test   ");
    });

    it("handles odd padding for center alignment", () => {
      expect(pad("test", 9, "center")).toBe("  test   ");
    });

    it("returns text unchanged if already at width", () => {
      expect(pad("test", 4)).toBe("test");
    });
  });

  describe("checkbox", () => {
    it("shows checked checkbox", () => {
      expect(checkbox(true)).toBe(`[${DEFAULT_SYMBOLS.checked}]`);
    });

    it("shows unchecked checkbox", () => {
      expect(checkbox(false)).toBe(`[${DEFAULT_SYMBOLS.unchecked}]`);
    });

    it("shows partial checkbox", () => {
      expect(checkbox(true, true)).toBe(`[${DEFAULT_SYMBOLS.partial}]`);
    });
  });

  describe("status", () => {
    it("returns status symbol", () => {
      expect(status("success")).toBe(DEFAULT_SYMBOLS.success);
    });

    it("returns status with label", () => {
      expect(status("success", "All tests passed")).toBe(
        `${DEFAULT_SYMBOLS.success} All tests passed`,
      );
    });
  });

  describe("formatTable", () => {
    it("creates a basic table", () => {
      const headers = ["Name", "Status"];
      const rows = [
        ["Service A", "Running"],
        ["Service B", "Stopped"],
      ];

      const table = formatTable(headers, rows, {
        columns: [
          { width: 10, align: "left" },
          { width: 10, align: "left" },
        ],
      });

      expect(table.length).toBeGreaterThan(0);
      expect(table[1]).toContain("Name");
      expect(table[1]).toContain("Status");
    });

    it("handles column alignment", () => {
      const headers = ["Left", "Center", "Right"];
      const rows = [["A", "B", "C"]];

      const table = formatTable(headers, rows, {
        columns: [
          { width: 10, align: "left" },
          { width: 10, align: "center" },
          { width: 10, align: "right" },
        ],
      });

      expect(table.length).toBeGreaterThan(0);
    });

    it("supports borderless tables", () => {
      const headers = ["Name"];
      const rows = [["Value"]];

      const table = formatTable(headers, rows, {
        borderStyle: "none",
        columns: [{ width: 10, align: "left" }],
      });

      expect(table[0]).not.toContain("|");
    });
  });

  describe("formatBanner", () => {
    it("creates a banner with default settings", () => {
      const banner = formatBanner("Hello World");

      expect(banner.length).toBeGreaterThan(2);
      expect(banner[0]).toMatch(/^-+$/);
      expect(banner[banner.length - 1]).toMatch(/^-+$/);
    });

    it("centers text in banner", () => {
      const banner = formatBanner("Test", {
        width: 20,
        padding: 0,
      });

      expect(banner.length).toBe(3);
      expect(banner[1]).toContain("Test");
    });

    it("uses custom characters", () => {
      const banner = formatBanner("Test", {
        width: 20,
        char: "*",
        padding: 0,
      });

      expect(banner[0]).toMatch(/^\*+$/);
    });
  });

  describe("formatList", () => {
    it("creates a bulleted list", () => {
      const items = ["Item 1", "Item 2", "Item 3"];
      const list = formatList(items);

      expect(list.length).toBe(3);
      expect(list[0]).toContain("•");
      expect(list[0]).toContain("Item 1");
    });

    it("creates a numbered list", () => {
      const items = ["First", "Second", "Third"];
      const list = formatList(items, { numbered: true });

      expect(list[0]).toContain("1.");
      expect(list[1]).toContain("2.");
      expect(list[2]).toContain("3.");
    });

    it("supports custom start index", () => {
      const items = ["Item"];
      const list = formatList(items, { numbered: true, startIndex: 5 });

      expect(list[0]).toContain("5.");
    });

    it("supports custom bullet", () => {
      const items = ["Item"];
      const list = formatList(items, { bullet: "→" });

      expect(list[0]).toContain("→");
    });
  });

  describe("keyValue", () => {
    it("formats key-value pairs", () => {
      const result = keyValue("Name", "John Doe");

      expect(result).toContain("Name");
      expect(result).toContain("John Doe");
      expect(result).toContain(":");
    });

    it("aligns keys to specified width", () => {
      const result1 = keyValue("Name", "Value", 10);
      const result2 = keyValue("LongKeyName", "Value", 10);

      expect(result1.indexOf(":")).toBe(10);
      expect(result2.indexOf(":")).toBe(11); // Overflow
    });

    it("supports custom separator", () => {
      const result = keyValue("Key", "Value", 10, "=");

      expect(result).toContain("=");
      expect(result).not.toContain(":");
    });
  });

  describe("progress", () => {
    it("shows progress bar", () => {
      const result = progress(50, 100, 10);

      expect(result).toContain("50%");
      expect(result.length).toBeGreaterThan(10);
    });

    it("handles 0%", () => {
      const result = progress(0, 100, 10);

      expect(result).toContain("0%");
    });

    it("handles 100%", () => {
      const result = progress(100, 100, 10);

      expect(result).toContain("100%");
    });

    it("uses custom characters", () => {
      const result = progress(50, 100, 10, "#", "-");

      expect(result).toContain("#");
      expect(result).toContain("-");
    });
  });

  describe("tree", () => {
    it("shows root level without prefix", () => {
      expect(tree("Root", 0)).toBe("Root");
    });

    it("shows first level with tree characters", () => {
      const result = tree("Child", 1, false);

      expect(result).toContain("├──");
      expect(result).toContain("Child");
    });

    it("shows last child with different character", () => {
      const result = tree("Last", 1, true);

      expect(result).toContain("└──");
    });

    it("handles nested levels", () => {
      const result = tree("Deep", 3, false, [false, false]);

      expect(result).toContain("│");
      expect(result).toContain("Deep");
    });
  });

  describe("CLIFormatter instance", () => {
    it("allows custom symbols", () => {
      const formatter = new CLIFormatter({
        success: "OK",
        error: "ERR",
      });

      expect(formatter.getSymbol("success")).toBe("OK");
      expect(formatter.getSymbol("error")).toBe("ERR");
      expect(formatter.getSymbol("warning")).toBe(DEFAULT_SYMBOLS.warning);
    });

    it("allows updating symbols", () => {
      const formatter = new CLIFormatter();

      formatter.setSymbols({ success: "PASS" });

      expect(formatter.getSymbol("success")).toBe("PASS");
    });

    it("throws error for mismatched cell count", () => {
      const formatter = new CLIFormatter();

      expect(() => {
        formatter.formatRow(
          ["A", "B"],
          [
            { width: 10, align: "left" },
            { width: 10, align: "left" },
            { width: 10, align: "left" },
          ],
        );
      }).toThrow();
    });
  });
});
