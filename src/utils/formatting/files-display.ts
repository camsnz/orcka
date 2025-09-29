/**
 * Utilities for displaying files being read by orcka
 */

export interface FilesSectionData {
  orcka: string[];
  bake: string[];
  compose: string[];
}

/**
 * Display the files section showing which files orcka is reading
 */
export function displayFilesSection(files: FilesSectionData): void {
  console.log("orcka:> reading files:");
  
  // Display orcka files
  if (files.orcka.length === 1) {
    console.log(` * orcka: ${files.orcka[0]}`);
  } else if (files.orcka.length > 1) {
    console.log(" * orcka:");
    for (const file of files.orcka) {
      console.log(`    - ${file}`);
    }
  }
  
  // Display bake files
  if (files.bake.length === 1) {
    console.log(` * bake: ${files.bake[0]}`);
  } else if (files.bake.length > 1) {
    console.log(" * bake:");
    for (const file of files.bake) {
      console.log(`    - ${file}`);
    }
  }
  
  // Display compose files
  if (files.compose.length === 1) {
    console.log(` * compose: ${files.compose[0]}`);
  } else if (files.compose.length > 1) {
    console.log(" * compose:");
    for (const file of files.compose) {
      console.log(`    - ${file}`);
    }
  }
}

/**
 * Collect files being processed during calculation
 */
export function collectCalculationFiles(
  mainConfigFile: string,
  bakeFiles: string[],
  composeFiles: string[] = []
): FilesSectionData {
  return {
    orcka: [mainConfigFile],
    bake: bakeFiles,
    compose: composeFiles,
  };
}
