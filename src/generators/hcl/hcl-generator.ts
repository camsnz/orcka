/**
 * HCL file generation utilities for docker-sha calculator
 * Handles HCL variable generation, alignment, and formatting
 */

import { createHash } from "node:crypto";
import type {
  DockerBakeTarget,
  DockerShaCalculateOnConfig,
  DockerShaConfig,
} from "../../types.js";
import { formatTimestamp } from "../../utils/formatting/timestamp-formatter.js";
import type { Logger } from "../../utils/logging/logger.js";

/**
 * Generated service information
 */
export interface GeneratedService {
  name: string;
  varName: string;
  imageTag: string;
}

/**
 * Result of HCL generation
 */
interface HclGenerationResult {
  hclOutput: string;
  generatedServices: GeneratedService[];
}

/**
 * Configuration for HCL generation
 */
export interface HclGenerationConfig {
  /** Whether to include PULL_POLICY variables */
  includePullPolicy?: boolean;
  /** Default pull policy value */
  defaultPullPolicy?: string;
  /** Whether to align variable assignments */
  alignVariables?: boolean;
}

/**
 * Default configuration for HCL generation
 */
export const DEFAULT_HCL_CONFIG: HclGenerationConfig = {
  includePullPolicy: true,
  defaultPullPolicy: "never",
  alignVariables: true,
};

/**
 * Generates the HCL content with calculated image tags.
 */
export async function generateCalculatedHcl(
  config: DockerShaConfig,
  bakeTargets: Record<string, DockerBakeTarget>,
  servicesInOrder: string[],
  projectDir: string,
  logger: Logger,
  buildHashInputFn: (
    bakeTarget: DockerBakeTarget,
    calculateOn: DockerShaCalculateOnConfig | undefined,
    resolvedTags: Map<string, string>,
    projectDir: string,
    logger: Logger,
    serviceName: string,
  ) => Promise<string>,
  hclConfig: HclGenerationConfig = DEFAULT_HCL_CONFIG,
): Promise<HclGenerationResult> {
  const resolvedTags = new Map<string, string>();
  const generatedServices: GeneratedService[] = [];

  // Get current timestamp for all targets
  const currentTime = new Date();

  for (const serviceName of servicesInOrder) {
    const serviceResult = await processService(
      serviceName,
      config,
      bakeTargets,
      resolvedTags,
      currentTime,
      projectDir,
      logger,
      buildHashInputFn,
    );

    if (serviceResult) {
      generatedServices.push(serviceResult);
    }
  }

  // Generate HCL output with proper formatting
  const hclOutput = formatHclOutput(generatedServices, hclConfig);

  return { hclOutput, generatedServices };
}

/**
 * Processes a single service and generates its tag information
 */
async function processService(
  serviceName: string,
  config: DockerShaConfig,
  bakeTargets: Record<string, DockerBakeTarget>,
  resolvedTags: Map<string, string>,
  currentTime: Date,
  projectDir: string,
  logger: Logger,
  buildHashInputFn: (
    bakeTarget: DockerBakeTarget,
    calculateOn: DockerShaCalculateOnConfig | undefined,
    resolvedTags: Map<string, string>,
    projectDir: string,
    logger: Logger,
    serviceName: string,
  ) => Promise<string>,
): Promise<GeneratedService | null> {
  const bakeTarget = bakeTargets[serviceName];
  if (!bakeTarget) return null;

  // Additional safety check: ensure this is actually a target, not a variable
  if (typeof bakeTarget !== "object" || bakeTarget === null) {
    logger.verbose(`Skipping non-target entry: ${serviceName}`);
    return null;
  }

  const shaTarget = config.targets[serviceName];

  // Skip calculation if skip_calculate is true
  if (shaTarget?.skip_calculate === true) {
    logger.verbose(
      `Skipping calculation for ${serviceName} (skip_calculate: true)`,
    );
    return null;
  }

  logger.logServiceProcessing(serviceName, "Processing service");

  const hashInput = await buildHashInputFn(
    bakeTarget,
    shaTarget?.calculate_on,
    resolvedTags,
    projectDir,
    logger,
    serviceName,
  );

  const hash = createHash("sha1").update(hashInput).digest("hex");

  // Generate tag version based on period configuration
  const tagVersion = generateTagVersion(
    currentTime,
    shaTarget?.calculate_on?.period,
    hash,
  );

  // Store the full image tag for internal use (with image name)
  const baseTag = bakeTarget.tags?.[0] ?? serviceName;
  const imageName = baseTag.split(":")[0];
  const fullImageTag = `${imageName}:${tagVersion}`;
  resolvedTags.set(serviceName, fullImageTag);

  const varName = generateHclVariableName(serviceName);

  const targetType = shaTarget?.calculate_on ? "configured" : "default";
  logger.logServiceProcessing(
    serviceName,
    `Generated (${targetType})`,
    `${varName} = "${tagVersion}"`,
  );

  return {
    name: serviceName,
    varName,
    imageTag: tagVersion,
  };
}

