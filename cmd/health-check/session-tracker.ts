#!/usr/bin/env node

/**
 * Health Check Session Tracker
 * 
 * Tracks health check sessions in SQLite database to enable smart test skipping:
 * - Contract tests only run every 5th successful session
 * - Tracks git state, file changes, and session outcomes
 * - Provides session correlation IDs for debugging
 */

import Database from "better-sqlite3";
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

interface SessionStart {
  gitSha: string;
  gitBranch: string;
  stagedLines: number;
  modifiedLines: number;
  untrackedKb: number;
}

interface SegmentTiming {
  segment: string;
  startTime: string;
  endTime?: string;
  durationMs?: number;
}

interface SessionResult {
  success: boolean;
  exitCode: number;
}

class HealthCheckSessionTracker {
  private db: Database.Database | null = null;
  private dbPath: string;
  private currentSessionId: string | null = null;

  constructor() {
    // Use $GIT_DIR/tmp/health-checks/db/ or fall back to .git/tmp/health-checks/db/
    const gitDir = this.getGitDir();
    const dbDir = join(gitDir, "tmp", "health-checks", "db");
    this.dbPath = join(dbDir, "sessions.db");

    try {
      this.ensureDbDirectory(dbDir);
      this.initializeDb();
    } catch (error) {
      console.warn(`⚠️  Could not initialize session database: ${error instanceof Error ? error.message : String(error)}`);
      this.db = null;
    }
  }

  private getGitDir(): string {
    try {
      return execSync("git rev-parse --git-dir", { encoding: "utf-8" }).trim();
    } catch {
      return ".git";
    }
  }

  private ensureDbDirectory(dbDir: string): void {
    if (!existsSync(dbDir)) {
      mkdirSync(dbDir, { recursive: true });
    }
  }

  private initializeDb(): void {
    this.db = new Database(this.dbPath);
    
    // Create tables
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        start_time TEXT NOT NULL,
        end_time TEXT,
        git_sha TEXT NOT NULL,
        git_branch TEXT NOT NULL,
        staged_lines INTEGER NOT NULL,
        modified_lines INTEGER NOT NULL,
        untracked_kb INTEGER NOT NULL,
        success INTEGER,
        exit_code INTEGER,
        duration_ms INTEGER
      );

