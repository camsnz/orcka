import { describe, expect, it, vi } from "vitest";

const execSync = vi.fn();

vi.mock("node:child_process", () => ({
  execSync,
}));

describe("docker-compose-runner", () => {
  it("invokes docker compose up with override file", async () => {
    const module = await import("./docker-compose-runner.js");

    module.runComposeUp({
      configFile: "/path/to/docker-sha.yml",
      overrideFile: "/path/to/docker-compose.orcka.override.yml",
      quiet: false,
    });

    expect(execSync).toHaveBeenCalledWith(
      "docker compose --file /path/to/docker-sha.yml --file /path/to/docker-compose.orcka.override.yml up",
      {
        stdio: "inherit",
        env: process.env,
      },
    );
  });

  it("uses silent stdio when quiet is true", async () => {
    execSync.mockClear();
    const module = await import("./docker-compose-runner.js");

    module.runComposeUp({
      configFile: "config.yml",
      overrideFile: "override.yml",
      quiet: true,
    });

    expect(execSync).toHaveBeenCalledWith(
      "docker compose --file config.yml --file override.yml up",
      {
        stdio: "pipe",
        env: process.env,
      },
    );
  });
});
