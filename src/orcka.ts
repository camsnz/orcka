#!/usr/bin/env node

import { existsSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  BUILD_HELP_TEXT,
  MODIFY_HELP_TEXT,
  STAT_HELP_TEXT,
  WORKFLOW_HELP_TEXT,
  WRITE_HELP_TEXT,
  handleCommandHelp,
  parseAndValidateCommonOptions,
  parseCommandArguments,
} from "@/cli/handlers/command-handlers.js";
import {
  BuildCommandConfig,
  ModifyCommandConfig,
  StatCommandConfig,
  WorkflowCommandConfig,
  WriteCommandConfig,
} from "@/cli/parsers/command-configs.js";
import { showMainUsage, showVersion } from "@/cli/utilities/cli-utilities.js";
import { calculateDockerSha } from "@/core/calculation/docker-sha-calculator.js";
import { ConfigDiscovery } from "@/core/config/config-discovery.js";
import {
  DockerBakeExecutor,
  executeBake,
} from "@/docker/bake/docker-bake-executor.js";
import { modifyDockerCompose } from "@/docker/compose/docker-compose-modifier.js";
import { validateDockerEnvironment } from "@/docker/environment/docker-env-validator.js";
import { generateComposeOverridesYaml } from "@/generators/compose/compose-overrides-generator.js";
import { Logger } from "@/utils/logging/logger.js";
import { gatherRegistryInfo } from "@/docker/registry/registry-checker.js";
import { checkImageAvailability } from "@/docker/images/image-checker.js";
import { runComposeUp } from "@/docker/compose/docker-compose-runner.js";

interface ResolvedConfigFile {
  path: string;
  name?: string;
}

const COMPOSE_FILE_CANDIDATES = [
  "docker-compose.yml",
  "docker-compose.yaml",
  "compose.yml",
  "compose.yaml",
];

function locateComposeFile(
  configFile: string,
  projectContext?: string,
): { composeFile?: string; checked: string[] } {
  const searchDirs = new Set<string>([dirname(configFile)]);
  if (projectContext) {
    searchDirs.add(projectContext);
  }

  const checked: string[] = [];

  for (const dir of searchDirs) {
    for (const candidate of COMPOSE_FILE_CANDIDATES) {
      const candidatePath = resolve(dir, candidate);
      checked.push(candidatePath);
      if (existsSync(candidatePath)) {
        return { composeFile: candidatePath, checked };
      }
    }
  }

  return { checked };
}

async function runStatCalculation({
  inputFile,
  dotFile,
  ascii,
  verbose,
  quiet,
  writeOutput = true,
}: {
  inputFile: string;
  dotFile?: string;
  ascii?: boolean;
  verbose: boolean;
  quiet: boolean;
  writeOutput?: boolean;
}) {
  const result = await calculateDockerSha({
    inputFile,
    dotFile,
    ascii,
    verbose,
    quiet,
    writeOutput,
  });

  if (!result.success) {
    console.error("❌ Stat failed:");
    if (result.errors) {
      for (const error of result.errors) {
        console.error(`  - ${error}`);
      }
    }
    process.exit(1);
  }

  return result;
}

function resolveConfigFile(
  fileArg: string | undefined,
  quiet: boolean,
): ResolvedConfigFile {
  if (fileArg) {
    return { path: fileArg };
  }

  const discovery = new ConfigDiscovery();
  const discoveryResult = discovery.findConfigFile(".");

  if (!discoveryResult.found || !discoveryResult.filePath) {
    console.error(discovery.getNotFoundMessage("."));
    process.exit(1);
  }

  if (!quiet) {
    console.log(`🔍 Found configuration: ${discoveryResult.fileName}`);
  }

  return {
    path: discoveryResult.filePath,
    name: discoveryResult.fileName,
  };
}

async function handleStatCommand(
  argv: string[],
  options: { invokedByDefault?: boolean } = {},
): Promise<void> {
  try {
    const parsed = parseCommandArguments(argv, StatCommandConfig);

    if (parsed.help) {
      handleCommandHelp(STAT_HELP_TEXT);
      return;
    }

    const { verbose, quiet } = parseAndValidateCommonOptions(parsed);
    const dotFile = typeof parsed.dotfile === "string" ? parsed.dotfile : undefined;
    const ascii = Boolean(parsed.ascii);
    const fileArg = typeof parsed.file === "string" ? parsed.file : undefined;

    if (!quiet && options.invokedByDefault) {
      console.log(
        "ℹ️  Running default stat command. Use `orcka stat --help` for options.",
      );
    }

    const resolved = resolveConfigFile(fileArg, quiet);

    if (!quiet) {
      console.log(`Calculating docker-sha configuration from: ${resolved.path}`);
    }

    await runStatCalculation({
      inputFile: resolved.path,
      dotFile,
      ascii,
      verbose,
      quiet,
      writeOutput: false,
    });
  } catch (error) {
    console.error(`Error: ${error}`);
    process.exit(1);
  }
}

