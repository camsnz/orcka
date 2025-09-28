# Orcka Docker SHA Tool - Features

## Core Commands

### `orcka calculate`
- **Purpose**: Calculate SHA-based tags for Docker services and generate HCL output
- **Input**: `docker-sha.yml` configuration file
- **Output**: HCL file with calculated tag variables (e.g., `docker-sha.hcl`)
- **Features**:
  - Reads Docker Bake files to discover service targets
  - Builds dependency trees based on service relationships
  - Calculates deterministic SHA1-based tags for each service
  - Supports context-relative path resolution
  - Generates timestamped tags in format: `${service}:${timestamp}_${hash}`
  - Optional DOT file generation for dependency visualization

### `orcka validate`
- **Purpose**: Validate `docker-sha.yml` file structure and dependencies
- **Features**:
  - Schema validation for project and target configurations
  - File existence validation (bake files, calculate_on files, jq files)
  - Dependency cycle detection
  - Context path resolution validation
  - Target consistency checks between docker-sha.yml and bake files

### `orcka sha`
- **Purpose**: Calculate SHA1 hash from various inputs (standalone utility)
- **Features**:
  - Hash calculation from multiple file inputs
  - Period-based cache invalidation
  - JSON processing with jq selectors
  - Deterministic input ordering and concatenation

### `orcka tag`
- **Purpose**: Generate timestamped Docker tags with SHA1 hash
- **Features**:
  - Requires Dockerfile and service name
  - Optional registry prefix support
  - Timestamped format: `${registry}/${service}:${timestamp}_${hash}`
  - UTC timezone with `yymmdd_hhmm` format

## Configuration Features

### Project Configuration
- **Context Field**: Specify working directory relative to `docker-sha.yml`
- **Multi-Bake Support**: Reference multiple Docker Bake files
- **Output Control**: Configurable output file location
- **Path Resolution**: All file paths resolved relative to context directory

### Target Configuration
- **Flexible Calculate Criteria**: Multiple rebuild triggers per target
- **Optional Targets**: Services without `calculate_on` are skipped (not errors)
- **Dependency Resolution**: Services can resolve other services as dependencies

### Calculate On Criteria

#### Period-Based Rebuilds
- **Time Units**: hours, days, weeks, months, quarters, years
- **Configurable Numbers**: Any positive integer with time unit
- **Cache Invalidation**: Automatic rebuilds based on time periods

#### File-Based Rebuilds
- **File Monitoring**: List of files to include in hash calculation
- **Content Hashing**: SHA1 of file contents triggers rebuilds
- **Path Resolution**: Files resolved relative to context directory

#### JSON Query Rebuilds
- **jq Integration**: Extract specific JSON data for hash calculation
- **Flexible Selectors**: Any valid jq selector expression
- **File + Selector**: Specify JSON file and extraction query

## Advanced Features

### Dependency Management
- **Tree Building**: Automatic dependency tree construction
- **Cycle Detection**: Prevents infinite dependency loops
- **Topological Sorting**: Services calculated in dependency order
- **Resolves Field**: Services can depend on calculated tags from other services

### Integration Features
- **Docker Bake Integration**: Seamless integration with `docker buildx bake`
- **HCL Output**: Compatible with Docker Bake variable system
- **Registry Support**: Optional registry prefixes for generated tags
- **Context Awareness**: All operations respect project context directory

### Development Features
- **Comprehensive Testing**: Unit tests and end-to-end test suites
- **Error Handling**: Detailed validation and error messages
- **CLI Help**: Built-in help system for all commands and options
- **TypeScript**: Full type safety and IDE support

## File Format Support

### Input Formats
- **YAML Configuration**: `docker-sha.yml` project configuration
- **HCL Bake Files**: Docker Bake target definitions
- **JSON Files**: For jq selector processing
- **Any Text Files**: For file-based hash calculation

### Output Formats
- **HCL Variables**: Docker Bake compatible variable definitions
- **DOT Files**: GraphViz dependency visualization
- **Console Output**: Human-readable status and error messages

## Installation & Usage

### Package Management
- **pnpm Installation**: Install directly from Git repository
- **Local Binary**: Available in `node_modules/.bin/orcka`
- **Global Installation**: Can be installed globally for system-wide access
- **Development Mode**: Source installation for development and testing
