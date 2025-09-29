#!/usr/bin/env node

import {
  displayValidationErrors,
  displayValidationSuccess,
  displayValidationWarnings,
  handleMissingConfig,
} from "@/cli/handlers/cli-error-handlers.js";
import {
  CALCULATE_HELP_TEXT,
  handleCommandHelp,
} from "@/cli/handlers/command-handlers.js";
import { parseArguments } from "@/cli/parsers/arg-parser.js";
import {
  BuildCommandConfig,
  CalculateCommandConfig,
  ModifyCommandConfig,
  ValidateCommandConfig,
} from "@/cli/parsers/command-configs.js";
import {
  parseBooleanOptions,
  validateVerboseQuietOptions,
} from "@/cli/utilities/cli-command-utils.js";
import {
  showMainUsage,
  showValidateUsage,
  showVersion,
} from "@/cli/utilities/cli-utilities.js";
import { calculateDockerSha } from "@/core/calculation/docker-sha-calculator.js";
import { ConfigDiscovery } from "@/core/config/config-discovery.js";
import {
  findDockerShaFile,
  validateDockerShaFile,
} from "@/core/validation/docker-sha-validator.js";
import {
  DockerBakeExecutor,
  executeBake,
} from "@/docker/bake/docker-bake-executor.js";
import { modifyDockerCompose } from "@/docker/compose/docker-compose-modifier.js";
import { validateDockerEnvironment } from "@/docker/environment/docker-env-validator.js";
import { VerboseFormatter } from "@/generators/reports/verbose-formatter.js";
import { Logger } from "@/utils/logging/logger.js";

/**
 * Handle validate command to validate docker-sha.yml files
 */
async function handleValidateCommand(args: string[]): Promise<void> {
  const parsedArgs = parseValidateArguments(args);

  if (parsedArgs.help) {
    showValidateUsage();
    process.exit(0);
  }

  try {
    // Find input file
    let inputFile = parsedArgs.file;
    if (!inputFile) {
      const foundFile = findDockerShaFile();
      if (!foundFile) {
        handleMissingConfig(
          "Error: No docker-sha.yml file found in current directory",
          ["Please specify a file with --file or ensure docker-sha.yml exists"],
        );
        return;
      } else {
        inputFile = foundFile;
        console.log(`Found docker-sha file: ${inputFile}`);
      }
    }

    // Validate the file
    console.log(`Validating ${inputFile}...`);
    const result = await validateDockerShaFile(inputFile);

    // Display results
    if (result.valid) {
      displayValidationSuccess(result.warnings);

      // Show verbose output if requested
      if (parsedArgs.verbose && result.config) {
        console.log("\n");
        const formatter = new VerboseFormatter(inputFile);
        const configInfo = await formatter.generateConfigInfo(result.config);
        const verboseOutput = formatter.formatOutput(configInfo);
        console.log(verboseOutput);
      }

      console.log(`\n✓ Docker SHA file is valid`);
    } else {
      displayValidationErrors(result.errors);
      displayValidationWarnings(result.warnings);
      process.exit(1);
    }
  } catch (error) {
    console.error(`Error: ${error}`);
    process.exit(1);
  }
}

/**
 * Parse validate command arguments
 */
function parseValidateArguments(argv: string[]): {
  file?: string;
  help: boolean;
  verbose: boolean;
} {
  const result = parseArguments(argv, ValidateCommandConfig);

  return {
    file: result.file as string | undefined,
    help: (result.help as boolean) || false,
    verbose: (result.verbose as boolean) || false,
  };
}

/**
 * Handles the calculate subcommand
 */