async function handleWriteCommand(argv: string[]): Promise<void> {
  try {
    const parsed = parseCommandArguments(argv, WriteCommandConfig);

    if (parsed.help) {
      handleCommandHelp(WRITE_HELP_TEXT);
      return;
    }

    const { verbose, quiet } = parseAndValidateCommonOptions(parsed);
    const fileArg = typeof parsed.file === "string" ? parsed.file : undefined;
    const pullPolicy =
      typeof parsed["pull-policy"] === "string" ? parsed["pull-policy"] : "never";

    const resolved = resolveConfigFile(fileArg, quiet);

    if (!quiet) {
      console.log(`Generating compose overrides from: ${resolved.path}`);
    }

    const statResult = await runStatCalculation({
      inputFile: resolved.path,
      verbose,
      quiet,
      writeOutput: true,
    });

    const serviceNames = statResult.generatedServices.map((service) => service.name);
    const overrideYaml = generateComposeOverridesYaml(serviceNames, pullPolicy);

    const outputPath =
      typeof parsed.output === "string"
        ? parsed.output
        : resolve(dirname(resolved.path), "docker-compose.orcka.override.yml");

    writeFileSync(outputPath, overrideYaml, "utf-8");

    if (!quiet) {
      console.log(`✅ Wrote compose override file: ${outputPath}`);
    }
  } catch (error) {
    console.error(`Error: ${error}`);
    process.exit(1);
  }
}

