/**
 * Utilities for displaying targets table with calculation criteria and tag_ver
 */

import type { DockerShaCalculateOnConfig } from "../../types.js";
import { Clout } from "@/cli/utilities/clout.js";

export interface TargetDisplayData {
  name: string;
  calculationCriteria: string;
  tagVer: string;
  status?: "success" | "not_found" | "requires_dependency";
  requiredTarget?: string;
}

/**
 * Format calculation criteria for display
 */
export function formatCalculationCriteria(
  calculateOn: DockerShaCalculateOnConfig | undefined,
): string {
  const flags: string[] = [];

  if (!calculateOn) {
    return "A";
  }

  const addFlag = (flag: string) => {
    if (!flags.includes(flag)) {
      flags.push(flag);
    }
  };

  if (calculateOn.files && calculateOn.files.length > 0) {
    addFlag("F");
  }

  if (calculateOn.jq) {
    addFlag("J");
  }

  if (calculateOn.period) {
    if (typeof calculateOn.period === "string") {
      addFlag(calculateOn.period.charAt(0).toUpperCase());
    } else if (calculateOn.period.unit === "none") {
      addFlag("N");
    } else if (calculateOn.period.unit) {
      addFlag(calculateOn.period.unit.charAt(0).toUpperCase());
    } else {
      addFlag("P");
    }
  }

  if (calculateOn.always) {
    addFlag("A");
  }

  if (calculateOn.date) {
    addFlag("D");
  }

  return flags.length > 0 ? flags.join("") : "A";
}

/**
 * Truncate text to fit within column width, adding ellipsis if needed
 */
function truncateText(text: string, maxWidth: number): string {
  if (text.length <= maxWidth) return text;
  return text.slice(0, maxWidth - 3) + "...";
}

/**
 * Display the targets section showing calculation criteria and tag versions
 * Fixed 80-character width table with proper error handling
 */
export function displayTargetsSection(targets: TargetDisplayData[]): void {
  if (targets.length === 0) return;

  // Prepare table data
  const headers = ["Target", "Calc", "Tag"];
  const rows = targets.map((target) => {
    let tagVer = target.tagVer;

    // Handle different statuses
    if (target.status === "not_found") {
      tagVer = "❌ not found";
    } else if (target.status === "requires_dependency") {
      tagVer = `requires ${target.requiredTarget || "dependency"}`;
    }

    return [target.name, target.calculationCriteria, tagVer];
  });

  // Use Clout.table with custom column widths and truncation
  const table = Clout.table(headers, rows, {
    columnWidths: [20, 8, 42],
    align: ["left", "left", "left"],
    border: false,
    truncate: true,
  });

  console.log(table);
}
