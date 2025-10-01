/**
 * Clout - Command Line OUT formatting utility
 *
 * Provides comprehensive text formatting and layout functions for rich CLI output.
 */

import { line, getTerminalWidth } from "./utils";
import { formatText, banner, box, paragraph, heading, indent, list, table } from "./formatters";
import { statusLine, bullet, numbered, dash, child, keyValue, section } from "./elements";
import { symbols, symbol } from "./symbols";

/**
 * Main Clout export with all formatting functions
 */
export const Clout = {
  // Basic functions
  line,
  banner,
  box,
  paragraph,
  heading,
  indent,
  list,
  table,

  // Status and formatting helpers
  statusLine,
  bullet,
  numbered,
  dash,
  child,
  keyValue,
  section,

  // Symbols and emojis
  symbols,
  symbol,

  // Text formatting
  formatText,

  // Utility functions
  getTerminalWidth,
} as const;

// Re-export individual functions for direct imports
export { line, getTerminalWidth } from "./utils";
export { formatText, banner, box, paragraph, heading, indent, list, table } from "./formatters";
export { statusLine, bullet, numbered, dash, child, keyValue, section } from "./elements";
export { symbols, symbol } from "./symbols";

// Export types
export * from "./types";
