# orcka

A CLI tool that calculates a deterministic SHA sum from various inputs including Dockerfiles, container tags, files, and JSON data. The tool ensures consistent hash generation regardless of input order, making it ideal for caching and build optimization scenarios.

## Installation

Install orcka directly from the Git repository using pnpm:

```bash
# Install as development dependency
pnpm add -D git+https://github.com/camsnz/orcka.git

# Or install globally
pnpm add -g git+https://github.com/camsnz/orcka.git
```

Once installed, the tool is available in your project:

```bash
# Run from node_modules/.bin (automatically in PATH for npm scripts)
./node_modules/.bin/orcka calculate --file docker-sha.yml

# Or use with pnpm/npm exec
pnpm exec orcka calculate --file docker-sha.yml
npx orcka calculate --file docker-sha.yml
```

## Quick Start

1. **Create a `docker-sha.yml` configuration file:**

```yaml
project:
  name: my-project
  context: .
  write: docker-sha.hcl
  bake:
    - docker-bake.hcl

targets:
  web:
    calculate_on:
      files:
        - package.json
        - pnpm-lock.yaml
      period:
        unit: days
        number: 7
  api:
    calculate_on:
      files:
        - src/
      jq:
        filename: package.json
        selector: '.dependencies'
    resolves:
      - web
```

2. **Calculate SHA-based tags:**

```bash
orcka calculate --file docker-sha.yml
```

3. **Use generated tags with Docker Bake:**

```bash
docker buildx bake --file docker-bake.hcl --file docker-sha.hcl web api
```

## Commands

### `orcka calculate`

Calculate SHA-based tags for Docker services and generate HCL output.

| Option                 | Description                                    | Required | Default     |
| ---------------------- | ---------------------------------------------- | -------- | ----------- |
| `--file <path>`        | Path to docker-sha.yml configuration          | Yes      | -           |
| `--output <path>`      | Override output file path                      | No       | From config |
| `--registry <url>`     | Registry prefix for generated tags             | No       | -           |
| `--dotfile <path>`     | Generate DOT file for dependency visualization | No       | -           |
| `--help, -h`           | Show help message                              | No       | -           |

### `orcka validate`

Validate docker-sha.yml file structure and dependencies.

| Option          | Description                           | Required | Default |
| --------------- | ------------------------------------- | -------- | ------- |
| `--file <path>` | Path to docker-sha.yml configuration  | Yes      | -       |
| `--help, -h`    | Show help message                     | No       | -       |

### `orcka sha`

Calculate SHA1 hash from various inputs (standalone utility).

| Option                        | Description                                                       | Required | Default |
| ----------------------------- | ----------------------------------------------------------------- | -------- | ------- |
| `--period <unit> <number>`    | Time period (hours, days, weeks, months, quarters, years)        | No       | -       |
| `--files <file1> <file2> ...` | Files to include in hash calculation                              | No       | -       |
| `--jq <filename> <selector>`  | JSON file with jq selector                                        | No       | -       |
| `--help, -h`                  | Show help message                                                 | No       | -       |

### `orcka tag`

Generate timestamped Docker tags with SHA1 hash.

| Option                 | Description                       | Required | Default |
| ---------------------- | --------------------------------- | -------- | ------- |
| `--dockerfile <path>`  | Path to Dockerfile                | Yes      | -       |
| `--service-name <name>`| Service name for tag generation   | Yes      | -       |
| `--registry <url>`     | Registry prefix for tag           | No       | -       |
| `--help, -h`           | Show help message                 | No       | -       |

## Key Features

### Context-Aware Path Resolution
All file paths (bake files, calculate_on files, output files) are resolved relative to the `context` directory specified in your `docker-sha.yml`.

### Dependency Management
- **Service Dependencies**: Use `resolves` to specify service dependencies
- **Automatic Ordering**: Services calculated in topological dependency order
- **Cycle Detection**: Prevents infinite dependency loops

### Flexible Rebuild Criteria
- **File-based**: Monitor specific files for changes
- **Time-based**: Periodic rebuilds (hours, days, weeks, months, etc.)
- **JSON-based**: Use jq selectors to monitor specific JSON data

