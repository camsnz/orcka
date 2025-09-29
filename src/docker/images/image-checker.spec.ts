import { beforeEach, describe, expect, it, vi } from "vitest";

const execSync = vi.fn();

vi.mock("node:child_process", () => ({
  execSync,
}));

describe("image-checker", () => {
  beforeEach(() => {
    execSync.mockReset();
  });

  it("reports local and remote availability for images", async () => {
    execSync
      .mockReturnValueOnce("local info")
      .mockReturnValueOnce("remote info")
      .mockImplementationOnce(() => {
        throw new Error("missing local");
      })
      .mockReturnValueOnce("remote info");

    const module = await import("./image-checker.js");
    const results = module.checkImageAvailability(["web:tag", "api:tag"]);

    expect(execSync).toHaveBeenNthCalledWith(
      1,
      "docker image inspect web:tag",
      { stdio: "pipe", encoding: "utf-8" },
    );
    expect(execSync).toHaveBeenNthCalledWith(
      2,
      "docker manifest inspect web:tag",
      { stdio: "pipe", encoding: "utf-8" },
    );
    expect(execSync).toHaveBeenNthCalledWith(
      3,
      "docker image inspect api:tag",
      { stdio: "pipe", encoding: "utf-8" },
    );
    expect(execSync).toHaveBeenNthCalledWith(
      4,
      "docker manifest inspect api:tag",
      { stdio: "pipe", encoding: "utf-8" },
    );

    expect(results).toEqual([
      { image: "web:tag", local: true, remote: true },
      { image: "api:tag", local: false, remote: true },
    ]);
  });

  it("handles docker CLI failures gracefully", async () => {
    execSync.mockImplementation(() => {
      throw new Error("boom");
    });

    const module = await import("./image-checker.js");
    const results = module.checkImageAvailability(["web:tag"]);

    expect(results).toEqual([{ image: "web:tag", local: false, remote: false }]);
  });
});
