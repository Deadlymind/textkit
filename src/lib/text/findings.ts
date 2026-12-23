import { convertCase } from "./case";
import { defaultCleanOptions, findBlankGaps, findDoubledWords, findDoubleSpaces, findLineEnds, findPunctuationSpaces, findTags, type CleanOptions } from "./clean";
import { maskCode } from "./code";
import { countWords } from "./count";
import { findPlaces } from "./extract";
import { defaultHiddenOptions, findHidden, type HiddenOptions } from "./hidden";
import { guessLanguage } from "./language";
import { defaultLineOptions, findCopies, linesOf, type CopyRange, type Line, type LineOptions } from "./lines";
import { mixedQuotes } from "./quotes";
import type { Span } from "./sentences";
import type { Step, StepOf, StepTool } from "./steps";
import { hardWraps } from "./wraps";

/** What the sheet notices about a text by itself. */
export type FindingKind =
  | "html"
  | "hidden"
  | "lookAlikes"
  | "capitals"
  | "hardWraps"
  | "doubledLines"
  | "doubleSpaces"
  | "lineEnds"
  | "blankGaps"
  | "punctuationSpaces"
  | "doubledWords"
  | "mixedQuotes"
  | "addresses";

/** A step that has no place in a chain yet. */
export type Fix = { [T in StepTool]: Omit<StepOf<T>, "id" | "off"> }[StepTool];

export interface Finding {
  kind: FindingKind;
  count: number;
  /** Where they are, in order; at most as many as asked for. */
  places: Span[];
  /** The real tool, set up to change exactly these places. */
  fix: Fix;
}

const cleanWith = (options: Partial<CleanOptions>): Fix => ({
  tool: "clean",
  options: { ...defaultCleanOptions, removeInvisible: false, collapseSpaces: false, trimLines: false, ...options },
});
const linesWith = (options: Partial<LineOptions>): Fix => ({ tool: "lines", options: { ...defaultLineOptions, ...options } });

const invisible: HiddenOptions = { ...defaultHiddenOptions, lookAlikes: false, styled: false };
const lookAlikes: HiddenOptions = { zeroWidth: false, spaces: false, controls: false, direction: false, lookAlikes: true, styled: true, keepTypography: true };

/** Every finding with the tool that settles it, in the order in which it is wise to go through them. */
export const fixes: Record<FindingKind, Fix> = {
  html: cleanWith({ stripHtml: true }),
  hidden: { tool: "hidden", options: invisible },
  lookAlikes: { tool: "hidden", options: lookAlikes },
  capitals: { tool: "case", options: { to: "sentence" } },
  hardWraps: cleanWith({ lineBreaks: "unwrap" }),
  punctuationSpaces: cleanWith({ punctuationSpaces: true }),
  doubledWords: cleanWith({ doubledWords: true }),
  doubleSpaces: cleanWith({ collapseSpaces: true }),
  mixedQuotes: cleanWith({ quotes: "straight" }),
  blankGaps: cleanWith({ collapseBlankLines: true }),
  lineEnds: cleanWith({ trimLines: true }),
  doubledLines: linesWith({ dedupe: true, dedupeIgnoreWhitespace: true, dedupeWithin: "block" }),
  addresses: { tool: "extract", options: { kind: "emails", unique: true, ignoreCase: true, sort: false, separator: "\\n" } },
};
export const findingKinds = Object.keys(fixes) as FindingKind[];

/** The other choice for mixed quotes. */
export const curlFix: Fix = cleanWith({ quotes: "curly" });
/** Findings may come from a worker, and then their fix is a copy. */
export const curls = (fix: Fix): boolean => fix.tool === "clean" && fix.options.quotes === "curly";