async function handleModifyCommand(argv: string[]): Promise<void> {
  try {
    const parsed = parseCommandArguments(argv, ModifyCommandConfig);

    if (parsed.help) {
      handleCommandHelp(MODIFY_HELP_TEXT);
      return;
    }

    if (!parsed.file || typeof parsed.file !== "string") {
      console.error(
        "Error: --file is required for modify command and must be a string",
      );
      process.exit(1);
    }

    const { verbose } = parseAndValidateCommonOptions(parsed);
    const logger = new Logger({ verbose, quiet: false });

    console.log(`Modifying docker-compose file: ${parsed.file}`);
    const modifyResult = await modifyDockerCompose(parsed.file, logger);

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

async function handleWorkflowCommand(argv: string[]): Promise<void> {
  try {
    const parsed = parseCommandArguments(argv, WorkflowCommandConfig);

    if (parsed.help) {
      handleCommandHelp(WORKFLOW_HELP_TEXT);
      return;
    }

    const { verbose, quiet } = parseAndValidateCommonOptions(parsed);
    const logger = new Logger({ verbose, quiet });

    const fileArg = typeof parsed.file === "string" ? parsed.file : undefined;
    const pullPolicy =
      typeof parsed["pull-policy"] === "string" ? parsed["pull-policy"] : "never";
    const skipBake = Boolean(parsed["skip-bake"]);
    const skipUp = Boolean(parsed["skip-up"]);
    const showAncestry = Boolean(parsed.ancestry);

    const resolved = resolveConfigFile(fileArg, quiet);

    if (!quiet) {
      console.log(`Running workflow with configuration: ${resolved.path}`);
    }

    const statResult = await runStatCalculation({
      inputFile: resolved.path,
      ascii: showAncestry,
      verbose,
      quiet,
      writeOutput: true,
    });

    const registrySummaries = gatherRegistryInfo();
    if (!quiet) {
      if (registrySummaries.length === 0) {
        logger.info("Registry authentication status: (none reported)");
      } else {
        logger.info("Registry authentication status:");
        for (const summary of registrySummaries) {
          const statusEmoji = summary.authenticated ? "✅" : "⚠️";
          logger.info(`  ${statusEmoji} ${summary.name}`);
        }
      }
    }

    const images = Array.from(
      new Set(
        statResult.generatedServices
          .map((service) => service.imageReference ?? service.imageTag)
          .filter((tag): tag is string => typeof tag === "string" && tag.length > 0),
      ),
    );
    if (!quiet) {
      if (images.length === 0) {
        logger.info("No image tags produced during stat phase");
      } else {
        const availability = checkImageAvailability(images);
        logger.info("Image availability checks:");
        for (const entry of availability) {
          const localStatus = entry.local ? "✅" : "❌";
          const remoteStatus = entry.remote ? "✅" : "❌";
          logger.info(`  ${entry.image} -> local ${localStatus} remote ${remoteStatus}`);
        }
      }
    }

    if (!skipBake) {
      logger.info("Checking docker buildx bake availability...");
      const bakeAvailability = await DockerBakeExecutor.checkBakeAvailability();

      if (!bakeAvailability.available) {
        console.error(`❌ ${bakeAvailability.error}`);
        process.exit(1);
      }

      logger.info("Executing docker buildx bake...");
      const bakeResult = await executeBake(
        {
          configFile: resolved.path,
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
        process.exit(bakeResult.exitCode ?? 1);
      }

      logger.success("✅ Docker bake completed successfully");
    } else if (!quiet) {
      logger.info("Skipping bake stage (--skip-bake)");
    }

    if (!skipUp) {
      const serviceNames = statResult.generatedServices.map((service) => service.name);
      const overrideYaml = generateComposeOverridesYaml(serviceNames, pullPolicy);
      const overridePath = resolve(
        dirname(resolved.path),
        "docker-compose.orcka.override.yml",
      );

      writeFileSync(overridePath, overrideYaml, "utf-8");
      logger.info(`Generated compose override: ${overridePath}`);

      const { composeFile, checked } = locateComposeFile(
        resolved.path,
        statResult.projectContext,
      );

      logger.verbose(`Compose file search paths: ${checked.join(", ")}`);

      if (!composeFile) {
        console.error(
          `❌ Could not find a docker compose file. Checked: ${checked.join(", ")}`,
        );
        process.exit(1);
      }

      logger.info(`Using compose file: ${composeFile}`);

      runComposeUp({
        composeFiles: [composeFile, overridePath],
        quiet,
      });
      logger.success("✅ Docker compose up completed");
    } else if (!quiet) {
      logger.info("Skipping compose up stage (--skip-up)");
    }
  } catch (error) {
    console.error(`Error: ${error}`);
    process.exit(1);
  }
}

async function handleBuildCommand(argv: string[]): Promise<void> {
  try {
    const parsed = parseCommandArguments(argv, BuildCommandConfig);

    if (parsed.help) {
      handleCommandHelp(BUILD_HELP_TEXT);
      return;
    }

    const { verbose, quiet } = parseAndValidateCommonOptions(parsed);
    const skipValidation = Boolean(parsed["skip-validation"]);

    const logger = new Logger({ verbose, quiet });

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

      for (const warning of dockerValidation.warnings) {
        logger.warn(`⚠️  ${warning}`);
      }

      logger.verbose("✅ Docker environment validation passed");
    }

    const fileArg = typeof parsed.file === "string" ? parsed.file : undefined;
    let inputFile: string;

    if (fileArg) {
      inputFile = fileArg;
      if (!quiet) {
        console.log(`Building with configuration: ${inputFile}`);
      }
    } else {
      const discovery = new ConfigDiscovery(logger);
      const discoveryResult = discovery.findConfigFile(".");

      if (!discoveryResult.found || !discoveryResult.filePath) {
        console.error(discovery.getNotFoundMessage("."));
        process.exit(1);
      }

      inputFile = discoveryResult.filePath;
      if (!quiet) {
        console.log(`🔍 Found configuration: ${discoveryResult.fileName}`);
        console.log(`Building with configuration: ${inputFile}`);
      }
    }

    logger.verbose("📊 Calculating docker-sha tags...");
    await runStatCalculation({
      inputFile,
      verbose,
      quiet,
      writeOutput: true,
    });

    logger.verbose("🔍 Checking docker buildx bake availability...");
    const bakeAvailability = await DockerBakeExecutor.checkBakeAvailability();

    if (!bakeAvailability.available) {
      console.error(`❌ ${bakeAvailability.error}`);
      process.exit(1);
    }

    logger.info("🚀 Executing docker buildx bake...");
    const bakeResult = await executeBake(
      {
        configFile: inputFile,
        target: typeof parsed.target === "string" ? parsed.target : undefined,
        extraBakeFiles:
          typeof parsed["extra-bake"] === "string"
            ? [parsed["extra-bake"]]
            : undefined,
        extraComposeFiles:
          typeof parsed["extra-compose"] === "string"
            ? [parsed["extra-compose"]]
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
      process.exit(bakeResult.exitCode ?? 1);
    }

    logger.success("✅ Build completed successfully!");
  } catch (error) {
    console.error(`Error: ${error}`);
    process.exit(1);
  }
}

type CommandHandler = (args: string[]) => Promise<void> | void;

const COMMAND_REGISTRY: Record<string, CommandHandler> = {
  stat: (args) => handleStatCommand(args),
  write: handleWriteCommand,
  modify: handleModifyCommand,
  build: handleBuildCommand,
  workflow: handleWorkflowCommand,
};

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

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    showMainUsage();
    process.exit(0);
  }

  const command = args[0];

  if (command in GLOBAL_FLAGS) {
    GLOBAL_FLAGS[command]!();
    return;
  }

  if (command in COMMAND_REGISTRY) {
    await COMMAND_REGISTRY[command]!(args.slice(1));
    return;
  }

  console.error(`Unknown command: ${command}`);
  showMainUsage();
  process.exit(1);
}

if (require.main === module) {
  main();
}

export { main };
