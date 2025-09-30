/**
 * CLI Formatter - Flexible console output formatting utility
 * 
 * Provides comprehensive formatting for tables, lists, banners, and status indicators
 * with precise control over width, alignment, and overflow handling.
 */

export type Alignment = "left" | "right" | "center";
export type OverflowStrategy = "start" | "middle" | "end" | "none";
export type BorderStyle = "full" | "header-only" | "none";

export interface OverflowConfig {
  strategy: OverflowStrategy;
  ellipsis: string;
}

export interface ColumnConfig {
  width: number;
  align: Alignment;
  overflow?: OverflowConfig;
}

export interface TableConfig {
  columns: ColumnConfig[];
  borderStyle: BorderStyle;
  padding: number;
  headerSeparator: boolean;
}

export interface StatusSymbols {
  success: string;
  error: string;
  warning: string;
  info: string;
  running: string;
  stopped: string;
  unknown: string;
  checked: string;
  unchecked: string;
  partial: string;
}

export interface ListConfig {
  numbered: boolean;
  bullet?: string;
  indent: number;
  startIndex?: number;
}

export interface BannerConfig {
  width: number;
  padding: number;
  char: string;
  align: Alignment;
}

/**
 * Default symbols for various status indicators
 */
export const DEFAULT_SYMBOLS: StatusSymbols = {
  success: "✓",
  error: "✗",
  warning: "⚠",
  info: "ℹ",
  running: "✱",
  stopped: " ",
  unknown: "?",
  checked: "✓",
  unchecked: " ",
  partial: "◐",
};

/**
 * Default overflow configuration
 */
export const DEFAULT_OVERFLOW: OverflowConfig = {
  strategy: "end",
  ellipsis: "...",
};

/**
 * CLIFormatter class for creating formatted console output
 */
export class CLIFormatter {
  private symbols: StatusSymbols;

  constructor(symbols: Partial<StatusSymbols> = {}) {
    this.symbols = { ...DEFAULT_SYMBOLS, ...symbols };
  }

  /**
   * Update symbol configuration
   */
  setSymbols(symbols: Partial<StatusSymbols>): void {
    this.symbols = { ...this.symbols, ...symbols };
  }

  /**
   * Get a status symbol
   */
  getSymbol(key: keyof StatusSymbols): string {
    return this.symbols[key];
  }

  /**
   * Truncate text based on overflow strategy
   */
  truncate(
    text: string,
    maxWidth: number,
    config: OverflowConfig = DEFAULT_OVERFLOW,
  ): string {
    if (text.length <= maxWidth) {
      return text;
    }

    if (config.strategy === "none") {
      return text.slice(0, maxWidth);
    }

    const ellipsis = config.ellipsis;
    const availableSpace = maxWidth - ellipsis.length;

    if (availableSpace < 1) {
      return ellipsis.slice(0, maxWidth);
    }

    switch (config.strategy) {
      case "start":
        return ellipsis + text.slice(text.length - availableSpace);
      case "end":
        return text.slice(0, availableSpace) + ellipsis;
      case "middle": {
        const halfSpace = Math.floor(availableSpace / 2);
        const start = text.slice(0, halfSpace);
        const end = text.slice(text.length - (availableSpace - halfSpace));
        return start + ellipsis + end;
      }
      default:
        return text.slice(0, maxWidth);
    }
  }

  /**
   * Pad text to a specific width with alignment
   */
  pad(text: string, width: number, align: Alignment = "left"): string {
    if (text.length >= width) {
      return text;
    }

    const padding = width - text.length;

    switch (align) {
      case "left":
        return text + " ".repeat(padding);
      case "right":
        return " ".repeat(padding) + text;
      case "center": {
        const leftPad = Math.floor(padding / 2);
        const rightPad = padding - leftPad;
        return " ".repeat(leftPad) + text + " ".repeat(rightPad);
      }
    }
  }

  /**
   * Format a cell with width, alignment, and overflow handling
   */
  formatCell(
    text: string,
    column: ColumnConfig,
    padding = 1,
  ): string {
    const overflow = column.overflow || DEFAULT_OVERFLOW;
    const truncated = this.truncate(text, column.width, overflow);
    const padded = this.pad(truncated, column.width, column.align);
    const cellPadding = " ".repeat(padding);
    return cellPadding + padded + cellPadding;
  }

  /**
   * Create a horizontal line/divider
   */
  divider(width: number, char = "-"): string {
    return char.repeat(width);
  }

  /**
   * Create a border line for a table
   */
  borderLine(columns: ColumnConfig[], padding = 1, char = "-"): string {
    const segments = columns.map((col) => {
      const cellWidth = col.width + padding * 2;
      return char.repeat(cellWidth);
    });
    return "|" + segments.join("|") + "|";
  }

  /**
   * Format a table row
   */
  formatRow(
    cells: string[],
    columns: ColumnConfig[],
    padding = 1,
    bordered = true,
  ): string {
    if (cells.length !== columns.length) {
      throw new Error(
        `Cell count (${cells.length}) must match column count (${columns.length})`,
      );
    }

    const formattedCells = cells.map((cell, i) =>
      this.formatCell(cell, columns[i], padding),
    );

    if (bordered) {
      return "|" + formattedCells.join("|") + "|";
    }

    return " " + formattedCells.join(" ");
  }

