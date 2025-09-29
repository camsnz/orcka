/**
 * Utilities for displaying targets table with calculation criteria and tag_ver
 */

import type { DockerShaCalculateOnConfig } from "../../types.js";

export interface TargetDisplayData {
  name: string;
  calculationCriteria: string;
  tagVer: string;
}

/**
 * Format calculation criteria for display
 */
export function formatCalculationCriteria(calculateOn: DockerShaCalculateOnConfig | undefined): string {
  if (!calculateOn) return "always";
  
  const criteria: string[] = [];
  
  if (calculateOn.period) {
    if (typeof calculateOn.period === "string") {
      criteria.push(calculateOn.period);
    } else if (calculateOn.period.unit === "none") {
      criteria.push("never");
    } else if (calculateOn.period.unit && "number" in calculateOn.period && calculateOn.period.number) {
      criteria.push(`${calculateOn.period.unit}(${calculateOn.period.number})`);
    }
  }
  
  if (calculateOn.files && Array.isArray(calculateOn.files)) {
    criteria.push("files");
  }
  
  if (calculateOn.jq) {
    criteria.push("jq");
  }
  
  if (calculateOn.always) {
    criteria.push("always");
  }
  
  return criteria.length > 0 ? criteria.join(", ") : "always";
}

/**
 * Display the targets section showing calculation criteria and tag versions
 */
export function displayTargetsSection(targets: TargetDisplayData[]): void {
  if (targets.length === 0) return;
  
  console.log("");
  
  // Find column widths
  const nameWidth = Math.max(18, Math.max(...targets.map(t => t.name.length)));
  const criteriaWidth = Math.max(15, Math.max(...targets.map(t => t.calculationCriteria.length)));
  
  // Display table
  for (const target of targets) {
    const paddedName = target.name.padEnd(nameWidth);
    const paddedCriteria = target.calculationCriteria.padEnd(criteriaWidth);
    console.log(`${paddedName} | ${paddedCriteria} | ${target.tagVer}`);
  }
}