      CREATE TABLE IF NOT EXISTS segments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        segment TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT,
        duration_ms INTEGER,
        FOREIGN KEY (session_id) REFERENCES sessions(id)
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_start_time ON sessions(start_time);
      CREATE INDEX IF NOT EXISTS idx_segments_session_id ON segments(session_id);
    `);
  }

  private generateSessionId(): string {
    return `session-${Date.now()}-${Math.random().toString(36).substring(7)}`;
  }

  private getGitSha(): string {
    try {
      return execSync("git rev-parse HEAD", { encoding: "utf-8" }).trim();
    } catch {
      return "unknown";
    }
  }

  private getGitBranch(): string {
    try {
      return execSync("git rev-parse --abbrev-ref HEAD", { encoding: "utf-8" }).trim();
    } catch {
      return "unknown";
    }
  }

  private countLines(diff: string): number {
    if (!diff) return 0;
    return diff.split("\n").filter(line => line.startsWith("+") || line.startsWith("-")).length;
  }

  private getWorkspaceStats(): SessionStart {
    const gitSha = this.getGitSha();
    const gitBranch = this.getGitBranch();

    let stagedLines = 0;
    let modifiedLines = 0;
    let untrackedKb = 0;

    try {
      // Count staged changes
      const stagedDiff = execSync("git diff --cached", { encoding: "utf-8" });
      stagedLines = this.countLines(stagedDiff);

      // Count modified changes
      const modifiedDiff = execSync("git diff", { encoding: "utf-8" });
      modifiedLines = this.countLines(modifiedDiff);

      // Count untracked files size
      const untrackedFiles = execSync("git ls-files --others --exclude-standard", { encoding: "utf-8" })
        .split("\n")
        .filter(Boolean);
      
      for (const file of untrackedFiles) {
        try {
          const stats = statSync(file);
          untrackedKb += stats.size;
        } catch {
          // File might not exist or not accessible
        }
      }
      untrackedKb = Math.round(untrackedKb / 1024);
    } catch {
      // Git commands might fail, use defaults
    }

    return { gitSha, gitBranch, stagedLines, modifiedLines, untrackedKb };
  }

  startSession(): string | null {
    if (!this.db) return null;

    this.currentSessionId = this.generateSessionId();
    const stats = this.getWorkspaceStats();
    const startTime = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO sessions (id, start_time, git_sha, git_branch, staged_lines, modified_lines, untracked_kb)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(this.currentSessionId, startTime, stats.gitSha, stats.gitBranch, stats.stagedLines, stats.modifiedLines, stats.untrackedKb);

    return this.currentSessionId;
  }

  startSegment(segment: string): void {
    if (!this.db || !this.currentSessionId) return;

    const startTime = new Date().toISOString();
    this.db
      .prepare(`INSERT INTO segments (session_id, segment, start_time) VALUES (?, ?, ?)`)
      .run(this.currentSessionId, segment, startTime);
  }

  endSegment(segment: string): void {
    if (!this.db || !this.currentSessionId) return;

    const endTime = new Date().toISOString();
    
    // Find the most recent segment with this name for this session
    const segmentRow = this.db
      .prepare(
        `SELECT id, start_time FROM segments 
         WHERE session_id = ? AND segment = ? AND end_time IS NULL 
         ORDER BY id DESC LIMIT 1`
      )
      .get(this.currentSessionId, segment) as { id: number; start_time: string } | undefined;

    if (segmentRow) {
      const startMs = new Date(segmentRow.start_time).getTime();
      const endMs = new Date(endTime).getTime();
      const durationMs = endMs - startMs;

      this.db
        .prepare(`UPDATE segments SET end_time = ?, duration_ms = ? WHERE id = ?`)
        .run(endTime, durationMs, segmentRow.id);
    }
  }

  endSession(result: SessionResult): void {
    if (!this.db || !this.currentSessionId) return;

    const endTime = new Date().toISOString();
    
    const session = this.db
      .prepare(`SELECT start_time FROM sessions WHERE id = ?`)
      .get(this.currentSessionId) as { start_time: string } | undefined;

    if (session) {
      const startMs = new Date(session.start_time).getTime();
      const endMs = new Date(endTime).getTime();
      const durationMs = endMs - startMs;

      this.db
        .prepare(
          `UPDATE sessions SET end_time = ?, success = ?, exit_code = ?, duration_ms = ? WHERE id = ?`
        )
        .run(endTime, result.success ? 1 : 0, result.exitCode, durationMs, this.currentSessionId);
    }

    this.currentSessionId = null;
  }

  shouldRunExpensiveTests(): boolean {
    if (!this.db) return true; // If DB unavailable, run all tests

    // Get count of successful sessions
    const result = this.db
      .prepare(`SELECT COUNT(*) as count FROM sessions WHERE success = 1 AND end_time IS NOT NULL`)
      .get() as { count: number };

    // Run expensive tests every 5th successful session (0, 5, 10, 15, ...)
    return result.count % 5 === 0;
  }

  getSessionId(): string | null {
    return this.currentSessionId;
  }

  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}

// CLI Interface
const main = () => {
  const command = process.argv[2];
  const tracker = new HealthCheckSessionTracker();

  switch (command) {
    case "start": {
      const sessionId = tracker.startSession();
      if (sessionId) {
        console.log(sessionId);
      }
      break;
    }

    case "start-segment": {
      const segment = process.argv[3];
      if (!segment) {
        console.error("Error: segment name required");
        process.exit(1);
      }
      tracker.startSegment(segment);
      break;
    }

    case "end-segment": {
      const segment = process.argv[3];
      if (!segment) {
        console.error("Error: segment name required");
        process.exit(1);
      }
      tracker.endSegment(segment);
      break;
    }

    case "end": {
      const exitCode = parseInt(process.argv[3] || "0", 10);
      tracker.endSession({ success: exitCode === 0, exitCode });
      break;
    }

    case "should-run-expensive": {
      const shouldRun = tracker.shouldRunExpensiveTests();
      console.log(shouldRun ? "true" : "false");
      process.exit(shouldRun ? 0 : 1);
      break;
    }

    default:
      console.error(`Usage: ${process.argv[1]} <start|start-segment|end-segment|end|should-run-expensive> [args]`);
      process.exit(1);
  }

  tracker.close();
};

if (require.main === module) {
  main();
}

export { HealthCheckSessionTracker };


