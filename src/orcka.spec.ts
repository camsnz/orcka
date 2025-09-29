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

beforeEach(() => {
  exitSpy = vi
    .spyOn(process, "exit")
    .mockImplementation(((code?: number) => {
      throw new ExitError(typeof code === "number" ? code : 0);
    }) as never);

  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  process.argv = [...originalArgv];
  vi.restoreAllMocks();
  vi.resetModules();
});

async function loadCli() {
  vi.resetModules();

  const showMainUsage = vi.fn();
  const showValidateUsage = vi.fn();
  const showVersion = vi.fn();
  vi.doMock("@/cli/utilities/cli-utilities.js", () => ({
    showMainUsage,
    showValidateUsage,
    showVersion,
  }));

  const displayValidationErrors = vi.fn();
  const displayValidationSuccess = vi.fn();
  const displayValidationWarnings = vi.fn();
  const handleMissingConfig = vi.fn();
  vi.doMock("@/cli/handlers/cli-error-handlers.js", () => ({
    displayValidationErrors,
    displayValidationSuccess,
    displayValidationWarnings,
    handleMissingConfig,
  }));

  const CALCULATE_HELP_TEXT = "help:calculate";
  const handleCommandHelp = vi.fn();
  vi.doMock("@/cli/handlers/command-handlers.js", () => ({
    CALCULATE_HELP_TEXT,
    handleCommandHelp,
  }));

  const actualArgParser = await vi.importActual<
    typeof import("@/cli/parsers/arg-parser.js")
  >("@/cli/parsers/arg-parser.js");
  const parseArguments = vi.fn();
  vi.doMock("@/cli/parsers/arg-parser.js", () => ({
    ...actualArgParser,
    parseArguments,
  }));

  const parseBooleanOptions = vi
    .fn()
    .mockReturnValue({ verbose: false, quiet: false });
  const validateVerboseQuietOptions = vi.fn();
  vi.doMock("@/cli/utilities/cli-command-utils.js", () => ({
    parseBooleanOptions,
    validateVerboseQuietOptions,
  }));

  const calculateDockerSha = vi.fn();
  vi.doMock("@/core/calculation/docker-sha-calculator.js", () => ({
    calculateDockerSha,
  }));

  const validateDockerShaFile = vi.fn();
  const findDockerShaFile = vi.fn();
  vi.doMock("@/core/validation/docker-sha-validator.js", () => ({
    validateDockerShaFile,
    findDockerShaFile,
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

  const VerboseFormatter = vi.fn();
  vi.doMock("@/generators/reports/verbose-formatter.js", () => ({
    VerboseFormatter,
  }));

  const module = await import("@/orcka.ts");

  return {
    main: module.main,
    mocks: {
      showMainUsage,
      showValidateUsage,
      showVersion,
      displayValidationErrors,
      displayValidationSuccess,
      displayValidationWarnings,
      handleMissingConfig,
      CALCULATE_HELP_TEXT,
      handleCommandHelp,
      parseArguments,
      parseBooleanOptions,
      validateVerboseQuietOptions,
      calculateDockerSha,
      validateDockerShaFile,
      findDockerShaFile,
      ConfigDiscovery,
      configDiscoveryInstance,
      modifyDockerCompose,
      validateDockerEnvironment,
      executeBake,
      checkBakeAvailability,
      VerboseFormatter,
    },
  } as const;
}

describe("orcka CLI main", () => {
  it("shows usage and exits when no arguments are provided", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka"];

    await expect(main()).rejects.toMatchObject({ code: 0 });
    expect(exitSpy).toHaveBeenCalledWith(0);
    expect(mocks.showMainUsage).toHaveBeenCalledTimes(1);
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
    expect(mocks.showMainUsage).toHaveBeenCalled();
  });

  it("runs calculate command successfully when configuration file is provided", async () => {
    const { main, mocks } = await loadCli();
    process.argv = [
      "node",
      "orcka",
      "calculate",
      "--file",
      "docker-sha.yml",
    ];

    mocks.parseArguments.mockReturnValue({
      file: "docker-sha.yml",
      help: false,
      dotfile: undefined,
      ascii: false,
    });

    mocks.calculateDockerSha.mockResolvedValue({
      success: true,
      outputFile: "docker-sha.hcl",
      servicesCalculated: 2,
      generatedServices: [],
    });

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.parseArguments).toHaveBeenCalledWith(
      ["--file", "docker-sha.yml"],
      expect.any(Object),
    );
    expect(mocks.calculateDockerSha).toHaveBeenCalledWith({
      inputFile: "docker-sha.yml",
      dotFile: undefined,
      ascii: false,
      verbose: false,
      quiet: false,
    });
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it("exits when calculate command fails", async () => {
    const { main, mocks } = await loadCli();
    process.argv = [
      "node",
      "orcka",
      "calculate",
      "--file",
      "docker-sha.yml",
    ];

    mocks.parseArguments.mockReturnValue({
      file: "docker-sha.yml",
      help: false,
      dotfile: undefined,
      ascii: false,
    });

    mocks.calculateDockerSha.mockResolvedValue({
      success: false,
      errors: ["calculation failed"],
      servicesCalculated: 0,
      generatedServices: [],
      outputFile: "docker-sha.hcl",
    });

    await expect(main()).rejects.toBeInstanceOf(ExitError);
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it("validates configuration files via validate command", async () => {
    const { main, mocks } = await loadCli();
    process.argv = [
      "node",
      "orcka",
      "validate",
      "--file",
      "docker-sha.yml",
    ];

    mocks.parseArguments.mockReturnValue({
      file: "docker-sha.yml",
      help: false,
      verbose: false,
    });

    mocks.validateDockerShaFile.mockResolvedValue({
      valid: true,
      warnings: ["minor"],
      config: undefined,
    });

    await expect(main()).resolves.toBeUndefined();
    expect(mocks.displayValidationSuccess).toHaveBeenCalledWith(["minor"]);
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it("exits with error when validation reports failures", async () => {
    const { main, mocks } = await loadCli();
    process.argv = [
      "node",
      "orcka",
      "validate",
      "--file",
      "docker-sha.yml",
    ];

    mocks.parseArguments.mockReturnValue({
      file: "docker-sha.yml",
      help: false,
      verbose: false,
    });

    mocks.validateDockerShaFile.mockResolvedValue({
      valid: false,
      warnings: [],
      errors: ["invalid"],
    });

    await expect(main()).rejects.toBeInstanceOf(ExitError);
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(mocks.displayValidationErrors).toHaveBeenCalledWith(["invalid"]);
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

    mocks.parseArguments.mockReturnValue({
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

    mocks.parseArguments.mockReturnValue({
      file: "docker-sha.yml",
      help: false,
      target: undefined,
      "extra-bake": undefined,
      "extra-compose": undefined,
    });

    mocks.calculateDockerSha.mockResolvedValue({
      success: true,
      outputFile: "docker-sha.hcl",
      servicesCalculated: 2,
      generatedServices: [],
    });

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.validateDockerEnvironment).toHaveBeenCalledTimes(1);
    expect(mocks.calculateDockerSha).toHaveBeenCalledWith({
      inputFile: "docker-sha.yml",
      verbose: false,
      quiet: false,
    });
    expect(mocks.checkBakeAvailability).toHaveBeenCalledTimes(1);
    expect(mocks.executeBake).toHaveBeenCalledTimes(1);
  });

  it("exits when docker environment validation fails during build", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "build", "--file", "docker-sha.yml"];

    mocks.parseArguments.mockReturnValue({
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

  it("shows calculate help when --help flag is provided", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "calculate", "--help"];

    mocks.parseArguments.mockReturnValue({ help: true });

    await expect(main()).resolves.toBeUndefined();
    expect(mocks.handleCommandHelp).toHaveBeenCalledWith(
      mocks.CALCULATE_HELP_TEXT,
    );
    expect(mocks.calculateDockerSha).not.toHaveBeenCalled();
  });

  it("auto-discovers configuration when no file is provided", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "calculate"];

    mocks.parseArguments.mockReturnValue({});
    mocks.calculateDockerSha.mockResolvedValue({
      success: true,
      servicesCalculated: 1,
      generatedServices: [],
      outputFile: "docker-sha.hcl",
    });

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.ConfigDiscovery).toHaveBeenCalledWith();
    expect(mocks.calculateDockerSha).toHaveBeenCalledWith({
      inputFile: "./discovered.yml",
      dotFile: undefined,
      ascii: false,
      verbose: false,
      quiet: false,
    });
  });

  it("exits when configuration auto-discovery fails", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "calculate"];

    mocks.parseArguments.mockReturnValue({});
    mocks.configDiscoveryInstance.findConfigFile.mockReturnValue({
      found: false,
      searched: ["./docker-sha.yml"],
    });

    await expect(main()).rejects.toBeInstanceOf(ExitError);
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(mocks.calculateDockerSha).not.toHaveBeenCalled();
  });

  it("uses discovered docker-sha file when validate command has no --file", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "validate"];

    mocks.parseArguments.mockReturnValue({ help: false, verbose: false });
    mocks.findDockerShaFile.mockReturnValue("./docker-sha.yml");
    mocks.validateDockerShaFile.mockResolvedValue({
      valid: true,
      warnings: [],
      config: undefined,
    });

    await expect(main()).resolves.toBeUndefined();
    expect(mocks.findDockerShaFile).toHaveBeenCalledTimes(1);
    expect(mocks.validateDockerShaFile).toHaveBeenCalledWith("./docker-sha.yml");
  });

  it("reports missing docker-sha configuration when validate cannot find file", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "validate"];

    mocks.parseArguments.mockReturnValue({ help: false, verbose: false });
    mocks.findDockerShaFile.mockReturnValue(undefined);

    await expect(main()).resolves.toBeUndefined();
    expect(mocks.handleMissingConfig).toHaveBeenCalled();
    expect(mocks.validateDockerShaFile).not.toHaveBeenCalled();
  });

  it("shows verbose validation output when requested", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "validate", "--file", "docker-sha.yml"];

    const formatterInstance = {
      generateConfigInfo: vi.fn().mockResolvedValue({ info: true }),
      formatOutput: vi.fn().mockReturnValue("formatted"),
    };
    mocks.VerboseFormatter.mockImplementation(() => formatterInstance);

    mocks.parseArguments.mockReturnValue({
      file: "docker-sha.yml",
      help: false,
      verbose: true,
    });

    mocks.validateDockerShaFile.mockResolvedValue({
      valid: true,
      warnings: [],
      config: { data: true },
    });

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.VerboseFormatter).toHaveBeenCalledWith("docker-sha.yml");
    expect(formatterInstance.generateConfigInfo).toHaveBeenCalledWith({
      data: true,
    });
    expect(formatterInstance.formatOutput).toHaveBeenCalledWith({ info: true });
  });

  it("exits when modify command fails to update services", async () => {
    const { main, mocks } = await loadCli();
    process.argv = ["node", "orcka", "modify", "--file", "docker-compose.yml"];

    mocks.parseArguments.mockReturnValue({
      file: "docker-compose.yml",
      verbose: false,
      help: false,
    });

    mocks.modifyDockerCompose.mockResolvedValue({
      success: false,
      errors: ["write failure"],
      modifiedServices: [],
    });

    await expect(main()).rejects.toBeInstanceOf(ExitError);
    expect(exitSpy).toHaveBeenCalledWith(1);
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

    mocks.parseArguments.mockReturnValue({
      file: "docker-sha.yml",
      help: false,
      "skip-validation": true,
      "extra-bake": "add.hcl",
      "extra-compose": "compose.yml",
    });

    mocks.calculateDockerSha.mockResolvedValue({
      success: true,
      outputFile: "docker-sha.hcl",
      servicesCalculated: 1,
      generatedServices: [],
    });

    await expect(main()).resolves.toBeUndefined();

    expect(mocks.validateDockerEnvironment).not.toHaveBeenCalled();
    expect(mocks.executeBake).toHaveBeenCalledWith(
      {
        configFile: "docker-sha.yml",
        target: undefined,
        extraBakeFiles: ["add.hcl"],
        extraComposeFiles: ["compose.yml"],
        verbose: false,
        quiet: false,
      },
      expect.any(Object),
    );
  });
});
