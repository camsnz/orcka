#!/bin/bash

# Session Tracker Wrapper
# Provides easy access to health check session tracking

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
TRACKER_SCRIPT="$SCRIPT_DIR/session-tracker.ts"

# Try to run using available TypeScript runners
if command -v pnpm &> /dev/null && pnpm exec tsx --version &> /dev/null 2>&1; then
    # Use tsx from pnpm (preferred - fastest and most reliable)
    pnpm exec tsx "$TRACKER_SCRIPT" "$@" 2>/dev/null || true
elif command -v node &> /dev/null; then
    # Fallback to node with --import (Node 20+)
    # This won't work without additional setup, so we'll just skip gracefully
    # node --import tsx/register "$TRACKER_SCRIPT" "$@" 2>/dev/null || true
    :  # No-op - session tracking will be skipped
else
    # No Node available - skip session tracking
    :
fi

