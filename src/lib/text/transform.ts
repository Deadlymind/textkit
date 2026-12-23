import { countGraphemes, splitGraphemes, splitLines, unescapeText } from "./segment";
import { eachWord } from "./words";

export type ReverseBy = "characters" | "words" | "lines" | "each-line";

/**
 * Reverse a text. "characters" flips everything, "each-line" flips the letters of every line
 * but keeps the lines in order, "words" reverses the word order of each line, and "lines"
 * puts the last line first. Emoji and accented letters stay in one piece.
 */
export function reverseText(text: string, by: ReverseBy): string {
  switch (by) {
    case "characters":
      return splitGraphemes(text).reverse().join("");
    case "each-line":
      return splitLines(text)
        .map((line) => splitGraphemes(line).reverse().join(""))
        .join("\n");
    case "words":
      return splitLines(text)
        .map((line) => (line.match(/\s+|\S+/g) ?? []).reverse().join(""))
        .join("\n");
    case "lines": {
      // The final line break stays at the end instead of becoming an empty first line.
      const lines = splitLines(text);
      const trailing = lines.length > 1 && lines[lines.length - 1] === "";
      if (trailing) lines.pop();
      return lines.reverse().join("\n") + (trailing ? "\n" : "");
    }
  }
}

export const repeatLimits = { times: 100_000, output: 10_000_000 } as const;

/** Repeat a text. The result is capped at ten million characters. */
export function repeatText(text: string, times: number, separator: string): { output: string; times: number } {
  const glue = unescapeText(separator);
  if (text.length === 0) return { output: "", times: 0 };
  const wanted = Number.isFinite(times) ? Math.max(1, Math.min(repeatLimits.times, Math.floor(times))) : 1;
  const fits = Math.max(1, Math.floor((repeatLimits.output + glue.length) / (text.length + glue.length)));
  const actual = Math.min(wanted, fits);
  return { output: Array.from({ length: actual }, () => text).join(glue), times: actual };
}

export interface TruncateOptions {
  limit: number;
  unit: "characters" | "words";
  /** Added where text was cut off. */
  ellipsis: string;
  /** Count the ellipsis towards the limit (characters only). */
  countEllipsis: boolean;
  /** Cut at the end of a word instead of in the middle of one (characters only). */
  wordBoundary: boolean;
  /** Shorten every line on its own instead of the text as a whole. */
  perLine: boolean;
}

export const defaultTruncateOptions: TruncateOptions = {
  limit: 100,
  unit: "characters",
  ellipsis: "…",
  countEllipsis: true,
  wordBoundary: true,
  perLine: false,
};

function truncateOne(text: string, options: TruncateOptions): string {
  const limit = Math.max(0, Math.floor(options.limit));
  if (options.unit === "words") {
    // The same words that the counter counts.
    let words = 0;
    let end = 0;
    let cut = false;
    eachWord(text, (_, to) => {
      if (words === limit) {
        cut = true;
        return false;
      }
      words += 1;
      end = to;
      return true;
    });
    return cut ? text.slice(0, end) + options.ellipsis : text;
  }
  // Short ASCII-free check first: most texts under the limit never need splitting.
  if (text.length <= limit) return text;
  const graphemes = splitGraphemes(text);
  if (graphemes.length <= limit) return text;
  // An ending that is longer than the whole allowance is left out: the limit is a promise.
  const counted = options.countEllipsis ? countGraphemes(options.ellipsis) : 0;
  const ending = counted > limit ? "" : options.ellipsis;
  const room = ending ? limit - counted : limit;
  let cut = graphemes.slice(0, room).join("");
  if (options.wordBoundary) {
    // The cut landed inside a word: back up to where that word begins, unless that would leave nothing.
    let boundary = cut.length;
    eachWord(text, (from, to) => {
      if (from < cut.length && to > cut.length) boundary = from;
      return to < cut.length;
    });
    // An opening bracket or quote goes along with its word.
    if (boundary < cut.length && /\S/.test(cut.slice(0, boundary))) cut = cut.slice(0, boundary).replace(/[\s\p{Ps}\p{Pi}]+$/u, "");
  }
  return cut.trimEnd() + ending;
}

export function truncateText(text: string, options: TruncateOptions): string {
  if (!options.perLine) return truncateOne(text, options);
  return splitLines(text)
    .map((line) => truncateOne(line, options))
    .join("\n");
}

