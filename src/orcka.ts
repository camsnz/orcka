#!/usr/bin/env node

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  BUILD_HELP_TEXT,
  MODIFY_HELP_TEXT,
  STAT_HELP_TEXT,
  UP_HELP_TEXT,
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
  UpCommandConfig,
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
import { buildImageAncestryTree, collectDependencyClosure } from "@/core/dependencies/dependency-calculator.js";
import type { CommandConfig } from "@/cli/parsers/arg-parser.js";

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

function parseWithPositionals<T extends Record<string, unknown>>(
  argv: string[],
  config: CommandConfig,
): { parsed: T; positionals: string[] } {
  const optionArgs: string[] = [];
  const positionals: string[] = [];

  const argMap = new Map<string, { key: string; def: (typeof config.args)[string] }>();
  for (const [key, def] of Object.entries(config.args)) {
    for (const name of def.names) {
      argMap.set(name, { key, def });
    }
  }

  let i = 0;
  while (i < argv.length) {
    const token = argv[i];

    if (!token.startsWith("-")) {
      positionals.push(token);
      i++;
      continue;
    }

    optionArgs.push(token);
    const match = argMap.get(token);

    if (match?.def?.hasValue) {
      i++;
      if (i < argv.length) {
        optionArgs.push(argv[i]);

        if (match.def.multiValue) {
          while (i + 1 < argv.length && !argv[i + 1].startsWith("-")) {
            i++;
            optionArgs.push(argv[i]);
          }
        }
      }
    }

    i++;
  }

  const parsed = parseCommandArguments<T>(optionArgs, config);
  return { parsed, positionals };
}

function getOrckaDirectory(projectContext: string): string {
  const directory = resolve(projectContext, ".orcka");
  if (!existsSync(directory)) {
    mkdirSync(directory, { recursive: true });
  }
  return directory;
}

function writeComposeOverrideFile({
  statResult,
  services,
  pullPolicy,
  logger,
  quiet,
}: {
  statResult: Awaited<ReturnType<typeof runStatCalculation>>;
  services: string[];
  pullPolicy: string;
  logger: Logger;
  quiet: boolean;
}): string {
  const orckaDir = getOrckaDirectory(statResult.projectContext);
  const overridePath = join(orckaDir, "docker-compose.orcka.override.yml");
  const overrideYaml = generateComposeOverridesYaml(services, pullPolicy);
  writeFileSync(overridePath, overrideYaml, "utf-8");
  if (!quiet) {
    logger.info(`Generated compose override: ${overridePath}`);
  }
  return overridePath;
}

function resolveComposeFilesPaths({
  statResult,
  configPath,
  logger,
  quiet,
}: {
  statResult: Awaited<ReturnType<typeof runStatCalculation>>;
  configPath: string;
  logger: Logger;
  quiet: boolean;
}): string[] {
  const baseDir = statResult.projectContext;
  const configured = statResult.composeFiles.map((file) => resolve(baseDir, file));
  const existing = configured.filter((file) => existsSync(file));
  const missing = configured.filter((file) => !existsSync(file));

  if (missing.length > 0 && !quiet) {
    for (const file of missing) {
      logger.warn(`Missing compose file referenced in configuration: ${file}`);
    }
  }

  if (existing.length > 0) {
    if (!quiet) {
      for (const file of existing) {
        logger.info(`Using compose file: ${file}`);
      }
    }
    return existing;
  }

  const { composeFile, checked } = locateComposeFile(configPath, statResult.projectContext);
  if (!composeFile) {
    console.error(`❌ Could not find a docker compose file. Checked: ${checked.join(", ")}`);
    process.exit(1);
  }

  logger.verbose(`Compose file search paths: ${checked.join(", ")}`);

  if (!quiet) {
    logger.info(`Using compose file: ${composeFile}`);
  }

  return [composeFile];
}