async function handleCalculateCommand(argv: string[]): Promise<void> {
  try {
    const result = parseArguments(argv, CalculateCommandConfig);

    if (result.help) {
      handleCommandHelp(CALCULATE_HELP_TEXT);
      return;
    }

    // Parse options
    const { verbose, quiet } = parseBooleanOptions(result);

    // Validate conflicting options
    validateVerboseQuietOptions(verbose, quiet);

    // Find orcka configuration file
    const fileArg = typeof result.file === "string" ? result.file : undefined;
    if (fileArg) {
      // User specified a file, use it directly
      const inputFile = fileArg;
      if (!quiet) {
        console.log(`Calculating docker-sha configuration from: ${inputFile}`);
      }

      const calculateResult = await calculateDockerSha({
        inputFile,
        dotFile:
          typeof result.dotfile === "string" ? result.dotfile : undefined,
        ascii: Boolean(result.ascii),
        verbose,
        quiet,
      });

      if (calculateResult.success) {
        // Success output is handled by the logger in calculateDockerSha
      } else {
        console.error("❌ Calculate failed:");
        if (calculateResult.errors) {
          for (const error of calculateResult.errors) {
            console.error(`  - ${error}`);
          }
        }
        process.exit(1);
      }
    } else {
      // Auto-discover configuration file
      const discovery = new ConfigDiscovery();
      const discoveryResult = discovery.findConfigFile(".");

      if (!discoveryResult.found) {
        console.error(discovery.getNotFoundMessage("."));
        process.exit(1);
      }

      const inputFile = discoveryResult.filePath!;
      if (!quiet) {
        console.log(`🔍 Found configuration: ${discoveryResult.fileName}`);
        console.log(`Calculating docker-sha configuration from: ${inputFile}`);
      }

      const calculateResult = await calculateDockerSha({
        inputFile,
        dotFile:
          typeof result.dotfile === "string" ? result.dotfile : undefined,
        ascii: Boolean(result.ascii),
        verbose,
        quiet,
      });

      if (calculateResult.success) {
        // Success output is handled by the logger in calculateDockerSha
      } else {
        console.error("❌ Calculate failed:");
        if (calculateResult.errors) {
          for (const error of calculateResult.errors) {
            console.error(`  - ${error}`);
          }
        }
        process.exit(1);
      }
    }
  } catch (error) {
    console.error(`Error: ${error}`);
    process.exit(1);
  }
}

/**
 * Handles the modify subcommand
 */
async function handleModifyCommand(argv: string[]): Promise<void> {
  try {
    const result = parseArguments(argv, ModifyCommandConfig);

    if (result.help) {
      console.log(`
Usage: orcka modify [options]

Modify docker-compose.yml files to use TAG_VER variables and add pull_policy fields.

Options:
  --file, -f <file>  Docker Compose file to modify (required)
  --verbose, -v      Output detailed information about modifications
  --help, -h         Show this help message

Examples:
  orcka modify --file docker-compose.yml
  orcka modify -f docker-compose.prod.yml --verbose
`);
      return;
    }

    if (!result.file || typeof result.file !== "string") {
      console.error(
        "Error: --file is required for modify command and must be a string",
      );
      process.exit(1);
    }

    // Create logger
    const logger = new Logger({
      verbose: !!result.verbose,
      quiet: false,
    });

    console.log(`Modifying docker-compose file: ${result.file}`);
    const modifyResult = await modifyDockerCompose(result.file, logger);

    if (!modifyResult.success) {
      console.error("❌ Modify failed:");
      for (const error of modifyResult.errors) {
        console.error(`  - ${error}`);
      }
      process.exit(1);
    }

    if (modifyResult.modifiedServices.length > 0) {
      console.log(
        `✅ Successfully modified ${modifyResult.modifiedServices.length} services:`,
      );
      for (const service of modifyResult.modifiedServices) {
        console.log(`  - ${service}`);
      }
    } else {
      console.log("ℹ️  No modifications were needed");
    }
  } catch (error) {
    console.error(`Error: ${error}`);
    process.exit(1);
  }
}

/**
 * Command handler function type
 */
type CommandHandler = (args: string[]) => void | Promise<void>;

/**
 * Handles the build subcommand
 */
