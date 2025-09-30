import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class ExitError extends Error {
  readonly code: number;

  constructor(code: number) {
    super(`process.exit(${code})`);
    this.name = "ExitError";
    this.code = code;
  }
}

const originalArgv = [...process.argv];

let exitSpy: ReturnType<typeof vi.spyOn>;
let consoleLogSpy: ReturnType<typeof vi.spyOn>;
let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  exitSpy = vi
    .spyOn(process, "exit")
    .mockImplementation(((code?: number) => {
      throw new ExitError(typeof code === "number" ? code : 0);
    }) as never);

  consoleLogSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  process.argv = [...originalArgv];
  vi.restoreAllMocks();
  vi.resetModules();
});

async function loadCli() {
  vi.resetModules();

  const showMainUsage = vi.fn();
  const showVersion = vi.fn();
  vi.doMock("@/cli/utilities/cli-utilities.js", () => ({
    showMainUsage,
    showVersion,
  }));

  const parseArgumentsMock = vi.fn();
  const parseAndValidateCommonOptions = vi
    .fn()
    .mockReturnValue({ verbose: false, quiet: false });
  const handleCommandHelp = vi.fn();

  const STAT_HELP_TEXT = "help:stat";
  const WRITE_HELP_TEXT = "help:write";
  const MODIFY_HELP_TEXT = "help:modify";
  const BUILD_HELP_TEXT = "help:build";
  const UP_HELP_TEXT = "help:up";

  vi.doMock("@/cli/handlers/command-handlers.js", () => ({
    STAT_HELP_TEXT,
    WRITE_HELP_TEXT,
    MODIFY_HELP_TEXT,
    BUILD_HELP_TEXT,
    UP_HELP_TEXT,
    handleCommandHelp,
    parseCommandArguments: parseArgumentsMock,
    parseAndValidateCommonOptions,
  }));

  const calculateDockerSha = vi.fn();
  vi.doMock("@/core/calculation/docker-sha-calculator.js", () => ({
    calculateDockerSha,
  }));

  const configDiscoveryInstance = {
    findConfigFile: vi.fn().mockReturnValue({
      found: true,
      filePath: "./discovered.yml",
      fileName: "discovered.yml",
    }),
    getNotFoundMessage: vi.fn().mockReturnValue("Configuration not found"),
  };
  const ConfigDiscovery = vi.fn(() => configDiscoveryInstance);
  vi.doMock("@/core/config/config-discovery.js", () => ({
    ConfigDiscovery,
  }));

  const modifyDockerCompose = vi.fn();
  vi.doMock("@/docker/compose/docker-compose-modifier.js", () => ({
    modifyDockerCompose,
  }));

  const validateDockerEnvironment = vi
    .fn()
    .mockResolvedValue({ valid: true, warnings: [] });
  vi.doMock("@/docker/environment/docker-env-validator.js", () => ({
    validateDockerEnvironment,
  }));

  const executeBake = vi.fn().mockResolvedValue({ success: true });
  const checkBakeAvailability = vi
    .fn()
    .mockResolvedValue({ available: true });
  vi.doMock("@/docker/bake/docker-bake-executor.js", () => ({
    executeBake,
    DockerBakeExecutor: { checkBakeAvailability },
  }));

  const generateComposeOverridesYaml = vi
    .fn()
    .mockReturnValue("services:\n  web:\n    pull_policy: never\n");
  vi.doMock("@/generators/compose/compose-overrides-generator.js", () => ({
    generateComposeOverridesYaml,
  }));

  const writeFileSync = vi.fn();
  const existsSync = vi.fn().mockImplementation((filePath: string) =>
    filePath.endsWith("docker-compose.yml") ||
    filePath.endsWith("docker-compose.orcka.override.yml"),
  );
  const mkdirSync = vi.fn();

  vi.doMock("node:fs", () => ({
    writeFileSync,
    existsSync,
    mkdirSync,
  }));

  const gatherRegistryInfo = vi
    .fn()
    .mockReturnValue([{ name: "registry.example.com", authenticated: true }]);
  vi.doMock("@/docker/registry/registry-checker.js", () => ({
    gatherRegistryInfo,
  }));

  const checkImageAvailability = vi
    .fn()
    .mockReturnValue([{ image: "web:web-tag", local: true, remote: true }]);
  vi.doMock("@/docker/images/image-checker.js", () => ({
    checkImageAvailability,
  }));

  const runComposeUp = vi.fn();
  vi.doMock("@/docker/compose/docker-compose-runner.js", () => ({
    runComposeUp,
  }));

  const createStatResult = (overrides: Record<string, unknown> = {}) => ({
    success: true,
    outputFile: "/project/.orcka/docker-sha.hcl",
    projectContext: "/project",
    project: {
      name: "demo",
      context: ".",
      bake: ["docker-bake.hcl"],
      compose: ["docker-compose.yml"],
      write: "docker-sha.hcl",
      buildtime: {},
      runtime: {},
    },
    servicesCalculated: 1,
    generatedServices: [
      {
        name: "web",
        varName: "WEB_TAG_VER",
        imageTag: "tag",
        imageReference: "web:tag",
      },
    ],
    resolvedTags: { web: "web:tag" },
    composeFiles: ["docker-compose.yml"],
    bakeTargets: {
      web: { dockerfile: "web/Dockerfile", tags: ["web:tag"] },
    },
    ...overrides,
  });

  const module = await import("@/orcka.ts");

  return {
    main: module.main,
    mocks: {
      showMainUsage,
      showVersion,
      parseArgumentsMock,
      parseAndValidateCommonOptions,
      handleCommandHelp,
      calculateDockerSha,
      createStatResult,
      ConfigDiscovery,
      configDiscoveryInstance,
      modifyDockerCompose,
      validateDockerEnvironment,
      executeBake,
      checkBakeAvailability,
      generateComposeOverridesYaml,
      writeFileSync,
      existsSync,
      mkdirSync,
      gatherRegistryInfo,
      checkImageAvailability,
      runComposeUp,
    },
  } as const;
}

