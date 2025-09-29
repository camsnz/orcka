import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parse as yamlParse } from "yaml";
import {
  buildDependencyMap,
  generateDotFile,
} from "../../generators/dot/dot-file-generator.js";
import { generateCalculatedHcl as generateHcl } from "../../generators/hcl/hcl-generator.js";
import { AsciiTreeGenerator } from "../../generators/reports/ascii-tree-generator.js";
import type {
  DockerBakeTarget,
  DockerShaCalculateOnConfig,
  DockerShaConfig,
} from "../../types.js";
import { HclParser } from "../../utils/file/hcl-parser.js";
import { Logger } from "../../utils/logging/logger.js";
import {
  buildDependencyTree,
  buildImageAncestryTree,
  CyclicDependencyError,
  getServicesInDependencyOrder,
} from "../dependencies/dependency-calculator.js";
import { validateDockerShaFile } from "../validation/docker-sha-validator.js";
import {
  validateTargetsAndVariables,
  type ParsedBakeConfig
} from "../validation/target-validator.js";
import { displayFilesSection, collectCalculationFiles } from "../../utils/formatting/files-display.js";
import { displayTargetsSection, formatCalculationCriteria, type TargetDisplayData } from "../../utils/formatting/targets-display.js";

/**
 * Main calculate function that processes docker-sha.yml and generates the HCL output file.
 */
interface CalculateDockerShaOptions {
  inputFile: string;
  dotFile?: string;
  ascii?: boolean;
  verbose?: boolean;
  quiet?: boolean;
}

interface CalculateDockerShaResult {
  success: boolean;
  outputFile: string;
  servicesCalculated: number;
  generatedServices: Array<{ name: string; varName: string; imageTag: string }>;
  errors?: string[];
}