  /**
   * Create a complete table
   */
  table(
    headers: string[],
    rows: string[][],
    config: Partial<TableConfig> = {},
  ): string[] {
    const defaultConfig: TableConfig = {
      columns: headers.map(() => ({
        width: 20,
        align: "left",
      })),
      borderStyle: "full",
      padding: 1,
      headerSeparator: true,
    };

    const tableConfig = { ...defaultConfig, ...config };
    const { columns, borderStyle, padding, headerSeparator } = tableConfig;
    const bordered = borderStyle !== "none";

    const lines: string[] = [];

    // Top border
    if (borderStyle === "full") {
      lines.push(this.borderLine(columns, padding));
    }

    // Header row
    lines.push(this.formatRow(headers, columns, padding, bordered));

    // Header separator
    if (headerSeparator) {
      lines.push(this.borderLine(columns, padding));
    }

    // Data rows
    for (const row of rows) {
      lines.push(this.formatRow(row, columns, padding, bordered));
    }

    // Bottom border
    if (borderStyle === "full") {
      lines.push(this.borderLine(columns, padding));
    }

    return lines;
  }

  /**
   * Create a checkbox representation
   */
  checkbox(checked: boolean, partial = false): string {
    if (partial) {
      return `[${this.symbols.partial}]`;
    }
    return checked
      ? `[${this.symbols.checked}]`
      : `[${this.symbols.unchecked}]`;
  }

  /**
   * Create a status indicator
   */
  status(type: keyof StatusSymbols, label?: string): string {
    const symbol = this.symbols[type];
    return label ? `${symbol} ${label}` : symbol;
  }

  /**
   * Create a banner with centered text
   */
  banner(text: string, config: Partial<BannerConfig> = {}): string[] {
    const defaultConfig: BannerConfig = {
      width: 70,
      padding: 1,
      char: "-",
      align: "center",
    };

    const bannerConfig = { ...defaultConfig, ...config };
    const { width, padding, char, align } = bannerConfig;

    const lines: string[] = [];
    const border = char.repeat(width);

    lines.push(border);

    if (padding > 0) {
      for (let i = 0; i < padding; i++) {
        lines.push(char + " ".repeat(width - 2) + char);
      }
    }

    const contentWidth = width - 2;
    const paddedText = this.pad(text, contentWidth, align);
    lines.push(char + paddedText + char);

    if (padding > 0) {
      for (let i = 0; i < padding; i++) {
        lines.push(char + " ".repeat(width - 2) + char);
      }
    }

    lines.push(border);

    return lines;
  }

  /**
   * Create a list (numbered or bulleted)
   */
  list(items: string[], config: Partial<ListConfig> = {}): string[] {
    const defaultConfig: ListConfig = {
      numbered: false,
      bullet: "•",
      indent: 2,
      startIndex: 1,
    };

    const listConfig = { ...defaultConfig, ...config };
    const { numbered, bullet, indent, startIndex } = listConfig;

    return items.map((item, index) => {
      const prefix = numbered
        ? `${startIndex! + index}.`
        : bullet!;
      const indentStr = " ".repeat(indent);
      return `${indentStr}${prefix} ${item}`;
    });
  }

  /**
   * Create a key-value pair display
   */
  keyValue(
    key: string,
    value: string,
    keyWidth = 20,
    separator = ":",
  ): string {
    const paddedKey = this.pad(key, keyWidth, "left");
    return `${paddedKey}${separator} ${value}`;
  }

  /**
   * Create a progress indicator
   */
  progress(
    current: number,
    total: number,
    width = 20,
    fillChar = "█",
    emptyChar = "░",
  ): string {
    const percentage = Math.min(1, Math.max(0, current / total));
    const filled = Math.floor(percentage * width);
    const empty = width - filled;

    return (
      fillChar.repeat(filled) +
      emptyChar.repeat(empty) +
      ` ${Math.round(percentage * 100)}%`
    );
  }

  /**
   * Create a tree structure line
   */
  tree(
    text: string,
    level: number,
    isLast = false,
    parentIsLast: boolean[] = [],
  ): string {
    if (level === 0) {
      return text;
    }

    let prefix = "";

    // Build the tree structure
    for (let i = 0; i < level - 1; i++) {
      prefix += parentIsLast[i] ? "    " : "│   ";
    }

    prefix += isLast ? "└── " : "├── ";

    return prefix + text;
  }
}

/**
 * Global formatter instance with default configuration
 */
export const defaultFormatter = new CLIFormatter();

/**
 * Convenience functions using the default formatter
 */
export const truncate = (
  text: string,
  maxWidth: number,
  config?: OverflowConfig,
) => defaultFormatter.truncate(text, maxWidth, config);

export const pad = (text: string, width: number, align?: Alignment) =>
  defaultFormatter.pad(text, width, align);

export const divider = (width: number, char?: string) =>
  defaultFormatter.divider(width, char);

export const checkbox = (checked: boolean, partial?: boolean) =>
  defaultFormatter.checkbox(checked, partial);

export const status = (type: keyof StatusSymbols, label?: string) =>
  defaultFormatter.status(type, label);

export const formatTable = (
  headers: string[],
  rows: string[][],
  config?: Partial<TableConfig>,
) => defaultFormatter.table(headers, rows, config);

export const formatBanner = (text: string, config?: Partial<BannerConfig>) =>
  defaultFormatter.banner(text, config);

export const formatList = (items: string[], config?: Partial<ListConfig>) =>
  defaultFormatter.list(items, config);

export const keyValue = (
  key: string,
  value: string,
  keyWidth?: number,
  separator?: string,
) => defaultFormatter.keyValue(key, value, keyWidth, separator);

export const progress = (
  current: number,
  total: number,
  width?: number,
  fillChar?: string,
  emptyChar?: string,
) => defaultFormatter.progress(current, total, width, fillChar, emptyChar);

export const tree = (
  text: string,
  level: number,
  isLast?: boolean,
  parentIsLast?: boolean[],
) => defaultFormatter.tree(text, level, isLast, parentIsLast);
