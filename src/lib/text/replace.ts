import { unescapeText } from "./segment";

export interface ReplaceOptions {
  find: string;
  replace: string;
  /** Treat `find` as a regular expression. */
  regex: boolean;
  caseSensitive: boolean;
  wholeWord: boolean;
  /** In plain-text mode, read \n and \t in both boxes as a line break and a tab. */
  escapes: boolean;
}

export const defaultReplaceOptions: ReplaceOptions = {
  find: "",
  replace: "",
  regex: false,
  caseSensitive: false,
  wholeWord: false,
  escapes: false,
};

export interface MatchPreview {
  /** 1-based line the match starts on. */
  line: number;
  before: string;
  match: string;
  after: string;
  replacement: string;
}

export interface ReplaceResult {
  output: string;
  count: number;
  /** The first matches, with a little context on each side. */
  matches: MatchPreview[];
  error?: string;
}

const PREVIEW_LIMIT = 200;
const CONTEXT = 32;

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
}

/** Build the search pattern, or explain why it cannot be built. */
export function buildPattern(options: ReplaceOptions): { pattern: RegExp | null; error?: string } {
  if (options.find.length === 0) return { pattern: null };
  const flags = `g${options.caseSensitive ? "" : "i"}`;
  if (!options.regex) {
    const needle = options.escapes ? unescapeText(options.find) : options.find;
    let source = escapeRegExp(needle);
    if (options.wholeWord) source = `(?<![\\p{L}\\p{N}_])${source}(?![\\p{L}\\p{N}_])`;
    return { pattern: new RegExp(source, `${flags}u`) };
  }
  const wrap = (unicode: boolean) => {
    const edge = unicode ? "[\\p{L}\\p{N}_]" : "\\w";
    const source = options.wholeWord ? `(?<!${edge})(?:${options.find})(?!${edge})` : options.find;
    return new RegExp(source, `${flags}m${unicode ? "u" : ""}`);
  };
  try {
    return { pattern: wrap(true) };
  } catch (strictError) {
    // Unicode mode rejects some escapes that people commonly write, such as \- and \_.
    try {
      return { pattern: wrap(false) };
    } catch {
      const message = strictError instanceof Error ? strictError.message : "Invalid regular expression";
      return { pattern: null, error: message.replace(/^Invalid regular expression: /, "").replace(/^\/.*\/[a-z]*: /, "") };
    }
  }
}

type Groups = Record<string, string | undefined> | undefined;

/** Expand $1, $&, $<name>, $$ and friends, the way String.prototype.replace does. */
export function expandTemplate(
  template: string,
  match: string,
  captures: (string | undefined)[],
  groups: Groups,
  index: number,
  input: string,
): string {
  return template.replace(/\$(\$|&|`|'|\d{1,2}|<[^>]*>)/g, (token, code: string) => {
    if (code === "$") return "$";
    if (code === "&") return match;
    if (code === "`") return input.slice(0, index);
    if (code === "'") return input.slice(index + match.length);
    if (code[0] === "<") {
      if (!groups) return token;
      return groups[code.slice(1, -1)] ?? "";
    }
    // Prefer a two-digit group when it exists, as the standard does.
    let n = Number(code);
    let rest = "";
    if (code.length === 2 && (n > captures.length || n === 0)) {
      n = Number(code[0]);
      rest = code[1];
    }
    if (n < 1 || n > captures.length) return token;
    return (captures[n - 1] ?? "") + rest;
  });
}

/** Context is kept to the line the match is on. */
function lastLine(text: string): string {
  return text.slice(Math.max(text.lastIndexOf("\n"), text.lastIndexOf("\r")) + 1).replace(/\t/g, "→");
}

function firstLine(text: string): string {
  return text.split(/\r|\n/, 1)[0].replace(/\t/g, "→");
}

function oneLine(text: string): string {
  return text.replace(/\r\n|\r|\n/g, "↵").replace(/\t/g, "→");
}

export function findAndReplace(input: string, options: ReplaceOptions): ReplaceResult {
  // A file from Windows ends its lines with \r\n. Left in, $ matched twice per line and a search for \n left
  // a stray \r behind.
  const text = input.replace(/\r\n?/g, "\n");
  const { pattern, error } = buildPattern(options);
  if (!pattern) return { output: text, count: 0, matches: [], error };
  const template = options.regex || options.escapes ? unescapeText(options.replace) : options.replace;
  const matches: MatchPreview[] = [];
  let count = 0;
  let line = 1;
  let lineCursor = 0;
  const output = text.replace(pattern, (...args: unknown[]) => {
    const match = args[0] as string;
    // The arguments after the match are the captures, then the offset, the input and (optionally) named groups.
    const hasGroups = typeof args[args.length - 1] === "object";
    const groups = (hasGroups ? args[args.length - 1] : undefined) as Groups;
    const offsetAt = args.length - (hasGroups ? 3 : 2);
    const index = args[offsetAt] as number;
    const captures = args.slice(1, offsetAt) as (string | undefined)[];
    const replacement = options.regex ? expandTemplate(template, match, captures, groups, index, text) : template;
    count += 1;
    if (matches.length < PREVIEW_LIMIT) {
      for (let i = lineCursor; i < index; i++) if (text.charCodeAt(i) === 10) line += 1;
      lineCursor = index;
      matches.push({
        line,
        before: lastLine(text.slice(Math.max(0, index - CONTEXT), index)),
        match: oneLine(match),
        after: firstLine(text.slice(index + match.length, index + match.length + CONTEXT)),
        replacement: oneLine(replacement),
      });
    }
    return replacement;
  });
  return { output, count, matches };
}
