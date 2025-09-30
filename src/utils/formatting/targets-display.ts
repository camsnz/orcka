/**
 * Utilities for displaying targets table with calculation criteria and tag_ver
 */

import type { DockerShaCalculateOnConfig } from "../../types.js";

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
  
  // Fixed column widths for 80-char table: 18 + 3 + 15 + 3 + 40 + 1 = 80
  const nameWidth = 18;
  const criteriaWidth = 6;
  const tagVerWidth = 40;
  
  // Display table
  for (const target of targets) {
    const name = truncateText(target.name, nameWidth);
    const criteria = truncateText(target.calculationCriteria, criteriaWidth);
    let tagVer = target.tagVer;
    
    // Handle different statuses
    if (target.status === "not_found") {
      tagVer = "❌ not found";
    } else if (target.status === "requires_dependency") {
      tagVer = `requires ${target.requiredTarget || "dependency"}`;
    }
    
    // Ensure tagVer fits in its column
    tagVer = truncateText(tagVer, tagVerWidth);
    
    const paddedName = name.padEnd(nameWidth);
    const paddedCriteria = criteria.padEnd(criteriaWidth);
    const paddedTagVer = tagVer.padEnd(tagVerWidth);
    
    console.log(`${paddedName} | ${paddedCriteria} | ${paddedTagVer}`);
  }
}
