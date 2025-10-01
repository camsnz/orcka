#!/bin/bash

# SCM Script
# Handles git operations: checkout target, commit binary, tag, push

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Load environment from bootstrap
if [[ -f "$SCRIPT_DIR/release.env" ]]; then
    source "$SCRIPT_DIR/release.env"
else
    echo "Error: release.env not found. Must run via make-release.sh" >&2
    exit 1
fi

# Validate required environment variables
required_vars=(
    "RELEASE_VERSION"
    "RELEASE_BINARY_TAG"
    "RELEASE_SOURCE_TAG"
    "RELEASE_DATETIME"
    "RELEASE_TARGET"
    "PROJECT_ROOT"
)

for var in "${required_vars[@]}"; do
    if [[ -z "${!var:-}" ]]; then
        echo "Error: Required environment variable $var not set" >&2
        exit 1
    fi
done

# 1. Checkout target reference
checkout_target() {
    local target="$1"
    echo "📥 Checking out target: $target"
    
    cd "$PROJECT_ROOT"
    
    # Fetch latest
    git fetch origin --tags
    
    # Resolve target to SHA
    local target_sha
    target_sha=$(git rev-parse "$target")
    
    echo "   Target SHA: $target_sha"
    
    # Checkout target (detached HEAD is fine for builds)
    git -c advice.detachedHead=false checkout "$target_sha"
    
    echo "$target_sha"
}

# 2. Commit binary to binaries branch
commit_binary() {
    local source_sha="$1"
    local binary_path="$2"
    
    echo ""
    echo "📝 Committing binary to binaries branch..."
    
    cd "$PROJECT_ROOT"
    
    # Copy binary to temp location first (in case it gets deleted on branch switch)
    local temp_binary="/tmp/orcka-release-$$.cjs"
    echo "   Saving binary to temp: $temp_binary"
    cp "$binary_path" "$temp_binary"
    
    # Ensure binaries branch exists
    # Check if branch exists locally
    if git show-ref --verify --quiet refs/heads/binaries; then
        echo "   Switching to existing local binaries branch..."
        git checkout binaries
        # Try to pull, but don't fail if remote doesn't exist
        git pull origin binaries 2>/dev/null || echo "   (no remote branch to pull)"
    # Check if branch exists remotely
    elif git ls-remote --heads origin binaries | grep -q binaries; then
        echo "   Fetching binaries branch from remote..."
        git fetch origin binaries:binaries
        git checkout binaries
    else
        echo "   Creating new binaries branch..."
        # Create orphan branch (no history)
        git checkout --orphan binaries
        git rm -rf . 2>/dev/null || true
        
        # Create initial structure
        mkdir -p bin
        echo "# Orcka Binaries" > README.md
        echo "" >> README.md
        echo "This branch contains compiled binaries for npm git installation." >> README.md
        echo "Do not modify manually. Managed by release automation." >> README.md
        
        git add README.md
        git commit -m "Initialize binaries branch"
    fi
    
    # Copy binary from temp location
    echo "   Copying binary to bin/orcka.cjs"
    mkdir -p bin
    cp "$temp_binary" bin/orcka.cjs
    rm -f "$temp_binary"
    
    # Ensure it's executable
    chmod +x bin/orcka.cjs
    
    # Create package.json for npm (use standard semver)
    cat > package.json <<EOF
{
  "name": "orcka",
  "version": "${RELEASE_VERSION}",
  "description": "Docker Compose workflow manager with hash-based image tagging",
  "bin": {
    "orcka": "./bin/orcka.cjs"
  },
  "files": [
    "bin/"
  ],
  "engines": {
    "node": ">=18.0.0"
  },
  "repository": {
    "type": "git",
    "url": "git+https://github.com/camsnz/orcka.git"
  },
  "license": "MIT"
}
EOF
    
    # Add and commit (force add since bin/ is in .gitignore)
    git add --force bin/orcka.cjs
    git add package.json
    git commit -m "Release $RELEASE_BINARY_TAG

Built from: $source_sha
Binary size: $(du -h bin/orcka.cjs | cut -f1)
Build time: $RELEASE_DATETIME
"
    
    # Get binary commit SHA
    local binary_sha
    binary_sha=$(git rev-parse HEAD)
    
    echo "   Binary SHA: $binary_sha"
    echo "$binary_sha"
}

