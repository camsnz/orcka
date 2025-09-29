import { execSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const testDir = join(__dirname, "../../tmp/context-test");
const orckaBin = join(__dirname, "../../bin/orcka.cjs");

describe("docker-sha.yml context handling", () => {
  beforeEach(() => {
    // Clean up and create test directory
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true, force: true });
    }
    mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    // Clean up test directory
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe("context field behavior", () => {
    it("should honor context for write file path resolution", () => {
      // Create nested directory structure
      mkdirSync(join(testDir, "config"), { recursive: true });
      mkdirSync(join(testDir, "config/build"), { recursive: true });
      mkdirSync(join(testDir, "config/build/web"), { recursive: true });

      const dockerShaYml = `
project:
  name: context-test
  context: ./build
  write: docker-sha.hcl
  bake:
    - docker-bake.hcl

targets:
  web:
    calculate_on:
      files:
        - web/app.js
`;

      const dockerBakeHcl = `
variable "WEB_TAG_VER" {
  default = ""
}

target "web" {
  dockerfile = "web/Dockerfile"
  tags = ["web:latest"]
}
`;

      // Place docker-sha.yml in config directory
      writeFileSync(join(testDir, "config/docker-sha.yml"), dockerShaYml);

      // Place bake file in build directory (context relative to config)
      writeFileSync(
        join(testDir, "config/build/docker-bake.hcl"),
        dockerBakeHcl,
      );

      // Create source files in build context
      writeFileSync(
        join(testDir, "config/build/web/Dockerfile"),
        "FROM node:18",
      );
      writeFileSync(
        join(testDir, "config/build/web/app.js"),
        "console.log('web');",
      );

      // Execute orcka calculate from config directory
      const result = execSync(
        `node ${orckaBin} calculate --file docker-sha.yml`,
        {
          cwd: join(testDir, "config"),
          encoding: "utf8",
        },
      );

      expect(result).toContain("✅ orcka:> targets:");
      expect(result).toContain("✅ Wrote file: docker-sha.hcl");

      // Verify output file is written to build directory (context)
      const outputFile = join(testDir, "config/build/docker-sha.hcl");
      expect(existsSync(outputFile)).toBe(true);

      const hclContent = readFileSync(outputFile, "utf-8");
      expect(hclContent).toMatch(/WEB_TAG_VER\s*=\s*"/);
    });

    it("should fail when bake file is not found relative to context", () => {
      // Create directory structure where bake file is NOT in context
      mkdirSync(join(testDir, "config"), { recursive: true });
      mkdirSync(join(testDir, "build"), { recursive: true });

      const dockerShaYml = `
project:
  name: context-test
  context: ./build
  write: docker-sha.hcl
  bake:
    - docker-bake.hcl

targets:
  web:
    calculate_on:
      files:
        - web/app.js
`;

      // Place docker-sha.yml in config directory
      writeFileSync(join(testDir, "config/docker-sha.yml"), dockerShaYml);

      // Place bake file in config directory (NOT in build context)
      writeFileSync(
        join(testDir, "config/docker-bake.hcl"),
        `
variable "WEB_TAG_VER" {
  default = ""
}

target "web" {
  dockerfile = "web/Dockerfile"
  tags = ["web:latest"]
}
`,
      );

      // Execute orcka calculate and expect it to fail
      expect(() => {
        execSync(`node ${orckaBin} calculate --file docker-sha.yml`, {
          cwd: join(testDir, "config"),
          encoding: "utf8",
        });
      }).toThrow();
    });

    it("should resolve bake files relative to context directory (new behavior)", () => {
      // Test new behavior - bake files are resolved relative to context
      mkdirSync(join(testDir, "config"), { recursive: true });
      mkdirSync(join(testDir, "config/build"), { recursive: true });
      mkdirSync(join(testDir, "config/build/web"), { recursive: true });

      const dockerShaYml = `
project:
  name: context-test
  context: ./build
  write: docker-sha.hcl
  bake:
    - docker-bake.hcl

targets:
  web:
    calculate_on:
      files:
        - web/app.js
`;

      const dockerBakeHcl = `
variable "WEB_TAG_VER" {
  default = ""
}

target "web" {
  dockerfile = "web/Dockerfile"
  tags = ["web:latest"]
}
`;

      // Place files in context directory (build)
      writeFileSync(join(testDir, "config/docker-sha.yml"), dockerShaYml);
      writeFileSync(
        join(testDir, "config/build/docker-bake.hcl"),
        dockerBakeHcl,
      );
      writeFileSync(
        join(testDir, "config/build/web/Dockerfile"),
        "FROM node:18",
      );
      writeFileSync(
        join(testDir, "config/build/web/app.js"),
        "console.log('web');",
      );

      // Execute orcka calculate
      const result = execSync(
        `node ${orckaBin} calculate --file docker-sha.yml`,
        {
          cwd: join(testDir, "config"),
          encoding: "utf8",
        },
      );

      expect(result).toContain("✅ orcka:> targets:");
      expect(result).toContain("✅ Wrote file: docker-sha.hcl");

      // Output file should be written to context directory
      const outputFile = join(testDir, "config/build/docker-sha.hcl");
      expect(existsSync(outputFile)).toBe(true);
    });
  });

  describe("docker-sha.yml syntax validation", () => {
    it("should validate required project fields", () => {
      const testCases = [
        {
          name: "missing name field",
          config: `
project:
  context: .
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets: {}
`,
          expectedError: "name",
        },
        {
          name: "missing context field",
          config: `
project:
  name: test
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets: {}
`,
          expectedError: "context",
        },
        {
          name: "missing write field",
          config: `
project:
  name: test
  context: .
  bake: ["docker-bake.hcl"]
targets: {}
`,
          expectedError: "write",
        },
        {
          name: "missing bake field",
          config: `
project:
  name: test
  context: .
  write: output.hcl
targets: {}
`,
          expectedError: "bake",
        },
      ];

      for (const testCase of testCases) {
        writeFileSync(join(testDir, "docker-sha.yml"), testCase.config);

        try {
          execSync(`node ${orckaBin} validate --file docker-sha.yml`, {
            cwd: testDir,
            encoding: "utf8",
          });
          throw new Error(`Expected validation to fail for ${testCase.name}`);
        } catch (error: unknown) {
          const execError = error as { stdout?: string; message?: string };
          expect(execError.stdout || execError.message).toContain(
            testCase.expectedError,
          );
        }
      }
    });

    it("should validate project field types", () => {
      const testCases = [
        {
          name: "name as number",
          config: `
project:
  name: 123
  context: .
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets: {}
`,
        },
        {
          name: "context as array",
          config: `
project:
  name: test
  context: ["."]
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets: {}
`,
        },
        {
          name: "write as object",
          config: `
project:
  name: test
  context: .
  write: {file: "output.hcl"}
  bake: ["docker-bake.hcl"]
targets: {}
`,
        },
        {
          name: "bake as string",
          config: `
project:
  name: test
  context: .
  write: output.hcl
  bake: "docker-bake.hcl"
targets: {}
`,
        },
      ];

      for (const testCase of testCases) {
        writeFileSync(join(testDir, "docker-sha.yml"), testCase.config);

        expect(() => {
          execSync(`node ${orckaBin} validate --file docker-sha.yml`, {
            cwd: testDir,
            encoding: "utf8",
          });
        }).toThrow(Error);
      }
    });

    it("should validate target structure", () => {
      const testCases = [
        {
          name: "target as string instead of object",
          config: `
project:
  name: test
  context: .
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets:
  web: "invalid"
`,
        },
        {
          name: "invalid calculate_on structure",
          config: `
project:
  name: test
  context: .
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets:
  web:
    calculate_on: "invalid"
`,
        },
        {
          name: "invalid period unit",
          config: `
project:
  name: test
  context: .
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets:
  web:
    calculate_on:
      period:
        unit: "invalid-unit"
        number: 1
`,
        },
        {
          name: "negative period number",
          config: `
project:
  name: test
  context: .
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets:
  web:
    calculate_on:
      period:
        unit: "days"
        number: -1
`,
        },
      ];

      for (const testCase of testCases) {
        writeFileSync(join(testDir, "docker-sha.yml"), testCase.config);

        expect(() => {
          execSync(`node ${orckaBin} validate --file docker-sha.yml`, {
            cwd: testDir,
            encoding: "utf8",
          });
        }).toThrow(Error);
      }
    });

    it("should accept valid configurations", () => {
      const validConfigs = [
        {
          name: "minimal valid config",
          config: `
project:
  name: test
  context: .
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets: {}
`,
        },
        {
          name: "config with empty target",
          config: `
project:
  name: test
  context: .
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets:
  web: {}
`,
        },
        {
          name: "config with all calculate_on options",
          config: `
project:
  name: test
  context: .
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets:
  web:
    calculate_on:
      files: ["src/app.js"]
      period:
        unit: "days"
        number: 7
      jq:
        filename: "package.json"
        selector: ".dependencies"
`,
        },
        {
          name: "config with multiple bake files",
          config: `
project:
  name: test
  context: .
  write: output.hcl
  bake: 
    - "docker-bake.hcl"
    - "docker-bake-prod.hcl"
targets:
  web:
    calculate_on:
      files: ["src/app.js"]
`,
        },
      ];

      for (const testCase of validConfigs) {
        writeFileSync(join(testDir, "docker-sha.yml"), testCase.config);
        // Create dummy bake files for validation - now in context directory
        writeFileSync(
          join(testDir, "docker-bake.hcl"),
          'variable "WEB_TAG_VER" { default = "" }\ntarget "web" { dockerfile = "Dockerfile" }',
        );
        if (testCase.config.includes("docker-bake-prod.hcl")) {
          writeFileSync(
            join(testDir, "docker-bake-prod.hcl"),
            'variable "API_TAG_VER" { default = "" }\ntarget "api" { dockerfile = "Dockerfile" }',
          );
        }
        // Create dummy files for calculate_on validation
        if (testCase.config.includes("src/app.js")) {
          mkdirSync(join(testDir, "src"), { recursive: true });
          writeFileSync(join(testDir, "src/app.js"), "console.log('test');");
        }
        if (testCase.config.includes("package.json")) {
          writeFileSync(join(testDir, "package.json"), '{"name": "test"}');
        }

        const result = execSync(
          `node ${orckaBin} validate --file docker-sha.yml`,
          {
            cwd: testDir,
            encoding: "utf8",
          },
        );

        expect(result).toContain("✓ Docker SHA file is valid");
      }
    });
  });

  describe("path resolution behavior", () => {
    it("should document new context behavior", () => {
      // This test documents the expected behavior for context resolution
      expect(true).toBe(true);
    });
  });

  describe("context_of field behavior", () => {
    it("should validate context_of field values", () => {
      const testDir = mkdtempSync(join(tmpdir(), "orcka-context-of-"));

      const invalidConfig = `
project:
  name: test
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets:
  web:
    calculate_on:
      files: ["src/app.js"]
    context_of: "invalid"
`;

      writeFileSync(join(testDir, "docker-sha.yml"), invalidConfig);
      writeFileSync(
        join(testDir, "docker-bake.hcl"),
        `
variable "WEB_TAG_VER" {
  default = ""
}

target "web" {
  dockerfile = "Dockerfile"
  context = "."
}
`,
      );

      expect(() => {
        execSync(`node ${orckaBin} validate --file docker-sha.yml`, {
          cwd: testDir,
          encoding: "utf8",
        });
      }).toThrow();

      rmSync(testDir, { recursive: true });
    });

    it("should accept valid context_of values", () => {
      const testDir = mkdtempSync(join(tmpdir(), "orcka-context-of-"));

      mkdirSync(join(testDir, "src"));
      writeFileSync(join(testDir, "src/app.js"), "console.log('test');");
      writeFileSync(join(testDir, "Dockerfile"), "FROM node:18");

      const validConfigs = [
        { context_of: "orcka" },
        { context_of: "dockerfile" },
        { context_of: "target" },
        { context_of: "bake" },
      ];

      for (const { context_of } of validConfigs) {
        const config = `
project:
  name: test
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets:
  web:
    calculate_on:
      files: ["src/app.js"]
    context_of: "${context_of}"
`;

        writeFileSync(join(testDir, "docker-sha.yml"), config);
        writeFileSync(
          join(testDir, "docker-bake.hcl"),
          `
variable "WEB_TAG_VER" {
  default = ""
}

target "web" {
  dockerfile = "Dockerfile"
  context = "."
}
`,
        );

        const result = execSync(
          `node ${orckaBin} validate --file docker-sha.yml`,
          {
            cwd: testDir,
            encoding: "utf8",
          },
        );

        expect(result).toContain("✓ Docker SHA file is valid");
      }

      rmSync(testDir, { recursive: true });
    });

    it("should resolve file paths based on context_of setting", () => {
      const testDir = mkdtempSync(join(tmpdir(), "orcka-context-of-"));

      // Create directory structure
      mkdirSync(join(testDir, "app", "src"), { recursive: true });
      writeFileSync(
        join(testDir, "app", "src", "index.js"),
        "console.log('app');",
      );
      writeFileSync(join(testDir, "app", "Dockerfile"), "FROM node:18");

      const config = `
project:
  name: test
  write: output.hcl
  bake: ["docker-bake.hcl"]
targets:
  web:
    calculate_on:
      files: ["src/index.js"]
    context_of: "target"
`;

      writeFileSync(join(testDir, "docker-sha.yml"), config);
      writeFileSync(
        join(testDir, "docker-bake.hcl"),
        `
variable "WEB_TAG_VER" {
  default = ""
}

target "web" {
  dockerfile = "app/Dockerfile"
  context = "app"
}
`,
      );

      const result = execSync(
        `node ${orckaBin} validate --file docker-sha.yml`,
        {
          cwd: testDir,
          encoding: "utf8",
        },
      );

      expect(result).toContain("✓ Docker SHA file is valid");

      rmSync(testDir, { recursive: true });
    });
  });

  describe("path resolution behavior", () => {
    it("should document new context behavior", () => {
      // This test documents the new behavior where files are resolved relative to context
      mkdirSync(join(testDir, "project"), { recursive: true });
      mkdirSync(join(testDir, "project/build"), { recursive: true });
      mkdirSync(join(testDir, "project/build/web"), { recursive: true });

      const dockerShaYml = `
project:
  name: path-test
  context: ./build
  write: output.hcl
  bake:
    - docker-bake.hcl

targets:
  web:
    calculate_on:
      files:
        - web/app.js
`;

      // New behavior: bake file resolved relative to context
      writeFileSync(join(testDir, "project/docker-sha.yml"), dockerShaYml);
      writeFileSync(
        join(testDir, "project/build/docker-bake.hcl"),
        `
variable "WEB_TAG_VER" {
  default = ""
}

target "web" {
  dockerfile = "web/Dockerfile"
  tags = ["web:latest"]
}
`,
      );
      writeFileSync(
        join(testDir, "project/build/web/Dockerfile"),
        "FROM node:18",
      );
      writeFileSync(
        join(testDir, "project/build/web/app.js"),
        "console.log('web');",
      );

      // This should work with new implementation
      const result = execSync(
        `node ${orckaBin} calculate --file docker-sha.yml`,
        {
          cwd: join(testDir, "project"),
          encoding: "utf8",
        },
      );

      expect(result).toContain("✅ orcka:> targets:");
      expect(result).toContain("✅ Wrote file: output.hcl");

      // Output file should be in build directory (context)
      expect(existsSync(join(testDir, "project/build/output.hcl"))).toBe(true);

      const hclContent = readFileSync(
        join(testDir, "project/build/output.hcl"),
        "utf-8",
      );
      expect(hclContent).toMatch(/WEB_TAG_VER\s*=\s*"/);
    });
  });
});
