import { countGraphemes, splitGraphemes, splitLines, unescapeText } from "./segment";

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
    const tokens = text.match(/\s+|\S+/g) ?? [];
    let words = 0;
    let end = 0;
    for (let i = 0; i < tokens.length; i++) {
      if (/\S/.test(tokens[i])) {
        if (words === limit) return tokens.slice(0, end).join("").trimEnd() + options.ellipsis;
        words += 1;
        end = i + 1;
      }
    }
    return text;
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
  if (options.wordBoundary && room < graphemes.length && /\S/.test(graphemes[room]) && /\S$/.test(cut)) {
    // The cut landed inside a word: back up to the previous gap, unless that would leave nothing.
    const boundary = cut.search(/\s+\S*$/);
    if (boundary > 0) cut = cut.slice(0, boundary);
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

/** Hard-wrap every line at a column. Existing line breaks are kept, as is the indentation of each line. */
export function wrapText(text: string, options: WrapOptions): string {
  const width = Math.max(1, Math.floor(options.width) || 1);
  const out: string[] = [];
  for (const line of splitLines(text)) {
    if (line.length <= width) {
      out.push(line);
      continue;
    }
    const indent = /^\s*/.exec(line)?.[0] ?? "";
    const words = line.slice(indent.length).split(/\s+/).filter(Boolean);
    const indentWidth = Math.min(countGraphemes(indent), Math.max(0, width - 1));
    const prefix = indentWidth === countGraphemes(indent) ? indent : "";
    const room = width - (prefix ? indentWidth : 0);
    let current = "";
    let currentWidth = 0;
    const flush = () => {
      if (current) out.push(prefix + current);
      current = "";
      currentWidth = 0;
    };
    for (let word of words) {
      let wordWidth = countGraphemes(word);
      if (options.breakLongWords && wordWidth > room) {
        // Fill the rest of the current line, then emit full-width chunks.
        const graphemes = splitGraphemes(word);
        let at = 0;
        const space = currentWidth === 0 ? room : room - currentWidth - 1;
        if (currentWidth > 0 && space > 0) {
          current += ` ${graphemes.slice(0, space).join("")}`;
          at = space;
        }
        flush();
        while (graphemes.length - at > room) {
          out.push(prefix + graphemes.slice(at, at + room).join(""));
          at += room;
        }
        word = graphemes.slice(at).join("");
        wordWidth = graphemes.length - at;
        if (wordWidth === 0) continue;
      }
      if (currentWidth === 0) {
        current = word;
        currentWidth = wordWidth;
      } else if (currentWidth + 1 + wordWidth <= room) {
        current += ` ${word}`;
        currentWidth += 1 + wordWidth;
      } else {
        flush();
        current = word;
        currentWidth = wordWidth;
      }
    }
    flush();
    if (words.length === 0) out.push("");
  }
  return out.join("\n");
}
