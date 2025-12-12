import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { scanProjectStatus } from "./status-scanner.js";

function createTempProject(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

describe("scanProjectStatus", () => {
  it("collects orcka, compose, and bake files with discovered services", async () => {
    const projectDir = createTempProject("orcka-status-basic-");

    writeFileSync(
      join(projectDir, "orcka.yml"),
      [
        "project:",
        "  name: demo",
        "  context: .",
        "  bake:",
        "    - docker-bake.hcl",
        "targets:",
        "  web:",
        "    calculate_on:",
        "      always: true",
        "  api:",
        "    calculate_on:",
        "      always: true",
      ].join("\n"),
    );

    writeFileSync(
      join(projectDir, "docker-compose.yml"),
      [
        "version: \"3.9\"",
        "services:",
        "  web:",
        "    image: example/web:latest",
        "  api:",
        "    image: example/api:latest",
      ].join("\n"),
    );

    writeFileSync(
      join(projectDir, "docker-bake.hcl"),
      [
        'target "web" {',
        '  context = "./web"',
        "}",
        "",
        'target "api" {',
        '  context = "./api"',
        "}",
      ].join("\n"),
    );

    const report = await scanProjectStatus(projectDir);

    expect(report.orckaConfigs).toHaveLength(1);
    expect(report.orckaConfigs[0].services).toEqual(["api", "web"]);

    expect(report.composeFiles).toHaveLength(1);
    expect(report.composeFiles[0].services).toEqual(["api", "web"]);

    expect(report.bakeFiles).toHaveLength(1);
    expect(report.bakeFiles[0].services).toEqual(["api", "web"]);
  });

  it("supports naming variants and records parsing errors without throwing", async () => {
    const projectDir = createTempProject("orcka-status-variants-");

    writeFileSync(
      join(projectDir, "docker-orcka.yaml"),
      [
        "project:",
        "  name: variants",
        "  bake:",
        "    - docker-bake.override.hcl",
        "targets:",
        "  worker:",
        "    calculate_on:",
        "      always: true",
      ].join("\n"),
    );

    writeFileSync(
      join(projectDir, "compose.yaml"),
      [
        "services:",
        "  worker:",
        "    image: example/worker:latest",
        "  queue:",
        "    image: example/queue:latest",
      ].join("\n"),
    );

    writeFileSync(
      join(projectDir, "docker-bake.override.hcl"),
      [
        'target "worker" {',
        '  context = "./worker"',
        "}",
      ].join("\n"),
    );

    writeFileSync(join(projectDir, "docker-compose.broken.yml"), "services: [invalid");

    const report = await scanProjectStatus(projectDir);

    expect(report.orckaConfigs.map((file) => file.relativePath)).toContain("docker-orcka.yaml");
    expect(report.orckaConfigs[0].services).toEqual(["worker"]);

    const composePaths = report.composeFiles.map((file) => file.relativePath);
    expect(composePaths).toEqual(expect.arrayContaining(["compose.yaml", "docker-compose.broken.yml"]));

    const brokenCompose = report.composeFiles.find(
      (file) => file.relativePath === "docker-compose.broken.yml",
    );
    expect(brokenCompose?.errors).toHaveLength(1);

    expect(report.bakeFiles.map((file) => file.relativePath)).toContain("docker-bake.override.hcl");
    expect(report.bakeFiles[0].services).toEqual(["worker"]);
  });
});
