import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { DockerShaConfig } from "@/types.js";
import { ContextResolver } from "@/core/config/context-resolver.js";
import { parseBakeConfigs } from "@/core/validation/docker-sha-validator.js";
import { resolveTagsOutputPath } from "@/utils/orcka-output-paths.js";

export interface VerboseFileInfo {
  path: string;
  exists: boolean;
}

export interface VerboseTargetInfo {
  name: string;
  contextOf: string;
  resolvedContext: string;
  dockerfile?: VerboseFileInfo;
  bakeFile?: VerboseFileInfo;
  bakeTarget?: string;
  files: VerboseFileInfo[];
  jqFiles: Array<{ file: VerboseFileInfo; selector: string }>;
}

export interface VerboseConfigInfo {
  dockerShaFile: string;
  projectContext: string;
  bakeFiles: VerboseFileInfo[];
  outputFile?: VerboseFileInfo;
  targets: VerboseTargetInfo[];
}

interface BuildVerboseReportOptions {
  dockerShaFilePath: string;
  config: DockerShaConfig;
}

export async function buildVerboseReport({
  dockerShaFilePath,
  config,
}: BuildVerboseReportOptions): Promise<VerboseConfigInfo> {
  const contextResolver = new ContextResolver(dockerShaFilePath, config);
  const dockerShaFile = resolve(dockerShaFilePath);
  const projectContext = contextResolver.getOrckaContext();

  const bakeConfigs = config.project?.bake
    ? await parseBakeConfigs(config, dockerShaFilePath)
    : new Map<string, { target?: Record<string, { dockerfile?: string }> }>();
  contextResolver.setBakeConfigs(bakeConfigs);

  const bakeFiles: VerboseFileInfo[] =
    config.project?.bake?.map((bakeFile) => {
      const resolvedBakeFile = resolve(projectContext, bakeFile);
      return {
        path: resolvedBakeFile,
        exists: existsSync(resolvedBakeFile),
      };
    }) ?? [];

  const projectConfig = config.project ?? { name: "orcka", bake: [] };
  const outputFilePath = resolveTagsOutputPath(projectContext, projectConfig);
  const outputFile: VerboseFileInfo = {
    path: outputFilePath,
    exists: existsSync(outputFilePath),
  };

  const targets: VerboseTargetInfo[] = [];
  for (const [targetName, targetConfig] of Object.entries(config.targets || {})) {
    const contextOf = targetConfig.context_of ?? "orcka";
    const resolvedContext = contextResolver.resolveTargetContext(
      targetName,
      targetConfig,
    );

    let bakeFileInfo: VerboseFileInfo | undefined;
    let bakeTarget: string | undefined;
    let originalBakeFilePath: string | undefined;

    for (const [bakeFilePath, bakeConfig] of bakeConfigs.entries()) {
      if (bakeConfig.target?.[targetName]) {
        const resolvedBakeFilePath = resolve(projectContext, bakeFilePath);
        bakeFileInfo = {
          path: resolvedBakeFilePath,
          exists: existsSync(resolvedBakeFilePath),
        };
        bakeTarget = targetName;
        originalBakeFilePath = bakeFilePath;
        break;
      }
    }

    let dockerfileInfo: VerboseFileInfo | undefined;
    if (bakeFileInfo && originalBakeFilePath) {
      const bakeConfig = bakeConfigs.get(originalBakeFilePath);
      const dockerfilePath = bakeConfig?.target?.[targetName]?.dockerfile;
      if (dockerfilePath) {
        const resolvedDockerfile = resolve(resolvedContext, dockerfilePath);
        dockerfileInfo = {
          path: resolvedDockerfile,
          exists: existsSync(resolvedDockerfile),
        };
      }
    }

    const files: VerboseFileInfo[] = [];
    if (targetConfig.calculate_on?.files) {
      for (const file of targetConfig.calculate_on.files) {
        const resolvedFile = contextResolver.resolveFilePath(
          targetName,
          targetConfig,
          file,
        );
        files.push({ path: resolvedFile, exists: existsSync(resolvedFile) });
      }
    }

    const jqFiles: Array<{ file: VerboseFileInfo; selector: string }> = [];
    if (targetConfig.calculate_on?.jq) {
      const jqConfig = targetConfig.calculate_on.jq;
      const resolvedJqFile = contextResolver.resolveFilePath(
        targetName,
        targetConfig,
        jqConfig.filename,
      );
      jqFiles.push({
        file: {
          path: resolvedJqFile,
          exists: existsSync(resolvedJqFile),
        },
        selector: jqConfig.selector,
      });
    }

    targets.push({
      name: targetName,
      contextOf,
      resolvedContext,
      dockerfile: dockerfileInfo,
      bakeFile: bakeFileInfo,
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