### Docker Bake Integration
- **HCL Output**: Generates Docker Bake compatible variable files
- **Timestamped Tags**: Format `${service}:${timestamp}_${hash}` (UTC)
- **Registry Support**: Optional registry prefixes for all tags

## Configuration Schema

```yaml
project:
  name: string          # Project name for display
  context: string       # Working directory (relative to docker-sha.yml)
  write: string         # Output file path (relative to context)
  bake: string[]        # Docker Bake files to read (relative to context)

targets:
  service-name:
    calculate_on:       # Optional: rebuild criteria
      files: string[]   # Files to monitor (relative to context)
      period:           # Time-based rebuilds
        unit: string    # hours|days|weeks|months|quarters|years
        number: number  # Positive integer
      jq:               # JSON query rebuilds
        filename: string    # JSON file (relative to context)
        selector: string    # jq selector expression
    resolves: string[]  # Optional: service dependencies
```

## Examples

### Basic Multi-Service Project

```yaml
project:
  name: microservices-app
  context: .
  write: docker-sha.hcl
  bake:
    - docker-bake.hcl

targets:
  database:
    calculate_on:
      period:
        unit: weeks
        number: 2
  
  api:
    calculate_on:
      files:
        - src/api/
        - package.json
    resolves:
      - database
  
  frontend:
    calculate_on:
      files:
        - src/frontend/
        - package.json
      jq:
        filename: package.json
        selector: '.dependencies'
    resolves:
      - api
```

### Generated Output

```hcl
variable "DATABASE_TAG" {
  default = "database:241222_1430_a1b2c3d4"
}

variable "API_TAG" {
  default = "api:241222_1431_b2c3d4e5"
}

variable "FRONTEND_TAG" {
  default = "frontend:241222_1432_c3d4e5f6"
}
```

### Docker Bake Usage

```bash
# Calculate tags
orcka calculate --file docker-sha.yml --registry registry.example.com

# Build with calculated tags
docker buildx bake --file docker-bake.hcl --file docker-sha.hcl frontend
```

## Development

### Building from Source

```bash
git clone <repository-url>
cd orcka-docker-sha-tool
pnpm install
pnpm build
```

### Testing

```bash
pnpm test              # All tests
pnpm test:unit         # Unit tests only
pnpm test:e2e          # End-to-end tests
```

### Local Development

```bash
# Run from source
pnpm dev calculate --file docker-sha.yml

# Test built binary
node bin/orcka.cjs calculate --file docker-sha.yml
```

## Documentation

- [Features Overview](doc/FEATURES.md) - Comprehensive feature list
- [Requirements](doc/REQUIREMENTS.md) - Original requirements document

## License

MIT


## tsconfig stuff
```

    // "compilerOptions": {
    //     "allowImportingTsExtensions": true,
    //     "allowUnreachableCode": false,
    //     "allowUnusedLabels": false,
    //     "checkJs": true,
    //     "composite": true,
    //     "emitDeclarationOnly": true,
    //     "esModuleInterop": true,
    //     "exactOptionalPropertyTypes": true,
    //     "forceConsistentCasingInFileNames": true,
    //     "isolatedModules": true,
    //     "lib": ["dom", "esnext"],
    //     "module": "esnext",
    //     "moduleResolution": "Bundler",
    //     "noFallthroughCasesInSwitch": true,
    //     "noImplicitOverride": true,
    //     "noImplicitReturns": true,
    //     "noPropertyAccessFromIndexSignature": true,
    //     "noUncheckedIndexedAccess": true,
    //     "noUnusedLocals": true,
    //     "noUnusedParameters": true,
    //     "outDir": "...",
    //     "paths": {
    //         "@lib1/*": [".../lib1/src/*"]
    //     },
    //     "rootDir": "./src",
    //     "skipLibCheck": true,
    //     "sourceMap": true,
    //     "strict": true,
    //     "target": "es2022",
    //     "tsBuildInfoFile": "...tsbuildinfo"
    // },
    // "exclude": ["tests"],
    // "references": [{ "path": ".../lib1" }]
```