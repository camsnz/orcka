/**
 * Command configurations for orcka CLI using the reusable argument parser
 */

import type { CommandConfig } from "./arg-parser.js";
import { CommonArgs } from "./arg-parser.js";

export const ValidateCommandConfig: CommandConfig = {
  name: "validate",
  args: {
    file: CommonArgs.file,
    help: CommonArgs.help,
    verbose: {
      names: ["--verbose", "-v"],
      description:
        "Output detailed information about the interpreted configuration",
      hasValue: false,
      required: false,
    },
  },
  examples: [
    "orcka validate",
    "orcka validate --file docker-sha.yml",
    "orcka validate --verbose",
  ],
};

export const CalculateCommandConfig: CommandConfig = {
  name: "calculate",
  args: {
    file: CommonArgs.file,
    help: CommonArgs.help,
    dotfile: {
      names: ["--dotfile"],
      description:
        "Generate DOT file for visualizing service relationships and rebuild criteria",
      hasValue: true,
      required: false,
    },
    ascii: {
      names: ["--ascii"],
      description:
        "Display ASCII tree visualization of service dependencies and rebuild criteria",
      hasValue: false,
      required: false,
    },
    verbose: {
      names: ["--verbose", "-v"],
      description: "Output detailed information about each step of the process",
      hasValue: false,
      required: false,
    },
    quiet: {
      names: ["--quiet", "-q"],
      description: "Suppress all output except errors",
      hasValue: false,
      required: false,
    },
  },
  examples: [
    "orcka calculate",
    "orcka calculate --file docker-sha.yml",
    "orcka calculate --dotfile services.dot",
    "orcka calculate --ascii",
    "orcka calculate --verbose",
    "orcka calculate --quiet",
  ],
};

export const ModifyCommandConfig: CommandConfig = {
  name: "modify",
  args: {
    file: {
      names: ["--file", "-f"],
      description: "Path to docker-compose.yml file to modify",
      hasValue: true,
      required: true,
    },
    help: CommonArgs.help,
    verbose: {
      names: ["--verbose", "-v"],
      description: "Output detailed information about modifications",
      hasValue: false,
      required: false,
    },
  },
  examples: [
    "orcka modify --file docker-compose.yml",
    "orcka modify -f docker-compose.yml --verbose",
  ],
};

export const BuildCommandConfig: CommandConfig = {
  name: "build",
  args: {
    file: CommonArgs.file,
    help: CommonArgs.help,
    target: {
      names: ["--target", "-t"],
      description:
        "Specific target to build (optional, builds all targets if not specified)",
      hasValue: true,
      required: false,
    },
    "extra-bake": {
      names: ["--extra-bake"],
      description: "Additional bake files to include in the build",
      hasValue: true,
      required: false,
    },
    "extra-compose": {
      names: ["--extra-compose"],
      description: "Additional compose files to include in the build",
      hasValue: true,
      required: false,
    },
    "skip-validation": {
      names: ["--skip-validation"],
      description: "Skip Docker environment validation",
      hasValue: false,
      required: false,
    },
    verbose: {
      names: ["--verbose", "-v"],
      description: "Output detailed information about the build process",
      hasValue: false,
      required: false,
    },
    quiet: {
      names: ["--quiet", "-q"],
      description: "Suppress all output except errors",
      hasValue: false,
      required: false,
    },
  },
  examples: [
    "orcka build",
    "orcka build --file orcka.yaml",
    "orcka build --target web-app",
    "orcka build --extra-bake additional.hcl",
    "orcka build --verbose",
  ],
};
