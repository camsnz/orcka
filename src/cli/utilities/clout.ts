/**
 * Clout - Command Line OUT formatting utility
 * 
 * Provides comprehensive text formatting and layout functions for rich CLI output.
 */

export type Alignment = "left" | "center" | "right";

export interface PaddingOptions {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

export interface TextOptions {
  width?: number;
  align?: Alignment;
  indent?: number;
  hangingIndent?: number; // Indent for lines after the first
  margin?: PaddingOptions;
}

export interface BannerOptions extends TextOptions {
  divider?: string;
  dividerChar?: string;
  padding?: PaddingOptions;
  borderTop?: boolean;
  borderBottom?: boolean;
}

export interface BoxOptions {
  char?: string;
  width?: number;
  padding?: PaddingOptions;
  align?: Alignment;
}

/**
 * Get the effective terminal width
 */
function getTerminalWidth(): number {
  return process.stdout.columns || 80;
}

/**
 * Apply padding to all sides
 */
function applyPadding(
  padding: PaddingOptions | undefined,
  defaultValue: number = 0,
): Required<PaddingOptions> {
  return {
    top: padding?.top ?? defaultValue,
    bottom: padding?.bottom ?? defaultValue,
    left: padding?.left ?? defaultValue,
    right: padding?.right ?? defaultValue,
  };
}

/**
 * Pad text to a specific width with alignment
 */
function padText(text: string, width: number, align: Alignment = "left"): string {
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
 * Wrap text to a specific width
 */
function wrapText(text: string, width: number): string[] {
  if (width <= 0) return [text];
  if (text.length === 0) return [""];

  const lines: string[] = [];
  const words = text.split(/\s+/);
  let currentLine = "";

  for (const word of words) {
    // If word itself is longer than width, split it
    if (word.length > width) {
      if (currentLine) {
        lines.push(currentLine.trim());
        currentLine = "";
      }
      // Split long word
      for (let i = 0; i < word.length; i += width) {
        lines.push(word.slice(i, i + width));
      }
      continue;
    }

    // Try adding word to current line
    const testLine = currentLine ? `${currentLine} ${word}` : word;

    if (testLine.length <= width) {
      currentLine = testLine;
    } else {
      if (currentLine) {
        lines.push(currentLine);
      }
      currentLine = word;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines.length > 0 ? lines : [""];
}

/**
 * Apply indentation to text lines
 */
function applyIndent(
  lines: string[],
  indent: number = 0,
  hangingIndent: number = 0,
): string[] {
  if (indent === 0 && hangingIndent === 0) {
    return lines;
  }

  return lines.map((line, index) => {
    const indentSize = index === 0 ? indent : indent + hangingIndent;
    return " ".repeat(indentSize) + line;
  });
}

/**
 * Apply margin to lines
 */
function applyMargin(lines: string[], margin: Required<PaddingOptions>): string[] {
  const result: string[] = [];

  // Top margin
  for (let i = 0; i < margin.top; i++) {
    result.push("");
  }

  // Left and right margin
  const leftMargin = " ".repeat(margin.left);
  const processedLines = lines.map((line) => leftMargin + line);
  result.push(...processedLines);

  // Bottom margin
  for (let i = 0; i < margin.bottom; i++) {
    result.push("");
  }

  return result;
}

/**
 * Format text with comprehensive options
 */
export function formatText(text: string, options: TextOptions = {}): string[] {
  const {
    width = getTerminalWidth(),
    align = "left",
    indent = 0,
    hangingIndent = 0,
    margin,
  } = options;

  // Calculate effective width (accounting for indent)
  const effectiveWidth = width - indent - hangingIndent;

  // Wrap text
  let lines = wrapText(text, effectiveWidth);

  // Apply alignment (skip padding for empty text)
  if (text.length > 0) {
    lines = lines.map((line) => padText(line, effectiveWidth, align));
  }

  // Apply indentation
  lines = applyIndent(lines, indent, hangingIndent);

  // Apply margin
  if (margin) {
    const paddingValues = applyPadding(margin);
    lines = applyMargin(lines, paddingValues);
  }

  return lines;
}

/**
 * Create a horizontal line/divider
 */
export function line(char: string = "-", width: number = getTerminalWidth()): string {
  return char.repeat(Math.max(0, width));
}

/**
 * Create a banner with text and dividers
 */
export function banner(text: string, options: BannerOptions = {}): string {
  const {
    width = getTerminalWidth(),
    divider,
    dividerChar = "-",
    align = "center",
    indent = 0,
    hangingIndent = 0,
    padding,
    borderTop = true,
    borderBottom = true,
    margin,
  } = options;

  const paddingValues = applyPadding(padding, 1);
  const result: string[] = [];

  // Top border
  if (borderTop) {
    result.push(divider || line(dividerChar, width));
  }

  // Top padding
  for (let i = 0; i < paddingValues.top; i++) {
    result.push("");
  }

  // Format and add text content
  const textLines = formatText(text, {
    width: width - paddingValues.left - paddingValues.right,
    align,
    indent,
    hangingIndent,
  });

  // Apply left/right padding to content
  const leftPad = " ".repeat(paddingValues.left);
  const contentLines = textLines.map((line) => leftPad + line);
  result.push(...contentLines);

  // Bottom padding
  for (let i = 0; i < paddingValues.bottom; i++) {
    result.push("");
  }

  // Bottom border
  if (borderBottom) {
    result.push(divider || line(dividerChar, width));
  }

  // Apply margin
  let finalLines = result;
  if (margin) {
    const marginValues = applyPadding(margin);
    finalLines = applyMargin(result, marginValues);
  }

  return finalLines.join("\n");
}

/**
 * Create a box around text with optional rounded corners and title
 */
export function box(
  text: string,
  options: BoxOptions & { rounded?: boolean; title?: string; emoji?: string } = {},
): string {
  const {
    char = "-",
    width = getTerminalWidth(),
    padding,
    align = "left",
    rounded = false,
    title,
    emoji,
  } = options;

  const paddingValues = applyPadding(padding, 0);
  const result: string[] = [];

  // Choose border characters
  const horizontal = rounded ? "─" : char;
  const vertical = rounded ? "│" : "|";
  const topLeft = rounded ? "╭" : "+";
  const topRight = rounded ? "╮" : "+";
  const bottomLeft = rounded ? "╰" : "+";
  const bottomRight = rounded ? "╯" : "+";

  // Top border with optional title and emoji
  if (title || emoji) {
    const titleText = emoji ? `${emoji} ${title || ""}` : (title || "");
    const padding = 1; // Space around title
    const titleSection = ` ${titleText} `;
    const remainingWidth = width - titleSection.length - 2; // -2 for corners
    
    result.push(
      `${topLeft}${horizontal.repeat(padding)}${titleText}${horizontal.repeat(Math.max(0, remainingWidth - padding + 2))}${topRight}`
    );
  } else {
    result.push(`${topLeft}${horizontal.repeat(width - 2)}${topRight}`);
  }

  // Top padding
  for (let i = 0; i < paddingValues.top; i++) {
    result.push(`${vertical}${" ".repeat(width - 2)}${vertical}`);
  }

  // Content with left/right padding
  const contentWidth = width - paddingValues.left - paddingValues.right - 2; // -2 for vertical borders
  const lines = text.split("\n");

  for (const contentLine of lines) {
    const leftPad = " ".repeat(paddingValues.left);
    const paddedLine = padText(contentLine, contentWidth, align);
    const rightPad = " ".repeat(paddingValues.right);
    result.push(`${vertical}${leftPad}${paddedLine}${rightPad}${vertical}`);
  }

  // Bottom padding
  for (let i = 0; i < paddingValues.bottom; i++) {
    result.push(`${vertical}${" ".repeat(width - 2)}${vertical}`);
  }

  // Bottom border
  result.push(`${bottomLeft}${horizontal.repeat(width - 2)}${bottomRight}`);

  return result.join("\n");
}

/**
 * Create a paragraph with word wrapping and formatting
 */
export function paragraph(text: string, options: TextOptions = {}): string {
  return formatText(text, options).join("\n");
}

/**
 * Create a heading with optional underline
 */
export function heading(
  text: string,
  options: {
    level?: 1 | 2 | 3;
    underline?: boolean;
    underlineChar?: string;
    align?: Alignment;
  } = {},
): string {
  const { level = 1, underline = true, underlineChar = "=", align = "left" } = options;

  const result: string[] = [];
  const prefix = level === 1 ? "" : level === 2 ? "## " : "### ";
  const formattedText = prefix + text;

  result.push(
    align === "center"
      ? padText(formattedText, getTerminalWidth(), "center")
      : formattedText,
  );

  if (underline) {
    const underlineLength = formattedText.length;
    result.push(line(underlineChar, underlineLength));
  }

  return result.join("\n");
}

/**
 * Create indented text (useful for lists, quotes, etc.)
 */
export function indent(text: string, spaces: number = 2, char: string = " "): string {
  const indentStr = char.repeat(spaces);
  return text
    .split("\n")
    .map((line) => indentStr + line)
    .join("\n");
}

/**
 * Create a list with bullets or numbers
 */
export function list(
  items: string[],
  options: {
    numbered?: boolean;
    bullet?: string;
    indent?: number;
    startNumber?: number;
  } = {},
): string {
  const { numbered = false, bullet = "•", indent: indentSize = 2, startNumber = 1 } = options;

  return items
    .map((item, index) => {
      const prefix = numbered ? `${startNumber + index}. ` : `${bullet} `;
      const indentStr = " ".repeat(indentSize);
      return indentStr + prefix + item;
    })
    .join("\n");
}

/**
 * Truncate text with ellipsis if it exceeds max length
 */
function truncateWithEllipsis(text: string, maxLength: number, ellipsis: string = "..."): string {
  if (text.length <= maxLength) return text;
  if (maxLength <= ellipsis.length) return ellipsis.substring(0, maxLength);
  return text.substring(0, maxLength - ellipsis.length) + ellipsis;
}

/**
 * Create a table (basic implementation or use console.table)
 */
export function table(
  headers: string[],
  rows: string[][],
  options: {
    columnWidths?: number[];
    align?: Alignment[];
    border?: boolean;
    useConsoleTable?: boolean;
    truncate?: boolean;
    ellipsis?: string;
  } = {},
): string {
  const {
    columnWidths,
    align,
    border = true,
    useConsoleTable = false,
    truncate = false,
    ellipsis = "...",
  } = options;

  // Use console.table if requested and it's available
  if (useConsoleTable && typeof console.table === "function") {
    // Convert to object array format for console.table
    const tableData = rows.map((row) => {
      const obj: Record<string, string> = {};
      headers.forEach((header, i) => {
        obj[header] = row[i] || "";
      });
      return obj;
    });

    // console.table outputs directly, so return a placeholder
    console.table(tableData);
    return ""; // console.table has no return value
  }

  // Calculate column widths if not provided
  const widths =
    columnWidths ||
    headers.map((header, i) => {
      const maxContentWidth = Math.max(
        header.length,
        ...rows.map((row) => (row[i] || "").length),
      );
      return maxContentWidth + 2; // Add padding
    });

  const alignments = align || headers.map(() => "left" as Alignment);

  const result: string[] = [];

  // Format row
  const formatRow = (cells: string[]) => {
    const formattedCells = cells.map((cell, i) => {
      let content = cell;
      const maxWidth = widths[i] || 10;

      // Apply truncation if enabled and content exceeds width (accounting for padding)
      if (truncate && content.length > maxWidth - 2) {
        content = truncateWithEllipsis(content, maxWidth - 2, ellipsis);
      }

      return padText(` ${content} `, maxWidth, alignments[i] || "left");
    });
    return border ? `|${formattedCells.join("|")}|` : formattedCells.join(" ");
  };

  // Top border
  if (border) {
    result.push(line("-", widths.reduce((sum, w) => sum + w, widths.length + 1)));
  }

  // Headers
  result.push(formatRow(headers));

  // Header separator
  if (border) {
    result.push(line("-", widths.reduce((sum, w) => sum + w, widths.length + 1)));
  }

  // Rows
  for (const row of rows) {
    result.push(formatRow(row));
  }

  // Bottom border
  if (border) {
    result.push(line("-", widths.reduce((sum, w) => sum + w, widths.length + 1)));
  }

  return result.join("\n");
}

/**
 * Create a status line with icon
 */
export function statusLine(
  type: "success" | "error" | "warning" | "info",
  message: string,
): string {
  const icons = {
    success: "✅",
    error: "❌",
    warning: "⚠️",
    info: "ℹ️",
  };
  return `${icons[type]} ${message}`;
}

/**
 * Create a bulleted list item
 */
export function bullet(text: string, indent: number = 2): string {
  return " ".repeat(indent) + "• " + text;
}

/**
 * Create a numbered list item
 */
export function numbered(text: string, number: number, indent: number = 2): string {
  return " ".repeat(indent) + `${number}. ` + text;
}

/**
 * Create a dash list item
 */
export function dash(text: string, indent: number = 4): string {
  return " ".repeat(indent) + "- " + text;
}

/**
 * Create a key-value display line
 */
export function keyValue(
  key: string,
  value: string,
  options: { keyWidth?: number; separator?: string; indent?: number } = {},
): string {
  const { keyWidth = 20, separator = ":", indent: indentSize = 0 } = options;
  const paddedKey = padText(key, keyWidth, "left");
  const indentStr = " ".repeat(indentSize);
  return `${indentStr}${paddedKey}${separator} ${value}`;
}

/**
 * Create a section header
 */
export function section(title: string, char: string = "="): string {
  return `\n${title}\n${line(char, title.length)}`;
}

/**
 * Named symbols and emojis for common CLI patterns
 */
export const symbols = {
  // Status symbols
  success: "✅",
  error: "❌",
  warning: "⚠️",
  info: "ℹ️",
  checkmark: "✓",
  cross: "✗",
  
  // Action symbols  
  arrow: "→",
  rightArrow: "→",
  leftArrow: "←",
  upArrow: "↑",
  downArrow: "↓",
  
  // List symbols
  bullet: "•",
  dash: "-",
  star: "✱",
  circle: "○",
  filledCircle: "●",
  
  // Emojis
  clipboard: "📋",
  rocket: "🚀",
  fire: "🔥",
  magnifyingGlass: "🔍",
  alert: "🚨",
  package: "📦",
  wrench: "🔧",
  sparkles: "✨",
} as const;

/**
 * Get a symbol by name
 */
export function symbol(name: keyof typeof symbols): string {
  return symbols[name];
}

/**
 * Create a child list item (indented under a parent)
 */
export function child(text: string, indent: number = 5, prefix: string = "→"): string {
  return " ".repeat(indent) + prefix + " " + text;
}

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
