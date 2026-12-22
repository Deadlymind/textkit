import { convertCase } from "./case";
import { defaultCleanOptions, findDoubledWords, findPunctuationSpaces, findTags, startsAnew, type CleanOptions } from "./clean";
import { countWords } from "./count";
import { findPlaces } from "./extract";
import { defaultHiddenOptions, findHidden, type HiddenOptions } from "./hidden";
import { guessLanguage } from "./language";
import { defaultLineOptions, type LineOptions } from "./lines";
import { curlyQuotes } from "./quotes";
import type { Span } from "./sentences";
import type { Step, StepOf, StepTool } from "./steps";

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
  /** The real tool, set up to settle exactly this. */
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
  lineEnds: linesWith({ trim: "end" }),
  doubledLines: linesWith({ dedupe: true, dedupeIgnoreWhitespace: true }),
  addresses: { tool: "extract", options: { kind: "emails", unique: true, ignoreCase: true, sort: false, separator: "\\n" } },
};
export const findingKinds = Object.keys(fixes) as FindingKind[];

/** The other choice for mixed quotes. */
export const curlFix: Fix = cleanWith({ quotes: "curly" });

interface Line extends Span {
  text: string;
}

function linesOf(text: string): Line[] {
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

function matches(text: string, pattern: RegExp): Span[] {
  return Array.from(text.matchAll(pattern), (match) => ({ from: match.index, to: match.index + match[0].length }));
}

/** Programs, tables and data have their own reasons for gaps, tabs and quotes. */
function looksLikeCode(lines: Line[]): boolean {
  const filled = lines.filter((line) => line.text.trim());
  const share = (pattern: RegExp) => filled.filter((line) => pattern.test(line.text)).length / Math.max(1, filled.length);
  return share(/[{};]\s*$|^\s*(?:\/\/|#include|import |export |const |let |var |def |function |<\/?[a-z]+[^>]*>\s*$)/) > 0.3 || share(/\t/) > 0.4 || share(/ {3,}\S+ {3,}/) > 0.4;
}

function doubledLines(lines: Line[]): Span[] {
  const seen = new Set<string>();
  const copies: Span[] = [];
  for (const line of lines) {
    const key = line.text.trim().replace(/\s+/g, " ");
    if (!key) continue;
    if (seen.has(key)) copies.push({ from: line.from, to: line.to });
    seen.add(key);
  }
  return copies;
}

/** Lines that stop in mid-sentence: a small letter follows on the next line. Emails and PDFs do this. */
function hardWraps(lines: Line[]): Span[] {
  const breaks: Span[] = [];
  // Breaks that could be joined at all. In a list with one long line most of them are meant that way.
  let pairs = 0;
  if (lines.some((line) => line.text.length > 120)) return breaks;
  for (let i = 0; i + 1 < lines.length; i++) {
    const text = lines[i].text.trimEnd();
    const next = lines[i + 1].text;
    if (!text || !next.trim() || startsAnew(next)) continue;
    pairs += 1;
    if (text.length < 38) continue;
    if (/[\p{Ll}\p{N},;–—-]$/u.test(text) && /^\s*["'“‘(]?\p{Ll}/u.test(next)) breaks.push({ from: lines[i].to, to: lines[i].to + 1 });
  }
  return breaks.length > 1 && breaks.length >= pairs * 0.4 ? breaks : [];
}

/** Curly quotes in a text that has straight ones too. */
function mixedQuotes(text: string): Span[] {
  const curly = curlyQuotes(text);
  if (!curly.length) return [];
  // Feet, inches and code marks do not count as straight quotes.
  return /(?<!\d)["']/.test(text) ? curly : [];
}

function capitals(text: string): boolean {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (letters < 24 || countWords(text) < 5) return false;
  const upper = text.match(/\p{Lu}/gu)?.length ?? 0;
  const lower = text.match(/\p{Ll}/gu)?.length ?? 0;
  return upper > 20 && lower <= upper * 0.1 && convertCase(text, "sentence") !== text;
}

/**
 * Read a text the way a proof-reader does and say what stands out: how often, where, and which
 * tool settles it. Nothing here changes the text.
 */
export function readText(text: string, limit = 2000): Finding[] {
  if (!text.trim()) return [];
  const lines = linesOf(text);
  const code = looksLikeCode(lines);
  const language = guessLanguage(text);
  const hidden = findHidden(text, { ...defaultHiddenOptions }, 5000);
  const span = (hit: { at: number; length: number }): Span => ({ from: hit.at, to: hit.at + hit.length });
  const none: Span[] = [];

  const places: Record<FindingKind, Span[]> = {
    html: findTags(text),
    hidden: hidden.filter((hit) => hit.kind !== "lookAlikes" && hit.kind !== "styled").map(span),
    lookAlikes: hidden.filter((hit) => hit.kind === "lookAlikes" || hit.kind === "styled").map(span),
    capitals: capitals(text) ? [{ from: 0, to: text.length }] : none,
    hardWraps: code ? none : hardWraps(lines),
    punctuationSpaces: code ? none : findPunctuationSpaces(text, language),
    doubledWords: code ? none : findDoubledWords(text, language),
    doubleSpaces: code ? none : matches(text, /(?<=[^ \t\r\n]) {2,}(?=[^ \t\r\n])/g),
    lineEnds: code ? none : matches(text, /(?<=[^ \t\r\n])[ \t]+(?=\r?$)/gm),
    mixedQuotes: code ? none : mixedQuotes(text),
    doubledLines: code ? none : doubledLines(lines),
    blankGaps: matches(text, /(?<=\n[ \t\r]*\n)(?:[ \t\r]*\n)+(?=[ \t]*\S)/g),
    addresses: findPlaces(text, "emails"),
  };
  // One address is just an address; two or more are a list somebody may want to have.
  if (places.addresses.length < 2) places.addresses = none;
  return findingKinds
    .filter((kind) => places[kind].length > 0)
    .map((kind) => ({ kind, count: places[kind].length, places: places[kind].slice(0, limit), fix: fixes[kind] }));
}

/** The steps that settle everything that is wrong, one after the other. Addresses are not a mistake. */
export function fixesFor(findings: readonly Finding[]): Fix[] {
  return findings.filter((finding) => finding.kind !== "addresses").map((finding) => finding.fix);
}

export const toStep = (fix: Fix, id: string): Step => ({ ...fix, id }) as Step;
