import { execSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const testDir = join(__dirname, "../../tmp/e2e-test");
const orckaBin = join(__dirname, "../../bin/orcka.cjs");

describe("orcka e2e tests", () => {
  beforeEach(() => {
    // Clean up and create test directory
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true, force: true });
    }
    mkdirSync(testDir, { recursive: true });
    mkdirSync(join(testDir, "web"), { recursive: true });
    mkdirSync(join(testDir, "api"), { recursive: true });
  });

  afterEach(() => {
    // Clean up test directory
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe("orcka calculate command", () => {
    it("should successfully calculate tags for valid configuration (positive case)", () => {
      // Create test files
      const dockerShaYml = `
project:
  name: test-project
  context: .
  write: docker-sha.hcl
  bake:
    - docker-bake.hcl

targets:
  web:
    calculate_on:
      files:
        - web/app.js
      period:
        unit: days
        number: 7
  api:
    calculate_on:
      period:
        unit: days
        number: 1
`;

      const dockerBakeHcl = `
variable "WEB_TAG_VER" {
  default = ""
}

variable "API_TAG_VER" {
  default = ""
}

target "web" {
  dockerfile = "web/Dockerfile"
  tags = ["web:latest"]
  depends_on = ["api"]
}

target "api" {
  dockerfile = "api/Dockerfile"
  tags = ["api:latest"]
}
`;

      // Write configuration files
      writeFileSync(join(testDir, "docker-sha.yml"), dockerShaYml);
      writeFileSync(join(testDir, "docker-bake.hcl"), dockerBakeHcl);
      writeFileSync(
        join(testDir, "web/Dockerfile"),
        "FROM node:18\nCOPY . .\nRUN npm install",
      );
      writeFileSync(
        join(testDir, "api/Dockerfile"),
        "FROM node:18\nCOPY . .\nRUN npm install",
      );
      writeFileSync(join(testDir, "web/app.js"), "console.log('web app');");

      // Execute orcka calculate command
      const result = execSync(
        `node ${orckaBin} calculate --file docker-sha.yml`,
        {
          cwd: testDir,
          encoding: "utf8",
        },
      );

      // Verify output shows successful target summary and file write
      expect(result).toContain("✅ orcka:> targets:");
      expect(result).toContain("✅ Wrote file: docker-sha.hcl");

      // Verify output file exists
      const outputFile = join(testDir, "docker-sha.hcl");
      expect(existsSync(outputFile)).toBe(true);

      // Verify output file contains expected TAG variables
      const hclContent = readFileSync(outputFile, "utf-8");
      expect(hclContent).toMatch(/WEB_TAG_VER\s*=\s*"/);
      expect(hclContent).toMatch(/API_TAG_VER\s*=\s*"/);
      // Updated regex for new 40-character format (timestamp + hash = 40 chars total)
      expect(hclContent).toMatch(
        /WEB_TAG_VER\s*=\s*"[a-f0-9_]{40}"/,
      );
      expect(hclContent).toMatch(
        /API_TAG_VER\s*=\s*"[a-f0-9_]{40}"/,
      );
      // Verify PULL_POLICY variables are also generated
      expect(hclContent).toMatch(/WEB_PULL_POLICY\s*=\s*"never"/);
      expect(hclContent).toMatch(/API_PULL_POLICY\s*=\s*"never"/);
    });

    it("should fail with invalid configuration (negative case)", () => {
      // Create invalid configuration - missing project section
      const invalidDockerShaYml = `
targets:
  web:
    calculate_on:
      files:
        - web/app.js
`;

      writeFileSync(join(testDir, "docker-sha.yml"), invalidDockerShaYml);

      // Execute orcka calculate command and expect it to fail
      expect(() => {
        execSync(`node ${orckaBin} calculate --file docker-sha.yml`, {
          cwd: testDir,
          encoding: "utf8",
        });
      }).toThrow();
    });

    it("should generate tags for all services, including those without calculate_on criteria", () => {
      // Create configuration where only one service has calculate_on
      const dockerShaYml = `
project:
  name: test-project
  context: .
  write: docker-sha.hcl
  bake:
    - docker-bake.hcl

targets:
  web:
    calculate_on:
      files:
        - web/app.js
      period:
        unit: days
        number: 7
  api: {}
    # No calculate_on - should be skipped
`;

      const dockerBakeHcl = `
variable "WEB_TAG_VER" {
  default = ""
}
variable "API_TAG_VER" {
  default = ""
}

target "web" {
  dockerfile = "web/Dockerfile"
  tags = ["web:latest"]
}

target "api" {
  dockerfile = "api/Dockerfile"
  tags = ["api:latest"]
}
`;

      // Write configuration files
      writeFileSync(join(testDir, "docker-sha.yml"), dockerShaYml);
      writeFileSync(join(testDir, "docker-bake.hcl"), dockerBakeHcl);
      writeFileSync(join(testDir, "web/Dockerfile"), "FROM node:18");
      writeFileSync(join(testDir, "api/Dockerfile"), "FROM node:18");
      writeFileSync(join(testDir, "web/app.js"), "console.log('web');");

      // Execute orcka calculate command
      const result = execSync(
        `node ${orckaBin} calculate --file docker-sha.yml`,
        {
          cwd: testDir,
          encoding: "utf8",
        },
      );

      // Verify output shows successful target summary and file write
      expect(result).toContain("✅ orcka:> targets:");
      expect(result).toContain("✅ Wrote file: docker-sha.hcl");

      // Verify output file exists and contains only WEB_TAG
      const outputFile = join(testDir, "docker-sha.hcl");
      expect(existsSync(outputFile)).toBe(true);

      const hclContent = readFileSync(outputFile, "utf-8");
      expect(hclContent).toMatch(/WEB_TAG_VER\s*=\s*"/);
      expect(hclContent).toMatch(/API_TAG_VER\s*=\s*"/); // API should now be included with default behavior
    });
  });

  describe("orcka validate command", () => {
    it("should successfully validate valid configuration (positive case)", () => {
      // Create valid configuration
      const validDockerShaYml = `
project:
  name: test-project
  context: .
  write: docker-sha.hcl
  bake:
    - docker-bake.hcl

targets:
  web:
    calculate_on:
      files:
        - web/app.js
      period:
        unit: days
        number: 7
  api:
    calculate_on:
      period:
        unit: days
        number: 1
      jq:
        filename: package.json
        selector: '.dependencies'
`;

      const dockerBakeHcl = `
target "web" {
  dockerfile = "web/Dockerfile"
  tags = ["web:latest"]
  depends_on = ["api"]
}

target "api" {
  dockerfile = "api/Dockerfile"
  tags = ["api:latest"]
}
`;

      // Write configuration files
      writeFileSync(join(testDir, "docker-sha.yml"), validDockerShaYml);
      writeFileSync(join(testDir, "docker-bake.hcl"), dockerBakeHcl);
      writeFileSync(join(testDir, "web/Dockerfile"), "FROM node:18");
      writeFileSync(join(testDir, "api/Dockerfile"), "FROM node:18");
      writeFileSync(join(testDir, "web/app.js"), "console.log('web');");
      writeFileSync(
        join(testDir, "package.json"),
        '{"dependencies": {"express": "^4.18.0"}}',
      );

      // Execute orcka validate command
      const result = execSync(
        `node ${orckaBin} validate --file docker-sha.yml`,
        {
          cwd: testDir,
          encoding: "utf8",
        },
      );

      // Verify successful validation
      expect(result).toContain("✓ Docker SHA file is valid");
    });

    it("should fail validation for invalid configuration (negative case)", () => {
      // Create invalid configuration - missing required project fields
      const invalidDockerShaYml = `
project:
  name: test-project
  # Missing required fields: context, write, bake

targets:
  web:
    calculate_on:
      files:
        - web/app.js
      period:
        unit: invalid-unit  # Invalid period unit
        number: -1          # Invalid negative number
`;

      writeFileSync(join(testDir, "docker-sha.yml"), invalidDockerShaYml);

      // Execute orcka validate command and expect it to fail
      expect(() => {
        execSync(`node ${orckaBin} validate --file docker-sha.yml`, {
          cwd: testDir,
          encoding: "utf8",
        });
      }).toThrow();
    });

    it("should validate configuration with optional calculate_on", () => {
      // Create configuration where some services don't have calculate_on
      const dockerShaYml = `
project:
  name: test-project
  context: .
  write: docker-sha.hcl
  bake:
    - docker-bake.hcl

targets:
  web:
    calculate_on:
      files:
        - web/app.js
  api: {}
    # No calculate_on - should be valid
  database:
    calculate_on:
      period:
        unit: days
        number: 14
`;

      const dockerBakeHcl = `
target "web" {
  dockerfile = "web/Dockerfile"
  tags = ["web:latest"]
}

target "api" {
  dockerfile = "api/Dockerfile"
  tags = ["api:latest"]
}

target "database" {
  dockerfile = "database/Dockerfile"
  tags = ["database:latest"]
}
`;

      // Write configuration files
      writeFileSync(join(testDir, "docker-sha.yml"), dockerShaYml);
      writeFileSync(join(testDir, "docker-bake.hcl"), dockerBakeHcl);
      mkdirSync(join(testDir, "database"), { recursive: true });
      writeFileSync(join(testDir, "web/Dockerfile"), "FROM node:18");
      writeFileSync(join(testDir, "api/Dockerfile"), "FROM node:18");
      writeFileSync(join(testDir, "database/Dockerfile"), "FROM postgres:14");
      writeFileSync(join(testDir, "web/app.js"), "console.log('web');");

      // Execute orcka validate command
      const result = execSync(
        `node ${orckaBin} validate --file docker-sha.yml`,
        {
          cwd: testDir,
          encoding: "utf8",
        },
      );

      // Verify successful validation
      expect(result).toContain("✓ Docker SHA file is valid");
    });
  });

  describe("orcka integration tests", () => {
    it("should validate then calculate successfully", () => {
      // Create valid configuration
      const dockerShaYml = `
project:
  name: integration-test
  context: .
  write: docker-sha.hcl
  bake:
    - docker-bake.hcl

targets:
  frontend:
    calculate_on:
      files:
        - frontend/src/index.js
        - frontend/package.json
  backend:
    calculate_on:
      period:
        unit: days
        number: 1
      files:
        - backend/server.js
`;

      const dockerBakeHcl = `
variable "FRONTEND_TAG_VER" {
  default = ""
}
variable "BACKEND_TAG_VER" {
  default = ""
}

target "frontend" {
  dockerfile = "frontend/Dockerfile"
  tags = ["frontend:latest"]
  depends_on = ["backend"]
}

target "backend" {
  dockerfile = "backend/Dockerfile"
  tags = ["backend:latest"]
}
`;

      // Create directory structure and files
      mkdirSync(join(testDir, "frontend/src"), { recursive: true });
      mkdirSync(join(testDir, "backend"), { recursive: true });

      writeFileSync(join(testDir, "docker-sha.yml"), dockerShaYml);
      writeFileSync(join(testDir, "docker-bake.hcl"), dockerBakeHcl);
      writeFileSync(
        join(testDir, "frontend/Dockerfile"),
        "FROM node:18\nWORKDIR /app\nCOPY . .",
      );
      writeFileSync(
        join(testDir, "backend/Dockerfile"),
        "FROM node:18\nWORKDIR /app\nCOPY . .",
      );
      writeFileSync(
        join(testDir, "frontend/src/index.js"),
        "console.log('frontend');",
      );
      writeFileSync(
        join(testDir, "frontend/package.json"),
        '{"name": "frontend"}',
      );
      writeFileSync(
        join(testDir, "backend/server.js"),
        "console.log('backend');",
      );

      // First validate
      const validateResult = execSync(
        `node ${orckaBin} validate --file docker-sha.yml`,
        {
          cwd: testDir,
          encoding: "utf8",
        },
      );
      expect(validateResult).toContain("✓ Docker SHA file is valid");

      // Then calculate
      const calculateResult = execSync(
        `node ${orckaBin} calculate --file docker-sha.yml`,
        {
          cwd: testDir,
          encoding: "utf8",
        },
      );
      expect(calculateResult).toContain("✅ orcka:> targets:");
      expect(calculateResult).toContain("✅ Wrote file: docker-sha.hcl");

      // Verify output file
      const outputFile = join(testDir, "docker-sha.hcl");
      expect(existsSync(outputFile)).toBe(true);

      const hclContent = readFileSync(outputFile, "utf-8");
      expect(hclContent).toMatch(/FRONTEND_TAG_VER\s*=\s*"/);
      expect(hclContent).toMatch(/BACKEND_TAG_VER\s*=\s*"/);
    });
  });
});
