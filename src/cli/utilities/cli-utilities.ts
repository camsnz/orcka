/**
 * CLI utilities for orcka - banner, version, and usage display functions
 */

// Build info - will be replaced during build
const BUILD_INFO = {
  buildDate: "${BUILD_DATE}",
  gitSha: "${GIT_SHA}",
  gitBranch: "${GIT_BRANCH}",
  repoUrl: "https://github.com/camsnz/orcka",
};

/**
 * Generate the orcka banner string
 */
export function orckaBanner(): string {
  return `
--------------------------------------------------------------------------
Orca: orchestrate docker/compose/bake with advanced shasum-tag integration
--------------------------------------------------------------------------`;
}

/**
 * Display version information
 */
export function showVersion(): void {
  console.log(orckaBanner());
  console.log(`orcka version ${BUILD_INFO.gitSha}`);
  console.log(`Built: ${BUILD_INFO.buildDate}`);
  console.log(`Branch: ${BUILD_INFO.gitBranch}`);
  console.log(`Source: ${BUILD_INFO.repoUrl}`);
}

/**
 * Display main usage information for the CLI tool
 */
export function showMainUsage(): void {
  console.log(orckaBanner());
  console.log(`
Usage: orcka [command] [options]

Commands:
  calculate    Calculate docker-sha tags and generate HCL file
  validate     Validate docker-sha.yml configuration
  modify       Modify docker-compose.yml with calculated tags
  build        Build docker images using calculated tags

Global Options:
  --help, -h   Show this help message
  --version, -v Show version information

Examples:
  orcka calculate                    # Calculate tags from auto-discovered config
  orcka calculate --file orcka.yml   # Calculate from specific config file
  orcka validate                     # Validate auto-discovered config
  orcka build --target web           # Build specific target with calculated tags

For command-specific help, use: orcka [command] --help
`);
}

/**
 * Display validate subcommand usage information
 */
export function showValidateUsage(): void {
  console.log(`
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
`);
}

/**
 * Configuration for build info replacement during build process
 */
export const BUILD_INFO_CONFIG = BUILD_INFO;