export async function calculateDockerSha(
  options: CalculateDockerShaOptions,
): Promise<CalculateDockerShaResult> {
  const logger = new Logger({
    verbose: options.verbose ?? false,
    quiet: options.quiet ?? false,
  });
  const projectDir = dirname(options.inputFile);
  let config: DockerShaConfig;
  let outputFile = "";

  logger.verbose(`Starting docker-sha calculation for: ${options.inputFile}`);

  try {
    // 1. Validate the docker-sha.yml file
    logger.verbose("Validating docker-sha.yml configuration...");
    const validationResult = await validateDockerShaFile(options.inputFile);
    if (!validationResult.valid) {
      for (const error of validationResult.errors) {
        logger.error(`Validation error: ${error.message}`);
      }
      return {
        success: false,
        outputFile: "",
        servicesCalculated: 0,
        generatedServices: [],
        errors: validationResult.errors.map((e) => e.message),
      };
    }
    logger.verbose("✓ Configuration validation passed");

    // 2. Parse the main docker-sha.yml configuration file
    logger.verbose("Parsing docker-sha.yml configuration...");
    const shaFileContent = readFileSync(options.inputFile, "utf-8");
    config = yamlParse(shaFileContent);

    // Calculate context directory - resolve relative to docker-sha.yml location
    const contextDir = join(projectDir, config.project?.context || ".");
    outputFile = join(contextDir, config.project?.write || "docker-sha.hcl");
    logger.verbose(`Context directory: ${contextDir}`);
    logger.verbose(`Output file: ${outputFile}`);

    // 3. Read and parse all bake files specified in the project config
    logger.verbose(`Processing ${config.project.bake.length} bake file(s)...`);
    const allBakeTargets: Record<string, DockerBakeTarget> = {};
    const bakeFileContents = new Map<string, string>();
    const parsedBakeConfigs = new Map<string, ParsedBakeConfig>();
    for (const bakeFile of config.project.bake) {
      const bakeFilePath = join(contextDir, bakeFile);
      logger.verbose(`Reading bake file: ${bakeFile}`);
      try {
        const bakeFileContent = readFileSync(bakeFilePath, "utf-8");
        bakeFileContents.set(bakeFilePath, bakeFileContent);
        
        // Use centralized HCL parser
        const parseResult = await HclParser.parseHclFile(bakeFilePath, bakeFile, {
          useFallback: false,
          silent: false
        });
        
        if (!parseResult.success) {
          logger.error(`HCL parsing failed for ${bakeFile}: ${parseResult.error}`);
        }
        
        const bakeConfig = parseResult.success && parseResult.data 
          ? parseResult.data 
          : { target: {} as Record<string, DockerBakeTarget> };

        // Store parsed bake config for target validation
        parsedBakeConfigs.set(bakeFile, bakeConfig);

        if (bakeConfig?.target) {
          const targetCount = Object.keys(bakeConfig.target).length;
          logger.verbose(`Found ${targetCount} target(s) in ${bakeFile}`);

          // Only add entries that are actually targets (have dockerfile or other target properties)
          for (const [targetName, targetConfig] of Object.entries(
            bakeConfig.target,
          )) {
            // Filter out invalid target names that contain parentheses or other invalid characters
            // This handles HCL parser bugs where variable references get incorrectly parsed as targets
            if (targetName.includes(")") || targetName.includes("(")) {
              logger.verbose(
                `Skipping invalid target name with parentheses: ${targetName}`,
              );
              continue;
            }

            if (targetConfig && typeof targetConfig === "object") {
              allBakeTargets[targetName] = targetConfig;
            } else {
              logger.verbose(`Skipping invalid target: ${targetName}`);
            }
          }
        }
      } catch (e) {
        throw new Error(
          `Failed to read or parse bake file: ${bakeFilePath}: ${e}`,
        );
      }
    }

    // Display files being read (unless quiet mode)
    if (!options.quiet) {
      const filesData = collectCalculationFiles(
        options.inputFile,
        config.project.bake,
        [] // No compose files in calculate command
      );
      displayFilesSection(filesData);
    }

    // 4. Validate targets and TAG_VER variables
    logger.verbose("Validating targets and TAG_VER variables...");
    const validationErrors = validateTargetsAndVariables(
      config,
      allBakeTargets,
      parsedBakeConfigs,
    );
    if (validationErrors.length > 0) {
      return {
        success: false,
        outputFile,
        servicesCalculated: 0,
        generatedServices: [],
        errors: validationErrors,
      };
    }

    // 5. Build dependency tree and detect cycles
    logger.verbose("Building dependency tree...");
    const dependencyTree = buildDependencyTree(allBakeTargets);
    const servicesInOrder = getServicesInDependencyOrder(dependencyTree);
    logger.verbose(
      `Services in dependency order: ${servicesInOrder.join(", ")}`,
    );

    // 6. Generate the HCL output content
    logger.verbose("Generating calculated HCL content...");
    const { hclOutput, generatedServices } = await generateHcl(
      config,
      allBakeTargets,
      servicesInOrder,
      contextDir,
      logger,
      buildHashInput,
    );

    // Display targets section (unless quiet mode)
    if (!options.quiet) {
      const targetsData: TargetDisplayData[] = generatedServices.map(service => ({
        name: service.name,
        calculationCriteria: formatCalculationCriteria(config.targets[service.name]?.calculate_on),
        tagVer: service.imageTag,
      }));
      displayTargetsSection(targetsData);
    }

    // 7. Write the HCL output file with header
    logger.verbose(`Writing output to: ${outputFile}`);
    const headerContent = `## ############################################################################
## This file is generated by orcka, and can be empty by default.
## orcka sets TAG values calculated according to criteria specified in
## docker-sha.yml and service ancestry (target.depends_on) in docker-bake.hcl
## ############################################################################

`;
    const finalOutput = headerContent + hclOutput;
    writeFileSync(outputFile, finalOutput, "utf-8");
    logger.success(`Generated ${outputFile}`);

    // 8. Generate dotfile if requested
    if (options.dotFile) {
      logger.verbose(`Generating DOT file: ${options.dotFile}`);
      // Use image ancestry tree for DOT files to show build dependencies
      const dotDependencyTree = buildImageAncestryTree(allBakeTargets);
      generateDotFile(config, dotDependencyTree, options.dotFile);
      logger.success(`Generated ${options.dotFile}`);
    }

    // 9. Generate ASCII tree if requested
    if (options.ascii) {
      logger.verbose("Generating ASCII tree visualization...");
      const treeGenerator = new AsciiTreeGenerator();
      const dependencyMap = buildDependencyMap(dependencyTree);
      const asciiTree = treeGenerator.generateTree(
        allBakeTargets,
        dependencyMap,
        options.inputFile,
        config.project.bake,
      );
      console.log(asciiTree);
    }

    // Log service summary
    logger.logServiceSummary(generatedServices);

    return {
      success: true,
      outputFile,
      servicesCalculated: generatedServices.length,
      generatedServices,
    };
  } catch (error) {
    if (error instanceof CyclicDependencyError) {
      const errorMsg = `Cyclic dependencies detected: ${error.cycles
        .map((cycle) => cycle.join(" -> "))
        .join(", ")}`;
      logger.error(errorMsg);
      return {
        success: false,
        outputFile,
        servicesCalculated: 0,
        generatedServices: [],
        errors: [errorMsg],
      };
    }

    const errorMsg = error instanceof Error ? error.message : String(error);
    logger.error(errorMsg);
    return {
      success: false,
      outputFile,
      servicesCalculated: 0,
      generatedServices: [],
      errors: [errorMsg],
    };
  }
}