function reportImageAvailability(
  statResult: Awaited<ReturnType<typeof runStatCalculation>>,
  logger: Logger,
  quiet: boolean,
): void {
  if (quiet) {
    return;
  }

  const images = Array.from(
    new Set(
      statResult.generatedServices
        .map((service) => service.imageReference || service.imageTag)
        .filter((tag) => typeof tag === "string" && tag.length > 0),
    ),
  );

  if (images.length === 0) {
    logger.info("No image tags produced during stat phase");
    return;
  }

  const availability = checkImageAvailability(images);
  logger.info("Image availability checks:");
  for (const entry of availability) {
    const localStatus = entry.local ? "✅" : "❌";
    const remoteStatus = entry.remote ? "✅" : "❌";
    logger.info(`  ${entry.image} -> local ${localStatus} remote ${remoteStatus}`);
  }
}

async function runStatCalculation({
  inputFile,
  dotFile,
  ascii,
  verbose,
  quiet,
  writeOutput = true,
  serviceFilter,
}: {
  inputFile: string;
  dotFile?: string;
  ascii?: boolean;
  verbose: boolean;
  quiet: boolean;
  writeOutput?: boolean;
  serviceFilter?: string[] | Set<string>;
}) {
  const result = await calculateDockerSha({
    inputFile,
    dotFile,
    ascii,
    verbose,
    quiet,
    writeOutput,
    serviceFilter,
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
    const logger = new Logger({ verbose, quiet });

    if (!quiet && options.invokedByDefault) {
      console.log(
        "ℹ️  Running default stat command. Use `orcka stat --help` for options.",
      );
    }

    const resolved = resolveConfigFile(fileArg, quiet);

    if (!quiet) {
      console.log(`Calculating docker-sha configuration from: ${resolved.path}`);
    }

    const statResult = await runStatCalculation({
      inputFile: resolved.path,
      dotFile,
      ascii,
      verbose,
      quiet,
      writeOutput: false,
    });
    reportImageAvailability(statResult, logger, quiet);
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

async function handleUpCommand(argv: string[]): Promise<void> {
  try {
    const { parsed, positionals } = parseWithPositionals(argv, UpCommandConfig);

    if (parsed.help) {
      handleCommandHelp(UP_HELP_TEXT);
      return;
    }

    const { verbose, quiet } = parseAndValidateCommonOptions(parsed);
    const logger = new Logger({ verbose, quiet });

    const fileArg = typeof parsed.file === "string" ? parsed.file : undefined;
    const pullPolicy =
      typeof parsed["pull-policy"] === "string" ? parsed["pull-policy"] : "never";
    const selectedServices = positionals;
    const serviceFilter = selectedServices.length > 0 ? selectedServices : undefined;

    const resolved = resolveConfigFile(fileArg, quiet);

    const statResult = await runStatCalculation({
      inputFile: resolved.path,
      verbose,
      quiet,
      writeOutput: true,
      serviceFilter,
    });

    reportImageAvailability(statResult, logger, quiet);

    const serviceNamesForOverride = Array.from(
      new Set(statResult.generatedServices.map((service) => service.name)),
    ).sort();

    const overridePath = writeComposeOverrideFile({
      statResult,
      services: serviceNamesForOverride,
      pullPolicy,
      logger,
      quiet,
    });

    const composeFiles = resolveComposeFilesPaths({
      statResult,
      configPath: resolved.path,
      logger,
      quiet,
    });

    const servicesToStart =
      selectedServices.length > 0 ? Array.from(new Set(selectedServices)) : undefined;

    runComposeUp({
      composeFiles: [...composeFiles, overridePath],
      quiet,
      services: servicesToStart,
      detached: statResult.project.runtime?.background === true,
    });

    logger.success("✅ Docker compose up completed");
  } catch (error) {
    console.error(`Error: ${error}`);
    process.exit(1);
  }
}

async function handleWorkflowCommand(argv: string[]): Promise<void> {
  try {
    const { parsed, positionals } = parseWithPositionals(argv, WorkflowCommandConfig);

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

    const selectedServices = new Set<string>();
    for (const token of positionals) {
      selectedServices.add(token);
    }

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
      serviceFilter: selectedServices.size > 0 ? Array.from(selectedServices) : undefined,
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

    reportImageAvailability(statResult, logger, quiet);

    if (!skipBake) {
      logger.info("Checking docker buildx bake availability...");
      const bakeAvailability = await DockerBakeExecutor.checkBakeAvailability();

      if (!bakeAvailability.available) {
        console.error(`❌ ${bakeAvailability.error}`);
        process.exit(1);
      }

      const buildTargets =
        selectedServices.size === 0
          ? undefined
          : Array.from(
              collectDependencyClosure(
                buildImageAncestryTree(statResult.bakeTargets),
                selectedServices,
              ),
            ).sort();

      logger.info("Executing docker buildx bake...");
      const bakeResult = await executeBake(
        {
          configFile: resolved.path,
          targets: buildTargets,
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
      const serviceNamesForOverride = Array.from(
        new Set(statResult.generatedServices.map((service) => service.name)),
      ).sort();

      const overridePath = writeComposeOverrideFile({
        statResult,
        services: serviceNamesForOverride,
        pullPolicy,
        logger,
        quiet,
      });

      const composeFiles = resolveComposeFilesPaths({
        statResult,
        configPath: resolved.path,
        logger,
        quiet,
      });

      const servicesToStart =
        selectedServices.size > 0 ? Array.from(selectedServices) : undefined;

      runComposeUp({
        composeFiles: [...composeFiles, overridePath],
        quiet,
        services: servicesToStart,
        detached: statResult.project.runtime?.background === true,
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
    const { parsed, positionals } = parseWithPositionals(argv, BuildCommandConfig);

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
    const pullPolicy =
      typeof parsed["pull-policy"] === "string" ? parsed["pull-policy"] : "never";

    const resolved = resolveConfigFile(fileArg, quiet);
    if (!quiet) {
      console.log(`Building with configuration: ${resolved.path}`);
    }

    const selectedServices = new Set<string>();
    const positionalTokens = [...positionals];
    const shouldRunUp = positionalTokens[0] === "up";
    if (shouldRunUp) {
      positionalTokens.shift();
    }

    for (const token of positionalTokens) {
      selectedServices.add(token);
    }

    if (typeof parsed.target === "string" && parsed.target.length > 0) {
      selectedServices.add(parsed.target);
    }

    const serviceFilter =
      selectedServices.size > 0 ? Array.from(selectedServices) : undefined;

    const statResult = await runStatCalculation({
      inputFile: resolved.path,
      verbose,
      quiet,
      writeOutput: true,
      serviceFilter,
    });

    reportImageAvailability(statResult, logger, quiet);

    const serviceNamesForOverride = Array.from(
      new Set(statResult.generatedServices.map((service) => service.name)),
    ).sort();

    let overridePath: string | undefined;
    const shouldWriteOverride =
      statResult.project.buildtime?.apply_compose_tags === true || shouldRunUp;

    if (shouldWriteOverride) {
      overridePath = writeComposeOverrideFile({
        statResult,
        services: serviceNamesForOverride,
        pullPolicy,
        logger,
        quiet,
      });
    }

    logger.verbose("🔍 Checking docker buildx bake availability...");
    const bakeAvailability = await DockerBakeExecutor.checkBakeAvailability();

    if (!bakeAvailability.available) {
      console.error(`❌ ${bakeAvailability.error}`);
      process.exit(1);
    }

    const buildTargets = (() => {
      if (selectedServices.size === 0) {
        return undefined;
      }
      const ancestryTree = buildImageAncestryTree(statResult.bakeTargets);
      return Array.from(
        collectDependencyClosure(ancestryTree, selectedServices),
      ).sort();
    })();

    logger.info("🚀 Executing docker buildx bake...");
    const bakeResult = await executeBake(
      {
        configFile: resolved.path,
        targets: buildTargets,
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

    if (shouldRunUp) {
      const ensuredOverridePath =
        overridePath ??
        writeComposeOverrideFile({
          statResult,
          services: serviceNamesForOverride,
          pullPolicy,
          logger,
          quiet,
        });

      const composeFiles = resolveComposeFilesPaths({
        statResult,
        configPath: resolved.path,
        logger,
        quiet,
      });

      const servicesToStart =
        selectedServices.size > 0 ? Array.from(selectedServices) : undefined;

      runComposeUp({
        composeFiles: [...composeFiles, ensuredOverridePath],
        quiet,
        services: servicesToStart,
        detached: statResult.project.runtime?.background === true,
      });

      logger.success("✅ Docker compose up completed");
    }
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
  up: handleUpCommand,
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
