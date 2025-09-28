/**
 * Verbose output formatter for displaying interpreted docker-sha.yml configuration
 */

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { ContextResolver } from "../../core/config/context-resolver.js";
import { parseBakeConfigs } from "../../core/validation/docker-sha-validator.js";
import type { DockerShaConfig } from "../../types.js";

interface VerboseConfigInfo {
  dockerShaFile: string;
  projectContext: string;
  bakeFiles: string[];
  outputFile: string;
  targets: VerboseTargetInfo[];
}

interface VerboseTargetInfo {
  name: string;
  contextOf: string;
  resolvedContext: string;
  dockerfile?: string;
  bakeFile?: string;
  bakeTarget?: string;
  files: string[];
  jqFiles: Array<{ file: string; selector: string }>;
}

export class VerboseFormatter {
  constructor(private dockerShaFilePath: string) {}

  /**
   * Generate verbose configuration information
   */
  async generateConfigInfo(config: DockerShaConfig): Promise<VerboseConfigInfo> {
    const contextResolver = new ContextResolver(this.dockerShaFilePath, config);
    const dockerShaFile = resolve(this.dockerShaFilePath);
    const orckaContext = contextResolver.getOrckaContext();
    const projectContext = config.project?.context
      ? resolve(orckaContext, config.project.context)
      : orckaContext;

    // Parse bake configurations
    const bakeConfigs = config.project?.bake
      ? await parseBakeConfigs(config, this.dockerShaFilePath)
      : new Map();
    contextResolver.setBakeConfigs(bakeConfigs);

    // Resolve bake file paths
    const bakeFiles =
      config.project?.bake?.map((bakeFile) =>
        resolve(projectContext, bakeFile),
      ) || [];

    // Resolve output file path
    const outputFile = config.project?.write
      ? resolve(projectContext, config.project.write)
      : "";

    // Process each target
    const targets: VerboseTargetInfo[] = [];
    for (const [targetName, target] of Object.entries(config.targets || {})) {
      const contextOf = target.context_of || "orcka";
      const resolvedContext = contextResolver.resolveTargetContext(
        targetName,
        target,
      );

      // Find which bake file contains this target
      let bakeFile: string | undefined;
      let bakeTarget: string | undefined;

      for (const [bakeFilePath, bakeConfig] of bakeConfigs.entries()) {
        if (bakeConfig.target?.[targetName]) {
          bakeFile = bakeFilePath;
          bakeTarget = targetName;
          break;
        }
      }

      // Resolve dockerfile path
      let dockerfile: string | undefined;
      if (bakeFile) {
        const bakeConfig = bakeConfigs.get(bakeFile);
        if (bakeConfig?.target?.[targetName]?.dockerfile) {
          const bakeDockerfile = bakeConfig.target[targetName].dockerfile;
          dockerfile = resolve(resolvedContext, bakeDockerfile);
        }
      }

      // Resolve file paths for calculate_on.files
      const files: string[] = [];
      if (target.calculate_on?.files) {
        for (const file of target.calculate_on.files) {
          const resolvedFile = contextResolver.resolveFilePath(
            targetName,
            target,
            file,
          );
          files.push(resolvedFile);
        }
      }

      // Resolve jq file paths
      const jqFiles: Array<{ file: string; selector: string }> = [];
      if (target.calculate_on?.jq) {
        const jqConfig = target.calculate_on.jq;
        const resolvedJqFile = contextResolver.resolveFilePath(
          targetName,
          target,
          jqConfig.filename,
        );
        jqFiles.push({
          file: resolvedJqFile,
          selector: jqConfig.selector,
        });
      }

      targets.push({
        name: targetName,
        contextOf,
        resolvedContext,
        dockerfile,
        bakeFile,
        bakeTarget,
        files,
        jqFiles,
      });
    }

    return {
      dockerShaFile,
      projectContext,
      bakeFiles,
      outputFile,
      targets,
    };
  }

  /**
   * Format verbose output for CLI display
   */
  formatOutput(configInfo: VerboseConfigInfo): string {
    const lines: string[] = [];

    lines.push("📋 Docker SHA Configuration Analysis");
    lines.push("═".repeat(50));
    lines.push("");

    // Configuration overview
    lines.push("📁 Configuration Overview:");
    lines.push(`   Docker SHA file: ${configInfo.dockerShaFile}`);
    lines.push(`   Project context: ${configInfo.projectContext}`);

    if (configInfo.bakeFiles.length > 0) {
      lines.push("   Bake files:");
      for (const bakeFile of configInfo.bakeFiles) {
        const exists = existsSync(bakeFile);
        const status = exists ? "✓" : "✗";
        lines.push(`     ${status} ${bakeFile}`);
      }
    }

    if (configInfo.outputFile) {
      lines.push(`   Output file: ${configInfo.outputFile}`);
    }

    lines.push("");

    // Target details
    if (configInfo.targets.length > 0) {
      lines.push(`🎯 Targets (${configInfo.targets.length}):`);
      lines.push("─".repeat(30));

      for (const target of configInfo.targets) {
        lines.push("");
        lines.push(`📦 ${target.name}`);
        lines.push(`   Context strategy: ${target.contextOf}`);
        lines.push(`   Resolved context: ${target.resolvedContext}`);

        if (target.bakeFile) {
          lines.push(`   Bake file: ${target.bakeFile}`);
          if (target.bakeTarget) {
            lines.push(`   Bake target: ${target.bakeTarget}`);
          }
        }

        if (target.dockerfile) {
          const exists = existsSync(target.dockerfile);
          const status = exists ? "✓" : "✗";
          lines.push(`   Dockerfile: ${status} ${target.dockerfile}`);
        }

        if (target.files.length > 0) {
          lines.push("   Calculate files:");
          for (const file of target.files) {
            const exists = existsSync(file);
            const status = exists ? "✓" : "✗";
            lines.push(`     ${status} ${file}`);
          }
        }

        if (target.jqFiles.length > 0) {
          lines.push("   JQ processing:");
          for (const jqFile of target.jqFiles) {
            const exists = existsSync(jqFile.file);
            const status = exists ? "✓" : "✗";
            lines.push(
              `     ${status} ${jqFile.file} (selector: ${jqFile.selector})`,
            );
          }
        }
      }
    }

    lines.push("");
    lines.push("Legend: ✓ = exists, ✗ = missing");

    return lines.join("\n");
  }
}