async function handleBuildCommand(argv: string[]): Promise<void> {
  try {
    const result = parseArguments(argv, BuildCommandConfig);

    if (result.help) {
      console.log(`
Usage: orcka build [options]

Build Docker images using docker buildx bake with orcka integration.
Automatically discovers configuration files and validates Docker environment.

Options:
  --file <path>                        Path to orcka configuration file (optional, auto-detected if not provided).
  --target <name>                      Specific target to build (optional, builds all targets if not specified).
  --extra-bake <path>                  Additional bake files to include in the build.
  --extra-compose <path>               Additional compose files to include in the build.
  --skip-validation                    Skip Docker environment validation.
  --verbose, -v                        Output detailed information about the build process.
  --quiet, -q                          Suppress all output except errors.
  --help                              Show this help message.

Examples:
  orcka build
  orcka build --file orcka.yaml
  orcka build --target web-app
  orcka build --extra-bake additional.hcl
  orcka build --verbose
`);
      return;
    }

    // Parse options
    const { verbose, quiet } = parseBooleanOptions(result);
    const skipValidation = Boolean(result["skip-validation"]);

    // Validate conflicting options
    validateVerboseQuietOptions(verbose, quiet);

    const logger = new Logger({ verbose, quiet });

    // 1. Validate Docker environment (unless skipped)
    if (!skipValidation) {
      logger.verbose("🔍 Validating Docker environment...");
      const dockerValidation = await validateDockerEnvironment(logger);

      if (!dockerValidation.valid) {
        console.error("❌ Docker environment validation failed:");
        for (const error of dockerValidation.errors) {
          console.error(`  - ${error}`);
        }
        process.exit(1);
      }

      if (dockerValidation.warnings.length > 0) {
        for (const warning of dockerValidation.warnings) {
          logger.warn(`⚠️  ${warning}`);
        }
      }

      logger.verbose("✅ Docker environment validation passed");
    }

    // 2. Find orcka configuration file
    const fileArg = typeof result.file === "string" ? result.file : undefined;
    let inputFile: string;

    if (fileArg) {
      inputFile = fileArg;
      if (!quiet) {
        console.log(`Building with configuration: ${inputFile}`);
      }
    } else {
      const discovery = new ConfigDiscovery(logger);
      const discoveryResult = discovery.findConfigFile(".");

      if (!discoveryResult.found) {
        console.error(discovery.getNotFoundMessage("."));
        process.exit(1);
      }

      inputFile = discoveryResult.filePath!;
      if (!quiet) {
        console.log(`🔍 Found configuration: ${discoveryResult.fileName}`);
        console.log(`Building with configuration: ${inputFile}`);
      }
    }

    // 3. Calculate docker-sha tags first
    logger.verbose("📊 Calculating docker-sha tags...");
    const calculateResult = await calculateDockerSha({
      inputFile,
      verbose,
      quiet,
    });

    if (!calculateResult.success) {
      console.error("❌ Failed to calculate docker-sha tags:");
      if (calculateResult.errors) {
        for (const error of calculateResult.errors) {
          console.error(`  - ${error}`);
        }
      }
      process.exit(1);
    }

    // 4. Check if docker buildx bake is available
    logger.verbose("🔍 Checking docker buildx bake availability...");
    const bakeAvailability = await DockerBakeExecutor.checkBakeAvailability();

    if (!bakeAvailability.available) {
      console.error(`❌ ${bakeAvailability.error}`);
      process.exit(1);
    }

    // 5. Execute docker buildx bake command
    logger.info("🚀 Executing docker buildx bake...");
    const bakeResult = await executeBake(
      {
        configFile: inputFile,
        target: typeof result.target === "string" ? result.target : undefined,
        extraBakeFiles:
          typeof result["extra-bake"] === "string"
            ? [result["extra-bake"]]
            : undefined,
        extraComposeFiles:
          typeof result["extra-compose"] === "string"
            ? [result["extra-compose"]]
            : undefined,
        verbose,
        quiet,
      },
      logger,
    );

    if (!bakeResult.success) {
      console.error("❌ Docker build failed:");
      if (bakeResult.error) {
        console.error(`  ${bakeResult.error}`);
      }
      process.exit(bakeResult.exitCode);
    }

    logger.success("✅ Build completed successfully!");
  } catch (error) {
    console.error(`Error: ${error}`);
    process.exit(1);
  }
}

/**
 * Command registry for CLI routing
 */
const COMMAND_REGISTRY: Record<string, CommandHandler> = {
  calculate: handleCalculateCommand,
  validate: handleValidateCommand,
  modify: handleModifyCommand,
  build: handleBuildCommand,
};

/**
 * Global flag handlers that don't require command arguments
 */
const GLOBAL_FLAGS: Record<string, () => void> = {
  "--help": () => {
    showMainUsage();
    process.exit(0);
  },
  "-h": () => {
    showMainUsage();
    process.exit(0);
  },
  "--version": () => {
    showVersion();
    process.exit(0);
  },
  "-v": () => {
    showVersion();
    process.exit(0);
  },
};

/**
 * Main entry point for the CLI application
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);

  // Handle no arguments
  if (args.length === 0) {
    showMainUsage();
    process.exit(0);
  }

  const command = args[0];

  // Handle global flags
  if (command in GLOBAL_FLAGS) {
    GLOBAL_FLAGS[command]();
    return;
  }

  // Handle registered commands
  if (command in COMMAND_REGISTRY) {
    await COMMAND_REGISTRY[command](args.slice(1));
    return;
  }

  // Unknown command
  console.error(`Unknown command: ${command}`);
  showMainUsage();
  process.exit(1);
}

// Run the main function if this file is executed directly
if (require.main === module) {
  main();
}

export { main };
