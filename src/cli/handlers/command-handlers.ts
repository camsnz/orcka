/**
 * Command handler utilities for orcka CLI commands
 */

import { parseArguments } from "../parsers/arg-parser.js";
import {
  parseBooleanOptions,
  validateVerboseQuietOptions,
} from "../utilities/cli-command-utils.js";

/**
 * Common command handler pattern for parsing arguments and validating options
 */
export function parseCommandArguments<T extends Record<string, unknown>>(
  argv: string[],
  config: any,
): T {
  return parseArguments(argv, config) as T;
}

/**
 * Handle help display for commands
 */
export function handleCommandHelp(helpText: string): void {
  console.log(helpText);
  process.exit(0);
}

/**
 * Parse and validate common CLI options (verbose, quiet)
 */
export function parseAndValidateCommonOptions(
  result: Record<string, unknown>,
): {
  verbose: boolean;
  quiet: boolean;
} {
  const { verbose, quiet } = parseBooleanOptions(result);
  validateVerboseQuietOptions(verbose, quiet);
  return { verbose, quiet };
}

/**
 * Standard help text for validate command
 */
export const VALIDATE_HELP_TEXT = `
Usage: orcka validate [options]

Validate docker-sha.yml configuration files for syntax and consistency.

Options:
  --file <path>     Path to docker-sha.yml file (auto-discovered if not specified)
  --verbose         Show detailed configuration information
  --help            Show this help message

Examples:
  orcka validate                    # Validate auto-discovered config
  orcka validate --file orcka.yml   # Validate specific file
  orcka validate --verbose          # Show detailed output
`;

/**
 * Standard help text for calculate command
 */
export const CALCULATE_HELP_TEXT = `
Usage: orcka calculate [options]

Calculate docker-sha tags and generate HCL file with TAG_VER variables.

Options:
  --file <path>                        Path to orcka configuration file (optional, auto-detected if not provided).
  --dotfile <path>                     Generate GraphViz DOT file for dependency visualization.
  --ascii                              Display ASCII tree visualization of dependencies.
  --verbose, -v                        Output detailed information about the calculation process.
  --quiet, -q                          Suppress all output except errors.
  --help                              Show this help message.

Examples:
  orcka calculate
  orcka calculate --file docker-sha.yml
  orcka calculate --dotfile services.dot
  orcka calculate --ascii
  orcka calculate --verbose
  orcka calculate --quiet
`;

/**
 * Standard help text for modify command
 */
export const MODIFY_HELP_TEXT = `
Usage: orcka modify [options]

Modify docker-compose.yml files to use calculated TAG_VER variables.

Options:
  --file <path>                        Path to docker-compose.yml file to modify (required).
  --verbose, -v                        Output detailed information about the modification process.
  --help                              Show this help message.

Examples:
  orcka modify --file docker-compose.yml
  orcka modify --file docker-compose.yml --verbose
`;

/**
 * Standard help text for build command
 */
export const BUILD_HELP_TEXT = `
Usage: orcka build [options]

Build Docker images using docker buildx bake with orcka integration.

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
`;