export interface WrapOptions {
  /** Longest line allowed, in characters. */
  width: number;
  /** Split words that are longer than a whole line. */
  breakLongWords: boolean;
}

export const defaultWrapOptions: WrapOptions = { width: 80, breakLongWords: false };

/** The gaps where a line may end. Not the no-break spaces: those keep "10 kg" and "1 000" in one piece. */
const GAPS = " \\t\\u1680\\u2000-\\u2006\\u2008-\\u200b\\u205f\\u3000";
const PIECES = new RegExp(`[${GAPS}]+|[^${GAPS}]+`, "g");
const GAP = new RegExp(`[${GAPS}]`);
/** Scripts that are written without gaps. */
const SIGN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3001-\u303f\uff00-\uffef]/u;
const LISTED = /[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
/** Marks that never begin a line, and marks that never end one. */
const NOT_FIRST = /^[\p{Pe}\p{Pf}\p{M}、。，．：；！？!?,.:;…‥・ー々ゝゞヽヾ％%°～〜ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ”’"']/u;
const NOT_LAST = /[\p{Ps}\p{Pi}“‘]$/u;

/** A stretch without gaps, cut where its script lets a line end: between Chinese characters, between Thai words. */
function partsOf(piece: string): string[] {
  const breaks = new Set<number>();
  if (LISTED.test(piece)) eachWord(piece, (from) => breaks.add(from));
  const parts: string[] = [];
  let part = "";
  let at = 0;
  for (const sign of splitGraphemes(piece)) {
    const may = breaks.has(at) || (part !== "" && (SIGN.test(sign) || SIGN.test(part.slice(-1))));
    if (part && may && !NOT_FIRST.test(sign) && !NOT_LAST.test(part)) {
      parts.push(part);
      part = "";
    }
    part += sign;
    at += sign.length;
  }
  if (part) parts.push(part);
  return parts;
}

/**
 * Hard-wrap every line at a column. Existing line breaks are kept, as is the indentation of each
 * line. Only the gap where a line is broken goes; all others stay as wide as they were.
 */
export function wrapText(text: string, options: WrapOptions): string {
  const width = Math.max(1, Math.floor(options.width) || 1);
  const out: string[] = [];
  for (const line of splitLines(text)) {
    if (line.length <= width || !line.trim()) {
      out.push(line);
      continue;
    }
    const indent = /^\s*/.exec(line)?.[0] ?? "";
    const indentWidth = Math.min(countGraphemes(indent), Math.max(0, width - 1));
    const prefix = indentWidth === countGraphemes(indent) ? indent : "";
    const room = width - (prefix ? indentWidth : 0);
    let gap = "";
    let current = "";
    let currentWidth = 0;
    const flush = () => {
      if (current) out.push(prefix + current);
      current = "";
      currentWidth = 0;
    };
    for (const [piece] of line.slice(indent.length).matchAll(PIECES)) {
      if (GAP.test(piece[0])) {
        gap = piece;
        continue;
      }
      for (let word of SIGN.test(piece) || LISTED.test(piece) ? partsOf(piece) : [piece]) {
        let wordWidth = countGraphemes(word);
        const gapWidth = current ? countGraphemes(gap) : 0;
        if (currentWidth + gapWidth + wordWidth > room && options.breakLongWords && wordWidth > room) {
          // Fill the rest of the current line, then emit full-width chunks.
          const graphemes = splitGraphemes(word);
          let at = Math.max(0, room - currentWidth - gapWidth);
          if (at) current += (current ? gap : "") + graphemes.slice(0, at).join("");
          flush();
          while (graphemes.length - at > room) {
            out.push(prefix + graphemes.slice(at, at + room).join(""));
            at += room;
          }
          word = graphemes.slice(at).join("");
          wordWidth = graphemes.length - at;
        } else if (current && currentWidth + gapWidth + wordWidth > room) flush();
        if (word) {
          currentWidth += (current ? gapWidth : 0) + wordWidth;
          current += (current ? gap : "") + word;
        }
        gap = "";
      }
    }
    // Two spaces at the end of a line mean something in Markdown.
    if (current) out.push(prefix + current + gap);
    else out[out.length - 1] += gap;
  }
  return out.join("\n");
}