# 3. Tag the binary commit
tag_binary() {
    local binary_sha="$1"
    local binary_tag="$2"
    
    echo ""
    echo "🏷️  Tagging binary commit: $binary_tag"
    
    cd "$PROJECT_ROOT"
    git checkout binaries
    
    # Create annotated tag
    git tag -a "$binary_tag" -m "Release $binary_tag

Binary built from source.
Install via: npm install git+https://github.com/camsnz/orcka.git#$binary_tag
"
    
    echo "   Tagged: $binary_tag → $binary_sha"
}

# 4. Tag the source commit
tag_source() {
    local source_sha="$1"
    local source_tag="$2"
    
    echo ""
    echo "🏷️  Tagging source commit: $source_tag"
    
    cd "$PROJECT_ROOT"
    
    # Create annotated tag on source SHA
    git tag -a "$source_tag" "$source_sha" -m "Source release $source_tag

Source code for binary release.
Binary available via: npm install git+https://github.com/camsnz/orcka.git#${source_tag/_src/_bin}
"
    
    echo "   Tagged: $source_tag → $source_sha"
}

# 5. Push binaries branch and both tags
push_releases() {
    local binary_tag="$1"
    local source_tag="$2"
    
    echo ""
    echo "🚀 Pushing binaries branch and tags..."
    
    cd "$PROJECT_ROOT"
    
    # Push branch
    git push origin binaries
    
    # Push binary tag
    git push origin "$binary_tag"
    
    # Push source tag
    git push origin "$source_tag"
    
    echo "   ✅ Pushed branch and tags"
}

# 5. Update versions.txt
update_versions_file() {
    local source_sha="$1"
    local build_start="$2"
    local binary_sha="$3"
    local tag="$4"
    local tag_date="$5"
    
    echo ""
    echo "📊 Updating versions.txt..."
    
    local versions_file="$SCRIPT_DIR/versions.txt"
    
    # Append new version entry
    echo "$source_sha,$build_start,$binary_sha,$tag,$tag_date" >> "$versions_file"
    
    # Copy back to project root
    cp "$versions_file" "$PROJECT_ROOT/versions.txt"
    
    echo "   ✅ Updated versions.txt"
}

# CLI handling
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    # Print header only in CLI mode
    echo "╭─────────────────────────────────────────╮"
    echo "│  SCM Operations                         │"
    echo "╰─────────────────────────────────────────╯"
    echo ""
    
    command="${1:-}"
    
    case "$command" in
        checkout)
            target="${2:-$RELEASE_TARGET}"
            checkout_target "$target"
            ;;
        commit)
            source_sha="${2:-}"
            binary_path="${3:-}"
            if [[ -z "$source_sha" ]] || [[ -z "$binary_path" ]]; then
                echo "Error: source_sha and binary_path required" >&2
                exit 1
            fi
            commit_binary "$source_sha" "$binary_path"
            ;;
        tag)
            binary_sha="${2:-}"
            binary_tag="${3:-$RELEASE_BINARY_TAG}"
            if [[ -z "$binary_sha" ]]; then
                echo "Error: binary_sha required" >&2
                exit 1
            fi
            tag_binary "$binary_sha" "$binary_tag"
            ;;
        tag-source)
            source_sha="${2:-}"
            source_tag="${3:-$RELEASE_SOURCE_TAG}"
            if [[ -z "$source_sha" ]]; then
                echo "Error: source_sha required" >&2
                exit 1
            fi
            tag_source "$source_sha" "$source_tag"
            ;;
        push)
            binary_tag="${2:-$RELEASE_BINARY_TAG}"
            source_tag="${3:-$RELEASE_SOURCE_TAG}"
            push_releases "$binary_tag" "$source_tag"
            ;;
        update-versions)
            # Expects 5 arguments
            if [[ $# -ne 6 ]]; then
                echo "Error: update-versions requires 5 arguments" >&2
                exit 1
            fi
            update_versions_file "$2" "$3" "$4" "$5" "$6"
            ;;
        *)
            echo "SCM Operations"
            echo ""
            echo "Usage: $0 <command> [args]"
            echo ""
            echo "Commands:"
            echo "  checkout [ref]                     Checkout target reference"
            echo "  commit <source_sha> <binary_path>  Commit binary to binaries branch"
            echo "  tag <binary_sha> [binary_tag]      Tag binary commit"
            echo "  tag-source <source_sha> [source_tag]  Tag source commit"
            echo "  push [binary_tag] [source_tag]     Push binaries branch and both tags"
            echo "  update-versions <args...>          Update versions.txt CSV"
            exit 1
            ;;
    esac
fi

