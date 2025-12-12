import { describe, expect, it, vi } from "vitest";

const mockedScanner = vi.hoisted(() => ({
  scanProjectStatus: vi.fn(),
}));

vi.mock("@/status/status-scanner.js", () => mockedScanner);

describe("handleStatusCommand", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mockedScanner.scanProjectStatus.mockReset();
  });

  it("scans the current directory and prints discovered files", async () => {
    mockedScanner.scanProjectStatus.mockResolvedValue({
      rootDir: "/workspace",
      orckaConfigs: [
        { path: "/workspace/orcka.yml", relativePath: "orcka.yml", services: ["api", "web"], errors: [] },
      ],
      composeFiles: [
        {
          path: "/workspace/docker-compose.yml",
          relativePath: "docker-compose.yml",
          services: ["api", "web"],
          errors: [],
        },
      ],
      bakeFiles: [
        { path: "/workspace/docker-bake.hcl", relativePath: "docker-bake.hcl", services: ["api", "web"], errors: [] },
      ],
    });

    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const module = await import("./status-command.js");
    await expect(module.handleStatusCommand([])).resolves.toBeUndefined();

    expect(mockedScanner.scanProjectStatus).toHaveBeenCalledWith(process.cwd());

    const output = logSpy.mock.calls.map((call) => call.join(" ")).join("\n");
    expect(output).toContain("Orcka Configurations");
    expect(output).toContain("orcka.yml");
    expect(output).toContain("• api");
    expect(output).toContain("Compose Files");
    expect(output).toContain("Bake Files");

    expect(consoleErrorSpy).not.toHaveBeenCalled();

    logSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  it("shows help when requested", async () => {
    const handleHelp = vi.fn();

    vi.doMock("@/cli/handlers/command-handlers.js", async () => {
      const actual = await vi.importActual<typeof import("@/cli/handlers/command-handlers.js")>(
        "@/cli/handlers/command-handlers.js",
      );
      return {
        ...actual,
        STATUS_HELP_TEXT: "Status help",
        handleCommandHelp: handleHelp,
        parseCommandArguments: () => ({ help: true }),
      };
    });

    const module = await import("./status-command.js");
    await expect(module.handleStatusCommand(["--help"])).resolves.toBeUndefined();
    expect(handleHelp).toHaveBeenCalledWith("Status help");
    expect(mockedScanner.scanProjectStatus).not.toHaveBeenCalled();
  });
});
