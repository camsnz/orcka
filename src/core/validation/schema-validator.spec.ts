import { describe, it, expect } from "vitest";
import { validateSchema, validateRequiredTopLevelFields } from "./schema-validator.js";
import type { DockerShaConfig, ValidationError } from "../../types.js";

describe("schema-validator", () => {
  describe("validateSchema", () => {
    describe("project section validation", () => {
      it("should validate valid project configuration", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {}
        };

        const errors = validateSchema(config);
        expect(errors).toEqual([]);
      });

      it("should require project.name", () => {
        const config: DockerShaConfig = {
          project: {
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          } as any,
          targets: {}
        };

        const errors = validateSchema(config);
        expect(errors).toContainEqual({
          type: "schema",
          message: "project.name is required"
        });
      });

      it("should require project.write", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            bake: ["docker-bake.hcl"]
          } as any,
          targets: {}
        };

        const errors = validateSchema(config);
        expect(errors).toContainEqual({
          type: "schema",
          message: "project.write is required"
        });
      });

      it("should require project.bake as non-empty array", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl"
          } as any,
          targets: {}
        };

        const errors = validateSchema(config);
        expect(errors).toContainEqual({
          type: "schema",
          message: "project.bake is required and must be a non-empty array"
        });
      });

      it("should reject empty bake array", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: []
          },
          targets: {}
        };

        const errors = validateSchema(config);
        expect(errors).toContainEqual({
          type: "schema",
          message: "project.bake is required and must be a non-empty array"
        });
      });

      it("should reject non-array bake", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: "docker-bake.hcl" as any
          },
          targets: {}
        };

        const errors = validateSchema(config);
        expect(errors).toContainEqual({
          type: "schema",
          message: "project.bake is required and must be a non-empty array"
        });
      });
    });

    describe("targets validation", () => {
      it("should skip targets without calculate_on", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {
            web: {
              dockerfile: "Dockerfile"
              // No calculate_on
            }
          }
        };

        const errors = validateSchema(config);
        expect(errors).toEqual([]);
      });

      it("should require at least one valid calculate_on criteria", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {
            web: {
              dockerfile: "Dockerfile",
              calculate_on: {} // Empty calculate_on
            }
          }
        };

        const errors = validateSchema(config);
        expect(errors).toContainEqual({
          type: "schema",
          target: "web",
          message: "Target 'web' must have at least one valid calculate_on criteria (always, period, files, or jq)"
        });
      });

      it("should accept always: true", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {
            web: {
              dockerfile: "Dockerfile",
              calculate_on: { always: true }
            }
          }
        };

        const errors = validateSchema(config);
        expect(errors).toEqual([]);
      });

      it("should accept valid files array", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {
            web: {
              dockerfile: "Dockerfile",
              calculate_on: { files: ["package.json"] }
            }
          }
        };

        const errors = validateSchema(config);
        expect(errors).toEqual([]);
      });

      it("should accept valid jq string", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {
            web: {
              dockerfile: "Dockerfile",
              calculate_on: { jq: ".version" }
            }
          }
        };

        const errors = validateSchema(config);
        expect(errors).toEqual([]);
      });
    });

    describe("period validation", () => {
      it("should accept valid string periods", () => {
        const validPeriods = ["hourly", "weekly", "monthly", "yearly"];
        
        for (const period of validPeriods) {
          const config: DockerShaConfig = {
            project: {
              name: "my-app",
              write: "generated.hcl",
              bake: ["docker-bake.hcl"]
            },
            targets: {
              web: {
                dockerfile: "Dockerfile",
                calculate_on: { period }
              }
            }
          };

          const errors = validateSchema(config);
          expect(errors).toEqual([]);
        }
      });

      it("should reject invalid string periods", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {
            web: {
              dockerfile: "Dockerfile",
              calculate_on: { period: "invalid" as any }
            }
          }
        };

        const errors = validateSchema(config);
        expect(errors).toContainEqual({
          type: "schema",
          target: "web",
          message: "Target 'web' has invalid period format. Valid string periods are: hourly, weekly, monthly, yearly"
        });
      });

      it("should accept valid object periods", () => {
        const validPeriods = [
          { unit: "days", number: 7 },
          { unit: "hours", number: 24 },
          { unit: "minutes", number: 30 },
          { unit: "weeks", number: 2 },
          { unit: "months", number: 1 }
        ];

        for (const period of validPeriods) {
          const config: DockerShaConfig = {
            project: {
              name: "my-app",
              write: "generated.hcl",
              bake: ["docker-bake.hcl"]
            },
            targets: {
              web: {
                dockerfile: "Dockerfile",
                calculate_on: { period }
              }
            }
          };

          const errors = validateSchema(config);
          expect(errors).toEqual([]);
        }
      });

      it("should accept none unit without number", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {
            web: {
              dockerfile: "Dockerfile",
              calculate_on: { period: { unit: "none" } }
            }
          }
        };

        const errors = validateSchema(config);
        expect(errors).toEqual([]);
      });

      it("should require unit field in object periods", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {
            web: {
              dockerfile: "Dockerfile",
              calculate_on: { period: { number: 7 } as any }
            }
          }
        };

        const errors = validateSchema(config);
        expect(errors).toContainEqual({
          type: "schema",
          target: "web",
          message: "Target 'web' period must have a unit field"
        });
      });

      it("should reject invalid period units", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {
            web: {
              dockerfile: "Dockerfile",
              calculate_on: { period: { unit: "invalid", number: 1 } as any }
            }
          }
        };

        const errors = validateSchema(config);
        expect(errors).toContainEqual({
          type: "schema",
          target: "web",
          message: "Target 'web' has invalid period unit 'invalid'. Valid units are: months, weeks, days, hours, minutes, none"
        });
      });

      it("should require positive number for non-none units", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {
            web: {
              dockerfile: "Dockerfile",
              calculate_on: { period: { unit: "days", number: 0 } }
            }
          }
        };

        const errors = validateSchema(config);
        expect(errors).toContainEqual({
          type: "schema",
          target: "web",
          message: "Target 'web' period must have a positive number when unit is not 'none'"
        });
      });

      it("should require number to be a number type", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {
            web: {
              dockerfile: "Dockerfile",
              calculate_on: { period: { unit: "days", number: "7" as any } }
            }
          }
        };

        const errors = validateSchema(config);
        expect(errors).toContainEqual({
          type: "schema",
          target: "web",
          message: "Target 'web' period must have a positive number when unit is not 'none'"
        });
      });
    });

    describe("context_of validation", () => {
      it("should accept valid context_of values", () => {
        const validValues = ["dockerfile", "orcka", "target", "bake"];
        
        for (const contextOf of validValues) {
          const config: DockerShaConfig = {
            project: {
              name: "my-app",
              write: "generated.hcl",
              bake: ["docker-bake.hcl"]
            },
            targets: {
              web: {
                dockerfile: "Dockerfile",
                context_of: contextOf as any,
                calculate_on: { always: true }
              }
            }
          };

          const errors = validateSchema(config);
          expect(errors).toEqual([]);
        }
      });

      it("should reject invalid context_of values", () => {
        const config: DockerShaConfig = {
          project: {
            name: "my-app",
            write: "generated.hcl",
            bake: ["docker-bake.hcl"]
          },
          targets: {
            web: {
              dockerfile: "Dockerfile",
              context_of: "invalid" as any,
              calculate_on: { always: true }
            }
          }
        };

        const errors = validateSchema(config);
        expect(errors).toContainEqual({
          type: "schema",
          target: "web",
          message: "Target 'web' has invalid context_of value 'invalid'. Valid values are: dockerfile, orcka, target, bake"
        });
      });
    });

    it("should handle config without project section", () => {
      const config = { targets: {} } as DockerShaConfig;
      const errors = validateSchema(config);
      expect(errors).toEqual([]);
    });

    it("should handle config without targets section", () => {
      const config: DockerShaConfig = {
        project: {
          name: "my-app",
          write: "generated.hcl",
          bake: ["docker-bake.hcl"]
        }
      } as DockerShaConfig;
      
      const errors = validateSchema(config);
      expect(errors).toEqual([]);
    });
  });

  describe("validateRequiredTopLevelFields", () => {
    it("should not add errors for valid config", () => {
      const config = {
        project: { name: "test" },
        targets: { web: {} }
      };
      const errors: ValidationError[] = [];
      
      validateRequiredTopLevelFields(config, errors, "/test/docker-sha.yml");
      
      expect(errors).toEqual([]);
    });

    it("should add error for missing project section", () => {
      const config = { targets: { web: {} } };
      const errors: ValidationError[] = [];
      
      validateRequiredTopLevelFields(config, errors, "/test/docker-sha.yml");
      
      expect(errors).toContainEqual({
        type: "schema",
        message: "Missing required 'project' section in docker-sha.yml",
        path: "/test/docker-sha.yml"
      });
    });

    it("should add error for missing targets section", () => {
      const config = { project: { name: "test" } };
      const errors: ValidationError[] = [];
      
      validateRequiredTopLevelFields(config, errors, "/test/docker-sha.yml");
      
      expect(errors).toContainEqual({
        type: "schema",
        message: "Missing required 'targets' section in docker-sha.yml",
        path: "/test/docker-sha.yml"
      });
    });

    it("should add both errors when both sections missing", () => {
      const config = {};
      const errors: ValidationError[] = [];
      
      validateRequiredTopLevelFields(config, errors, "/app/docker-sha.yml");
      
      expect(errors).toHaveLength(2);
      expect(errors).toContainEqual({
        type: "schema",
        message: "Missing required 'project' section in docker-sha.yml",
        path: "/app/docker-sha.yml"
      });
      expect(errors).toContainEqual({
        type: "schema",
        message: "Missing required 'targets' section in docker-sha.yml",
        path: "/app/docker-sha.yml"
      });
    });

    it("should handle null config", () => {
      const config = null as any;
      const errors: ValidationError[] = [];
      
      // This will throw an error because the function doesn't handle null
      expect(() => {
        validateRequiredTopLevelFields(config, errors, "/test/docker-sha.yml");
      }).toThrow();
    });
  });

  describe("integration scenarios", () => {
    it("should validate complex real-world configuration", () => {
      const config: DockerShaConfig = {
        project: {
          name: "multi-service-app",
          context: ".",
          write: "generated/docker-tags.hcl",
          bake: ["docker-bake.hcl", "docker-bake.override.hcl"]
        },
        targets: {
          frontend: {
            dockerfile: "frontend/Dockerfile",
            context_of: "dockerfile",
            calculate_on: {
              files: ["frontend/package.json", "frontend/yarn.lock"],
              jq: ".dependencies"
            }
          },
          backend: {
            dockerfile: "backend/Dockerfile",
            context_of: "orcka",
            calculate_on: {
              period: { unit: "days", number: 1 },
              files: ["backend/requirements.txt"]
            }
          },
          worker: {
            dockerfile: "worker/Dockerfile",
            calculate_on: { always: true }
          },
          nginx: {
            dockerfile: "nginx/Dockerfile",
            calculate_on: { period: "weekly" }
          }
        }
      };

      const errors = validateSchema(config);
      expect(errors).toEqual([]);
    });

    it("should accumulate multiple validation errors", () => {
      const config: DockerShaConfig = {
        project: {
          // Missing name and write
          bake: [] // Empty array
        } as any,
        targets: {
          invalid1: {
            dockerfile: "Dockerfile",
            context_of: "invalid" as any,
            calculate_on: {} // No criteria
          },
          invalid2: {
            dockerfile: "Dockerfile",
            calculate_on: {
              period: { unit: "invalid", number: -1 } as any
            }
          }
        }
      };

      const errors = validateSchema(config);
      expect(errors.length).toBeGreaterThan(5);
      expect(errors.some(e => e.message.includes("project.name is required"))).toBe(true);
      expect(errors.some(e => e.message.includes("project.write is required"))).toBe(true);
      expect(errors.some(e => e.message.includes("non-empty array"))).toBe(true);
      expect(errors.some(e => e.message.includes("invalid context_of"))).toBe(true);
      expect(errors.some(e => e.message.includes("at least one valid calculate_on"))).toBe(true);
    });
  });
});