/**
 * Generates a tag version based on period configuration and hash
 * Always returns a 40-character tag where timestamp replaces the beginning of the hash
 */
export function generateTagVersion(
  currentTime: Date,
  period: DockerShaCalculateOnConfig["period"],
  hash: string,
): string {
  const timestamp = period 
    ? formatTimestamp(currentTime, period)
    : ""; // No period specified - no timestamp
    
  // Handle empty timestamp (e.g., "none" period) - just return the hash
  if (timestamp === "") {
    return hash;
  }
    
  // Calculate how many characters the final timestamp + underscore will take
  const finalTimestampLength = timestamp.length + 1; // +1 for underscore
  
  // Remove the first N characters from the hash (where N = final timestamp length)
  // This ensures the final result is exactly 40 characters
  const hashSuffix = hash.slice(finalTimestampLength);
  
  return `${timestamp}_${hashSuffix}`;
}

/**
 * Generates HCL variable name from service name
 * Converts kebab-case to UPPER_SNAKE_CASE and adds _TAG_VER suffix
 */
export function generateHclVariableName(serviceName: string): string {
  const hclVarName = serviceName.replace(/-/g, "_").toUpperCase();
  return `${hclVarName}_TAG_VER`;
}

/**
 * Generates pull policy variable name from TAG_VER variable name
 */
export function generatePullPolicyVariableName(tagVarName: string): string {
  return tagVarName.replace("_TAG_VER", "_PULL_POLICY");
}

/**
 * Formats HCL output with proper variable alignment
 */
export function formatHclOutput(
  generatedServices: GeneratedService[],
  config: HclGenerationConfig = DEFAULT_HCL_CONFIG,
): string {
  const allVariables: Array<{ name: string; value: string }> = [];

  // Add TAG_VER variables
  for (const service of generatedServices) {
    allVariables.push({
      name: service.varName,
      value: service.imageTag,
    });
  }

  // Add PULL_POLICY variables if enabled
  if (config.includePullPolicy) {
    for (const service of generatedServices) {
      const pullPolicyVarName = generatePullPolicyVariableName(service.varName);
      allVariables.push({
        name: pullPolicyVarName,
        value: config.defaultPullPolicy || "never",
      });
    }
  }

  if (config.alignVariables) {
    return formatAlignedVariables(allVariables);
  } else {
    return formatSimpleVariables(allVariables);
  }
}

/**
 * Formats variables with proper alignment
 */
export function formatAlignedVariables(
  variables: Array<{ name: string; value: string }>,
): string {
  // Calculate maximum variable name length for alignment
  const maxVarNameLength = Math.max(
    ...variables.map((variable) => variable.name.length),
  );

  // Format HCL lines with proper alignment
  const alignedHclLines = variables.map((variable) => {
    const padding = " ".repeat(maxVarNameLength - variable.name.length);
    return `${variable.name}${padding} = "${variable.value}"`;
  });

  return alignedHclLines.join("\n");
}

/**
 * Formats variables without alignment (simple format)
 */
export function formatSimpleVariables(
  variables: Array<{ name: string; value: string }>,
): string {
  return variables
    .map((variable) => `${variable.name} = "${variable.value}"`)
    .join("\n");
}

/**
 * Validates HCL generation configuration
 */
export function validateHclConfig(config: HclGenerationConfig): boolean {
  if (
    config.defaultPullPolicy &&
    typeof config.defaultPullPolicy !== "string"
  ) {
    return false;
  }

  return true;
}

/**
 * Creates HCL generation configuration with defaults
 */
export function createHclConfig(
  overrides: Partial<HclGenerationConfig> = {},
): HclGenerationConfig {
  return {
    ...DEFAULT_HCL_CONFIG,
    ...overrides,
  };
}
