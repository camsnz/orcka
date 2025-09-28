import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { execSync } from "node:child_process";
import { DockerBakeExecutor } from "./docker-bake-executor.js";

// Mock node modules
vi.mock("node:child_process", () => ({
  execSync: vi.fn(),
}));

const mockExecSync = vi.mocked(execSync);

// Mock logger
const mockLogger = {
  verbose: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  logServiceSummary: vi.fn(),
  logServiceProcessing: vi.fn(),
  updateOptions: vi.fn(),
} as any;

describe("docker-bake-executor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("DockerBakeExecutor", () => {
    let executor: DockerBakeExecutor;

    beforeEach(() => {
      executor = new DockerBakeExecutor(mockLogger);
    });

    describe("constructor", () => {
      it("should create an instance with logger", () => {
        expect(executor).toBeInstanceOf(DockerBakeExecutor);
      });
    });

    describe("checkBakeAvailability", () => {
      it("should return available when docker buildx bake works", async () => {
        mockExecSync.mockReturnValue(Buffer.from("Docker buildx bake help"));

        const result = await DockerBakeExecutor.checkBakeAvailability();

        expect(result.available).toBe(true);
        expect(result.error).toBeUndefined();
        expect(mockExecSync).toHaveBeenCalledWith(
          "docker buildx bake --help",
          expect.objectContaining({
            stdio: "pipe",
            timeout: 5000
          })
        );
      });

      it("should return unavailable when docker buildx bake fails", async () => {
        mockExecSync.mockImplementation(() => {
          throw new Error("Command not found");
        });

        const result = await DockerBakeExecutor.checkBakeAvailability();

        expect(result.available).toBe(false);
        expect(result.error).toContain("docker buildx bake not available");
        expect(result.error).toContain("Command not found");
      });

      it("should handle non-Error exceptions", async () => {
        mockExecSync.mockImplementation(() => {
          throw "String error";
        });

        const result = await DockerBakeExecutor.checkBakeAvailability();

        expect(result.available).toBe(false);
        expect(result.error).toContain("String error");
      });
    });

    describe("executeBake error handling", () => {
      it("should handle config file not found", async () => {
        const result = await executor.executeBake({
          configFile: "nonexistent.yaml"
        });

        expect(result.success).toBe(false);
        expect(result.exitCode).toBe(1);
        expect(result.error).toContain("Configuration file not found");
      });

      it("should handle HCL config files", async () => {
        const result = await executor.executeBake({
          configFile: "orcka.hcl"
        });

        expect(result.success).toBe(false);
        expect(result.exitCode).toBe(1);
        // The function checks for file existence first, so we expect file not found
        expect(result.error).toContain("Configuration file not found");
      });

      it("should handle general execution errors", async () => {
        const result = await executor.executeBake({
          configFile: "invalid-path"
        });

        expect(result.success).toBe(false);
        expect(result.exitCode).toBe(1);
        expect(result.error).toContain("Failed to execute bake");
      });
    });
  });

  describe("integration tests", () => {
    it("should validate basic class functionality", () => {
      const executor = new DockerBakeExecutor(mockLogger);
      expect(executor).toBeInstanceOf(DockerBakeExecutor);
    });

    it("should handle static method calls", async () => {
      mockExecSync.mockReturnValue(Buffer.from("help text"));
      
      const result = await DockerBakeExecutor.checkBakeAvailability();
      
      expect(result.available).toBe(true);
      expect(mockExecSync).toHaveBeenCalled();
    });
  });
});
