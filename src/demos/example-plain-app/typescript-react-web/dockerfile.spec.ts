import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("typescript-react-web Dockerfile", () => {
  it("copies the Vite entry file", () => {
    const dockerfilePath = path.join(
      process.cwd(),
      "demos",
      "example-plain-app",
      "typescript-react-web",
      "Dockerfile",
    );

    const dockerfileContents = readFileSync(dockerfilePath, "utf8");

    expect(dockerfileContents).toMatch(/COPY\s+index\.html\s+\.\//);
  });
});
