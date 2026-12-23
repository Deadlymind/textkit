import { guessLanguage } from "./language";
import { decimalMark, firstNumber } from "./numbers";
import { countGraphemes, createRandom, splitLines, unescapeText } from "./segment";
import type { Span } from "./sentences";

export type SortBy = "none" | "alpha" | "natural" | "length" | "numeric" | "shuffle";

/** Where a line has to stand to count as a copy: anywhere, up to the next blank line, or right below its twin. */
export type CopyRange = "text" | "block" | "next";

export interface LineOptions {
  /** Break the text on a delimiter first, so "a, b, c" becomes three lines. */
  split: boolean;
  splitDelimiter: string;
  trim: "none" | "both" | "start" | "end";
  removeEmpty: boolean;
  dedupe: boolean;
  dedupeIgnoreCase: boolean;
  dedupeIgnoreWhitespace: boolean;
  dedupeKeep: "first" | "last";
  dedupeWithin: CopyRange;
  sortBy: SortBy;
  sortDescending: boolean;
  sortIgnoreCase: boolean;
  /** Seed for the shuffle, so the same seed gives the same order. */
  seed: number;
  reverse: boolean;
  prefix: string;
  suffix: string;
  number: boolean;
  numberStart: number;
  numberSeparator: string;
  numberPad: boolean;
  /** Put the lines back together with a delimiter instead of line breaks. */
  join: boolean;
  joinDelimiter: string;
}

export const defaultLineOptions: LineOptions = {
  split: false,
  splitDelimiter: ",",
  trim: "none",
  removeEmpty: false,
  dedupe: false,
  dedupeIgnoreCase: false,
  dedupeIgnoreWhitespace: false,
  dedupeKeep: "first",
  dedupeWithin: "text",
  sortBy: "none",
  sortDescending: false,
  sortIgnoreCase: true,
  seed: 1,
  reverse: false,
  prefix: "",
  suffix: "",
  number: false,
  numberStart: 1,
  numberSeparator: ". ",
  numberPad: false,
  join: false,
  joinDelimiter: ", ",
};

export interface LineResult {
  output: string;
  linesIn: number;
  linesOut: number;
  emptyRemoved: number;
  duplicatesRemoved: number;
}

export function trimLine(line: string, mode: LineOptions["trim"]): string {
  if (mode === "both") return line.trim();
  if (mode === "start") return line.trimStart();
  if (mode === "end") return line.trimEnd();
  return line;
}

export interface Line extends Span {
  text: string;
}

/** The lines of a text with their places. A final line break is followed by an empty line. */
export function linesOf(text: string): Line[] {
  const lines: Line[] = [];
  let from = 0;
  for (;;) {
    const at = text.indexOf("\n", from);
    const to = at < 0 ? text.length : at;
    const end = to > from && text[to - 1] === "\r" ? to - 1 : to;
    lines.push({ from, to: end, text: text.slice(from, end) });
    if (at < 0) return lines;
    from = at + 1;
  }
}

interface CopyOptions {
  ignoreCase?: boolean;
  ignoreWhitespace?: boolean;
  keep?: "first" | "last";
  within?: CopyRange;
}