describe("orcka CLI main", () => {
  it("shows usage when no command is provided", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka"];

    await expect(main()).rejects.toMatchObject({ code: 0 });
    expect(exitSpy).toHaveBeenCalledWith(0);
    expect(mocks.showMainUsage).toHaveBeenCalledTimes(1);
    expect(mocks.parseArgumentsMock).not.toHaveBeenCalled();
    expect(mocks.calculateDockerSha).not.toHaveBeenCalled();
  });

  it("shows version information for global version flags", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "--version"];

    await expect(main()).rejects.toMatchObject({ code: 0 });
    expect(exitSpy).toHaveBeenCalledWith(0);
    expect(mocks.showVersion).toHaveBeenCalledTimes(1);
  });

  it("exits with error when command is unknown", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "unknown"];

    await expect(main()).rejects.toBeInstanceOf(ExitError);
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(mocks.showMainUsage).toHaveBeenCalledTimes(1);
  });

  it("runs stat command successfully when configuration file is provided", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "stat", "--file", "docker-sha.yml"];

    mocks.parseArgumentsMock.mockReturnValue({
      file: "docker-sha.yml",
      help: false,
      dotfile: undefined,
      ascii: false,
    });

    mocks.calculateDockerSha.mockResolvedValue(
      mocks.createStatResult({
        servicesCalculated: 2,
        generatedServices: [],
      }),
    );

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.parseArgumentsMock).toHaveBeenCalledWith(
      ["--file", "docker-sha.yml"],
      expect.objectContaining({ name: "stat" }),
    );
    expect(mocks.calculateDockerSha).toHaveBeenCalledWith({
      inputFile: "docker-sha.yml",
      dotFile: undefined,
      ascii: false,
      verbose: false,
      quiet: false,
      writeOutput: false,
    });
    expect(mocks.writeFileSync).not.toHaveBeenCalled();
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it("exits when stat command fails", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "stat", "--file", "docker-sha.yml"];

    mocks.parseArgumentsMock.mockReturnValue({
      file: "docker-sha.yml",
      help: false,
      dotfile: undefined,
      ascii: false,
    });

    mocks.calculateDockerSha.mockResolvedValue(
      mocks.createStatResult({
        success: false,
        errors: ["calculation failed"],
        servicesCalculated: 0,
        generatedServices: [],
      }),
    );

    await expect(main()).rejects.toBeInstanceOf(ExitError);
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(mocks.calculateDockerSha).toHaveBeenCalledWith({
      inputFile: "docker-sha.yml",
      dotFile: undefined,
      ascii: false,
      verbose: false,
      quiet: false,
      writeOutput: false,
    });
  });

  it("shows stat help when --help flag is provided", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "stat", "--help"];

    mocks.parseArgumentsMock.mockReturnValue({ help: true });

    await expect(main()).resolves.toBeUndefined();
    expect(mocks.handleCommandHelp).toHaveBeenCalledWith("help:stat");
    expect(mocks.calculateDockerSha).not.toHaveBeenCalled();
  });

  it("runs write command and writes outputs", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "write", "--pull-policy", "always"];

    mocks.parseArgumentsMock.mockReturnValue({
      help: false,
      file: undefined,
      output: undefined,
      "pull-policy": "always",
    });

    mocks.calculateDockerSha.mockResolvedValue({
      success: true,
      outputFile: "docker-sha.hcl",
      projectContext: "/project",
      servicesCalculated: 1,
      generatedServices: [
        {
          name: "web",
          varName: "WEB_TAG_VER",
          imageTag: "tag",
          imageReference: "web:tag",
        },
      ],
    });

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.parseArgumentsMock).toHaveBeenCalledWith(
      ["--pull-policy", "always"],
      expect.objectContaining({ name: "write" }),
    );
    expect(mocks.calculateDockerSha).toHaveBeenCalledWith(
      expect.objectContaining({
        inputFile: "./discovered.yml",
        verbose: false,
        quiet: false,
        writeOutput: true,
      }),
    );
    expect(mocks.generateComposeOverridesYaml).toHaveBeenCalledWith(
      ["web"],
      "always",
    );
    expect(mocks.writeFileSync).toHaveBeenCalledWith(
      expect.stringContaining("docker-compose.orcka.override.yml"),
      "services:\n  web:\n    pull_policy: never\n",
      "utf-8",
    );
  });

  it("uses provided output path for write command", async () => {
    const { main, mocks } = await loadCli();
    process.argv = [
      "node",
      "orcka",
      "write",
      "--file",
      "config.yml",
      "--output",
      "custom.yml",
    ];

    mocks.parseArgumentsMock.mockReturnValue({
      help: false,
      file: "config.yml",
      output: "custom.yml",
      "pull-policy": undefined,
    });

    mocks.calculateDockerSha.mockResolvedValue(
      mocks.createStatResult({
        servicesCalculated: 2,
        generatedServices: [
          {
            name: "api",
            varName: "API_TAG_VER",
            imageTag: "tag",
            imageReference: "api:tag",
          },
          {
            name: "worker",
            varName: "WORKER_TAG_VER",
            imageTag: "tag",
            imageReference: "worker:tag",
          },
        ],
      }),
    );

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.ConfigDiscovery).not.toHaveBeenCalled();
    expect(mocks.parseArgumentsMock).toHaveBeenCalledWith(
      ["--file", "config.yml", "--output", "custom.yml"],
      expect.objectContaining({ name: "write" }),
    );
    expect(mocks.calculateDockerSha).toHaveBeenCalledWith(
      expect.objectContaining({
        inputFile: "config.yml",
        verbose: false,
        quiet: false,
        writeOutput: true,
      }),
    );
    expect(mocks.generateComposeOverridesYaml).toHaveBeenCalledWith(
      ["api", "worker"],
      "never",
    );
    expect(mocks.writeFileSync).toHaveBeenCalledWith(
      "custom.yml",
      "services:\n  web:\n    pull_policy: never\n",
      "utf-8",
    );
  });

  it("runs workflow command end-to-end", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "workflow"];

    mocks.parseArgumentsMock.mockReturnValue({
      help: false,
      ancestry: false,
    });

    mocks.calculateDockerSha.mockResolvedValue(
      mocks.createStatResult({
        servicesCalculated: 1,
        generatedServices: [
          {
            name: "web",
            varName: "WEB_TAG_VER",
            imageTag: "tagver",
            imageReference: "web:tagver",
          },
        ],
      }),
    );

    mocks.executeBake.mockResolvedValue({ success: true });

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.parseArgumentsMock).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ name: "workflow" }),
    );
    expect(mocks.calculateDockerSha).toHaveBeenCalledWith({
      inputFile: "./discovered.yml",
      dotFile: undefined,
      ascii: false,
      verbose: false,
      quiet: false,
      writeOutput: true,
    });
    expect(mocks.gatherRegistryInfo).toHaveBeenCalledTimes(1);
    expect(mocks.checkImageAvailability).toHaveBeenCalledWith([
      "web:tagver",
    ]);
    expect(mocks.checkBakeAvailability).toHaveBeenCalledTimes(1);
    expect(mocks.executeBake).toHaveBeenCalledTimes(1);
    expect(mocks.generateComposeOverridesYaml).toHaveBeenCalledWith(
      ["web"],
      "never",
    );
    expect(mocks.writeFileSync).toHaveBeenCalledWith(
      expect.stringContaining(".orcka/docker-compose.orcka.override.yml"),
      expect.any(String),
      "utf-8",
    );
    expect(mocks.runComposeUp).toHaveBeenCalledWith({
      composeFiles: [
        expect.stringContaining("docker-compose.yml"),
        expect.stringContaining(".orcka/docker-compose.orcka.override.yml"),
      ],
      quiet: false,
      services: undefined,
      detached: false,
    });
  });

  it("fails workflow when no compose file is present", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "workflow"];

    mocks.parseArgumentsMock.mockReturnValue({ help: false, ancestry: false });
    mocks.existsSync.mockReturnValue(false);
    mocks.calculateDockerSha.mockResolvedValue(
      mocks.createStatResult({
        generatedServices: [],
        composeFiles: [],
      }),
    );

    await expect(main()).rejects.toBeInstanceOf(ExitError);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining("Could not find a docker compose file"),
    );
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(mocks.runComposeUp).not.toHaveBeenCalled();
  });

  it("enables ancestry output when requested in workflow", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "workflow", "--ancestry"];

    mocks.parseArgumentsMock.mockReturnValue({ help: false, ancestry: true });
    mocks.calculateDockerSha.mockResolvedValue(
      mocks.createStatResult({
        servicesCalculated: 1,
        generatedServices: [],
      }),
    );

    mocks.executeBake.mockResolvedValue({ success: true });

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.calculateDockerSha).toHaveBeenCalledWith(
      expect.objectContaining({ ascii: true, writeOutput: true }),
    );
  });

  it("skips bake and compose stages when configured", async () => {
    const { main, mocks } = await loadCli();
    process.argv = [
      "node",
      "orcka",
      "workflow",
      "--skip-bake",
      "--skip-up",
    ];

    mocks.parseArgumentsMock.mockReturnValue({
      help: false,
      ancestry: false,
      "skip-bake": true,
      "skip-up": true,
    });
    mocks.calculateDockerSha.mockResolvedValue({
      success: true,
      outputFile: "docker-sha.hcl",
      projectContext: "/project",
      servicesCalculated: 1,
      generatedServices: [],
    });

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.checkBakeAvailability).not.toHaveBeenCalled();
    expect(mocks.executeBake).not.toHaveBeenCalled();
    expect(mocks.runComposeUp).not.toHaveBeenCalled();
    expect(mocks.calculateDockerSha).toHaveBeenCalledWith(
      expect.objectContaining({ writeOutput: true }),
    );
  });

  it("shows write help when requested", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "write", "--help"];

    mocks.parseArgumentsMock.mockReturnValue({ help: true });

    await expect(main()).resolves.toBeUndefined();
    expect(mocks.handleCommandHelp).toHaveBeenCalledWith("help:write");
    expect(mocks.generateComposeOverridesYaml).not.toHaveBeenCalled();
  });

  it("exits when write command fails to calculate tags", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "write"];

    mocks.parseArgumentsMock.mockReturnValue({ help: false });

    mocks.calculateDockerSha.mockResolvedValue({
      success: false,
      errors: ["failed"],
      servicesCalculated: 0,
      generatedServices: [],
      outputFile: "docker-sha.hcl",
      projectContext: "/project",
    });

    await expect(main()).rejects.toBeInstanceOf(ExitError);
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it("modifies docker-compose files when modify command succeeds", async () => {
    const { main, mocks } = await loadCli();
    process.argv = [
      "node",
      "orcka",
      "modify",
      "--file",
      "docker-compose.yml",
    ];

    mocks.parseArgumentsMock.mockReturnValue({
      file: "docker-compose.yml",
      verbose: false,
      help: false,
    });

    mocks.modifyDockerCompose.mockResolvedValue({
      success: true,
      modifiedServices: ["web"],
      errors: [],
    });

    await expect(main()).resolves.toBeUndefined();
    expect(mocks.modifyDockerCompose).toHaveBeenCalledWith(
      "docker-compose.yml",
      expect.any(Object),
    );
  });

  it("exits when modify command is missing required file option", async () => {
    const { main } = await loadCli();
    process.argv = ["node", "orcka", "modify"];

    await expect(main()).rejects.toBeInstanceOf(ExitError);
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it("runs build workflow when prerequisites succeed", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "build", "--file", "docker-sha.yml"];

    mocks.parseArgumentsMock.mockReturnValue({
      file: "docker-sha.yml",
      help: false,
      target: undefined,
      "extra-bake": undefined,
      "extra-compose": undefined,
    });

    mocks.calculateDockerSha.mockResolvedValue(
      mocks.createStatResult({
        servicesCalculated: 2,
        generatedServices: [],
      }),
    );

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.validateDockerEnvironment).toHaveBeenCalledTimes(1);
    expect(mocks.calculateDockerSha).toHaveBeenCalledWith({
      inputFile: "docker-sha.yml",
      verbose: false,
      quiet: false,
      writeOutput: true,
    });
    expect(mocks.checkBakeAvailability).toHaveBeenCalledTimes(1);
    expect(mocks.executeBake).toHaveBeenCalledTimes(1);
  });

  it("exits when docker environment validation fails during build", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "build", "--file", "docker-sha.yml"];

    mocks.parseArgumentsMock.mockReturnValue({
      file: "docker-sha.yml",
      help: false,
    });

    mocks.validateDockerEnvironment.mockResolvedValue({
      valid: false,
      warnings: [],
      errors: ["docker unavailable"],
    });

    await expect(main()).rejects.toBeInstanceOf(ExitError);
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(mocks.calculateDockerSha).not.toHaveBeenCalled();
  });

  it("skips docker validation when --skip-validation flag is passed", async () => {
    const { main, mocks } = await loadCli();
    process.argv = [
      "node",
      "orcka",
      "build",
      "--file",
      "docker-sha.yml",
      "--skip-validation",
      "--extra-bake",
      "add.hcl",
      "--extra-compose",
      "compose.yml",
    ];

    mocks.parseArgumentsMock.mockReturnValue({
      file: "docker-sha.yml",
      help: false,
      "skip-validation": true,
      "extra-bake": "add.hcl",
      "extra-compose": "compose.yml",
    });

    mocks.calculateDockerSha.mockResolvedValue(
      mocks.createStatResult({
        servicesCalculated: 1,
        generatedServices: [],
      }),
    );

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.validateDockerEnvironment).not.toHaveBeenCalled();
    expect(mocks.executeBake).toHaveBeenCalledWith(
      expect.objectContaining({
        configFile: "docker-sha.yml",
        targets: undefined,
        extraBakeFiles: ["add.hcl"],
        extraComposeFiles: ["compose.yml"],
        verbose: false,
        quiet: false,
      }),
      expect.any(Object),
    );
  });

  it("runs up command for targeted services and respects runtime settings", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "up", "audit-engine"];

    mocks.parseArgumentsMock.mockReturnValue({ help: false });

    const statResult = mocks.createStatResult({
      generatedServices: [
        {
          name: "audit-engine",
          varName: "AUDIT_ENGINE_TAG_VER",
          imageTag: "audit-tag",
          imageReference: "registry/audit:123",
        },
        {
          name: "postgres",
          varName: "POSTGRES_TAG_VER",
          imageTag: "postgres-tag",
          imageReference: "registry/postgres:456",
        },
      ],
      project: {
        name: "demo",
        context: ".",
        bake: ["docker-bake.hcl"],
        compose: ["docker-compose.yml"],
        write: "docker-sha.hcl",
        buildtime: {},
        runtime: { background: true },
      },
    });

    mocks.calculateDockerSha.mockResolvedValue(statResult);

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.checkImageAvailability).toHaveBeenCalledWith([
      "registry/audit:123",
      "registry/postgres:456",
    ]);
    expect(mocks.generateComposeOverridesYaml).toHaveBeenCalledWith(
      ["audit-engine", "postgres"],
      "never",
    );
    expect(mocks.runComposeUp).toHaveBeenCalledWith({
      composeFiles: [
        "/project/docker-compose.yml",
        expect.stringContaining(".orcka/docker-compose.orcka.override.yml"),
      ],
      quiet: false,
      services: ["audit-engine"],
      detached: true,
    });
  });

  it("builds targeted services and runs compose when requested", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "build", "up", "audit-engine"];

    mocks.parseArgumentsMock.mockReturnValue({
      help: false,
      file: undefined,
      target: undefined,
      "skip-validation": false,
      "extra-bake": undefined,
      "extra-compose": undefined,
    });

    const statResult = mocks.createStatResult({
      generatedServices: [
        {
          name: "audit-engine",
          varName: "AUDIT_ENGINE_TAG_VER",
          imageTag: "audit-tag",
          imageReference: "registry/audit:123",
        },
        {
          name: "postgres",
          varName: "POSTGRES_TAG_VER",
          imageTag: "postgres-tag",
          imageReference: "registry/postgres:456",
        },
      ],
      bakeTargets: {
        "audit-engine": {
          contexts: { base: "target:postgres" },
          depends_on: ["postgres"],
        },
        postgres: {},
      },
    });

    mocks.calculateDockerSha.mockResolvedValue(statResult);

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.calculateDockerSha).toHaveBeenCalledWith(
      expect.objectContaining({
        inputFile: "./discovered.yml",
        writeOutput: true,
        serviceFilter: ["audit-engine"],
      }),
    );
    expect(mocks.executeBake).toHaveBeenCalledWith(
      expect.objectContaining({
        configFile: "./discovered.yml",
        targets: ["audit-engine", "postgres"],
      }),
      expect.any(Object),
    );
    expect(mocks.runComposeUp).toHaveBeenCalledWith({
      composeFiles: [
        "/project/docker-compose.yml",
        expect.stringContaining(".orcka/docker-compose.orcka.override.yml"),
      ],
      quiet: false,
      services: ["audit-engine"],
      detached: false,
    });
  });
});
