import { Dirent, promises as fs } from "node:fs";
import { relative, resolve } from "node:path";

import { parse as hclParse } from "@cdktf/hcl2json";
import { parse as yamlParse } from "yaml";

import { CONFIG_FILE_NAMES } from "@/core/config/config-discovery.js";
import { HclParser } from "@/utils/file/hcl-parser.js";

type HclJson = Record<string, unknown>;

interface ParseResult {
  services: string[];
  errors: string[];
}

export interface FileStatusInfo {
  path: string;
  relativePath: string;
  services: string[];
  errors: string[];
}

export interface ProjectStatusReport {
  rootDir: string;
  orckaConfigs: FileStatusInfo[];
  composeFiles: FileStatusInfo[];
  bakeFiles: FileStatusInfo[];
}

const IGNORED_DIRECTORIES = new Set(["node_modules", ".git", ".orcka", ".pnpm", "dist", "build", "tmp"]);

const CONFIG_FILE_NAME_SET = new Set(CONFIG_FILE_NAMES.map((name) => name.toLowerCase()));

const COMPOSE_BASE_NAMES = new Set(["docker-compose.yml", "docker-compose.yaml", "compose.yml", "compose.yaml"]);
const COMPOSE_VARIANT_REGEX = /^docker-compose\.[^.]+\.ya?ml$/i;

const BAKE_REGEX = /^docker-bake(\.[^.]+)?\.hcl$/i;

export async function scanProjectStatus(rootDir: string): Promise<ProjectStatusReport> {
  const absoluteRoot = resolve(rootDir);

  const [orckaFiles, composeFiles, bakeFiles] = await Promise.all([
    findMatchingFiles(absoluteRoot, isOrckaConfig),
    findMatchingFiles(absoluteRoot, isComposeFile),
    findMatchingFiles(absoluteRoot, isBakeFile),
  ]);

  const orckaStatuses = await Promise.all(
    orckaFiles.map(async (filePath) => createFileStatusInfo(absoluteRoot, filePath, await parseOrckaConfig(filePath))),
  );

  const composeStatuses = await Promise.all(
    composeFiles.map(async (filePath) => createFileStatusInfo(absoluteRoot, filePath, await parseComposeFile(filePath))),
  );

  const bakeStatuses = await Promise.all(
    bakeFiles.map(async (filePath) => createFileStatusInfo(absoluteRoot, filePath, await parseBakeFile(filePath))),
  );

  return {
    rootDir: absoluteRoot,
    orckaConfigs: sortByRelativePath(orckaStatuses),
    composeFiles: sortByRelativePath(composeStatuses),
    bakeFiles: sortByRelativePath(bakeStatuses),
  };
}

async function findMatchingFiles(rootDir: string, matcher: (fileName: string) => boolean): Promise<string[]> {
  const results: string[] = [];

  async function walk(currentDir: string): Promise<void> {
    let dirEntries: Dirent[];
    try {
      dirEntries = await fs.readdir(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of dirEntries) {
      const entryPath = resolve(currentDir, entry.name);

      if (entry.isDirectory()) {
        if (!IGNORED_DIRECTORIES.has(entry.name)) {
          await walk(entryPath);
        }
        continue;
      }

      if (entry.isFile() && matcher(entry.name)) {
        results.push(entryPath);
      }
    }
  }

  await walk(rootDir);
  return results;
}

function isOrckaConfig(fileName: string): boolean {
  return CONFIG_FILE_NAME_SET.has(fileName.toLowerCase());
}

function isComposeFile(fileName: string): boolean {
  if (COMPOSE_BASE_NAMES.has(fileName)) {
    return true;
  }
  return COMPOSE_VARIANT_REGEX.test(fileName);
}

function isBakeFile(fileName: string): boolean {
  return BAKE_REGEX.test(fileName);
}

function sortByRelativePath(items: FileStatusInfo[]): FileStatusInfo[] {
  return [...items].sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

async function parseOrckaConfig(filePath: string): Promise<ParseResult> {
  try {
    const content = await fs.readFile(filePath, "utf-8");

    if (filePath.endsWith(".hcl")) {
      return parseOrckaHcl(filePath, content);
    }

    const config = yamlParse(content) as { targets?: Record<string, unknown> } | null;
    const targets = extractObjectKeys(config?.targets);

    return {
      services: targets,
      errors: [],
    };
  } catch (error) {
    return {
      services: [],
      errors: [formatError(error)],
    };
  }
}

async function parseOrckaHcl(filePath: string, content: string): Promise<ParseResult> {
  try {
    const parsed = (await hclParse(filePath, content)) as HclJson;
    const targets = extractTargetsFromHcl(parsed);

    return {
      services: targets,
      errors: [],
    };
  } catch (error) {
    return {
      services: [],
      errors: [`Failed to parse HCL: ${formatError(error)}`],
    };
  }
}

async function parseComposeFile(filePath: string): Promise<ParseResult> {
  try {
    const content = await fs.readFile(filePath, "utf-8");
    const compose = yamlParse(content) as { services?: Record<string, unknown> } | null;
    const services = extractObjectKeys(compose?.services);

    return {
      services,
      errors: [],
    };
  } catch (error) {
    return {
      services: [],
      errors: [formatError(error)],
    };
  }
}

async function parseBakeFile(filePath: string): Promise<ParseResult> {
  const result = await HclParser.parseHclFile(filePath, filePath, { useFallback: true, silent: true });

  if (result.success && result.data?.target) {
    return {
      services: Object.keys(result.data.target).sort(),
      errors: [],
    };
  }

  if (!result.success && result.error) {
    return {
      services: [],
      errors: [result.error],
    };
  }

  return {
    services: [],
    errors: [],
  };
}

function createFileStatusInfo(rootDir: string, filePath: string, parseResult: ParseResult): FileStatusInfo {
  const relativePath = relative(rootDir, filePath) || filePath;

  return {
    path: filePath,
    relativePath,
    services: [...new Set(parseResult.services)].sort(),
    errors: parseResult.errors,
  };
}

function extractObjectKeys(value: unknown): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return [];
  }
  return Object.keys(value as Record<string, unknown>).sort();
}

function extractTargetsFromHcl(parsed: HclJson): string[] {
  const targetsKey = "targets";
  const alternateKey = "target";

  if (parsed[targetsKey]) {
    return extractKeysFromHclBlock(parsed[targetsKey]);
  }

  if (parsed[alternateKey]) {
    return extractKeysFromHclBlock(parsed[alternateKey]);
  }

  return [];
}

function extractKeysFromHclBlock(block: unknown): string[] {
  if (!block) {
    return [];
  }

  if (Array.isArray(block)) {
    const aggregated = block
      .map((entry) => extractKeysFromHclBlock(entry))
      .flat()
      .filter(Boolean);
    return [...new Set(aggregated)].sort();
  }

  if (typeof block === "object") {
    return Object.keys(block as Record<string, unknown>).sort();
  }

  return [];
}

function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}
