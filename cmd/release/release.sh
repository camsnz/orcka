#!/bin/bash

# Main Release Script
# Orchestrates the complete release workflow
# Called by make-release.sh after environment setup

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Load environment from bootstrap
if [[ -f "$SCRIPT_DIR/release.env" ]]; then
    source "$SCRIPT_DIR/release.env"
else
    echo "Error: release.env not found. Must run via make-release.sh" >&2
    exit 1
fi

# Track timing
START_TIME=$(date +%s)
BUILD_START_ISO=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

echo "╭─────────────────────────────────────────╮"
echo "│  Orcka Release Workflow                 │"
echo "╰─────────────────────────────────────────╯"
echo ""
echo "Version:      $RELEASE_VERSION"
echo "Binary Tag:   $RELEASE_BINARY_TAG"
echo "Source Tag:   $RELEASE_SOURCE_TAG"
echo "Target:       $RELEASE_TARGET"
echo "Started:      $BUILD_START_ISO"
echo ""

# Cleanup function
cleanup() {
    local exit_code=$?
    
    if [[ $exit_code -ne 0 ]]; then
        echo ""
        echo "❌ Release failed with exit code: $exit_code"
        echo ""
        echo "Bootstrap directory preserved for debugging:"
        echo "   $RELEASE_BOOTSTRAP_DIR"
    fi
    
    exit $exit_code
}

trap cleanup EXIT

# Step 1: Checkout target
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 1: Checkout Target"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Capture output while still displaying it
scm_output=$("$SCRIPT_DIR/scm.sh" checkout "$RELEASE_TARGET" 2>&1)
echo "$scm_output"
SOURCE_SHA=$(echo "$scm_output" | tail -1)

echo ""
echo "✅ Checked out: $SOURCE_SHA"

# Step 2: Build binary
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 2: Build Binary"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

"$SCRIPT_DIR/build.sh"

BINARY_PATH="$PROJECT_ROOT/bin/orcka.cjs"

# Step 3: Commit binary to binaries branch
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 3: Commit Binary"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Capture output while still displaying it
scm_output=$("$SCRIPT_DIR/scm.sh" commit "$SOURCE_SHA" "$BINARY_PATH" 2>&1)
echo "$scm_output"
BINARY_SHA=$(echo "$scm_output" | tail -1)

# Step 4: Tag binary commit
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 4: Tag Binary Release"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

"$SCRIPT_DIR/scm.sh" tag "$BINARY_SHA" "$RELEASE_BINARY_TAG"

# Step 5: Tag source commit
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 5: Tag Source Release"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

"$SCRIPT_DIR/scm.sh" tag-source "$SOURCE_SHA" "$RELEASE_SOURCE_TAG"

TAG_DATE_ISO="$RELEASE_DATETIME"

# Step 6: Update versions.txt
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 6: Update Versions"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

"$SCRIPT_DIR/scm.sh" update-versions \
    "$SOURCE_SHA" \
    "$BUILD_START_ISO" \
    "$BINARY_SHA" \
    "$RELEASE_BINARY_TAG" \
    "$TAG_DATE_ISO"

# Step 7: Push to remote
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 7: Push to Remote"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Dry-run mode check
if [[ "${DRY_RUN:-false}" == "true" ]]; then
    echo ""
    echo "🔍 DRY RUN MODE - Skipping remote push"
    echo ""
    echo "✅ All local changes completed:"
    echo "   • Binary committed to local binaries branch"
    echo "   • Binary tag '$RELEASE_BINARY_TAG' created locally"
    echo "   • Source tag '$RELEASE_SOURCE_TAG' created locally"
    echo "   • versions.txt updated"
    echo ""
    echo "❌ Not pushed to remote:"
    echo "   • Branch: binaries"
    echo "   • Binary Tag: $RELEASE_BINARY_TAG"
    echo "   • Source Tag: $RELEASE_SOURCE_TAG"
    echo ""
    echo "To push manually:"
    echo "   cd $PROJECT_ROOT"
    echo "   git push origin binaries"
    echo "   git push origin $RELEASE_BINARY_TAG"
    echo "   git push origin $RELEASE_SOURCE_TAG"
else
    "$SCRIPT_DIR/scm.sh" push "$RELEASE_BINARY_TAG" "$RELEASE_SOURCE_TAG"
fi

# Calculate duration
END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))
MINUTES=$((DURATION / 60))
SECONDS=$((DURATION % 60))

# Success summary
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Release Complete!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Version:        $RELEASE_VERSION"
echo "Binary Tag:     $RELEASE_BINARY_TAG"
echo "Source Tag:     $RELEASE_SOURCE_TAG"
echo "Source SHA:     $SOURCE_SHA"
echo "Binary SHA:     $BINARY_SHA"
echo "Duration:       ${MINUTES}m ${SECONDS}s"
echo ""
echo "📦 Install with:"
echo "   npm install git+https://github.com/camsnz/orcka.git#$RELEASE_BINARY_TAG"
echo ""
echo "📄 Versions logged to: versions.txt"
echo ""

# Cleanup bootstrap directory on success
if [[ "${KEEP_BOOTSTRAP:-false}" != "true" ]]; then
    echo "🧹 Cleaning up bootstrap directory..."
    rm -rf "$RELEASE_BOOTSTRAP_DIR"
fi

echo "✨ Done!"

