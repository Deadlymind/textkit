import { DASHES, EMOJI, findDoubledWords, findMarkup, findPunctuationSpaces, goesOn, removeAccents, stripHtml, type CleanOptions } from "./clean";
import type { FindingKind } from "./findings";
import { findInvisible } from "./hidden";
import { guessLanguage } from "./language";
import { findCopies, linesOf, trimLine, type Line, type LineOptions } from "./lines";
import { findAll, type Layer } from "./marks";
import { curlyQuotes, straightQuotes } from "./quotes";
import { unescapeText } from "./segment";
import type { Span } from "./sentences";
import type { Step } from "./steps";

/** Places that a step changes. Most kinds are known from the front page, "place" is any other. */
export type Touched = Layer<FindingKind | "place">;

/** Letters that lose their accent. */
function accents(text: string): Span[] {
  return findAll(text, /\P{ASCII}[\u0300-\u036f]*|[A-Za-z][\u0300-\u036f]+/gu).filter(({ from, to }) => {
    const letter = text.slice(from, to);
    return removeAccents(letter) !== letter;
  });
}

/** Line breaks in the middle of a paragraph. Without its tags a line can turn out to be blank. */
function wraps(text: string, html: boolean): Span[] {
  const places: Span[] = [];
  let before = "";
  for (const line of linesOf(text)) {
    const seen = (html && line.text.includes("<") ? stripHtml(line.text).text : line.text).split("\n");
    if (goesOn(seen[0], before)) places.push({ from: line.from - 1, to: line.from });
    before = seen[seen.length - 1];
  }
  return places;
}

function byCleaning(text: string, options: CleanOptions, language: string | undefined, limit: number): Touched[] {
  const layers: Touched[] = [];
  const add = (kind: Touched["kind"], places: Span[]) => layers.push({ kind, places });
  const own = guessLanguage(text) ?? language ?? "en";
  if (options.stripHtml) add("html", findMarkup(text, limit));
  if (options.removeInvisible) add("hidden", findInvisible(text));
  if (options.quotes !== "keep") add("mixedQuotes", options.quotes === "straight" ? curlyQuotes(text, limit) : straightQuotes(text, own));
  if (options.normalizeDashes) add("place", findAll(text, DASHES, limit));
  if (options.removeAccents) add("place", accents(text));
  if (options.stripEmoji) add("place", findAll(text, EMOJI, limit));
  if (options.lineBreaks !== "keep") add("hardWraps", options.lineBreaks === "unwrap" ? wraps(text, options.stripHtml) : findAll(text, /\n/g, limit));
  if (options.doubledWords) add("doubledWords", findDoubledWords(text, own, limit));
  if (options.punctuationSpaces) add("punctuationSpaces", findPunctuationSpaces(text, own, limit));
  if (options.collapseSpaces) add("doubleSpaces", findAll(text, /(?<=[^ \t\n])(?:[ \t]{2,}|\t)/g, limit));
  const gaps = options.collapseBlankLines && options.lineBreaks !== "remove";
  if (gaps) add("blankGaps", findAll(text, /(?<=\n[ \t]*\n)(?:[ \t]*\n)+/g, limit));
  // A blank line that goes is marked as a whole, not for the spaces on it.
  if (options.trimLines) add("lineEnds", findAll(text, gaps ? /^[ \t]+(?=[^ \t\n])|(?<=[^ \t\n])[ \t]+$/gm : /^[ \t]+|(?<=[^ \t\n])[ \t]+$/gm, limit));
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
      { ignoreCase: options.dedupeIgnoreCase, ignoreWhitespace: options.dedupeIgnoreWhitespace, keep: options.dedupeKeep },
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
