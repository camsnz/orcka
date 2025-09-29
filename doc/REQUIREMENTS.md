# orcka - calculate shas for docker tags
Precalculate tags for docker images. Can be npm installed from giturl:
`pnpm add -D <giturl>`
TBD:
- git@github.com:orcka/orcka.git
- packages/orcka/package.json

## How to use:
`orcka.js --file docker-sha.yml` which will then produce docker tags
like MY_APP_TAG and write them to an hcl file, usually `docker-sha.hcl`.

For a `docker-bake.hcl` project definition that uses tag(s) `MY_APP_TAG`
in its target definitions (`tags = ["MY_APP_TAG"]`), it will then
be informed precisely on whether an image already exists.

Docker bake can then be run with:
```shell
docker buildx bake --file docker-bake.hcl --file docker-sha.hcl <target>
```
 node-prod-base    | quarterly     | 202509dd_HHMMSS_8e117c7a4869
 node-ci-apt       | monthly       | 202510dd_HHMMSS_622ef6f69f1b2
 node-ci-pnpm      | weekly, files | 20251005_HHMMSS_42509e9adbbcc
 node-app-builder  | weekly        | 20251005_HHMMSS_f389cc6e550ca
 web-app           | always        | yyyymmdd_HHMMSS_3b834728d7dde
 api-svc           | always        | yyyymmdd_HHMMSS_681e3d5743d26

## Rebuild criteria

Precomputing tags this way is only useful if it can be specialised. orcka
does this with the following calculate_on controls (was `rebuild`):
- period: years | months | weeks | days | hours | minutes + number
- jq: file + selector
- files: list of files

## How it works
### configuring orcka with docker-sha.yml
Example `docker-sha.yml` that orcka would contain targets that match for
given docker-bake.hcl file(s):
```yaml
project:
  name: demo-platform
  context: ../..
  shas: "docker-sha.hcl"
  bake:
    - "docker-bake.hcl"

targets:
## ############################################################################
## Base Images 
  node-prod-base:
    calculate_on:
      period:
        unit: "months"
        number: 1

  node-ci-apt:
    calculate_on:
      period: "weekly"

  node-ci-pnpm:
    calculate_on:
      jq:
        filename: package.json
        selector: '.dependencies,.devDependencies'
      files:
        - pnpm-lock.yml
```

### calculation criteria
References to files and paths should use the context for the matching target in the `docker-bake.hcl` files.

#### period
period can be defined in two forms, as an object or single string.
1. string: "hourly" | "weekly" | "monthly" | "yearly"
2. object: { unit: "months" | "weeks" | "days" | "hours" | "minutes", number: number }

- The resulting tag value is combined ${DATE_MASK}_${SHA1_HASH}.
- DATE_MASK starts with the format string YYMMDD_hhmm and is replaced only with the significant numbers for the intended period. IE:
  - hourly:  250912_13mm # minute is not replaced
  - daily:   250912_hhmm # hour and minute are not replaced
  - weekly:  250912_hhmm # day and above are set, hour and minutes are not set
  - monthly: 2509dd_hhmm # year+month are set. day and lower are not replaced
  - yearly:  25mmdd_hhmm # year is set. month and lower are not replaced
This means a tag has the same length, sorts alphabetically, and it is clear how regularly it is expected to update, as well as the time period for which it last updated.

#### jq
jq can be defined as an object as below. The selected value is sorted (for object|array, to normalise), and shasummed
- object: { filename: string, selector: string }

#### files
files can be defined as an array of strings. The file content is shasummed.
- array: ["file1", "file2", ...]

### How it assists with docker-bake
How orcka works with docker-bake.
1. Run `orcka.js calculate --file docker-sha.yml`
2. orcka reads all target names in bake files listed under `.bake`.
3. orcka organises tree-structures of the targets based on their `.target.depends_on`
4. orcka calculates TAG values for each target, starting from the roots of each tree:
    - using the Dockerfile for that service
    - using the TAG of all parent targets
    - using criteria specified for matching service-names in docker-sha.yml
    - tags are based on service-names, converting kebab-case to UPPER_SNAKE_CASE
5. orcka writes the calculated TAG values to the file specified in `.shas`.

## Commands and Functions
orcka.js has the following commands:
```
Usage: orcka [command] [options]

Commands:
  calculate   Read docker-sha.yml, calculate tags, write docker-sha.hcl
  validate    Validate docker-sha.yml file structure and dependencies
  sha         Calculate SHA1 hash from various inputs (no dockerfile required)
  tag         Generate timestamped docker tags with SHA1 hash (requires dockerfile)
```

## docker-sha.yml file specification
Specification by example + comments:
```yaml
project:
  name: demo-platform # for cli info only
  context: ../.. # working dir to use relative to this file
  bake:
    - "docker-bake.hcl" # bake files to read target properties
  write: "docker-bake.sha.hcl" # file to write calculated tag variables to

targets:
  node-prod-base:
    calculate_on: # calculation criteria
      period: # should also support single line "annually | monthly | weekly | daily | hourly"
        unit: "months"
        number: 1

  node-ci-app-src: latest # support single line informing to use 'latest' or hardcoded tag

# docker-bake.hcl targets that are not specified in this file
# will not be calculated and will not have a SERVICE_NAME_TAG var exported.
  # tax-orchestrator: true
  # audit-engine-startup: true
  # audit-engine-test-startup: true

```

