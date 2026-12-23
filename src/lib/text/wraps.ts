/** Lines that a program cut at a fixed width, as emails, PDFs and terminals do, and how to tell them from lines that are meant. */
import { guessLanguage } from "./language";
import { linesOf, type Line } from "./lines";
import type { Span } from "./sentences";
import { isStopWord } from "./stopwords";

/** List items, headings, quoted mail, tables and code. */
const STARTS_ANEW = /^\s*(?:(?:[-*+•‣◦▪]|\d{1,3}[.)]|[a-zA-Z][.)]|#{1,6})\s|[>|\ue000]|`{3}|~{3})/;
const STANDS_ALONE = /^\s*(?:#{1,6}\s|[>|\ue000]|`{3}|~{3}|[-=*_]{3,}\s*$)/;
/** Chinese and Japanese are written without gaps, so their lines are joined without one. */
const NO_GAPS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff00-\uffef]/u;
const SENTENCE_END = /[.!?…:。！？：][\p{Pe}\p{Pf}"']*$/u;

/** Whether two lines of Chinese or Japanese meet here. */
export const meetsWithoutGap = (before: string, line: string): boolean => NO_GAPS.test(before.slice(-1)) && NO_GAPS.test(line.slice(0, 1));

/** Whether a line could belong to the same paragraph as the one before it: neither is blank, a list item or indented on purpose. */
const couldGoOn = (line: string, before: string): boolean =>
  before.trim() !== "" && line.trim() !== "" && !STARTS_ANEW.test(line) && !/^(?:\t| {4,})/.test(line) && !STANDS_ALONE.test(before);

/**
 * The width at which lines were cut: that of the longest one. When it is alone with its length, as
 * a line with a link is, it is the longest that is not. `least` keeps an address block from setting it.
 */
function widthOf(lengths: readonly number[], least: number): number {
  const sorted = [...lengths].sort((a, b) => b - a);
  return sorted.find((length, index) => (index === 0 || length >= least) && (sorted[index + 1] ?? 0) >= length * 0.85) ?? sorted[0] ?? 0;
}

/**
 * Which lines go on where the line before them stopped. A line was cut when its successor's first
 * word had no room on it any more. So the lines of an address, a poem or a list stay, and so does
 * the end of a paragraph that has no blank line behind it. `ends` holds the last words of each
 * line where they differ from its first ones, as in HTML.
 */
export function joinedLines(starts: readonly string[], ends: readonly string[] = starts): boolean[] {
  const pairs = starts.map((line, index) => index > 0 && couldGoOn(line, ends[index - 1]));
  const width = widthOf(
    pairs.flatMap((pair, index) => (pair ? [ends[index - 1].trimEnd().length] : [])),
    starts.some((line) => NO_GAPS.test(line)) ? 14 : 30,
  );
  return pairs.map((pair, index) => {
    if (!pair) return false;
    const before = ends[index - 1].trimEnd();
    const line = starts[index].trimStart();
    const next = meetsWithoutGap(before, line) ? 1 : 1 + (/^\S+/.exec(line)?.[0].length ?? 0);
    const needed = before.length + next;
    if (needed > width) return true;
    // Printed lines are not all of one length: a little room may be left.
    return needed >= width * (SENTENCE_END.test(before) && !/^\p{Ll}/u.test(line) ? 0.9 : 0.75);
  });
}

/** The line breaks that a program put into the middle of sentences. None when it could be meant that way. */
export function hardWraps(lines: readonly Line[]): Span[] {
  // A block of code is one long line here, and says nothing about the others.
  if (lines.length < 3 || lines.some(({ text }) => text.length > 120 && !text.startsWith("\ue000"))) return [];
  const texts = lines.map((line) => line.text);
  const breaks: Span[] = [];
  let language: string | undefined;
  let certain = 0;
  joinedLines(texts).forEach((joined, index) => {
    if (!joined) return;
    const before = texts[index - 1].trimEnd();
    breaks.push({ from: lines[index - 1].to, to: lines[index].from });
    if (before.length < 38 || !/[\p{Ll}\p{N},;–—-]$/u.test(before)) return;
    // A small letter goes on in mid-sentence, and nobody ends a line with "the" on purpose.
    if (/^\s*["'“‘(]?\p{Ll}/u.test(texts[index])) certain += 1;
    else if (isStopWord(/\S+$/.exec(before)?.[0] ?? "", (language ??= guessLanguage(texts.join(" ")) ?? "en"))) certain += 1;
  });
  return certain > 1 && certain >= breaks.length * 0.4 ? breaks : [];
}

/** Where a text was cut in mid-sentence, by the place of the line break. */
export const wrapPlaces = (text: string): ReadonlySet<number> => (text.includes("\n") ? new Set(hardWraps(linesOf(text)).map(({ from }) => from)) : new Set());
