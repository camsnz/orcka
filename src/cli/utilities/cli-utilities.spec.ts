/**
 * Tests for CLI utilities
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  orckaBanner,
  showVersion,
  showMainUsage,
  showValidateUsage,
  BUILD_INFO_CONFIG,
} from "./cli-utilities.js";

describe("cli-utilities", () => {
  let consoleSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  describe("orckaBanner", () => {
    it("should return the orcka banner string", () => {
      const banner = orckaBanner();
      expect(banner).toContain("Orca: orchestrate docker/compose/bake");
      expect(banner).toContain(
        "--------------------------------------------------------------------------",
      );
    });

    it("should return a consistent banner format", () => {
      const banner = orckaBanner();
      const lines = banner.split("\n");
      expect(lines).toHaveLength(4); // Empty line, dashes, title, dashes
      expect(lines[1]).toBe(
        "--------------------------------------------------------------------------",
      );
      expect(lines[3]).toBe(
        "--------------------------------------------------------------------------",
      );
    });
  });

  describe("showVersion", () => {
    it("should display version information", () => {
      showVersion();

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining("Orca: orchestrate"),
      );
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining("orcka version"),
      );
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining("Built:"),
      );
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining("Branch:"),
      );
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining("Source:"),
      );
    });

    it("should include build info placeholders", () => {
      showVersion();

      const calls = consoleSpy.mock.calls.flat();
      const versionCall = calls.find((call) => call.includes("orcka version"));
      const builtCall = calls.find((call) => call.includes("Built:"));
      const branchCall = calls.find((call) => call.includes("Branch:"));
      const sourceCall = calls.find((call) => call.includes("Source:"));

      expect(versionCall).toContain("${GIT_SHA}");
      expect(builtCall).toContain("${BUILD_DATE}");
      expect(branchCall).toContain("${GIT_BRANCH}");
      expect(sourceCall).toContain("github.com/camsnz/orcka");
    });
  });

  describe("showMainUsage", () => {
    it("should display main usage information", () => {
      showMainUsage();

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining("Orca: orchestrate"),
      );
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining("Usage: orcka [command] [options]"),
      );
    });

    it("should include all main commands", () => {
      showMainUsage();

      const calls = consoleSpy.mock.calls.flat();
      const usageText = calls.join(" ");

      expect(usageText).toContain("calculate");
      expect(usageText).toContain("validate");
      expect(usageText).toContain("modify");
      expect(usageText).toContain("build");
    });

    it("should include global options", () => {
      showMainUsage();

      const calls = consoleSpy.mock.calls.flat();
      const usageText = calls.join(" ");

      expect(usageText).toContain("--help, -h");
      expect(usageText).toContain("--version, -v");
    });

    it("should include examples", () => {
      showMainUsage();

      const calls = consoleSpy.mock.calls.flat();
      const usageText = calls.join(" ");

      expect(usageText).toContain("Examples:");
      expect(usageText).toContain("orcka calculate");
      expect(usageText).toContain("orcka validate");
      expect(usageText).toContain("orcka build");
    });

    it("should include help instruction", () => {
      showMainUsage();

      const calls = consoleSpy.mock.calls.flat();
      const usageText = calls.join(" ");

      expect(usageText).toContain("For command-specific help");
      expect(usageText).toContain("orcka [command] --help");
    });
  });

  describe("showValidateUsage", () => {
    it("should display validate command usage", () => {
      showValidateUsage();

      const calls = consoleSpy.mock.calls.flat();
      const usageText = calls.join(" ");

      expect(usageText).toContain("Usage: orcka validate [options]");
      expect(usageText).toContain(
        "Validate docker-sha.yml configuration files",
      );
    });

    it("should include validate-specific options", () => {
      showValidateUsage();

      const calls = consoleSpy.mock.calls.flat();
      const usageText = calls.join(" ");

      expect(usageText).toContain("--file <path>");
      expect(usageText).toContain("--verbose");
      expect(usageText).toContain("--help");
    });

    it("should include validate examples", () => {
      showValidateUsage();

      const calls = consoleSpy.mock.calls.flat();
      const usageText = calls.join(" ");

      expect(usageText).toContain("Examples:");
      expect(usageText).toContain("orcka validate");
      expect(usageText).toContain("--file orcka.yml");
      expect(usageText).toContain("--verbose");
    });

    it("should explain auto-discovery", () => {
      showValidateUsage();

      const calls = consoleSpy.mock.calls.flat();
      const usageText = calls.join(" ");

      expect(usageText).toContain("auto-discovered");
    });
  });

  describe("BUILD_INFO_CONFIG", () => {
    it("should export build info configuration", () => {
      expect(BUILD_INFO_CONFIG).toBeDefined();
      expect(BUILD_INFO_CONFIG).toHaveProperty("buildDate");
      expect(BUILD_INFO_CONFIG).toHaveProperty("gitSha");
      expect(BUILD_INFO_CONFIG).toHaveProperty("gitBranch");
      expect(BUILD_INFO_CONFIG).toHaveProperty("repoUrl");
    });

    it("should contain placeholder values for build replacement", () => {
      expect(BUILD_INFO_CONFIG.buildDate).toBe("${BUILD_DATE}");
      expect(BUILD_INFO_CONFIG.gitSha).toBe("${GIT_SHA}");
      expect(BUILD_INFO_CONFIG.gitBranch).toBe("${GIT_BRANCH}");
    });

    it("should contain correct repository URL", () => {
      expect(BUILD_INFO_CONFIG.repoUrl).toContain(
        "github.com/camsnz/orcka",
      );
      expect(BUILD_INFO_CONFIG.repoUrl).toBe("https://github.com/camsnz/orcka");
    });
  });

  describe("integration scenarios", () => {
    it("should work with console output capture", () => {
      const originalLog = console.log;
      const outputs: string[] = [];
      console.log = (message: string) => {
        outputs.push(message);
      };

      try {
        showVersion();
        expect(outputs).toHaveLength(5); // Banner + 4 info lines
        expect(outputs[0]).toContain("Orca: orchestrate");
        expect(outputs[1]).toContain("orcka version");
      } finally {
        console.log = originalLog;
      }
    });

    it("should handle banner consistency across functions", () => {
      const banner = orckaBanner();

      showVersion();
      showMainUsage();

      // Both should use the same banner
      const versionCalls = consoleSpy.mock.calls.filter((call) =>
        call[0].includes("Orca: orchestrate"),
      );
      expect(versionCalls).toHaveLength(2);

      // All should match the standalone banner
      versionCalls.forEach((call) => {
        expect(call[0]).toBe(banner);
      });
    });
  });
});