/**
 * Builds the string input for hashing based on various criteria.
 */
async function buildHashInput(
  bakeTarget: DockerBakeTarget,
  calculateOn: DockerShaCalculateOnConfig | undefined,
  resolvedTags: Map<string, string>,
  projectDir: string,
  logger: Logger,
  serviceName: string,
): Promise<string> {
  const hashParts: string[] = [];

  // 1. Dockerfile content
  if (bakeTarget.dockerfile) {
    try {
      const dockerfilePath = join(
        bakeTarget.context ?? ".",
        bakeTarget.dockerfile,
      );
      const dockerfileContent = readFileSync(
        join(projectDir, dockerfilePath),
        "utf-8",
      );
      hashParts.push(`dockerfile:${dockerfileContent}`);
      logger.logServiceProcessing(
        serviceName,
        "Added dockerfile content to hash",
      );
    } catch {
      hashParts.push(`dockerfile-path:${bakeTarget.dockerfile}`);
      logger.logServiceProcessing(
        serviceName,
        "Added dockerfile path to hash (content not readable)",
      );
    }
  }

  // 2. Build args
  if (bakeTarget.args) {
    const sortedArgs = Object.keys(bakeTarget.args).sort();
    for (const key of sortedArgs) {
      hashParts.push(`arg:${key}=${bakeTarget.args[key]}`);
    }
  }

  // 3. Resolved dependency tags
  if (bakeTarget.depends_on) {
    const sortedDeps = [...bakeTarget.depends_on].sort();
    for (const dep of sortedDeps) {
      const resolvedTag = resolvedTags.get(dep);
      if (resolvedTag) {
        hashParts.push(`dep:${dep}=${resolvedTag}`);
      }
    }
  }

  // 4. Context TAG_VER values (if contexts reference other targets)
  if (bakeTarget.contexts && typeof bakeTarget.contexts === "object") {
    const sortedContexts = Object.keys(bakeTarget.contexts).sort();
    for (const contextKey of sortedContexts) {
      const contextValue = bakeTarget.contexts[contextKey];
      // Check if the context value references another target's TAG_VER
      const resolvedContextTag = resolvedTags.get(contextValue);
      if (resolvedContextTag) {
        hashParts.push(`context:${contextKey}=${resolvedContextTag}`);
        logger.logServiceProcessing(
          serviceName,
          `Added context dependency: ${contextKey}=${resolvedContextTag}`,
        );
      } else {
        // Include the context value itself in the hash
        hashParts.push(`context:${contextKey}=${contextValue}`);
      }
    }
  }

  // 5. `calculate_on` criteria from docker-sha.yml
  if (calculateOn) {
    // Files
    if (calculateOn.files) {
      for (const filePath of calculateOn.files) {
        try {
          const fileContent = readFileSync(join(projectDir, filePath), "utf-8");
          hashParts.push(`file:${filePath}:${fileContent}`);
        } catch {
          hashParts.push(`file-path:${filePath}`);
        }
      }
    }

    // JQ
    if (calculateOn.jq) {
      try {
        const jqFileContent = readFileSync(
          join(projectDir, calculateOn.jq.filename),
          "utf-8",
        );
        hashParts.push(
          `jq:${calculateOn.jq.filename}:${calculateOn.jq.selector}:${jqFileContent}`,
        );
      } catch {
        hashParts.push(
          `jq-path:${calculateOn.jq.filename}:${calculateOn.jq.selector}`,
        );
      }
    }

    // Period
    if (calculateOn.period) {
      if (typeof calculateOn.period === "string") {
        hashParts.push(`period:${calculateOn.period}`);
      } else if (
        typeof calculateOn.period === "object" &&
        "unit" in calculateOn.period
      ) {
        const periodNumber =
          "number" in calculateOn.period ? calculateOn.period.number : "";
        hashParts.push(`period:${calculateOn.period.unit}:${periodNumber}`);
      }
    }

    // Always
    if (calculateOn.always) {
      hashParts.push("always:true");
    }
  }

  return hashParts.join("\n");
}