const isFence = (line: string): boolean => /^ {0,3}(?:`{3}|~{3})/.test(line);

/**
 * Which lines are copies of another one. Blank lines are gaps between paragraphs, not copies of
 * each other. When only a part of the text counts, lines such as "---" or "| - |" are none either,
 * and neither is code between ```. A paragraph right below its twin may have a blank line in front.
 */
export function findCopies(lines: readonly string[], options: CopyOptions = {}): Set<number> {
  const within = options.within ?? "text";
  const near = within !== "text";
  const fences = near && lines.filter(isFence).length % 2 === 0;
  const seen = new Set<string>();
  const copies = new Set<number>();
  let previous = "";
  let fenced = false;
  for (let step = 0; step < lines.length; step++) {
    const index = options.keep === "last" ? lines.length - 1 - step : step;
    let key = lines[index];
    if (!key.trim()) {
      if (!near) continue;
      seen.clear();
      // Two lists may end and begin with the same entry. A whole sentence was pasted twice.
      if (previous.length > 40) seen.add(previous);
      continue;
    }
    if (near) {
      const fence = fences && isFence(key);
      if (fence) fenced = !fenced;
      if (fence || fenced || !/[\p{L}\p{N}]/u.test(key)) {
        if (within === "next") seen.clear();
        continue;
      }
    }
    if (options.ignoreWhitespace) key = key.trim().replace(/\s+/g, " ");
    if (options.ignoreCase) key = key.toLowerCase();
    if (seen.has(key)) copies.add(index);
    else if (within === "next") seen.clear();
    seen.add(key);
    previous = key;
  }
  return copies;
}

export function removeDuplicateLines(lines: string[], options: CopyOptions = {}): string[] {
  const copies = findCopies(lines, options);
  return lines.filter((_, index) => !copies.has(index));
}

export function shuffleLines(lines: string[], seed: number): string[] {
  const out = lines.slice();
  const random = createRandom(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function sortLines(
  lines: string[],
  by: SortBy,
  options: { descending?: boolean; ignoreCase?: boolean; seed?: number; language?: string } = {},
): string[] {
  if (by === "none") return lines;
  if (by === "shuffle") return shuffleLines(lines, options.seed ?? 1);
  const direction = options.descending ? -1 : 1;
  // Decorate with the original position so equal lines keep their order in both directions.
  const indexed = lines.map((line, index) => ({ line, index }));
  let compare: (a: string, b: string) => number;
  if (by === "alpha" || by === "natural") {
    const collator = new Intl.Collator(options.language, {
      numeric: by === "natural",
      sensitivity: options.ignoreCase ? "accent" : "variant",
    });
    compare = (a, b) => collator.compare(a, b);
  } else if (by === "length") {
    const lengths = new Map<string, number>();
    const length = (s: string) => {
      let n = lengths.get(s);
      if (n === undefined) {
        n = countGraphemes(s);
        lengths.set(s, n);
      }
      return n;
    };
    compare = (a, b) => length(a) - length(b);
  } else {
    const numbers = new Map<string, number>();
    // All lines together say how decimals are written here: 1.200 stands beside 3,5 for more than a thousand.
    const text = lines.join("\n");
    const mark = decimalMark(text, guessLanguage(text) ?? options.language);
    const value = (s: string) => {
      let n = numbers.get(s);
      if (n === undefined) {
        n = firstNumber(s, mark);
        numbers.set(s, n);
      }
      return n;
    };
    // Lines without a number always go last, whichever direction is chosen.
    compare = (a, b) => {
      const x = value(a);
      const y = value(b);
      if (Number.isNaN(x) || Number.isNaN(y)) return Number.isNaN(x) === Number.isNaN(y) ? 0 : (Number.isNaN(x) ? 1 : -1) * direction;
      return x - y;
    };
  }
  indexed.sort((a, b) => compare(a.line, b.line) * direction || a.index - b.index);
  return indexed.map((x) => x.line);
}

export function numberLines(lines: string[], start: number, separator: string, pad: boolean): string[] {
  const digits = (n: number) => String(Math.abs(n)).length;
  const width = pad ? Math.max(digits(start), digits(start + lines.length - 1)) : 0;
  return lines.map((line, i) => {
    const n = start + i;
    // The sign goes before the zeros: -01, not 0-1.
    return `${n < 0 ? "-" : ""}${String(Math.abs(n)).padStart(width, "0")}${separator}${line}`;
  });
}

/**
 * Run every enabled step in a fixed order: split, trim, remove empty, remove duplicates, sort,
 * reverse, prefix and suffix, number, join.
 */
export function processLines(text: string, options: LineOptions, language?: string): LineResult {
  if (text.length === 0) return { output: "", linesIn: 0, linesOut: 0, emptyRemoved: 0, duplicatesRemoved: 0 };
  const endsWithBreak = /(?:\r\n|\r|\n)$/.test(text);
  let lines = splitLines(text);
  // A final line break ends the last line; it does not start an empty one.
  if (endsWithBreak) lines.pop();
  const linesIn = lines.length;

  if (options.split) {
    const delimiter = unescapeText(options.splitDelimiter);
    if (delimiter.length > 0) lines = lines.flatMap((line) => line.split(delimiter));
  }
  if (options.trim !== "none") lines = lines.map((line) => trimLine(line, options.trim));

  let emptyRemoved = 0;
  if (options.removeEmpty) {
    const before = lines.length;
    lines = lines.filter((line) => line.trim().length > 0);
    emptyRemoved = before - lines.length;
  }

  let duplicatesRemoved = 0;
  if (options.dedupe) {
    const before = lines.length;
    lines = removeDuplicateLines(lines, {
      ignoreCase: options.dedupeIgnoreCase,
      ignoreWhitespace: options.dedupeIgnoreWhitespace,
      keep: options.dedupeKeep,
      within: options.dedupeWithin,
    });
    duplicatesRemoved = before - lines.length;
  }

  lines = sortLines(lines, options.sortBy, {
    descending: options.sortDescending,
    ignoreCase: options.sortIgnoreCase,
    seed: options.seed,
    language,
  });
  if (options.reverse) lines = lines.slice().reverse();

  const prefix = unescapeText(options.prefix);
  const suffix = unescapeText(options.suffix);
  if (prefix || suffix) lines = lines.map((line) => prefix + line + suffix);
  if (options.number) lines = numberLines(lines, options.numberStart, unescapeText(options.numberSeparator), options.numberPad);

  const output = options.join
    ? lines.join(unescapeText(options.joinDelimiter))
    : lines.join("\n") + (endsWithBreak && lines.length > 0 ? "\n" : "");
  return { output, linesIn, linesOut: lines.length, emptyRemoved, duplicatesRemoved };
}