/** Programs, tables and data have their own reasons for gaps, tabs and quotes. */
function looksLikeCode(lines: Line[]): boolean {
  const filled = lines.filter((line) => line.text.trim());
  const share = (pattern: RegExp) => filled.filter((line) => pattern.test(line.text)).length / Math.max(1, filled.length);
  return share(/[{};]\s*$|^\s*(?:\/\/|#include|import |export |const |let |var |def |function |<\/?[a-z]+[^>]*>\s*$)/) > 0.3 || share(/\t/) > 0.4 || share(/ {3,}\S+ {3,}/) > 0.4;
}

/** "- butter", "3. flour", or a word or three without a full stop: an entry of a list and not a sentence. */
const isEntry = (line: string): boolean => /^\s*(?:[-*+•‣◦▪]|\d{1,3}[.)])\s/.test(line) || (!/(?:[.!?…:;,。！？]["'”’“»)\]]*|\|)\s*$/.test(line) && line.trim().split(/\s+/).length < 4);
/** A row of a table: two that are equal are two entries. */
const isRow = (line: string): boolean => /\t|^\s*\|.*\|\s*$/.test(line);

/**
 * Lines that stand there twice by mistake: right behind their twin, or anywhere in the same list.
 * The refrain of a song, the answers in a dialogue and the rows of a table come back on purpose.
 */
function doubledLines(lines: readonly Line[]): { within: CopyRange; places: Span[] } {
  const texts = lines.map((line) => line.text);
  const inBlock = findCopies(texts, { ignoreWhitespace: true, within: "block" });
  const next = findCopies(texts, { ignoreWhitespace: true, within: "next" });
  // The step that removes them has one rule for the whole text, so one song is enough to leave everything but twins.
  let within: CopyRange = "block";
  for (let start = 0; start < texts.length && inBlock.size > next.size; start += 1) {
    let end = start;
    let entries = 0;
    let doubtful = false;
    for (; end < texts.length && texts[end].trim(); end += 1) {
      const entry = isEntry(texts[end]);
      if (entry) entries += 1;
      else if (inBlock.has(end) && !next.has(end)) doubtful = true;
    }
    const loose = Array.from({ length: end - start }, (_, index) => start + index).some((index) => inBlock.has(index) && !next.has(index));
    if (loose && (doubtful || entries < 3 || entries < (end - start) * 0.6)) within = "next";
    start = end;
  }
  const copies = within === "block" ? inBlock : next;
  const found = lines.filter((_, index) => copies.has(index));
  // The step would take the rows as well, so one table with equal rows is enough to say nothing.
  return { within, places: found.some((line) => isRow(line.text)) ? [] : found.map(({ from, to }) => ({ from, to })) };
}

/** Two spaces at the end of a line break it in Markdown. */
const HARD_BREAK = /\S {2,}\n[ \t]*\S/;
const MARKDOWN = /^#{1,6} \S|^ {0,3}(?:`{3}|~{3})|^>? ?[-*+] \S|\*\*\S|\]\(\S/m;

function capitals(text: string): boolean {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (letters < 24 || countWords(text) < 5) return false;
  const upper = text.match(/\p{Lu}/gu)?.length ?? 0;
  const lower = text.match(/\p{Ll}/gu)?.length ?? 0;
  return upper > 20 && lower <= upper * 0.1 && convertCase(text, "sentence") !== text;
}

/**
 * Read a text the way a proof-reader does and say what stands out: how often, where, and which
 * tool settles it. Nothing here changes the text, and what is counted is what the fix would change.
 */
export function readText(text: string, limit = 2000): Finding[] {
  if (!text.trim()) return [];
  const seen = maskCode(text);
  const lines = linesOf(seen);
  const code = looksLikeCode(lines);
  const language = guessLanguage(text);
  const hidden = findHidden(text, { ...defaultHiddenOptions }, 5000);
  const span = (hit: { at: number; length: number }): Span => ({ from: hit.at, to: hit.at + hit.length });
  const none: Span[] = [];
  const quotes = code ? null : mixedQuotes(text, language ?? "en");
  const copies = code ? null : doubledLines(lines);
  const lineEnds = code || (HARD_BREAK.test(seen) && MARKDOWN.test(text)) ? none : findLineEnds(text);
  const blankGaps = findBlankGaps(text);

  const places: Record<FindingKind, Span[]> = {
    // A page is read for its text. In a program, tags are part of it.
    html: code && !/^\s*</.test(text) ? none : findTags(text),
    hidden: hidden.filter((hit) => hit.kind !== "lookAlikes" && hit.kind !== "styled").map(span),
    lookAlikes: hidden.filter((hit) => hit.kind === "lookAlikes" || hit.kind === "styled").map(span),
    capitals: capitals(text) ? [{ from: 0, to: text.length }] : none,
    hardWraps: code ? none : hardWraps(lines),
    punctuationSpaces: code ? none : findPunctuationSpaces(text, language),
    doubledWords: code ? none : findDoubledWords(text, language),
    doubleSpaces: code ? none : findDoubleSpaces(text),
    // Spaces on blank lines alone bother nobody.
    lineEnds: lineEnds.some(({ from }) => from > 0 && text[from - 1] !== "\n") ? lineEnds : none,
    mixedQuotes: quotes?.places ?? none,
    doubledLines: copies?.places ?? none,
    blankGaps: blankGaps.some(({ to }) => /\S/.test(text.slice(to, to + 400))) ? blankGaps : none,
    addresses: findPlaces(text, "emails"),
  };
  // One address is just an address; two or more are a list somebody may want to have.
  if (places.addresses.length < 2) places.addresses = none;
  const fixOf = (kind: FindingKind): Fix => {
    if (kind === "mixedQuotes" && quotes?.to === "curly") return curlFix;
    if (kind === "doubledLines" && copies?.within === "next") return linesWith({ dedupe: true, dedupeIgnoreWhitespace: true, dedupeWithin: "next" });
    return fixes[kind];
  };
  return findingKinds
    .filter((kind) => places[kind].length > 0)
    .map((kind) => ({ kind, count: places[kind].length, places: places[kind].slice(0, limit), fix: fixOf(kind) }));
}

/** The steps that settle everything that is wrong, one after the other. Addresses are not a mistake. */
export function fixesFor(findings: readonly Finding[]): Fix[] {
  return findings.filter((finding) => finding.kind !== "addresses").map((finding) => finding.fix);
}

export const toStep = (fix: Fix, id: string): Step => ({ ...fix, id }) as Step;
