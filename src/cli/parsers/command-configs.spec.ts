import { describe, it, expect } from "vitest";
import {
  ValidateCommandConfig,
  CalculateCommandConfig,
  ModifyCommandConfig,
  BuildCommandConfig,
} from "./command-configs.js";

describe("command-configs", () => {
  describe("ValidateCommandConfig", () => {
    it("should have correct command name", () => {
      expect(ValidateCommandConfig.name).toBe("validate");
    });

    it("should have required arguments", () => {
      expect(ValidateCommandConfig.args).toHaveProperty("file");
      expect(ValidateCommandConfig.args).toHaveProperty("help");
      expect(ValidateCommandConfig.args).toHaveProperty("verbose");
    });

    it("should have correct file argument configuration", () => {
      const fileArg = ValidateCommandConfig.args.file;
      expect(fileArg.names).toEqual(["--file", "-f"]);
      expect(fileArg.hasValue).toBe(true);
      expect(fileArg.required).toBeFalsy(); // undefined or false
    });

    it("should have correct verbose argument configuration", () => {
      const verboseArg = ValidateCommandConfig.args.verbose;
      expect(verboseArg.names).toEqual(["--verbose", "-v"]);
      expect(verboseArg.hasValue).toBe(false);
      expect(verboseArg.required).toBe(false);
      expect(verboseArg.description).toContain("detailed information");
    });

    it("should have examples", () => {
      expect(ValidateCommandConfig.examples).toBeInstanceOf(Array);
      expect(ValidateCommandConfig.examples!.length).toBeGreaterThan(0);
      expect(ValidateCommandConfig.examples).toContain("orcka validate");
    });
  });

  describe("CalculateCommandConfig", () => {
    it("should have correct command name", () => {
      expect(CalculateCommandConfig.name).toBe("calculate");
    });

    it("should have all required arguments", () => {
      const expectedArgs = ["file", "help", "dotfile", "ascii", "verbose", "quiet"];
      for (const arg of expectedArgs) {
        expect(CalculateCommandConfig.args).toHaveProperty(arg);
      }
    });

    it("should have correct dotfile argument configuration", () => {
      const dotfileArg = CalculateCommandConfig.args.dotfile;
      expect(dotfileArg.names).toEqual(["--dotfile"]);
      expect(dotfileArg.hasValue).toBe(true);
      expect(dotfileArg.required).toBe(false);
      expect(dotfileArg.description).toContain("DOT file");
    });

    it("should have correct ascii argument configuration", () => {
      const asciiArg = CalculateCommandConfig.args.ascii;
      expect(asciiArg.names).toEqual(["--ascii"]);
      expect(asciiArg.hasValue).toBe(false);
      expect(asciiArg.required).toBe(false);
      expect(asciiArg.description).toContain("ASCII tree");
    });

    it("should have quiet argument configuration", () => {
      const quietArg = CalculateCommandConfig.args.quiet;
      expect(quietArg.names).toEqual(["--quiet", "-q"]);
      expect(quietArg.hasValue).toBe(false);
      expect(quietArg.required).toBe(false);
    });

    it("should have comprehensive examples", () => {
      expect(CalculateCommandConfig.examples).toBeInstanceOf(Array);
      expect(CalculateCommandConfig.examples!.length).toBeGreaterThanOrEqual(6);
      expect(CalculateCommandConfig.examples).toContain("orcka calculate");
      expect(CalculateCommandConfig.examples).toContain("orcka calculate --dotfile services.dot");
      expect(CalculateCommandConfig.examples).toContain("orcka calculate --ascii");
    });
  });

  describe("ModifyCommandConfig", () => {
    it("should have correct command name", () => {
      expect(ModifyCommandConfig.name).toBe("modify");
    });

    it("should have required arguments", () => {
      expect(ModifyCommandConfig.args).toHaveProperty("file");
      expect(ModifyCommandConfig.args).toHaveProperty("help");
      expect(ModifyCommandConfig.args).toHaveProperty("verbose");
    });

    it("should have file argument as required", () => {
      const fileArg = ModifyCommandConfig.args.file;
      expect(fileArg.names).toEqual(["--file", "-f"]);
      expect(fileArg.hasValue).toBe(true);
      expect(fileArg.required).toBe(true);
      expect(fileArg.description).toContain("docker-compose.yml");
    });

    it("should have examples with required file argument", () => {
      expect(ModifyCommandConfig.examples).toBeInstanceOf(Array);
      expect(ModifyCommandConfig.examples!.length).toBeGreaterThan(0);
      expect(ModifyCommandConfig.examples!.every(example => 
        example.includes("--file") || example.includes("-f")
      )).toBe(true);
    });
  });

  describe("BuildCommandConfig", () => {
    it("should have correct command name", () => {
      expect(BuildCommandConfig.name).toBe("build");
    });

    it("should have all build-specific arguments", () => {
      const expectedArgs = [
        "file", "help", "target", "extra-bake", "extra-compose", 
        "skip-validation", "verbose", "quiet"
      ];
      for (const arg of expectedArgs) {
        expect(BuildCommandConfig.args).toHaveProperty(arg);
      }
    });

    it("should have correct target argument configuration", () => {
      const targetArg = BuildCommandConfig.args.target;
      expect(targetArg.names).toEqual(["--target", "-t"]);
      expect(targetArg.hasValue).toBe(true);
      expect(targetArg.required).toBe(false);
      expect(targetArg.description).toContain("Specific target");
    });

    it("should have correct extra-bake argument configuration", () => {
      const extraBakeArg = BuildCommandConfig.args["extra-bake"];
      expect(extraBakeArg.names).toEqual(["--extra-bake"]);
      expect(extraBakeArg.hasValue).toBe(true);
      expect(extraBakeArg.required).toBe(false);
      expect(extraBakeArg.description).toContain("Additional bake files");
    });

    it("should have correct extra-compose argument configuration", () => {
      const extraComposeArg = BuildCommandConfig.args["extra-compose"];
      expect(extraComposeArg.names).toEqual(["--extra-compose"]);
      expect(extraComposeArg.hasValue).toBe(true);
      expect(extraComposeArg.required).toBe(false);
      expect(extraComposeArg.description).toContain("Additional compose files");
    });

    it("should have correct skip-validation argument configuration", () => {
      const skipValidationArg = BuildCommandConfig.args["skip-validation"];
      expect(skipValidationArg.names).toEqual(["--skip-validation"]);
      expect(skipValidationArg.hasValue).toBe(false);
      expect(skipValidationArg.required).toBe(false);
      expect(skipValidationArg.description).toContain("Skip Docker environment");
    });

    it("should have comprehensive examples", () => {
      expect(BuildCommandConfig.examples).toBeInstanceOf(Array);
      expect(BuildCommandConfig.examples!.length).toBeGreaterThanOrEqual(5);
      expect(BuildCommandConfig.examples).toContain("orcka build");
      expect(BuildCommandConfig.examples!.some(example => 
        example.includes("--target")
      )).toBe(true);
      expect(BuildCommandConfig.examples!.some(example => 
        example.includes("--extra-bake")
      )).toBe(true);
    });
  });

  describe("configuration consistency", () => {
    const allConfigs = [
      ValidateCommandConfig,
      CalculateCommandConfig,
      ModifyCommandConfig,
      BuildCommandConfig,
    ];

    it("should all be valid CommandConfig objects", () => {
      for (const config of allConfigs) {
        expect(config).toHaveProperty("name");
        expect(config).toHaveProperty("args");
        expect(config).toHaveProperty("examples");
        expect(typeof config.name).toBe("string");
        expect(typeof config.args).toBe("object");
        expect(Array.isArray(config.examples)).toBe(true);
      }
    });

    it("should all have help argument", () => {
      for (const config of allConfigs) {
        expect(config.args).toHaveProperty("help");
        const helpArg = config.args.help;
        expect(helpArg.names).toContain("--help");
        expect(helpArg.hasValue).toBe(false);
        expect(helpArg.required).toBeFalsy(); // undefined or false
      }
    });

    it("should have unique command names", () => {
      const names = allConfigs.map(config => config.name);
      const uniqueNames = new Set(names);
      expect(uniqueNames.size).toBe(names.length);
    });

    it("should have consistent verbose argument format where present", () => {
      const configsWithVerbose = allConfigs.filter(config => 
        config.args.verbose
      );
      
      for (const config of configsWithVerbose) {
        const verboseArg = config.args.verbose;
        expect(verboseArg.names).toEqual(["--verbose", "-v"]);
        expect(verboseArg.hasValue).toBe(false);
        expect(verboseArg.required).toBe(false);
      }
    });

    it("should have consistent quiet argument format where present", () => {
      const configsWithQuiet = allConfigs.filter(config => 
        config.args.quiet
      );
      
      for (const config of configsWithQuiet) {
        const quietArg = config.args.quiet;
        expect(quietArg.names).toEqual(["--quiet", "-q"]);
        expect(quietArg.hasValue).toBe(false);
        expect(quietArg.required).toBe(false);
      }
    });
  });

  describe("argument validation", () => {
    it("should have valid argument names (no spaces, proper format)", () => {
      const allConfigs = [
        ValidateCommandConfig,
        CalculateCommandConfig,
        ModifyCommandConfig,
        BuildCommandConfig,
      ];

      for (const config of allConfigs) {
        for (const [, argDef] of Object.entries(config.args)) {
          // All argument names should start with --
          for (const name of argDef.names) {
            expect(name).toMatch(/^--?\w/);
          }
          
          // Should have description
          expect(argDef.description).toBeDefined();
          expect(typeof argDef.description).toBe("string");
          expect(argDef.description.length).toBeGreaterThan(0);
        }
      }
    });

    it("should have consistent boolean argument configuration", () => {
      const allConfigs = [
        ValidateCommandConfig,
        CalculateCommandConfig,
        ModifyCommandConfig,
        BuildCommandConfig,
      ];

      for (const config of allConfigs) {
        for (const [, argDef] of Object.entries(config.args)) {
          if (!argDef.hasValue) {
            // Boolean arguments should not be required
            expect(argDef.required).toBeFalsy(); // undefined or false
          }
        }
      }
    });
  });

  describe("examples validation", () => {
    it("should have examples that match command names", () => {
      const allConfigs = [
        ValidateCommandConfig,
        CalculateCommandConfig,
        ModifyCommandConfig,
        BuildCommandConfig,
      ];

      for (const config of allConfigs) {
        for (const example of config.examples!) {
          expect(example).toContain(`orcka ${config.name}`);
        }
      }
    });

    it("should have at least one basic example without arguments", () => {
      const allConfigs = [
        ValidateCommandConfig,
        CalculateCommandConfig,
        BuildCommandConfig, // ModifyCommandConfig requires --file so excluded
      ];

      for (const config of allConfigs) {
        const basicExample = `orcka ${config.name}`;
        expect(config.examples).toContain(basicExample);
      }
    });
  });
});
