import { DASHES, EMOJI, findAccents, findBlankGaps, findDoubledWords, findDoubleSpaces, findIndents, findJoints, findLineEnds, findMarkup, findPunctuationSpaces, type CleanOptions } from "./clean";
import { maskCode } from "./code";
import type { FindingKind } from "./findings";
import { findInvisible } from "./hidden";
import { stripHtml, tagPairs } from "./html";
import { guessLanguage } from "./language";
import { findCopies, linesOf, trimLine, type Line, type LineOptions } from "./lines";
import { locate, type Layer } from "./marks";
import { curlyQuotes, straightQuotes } from "./quotes";
import { unescapeText } from "./segment";
import type { Span } from "./sentences";
import type { Step } from "./steps";
import { joinedLines } from "./wraps";

/** Places that a step changes. Most kinds are known from the front page, "place" is any other. */
export type Touched = Layer<FindingKind | "place">;

/** Line breaks in the middle of a paragraph. Without its tags a line can turn out to be blank. */
function wraps(text: string, html: boolean): Span[] {
  if (!html || !text.includes("<")) return findJoints(text).map(({ from, to }) => ({ from, to }));
  const lines = linesOf(maskCode(text));
  const pairs = tagPairs(text);
  const seen = lines.map((line) => (line.text.includes("<") ? stripHtml(line.text, pairs).text : line.text).split("\n"));
  const joined = joinedLines(seen.map((parts) => parts[0]), seen.map((parts) => parts[parts.length - 1]));
  return lines.flatMap((line, index) => (joined[index] ? [{ from: line.from - 1, to: line.from }] : []));
}

function byCleaning(text: string, options: CleanOptions, language: string | undefined, limit: number): Touched[] {
  const layers: Touched[] = [];
  const add = (kind: Touched["kind"], places: Span[]) => layers.push({ kind, places });
  const own = guessLanguage(text);
  if (options.stripHtml) add("html", findMarkup(text, limit));
  if (options.removeInvisible) add("hidden", findInvisible(text));
  if (options.quotes !== "keep") add("mixedQuotes", options.quotes === "straight" ? curlyQuotes(text, limit) : straightQuotes(text, own ?? language ?? "en"));
  if (options.normalizeDashes) add("place", locate(text, DASHES, limit));
  if (options.removeAccents) add("place", findAccents(text));
  if (options.stripEmoji) add("place", locate(text, EMOJI, limit));
  if (options.lineBreaks !== "keep") add("hardWraps", options.lineBreaks === "unwrap" ? wraps(text, options.stripHtml) : locate(text, /(?<![ \t\n])[ \t]*\n[ \t\n]*|^[ \t]*\n[ \t\n]*/g, limit));
  if (options.doubledWords) add("doubledWords", findDoubledWords(text, own, limit));
  if (options.punctuationSpaces) add("punctuationSpaces", findPunctuationSpaces(text, own, limit));
  if (options.collapseSpaces) add("doubleSpaces", findDoubleSpaces(text, limit));
  const gaps = options.collapseBlankLines && options.lineBreaks !== "remove";
  if (gaps) add("blankGaps", findBlankGaps(text, limit));
  if (options.trimLines) add("lineEnds", findLineEnds(text, limit));
  if (options.trimIndents) add("lineEnds", findIndents(text, limit));
  return layers;
}

/** The pieces that a line is split into, with their places. */
function split(line: Line, delimiter: string): Line[] {
  let from = line.from;
  return line.text.split(delimiter).map((text) => {
    const piece = { from, to: from + text.length, text };
    from = piece.to + delimiter.length;
    return piece;
  });
}

function byLines(text: string, options: LineOptions): Touched[] {
  const layers: Touched[] = [];
  const lines = linesOf(text);
  const delimiter = options.split ? unescapeText(options.splitDelimiter) : "";
  const parts = delimiter ? lines.flatMap((line) => split(line, delimiter)) : lines;
  if (options.removeEmpty) {
    const blank = lines.flatMap((line, index) => (line.text.trim() || index === lines.length - 1 ? [] : [{ from: line.from, to: lines[index + 1].from }]));
    layers.push({ kind: "blankGaps", places: blank });
  }
  if (options.trim !== "none") {
    const ends = parts.flatMap(({ from, to, text: words }) => {
      if (!words.trim()) return options.removeEmpty ? [] : [{ from, to }];
      const start = options.trim === "end" ? from : to - words.trimStart().length;
      const end = options.trim === "start" ? to : from + words.trimEnd().length;
      return [{ from, to: start }, { from: end, to }];
    });
    layers.push({ kind: "lineEnds", places: ends.filter(({ from, to }) => to > from) });
  }
  if (options.dedupe) {
    const copies = findCopies(
      parts.map((part) => trimLine(part.text, options.trim)),
      { ignoreCase: options.dedupeIgnoreCase, ignoreWhitespace: options.dedupeIgnoreWhitespace, keep: options.dedupeKeep, within: options.dedupeWithin },
    );
    layers.push({ kind: "doubledLines", places: parts.filter((_, index) => copies.has(index)).map(({ from, to }) => ({ from, to })) });
  }
  return layers;
}

/** Which places of a text a step changes, for the highlighter. Only for tools that say so with switches. */
export function findTouched(text: string, step: Step, language?: string, limit = Infinity): Touched[] {
  const layers = step.tool === "clean" ? byCleaning(text, step.options, language, limit) : step.tool === "lines" ? byLines(text, step.options) : [];
  return layers.filter(({ places }) => places.length > 0).map(({ kind, places }) => ({ kind, places: places.slice(0, limit) }));
}
