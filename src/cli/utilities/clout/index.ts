/**
 * Clout - Command Line OUT formatting utility
 *
 * Provides comprehensive text formatting and layout functions for rich CLI output.
 */

import { line, getTerminalWidth } from "./utils.js";
import { formatText, banner, box, paragraph, heading, indent, list, table } from "./formatters.js";
import { statusLine, bullet, numbered, dash, child, keyValue, section } from "./elements.js";
import { symbols, symbol } from "./symbols.js";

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

export * from "./types.js";
