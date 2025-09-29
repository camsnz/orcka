import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  collectCalculationFiles,
  displayFilesSection,
  type FilesSectionData,
} from "./files-display.js";

describe("files-display", () => {
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy.mockRestore();
  });

  it("collectCalculationFiles returns structured data", () => {
    const result = collectCalculationFiles("docker-sha.yml", ["docker-bake.hcl"], ["compose.yml"]);

    expect(result).toEqual<FilesSectionData>({
      orcka: ["docker-sha.yml"],
      bake: ["docker-bake.hcl"],
      compose: ["compose.yml"],
    });
  });

  it("displays single entries inline", () => {
    displayFilesSection({
      orcka: ["docker-sha.yml"],
      bake: ["docker-bake.hcl"],
      compose: ["compose.yml"],
    });

    expect(logSpy).toHaveBeenNthCalledWith(1, "orcka:> reading files:");
    expect(logSpy).toHaveBeenNthCalledWith(2, " * orcka: docker-sha.yml");
    expect(logSpy).toHaveBeenNthCalledWith(3, " * bake: docker-bake.hcl");
    expect(logSpy).toHaveBeenNthCalledWith(4, " * compose: compose.yml");
  });

  it("displays multiple entries as bullet lists", () => {
    displayFilesSection({
      orcka: ["a.yaml", "b.yaml"],
      bake: ["bake-a.hcl", "bake-b.hcl"],
      compose: ["compose-a.yml", "compose-b.yml"],
    });

    expect(logSpy).toHaveBeenNthCalledWith(1, "orcka:> reading files:");
    expect(logSpy).toHaveBeenNthCalledWith(2, " * orcka:");
    expect(logSpy).toHaveBeenNthCalledWith(3, "    - a.yaml");
    expect(logSpy).toHaveBeenNthCalledWith(4, "    - b.yaml");
    expect(logSpy).toHaveBeenNthCalledWith(5, " * bake:");
    expect(logSpy).toHaveBeenNthCalledWith(6, "    - bake-a.hcl");
    expect(logSpy).toHaveBeenNthCalledWith(7, "    - bake-b.hcl");
    expect(logSpy).toHaveBeenNthCalledWith(8, " * compose:");
    expect(logSpy).toHaveBeenNthCalledWith(9, "    - compose-a.yml");
    expect(logSpy).toHaveBeenNthCalledWith(10, "    - compose-b.yml");
  });

  it("omits categories with no files", () => {
    displayFilesSection({
      orcka: [],
      bake: [],
      compose: [],
    });

    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(logSpy).toHaveBeenCalledWith("orcka:> reading files:");
  });
});
