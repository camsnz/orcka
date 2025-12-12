import { handleCommandHelp, parseCommandArguments, STATUS_HELP_TEXT } from "@/cli/handlers/command-handlers.js";
import { ScanCommandConfig } from "@/cli/parsers/command-configs.js";
import type { FileStatusInfo, ProjectStatusReport } from "@/status/status-scanner.js";
import { scanProjectStatus } from "@/status/status-scanner.js";

/**
 * Handle the status command - scans the workspace for configuration files and summarises services.
 */
export async function handleScanCommand(argv: string[]): Promise<void> {
  const parsed = parseCommandArguments(argv, ScanCommandConfig);

  if (parsed.help) {
    handleCommandHelp(STATUS_HELP_TEXT);
    return;
  }

  try {
    const report = await scanProjectStatus(process.cwd());
    renderStatusReport(report);
  } catch (error) {
    console.error(`Failed to run status command: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

function renderStatusReport(report: ProjectStatusReport): void {
  console.log(`Scanning directory: ${report.rootDir}`);

  printSection("Orcka Configurations", report.orckaConfigs);
  printSection("Compose Files", report.composeFiles);
  printSection("Bake Files", report.bakeFiles);
}

function printSection(title: string, files: FileStatusInfo[]): void {
  console.log();
  console.log(`${title}:`);

  if (files.length === 0) {
    console.log("  (none found)");
    return;
  }

  for (const file of files) {
    console.log(`  - ${file.relativePath}`);

    if (file.services.length === 0) {
      console.log("    • (no services found)");
    } else {
      for (const service of file.services) {
        console.log(`    • ${service}`);
      }
    }

    for (const error of file.errors) {
      console.log(`    ! ${error}`);
    }
  }
}
