import { ADDRESS, LINK, trimUrl } from "./extract";

/**
 * What a word is, in one place. The counter, the readability tool, the comparison and "shorten to
 * so many words" all ask here, so that they never give two answers about the same text.
 *
 * A word is a run of letters and digits that may hold apostrophes, hyphens and dots (don't,
 * well-known, e.g), and so is a number with everything that belongs to it (1,000, 12:30,
 * 15/01/2026, 10–20). A link or an email address is one word. Marks that nobody sees do not end
 * one. Chinese and Japanese have no gaps: each of their characters counts, as in word processors.
 * Thai, Lao, Khmer and Burmese have none either: the browser has a dictionary to find their words.
 */
export type WordKind = "word" | "sign" | "address";

const SIGNS = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\u30fc\\uff70";
const LISTED = "\\p{Script=Thai}\\p{Script=Lao}\\p{Script=Khmer}\\p{Script=Myanmar}";
// \p{M}: the vowel signs of Hindi and the marks of decomposed accents are part of the word.
const LETTERS = `(?:(?![${SIGNS}${LISTED}])[\\p{L}\\p{N}\\p{M}])+`;
const JOINTS = [
  // Soft hyphens, joiners and other marks without a width.
  "[\\u00ad\\u061c\\u200b-\\u200f\\u2060\\ufeff]+",
  "['’‘´`._·\\u05f3\\u05f4‐‑-]",
  "(?<=\\p{L})&(?=\\p{L})",
  "(?<=\\p{Nd})[,:/\\u066b\\u066c–](?=\\p{Nd})",
  // The gaps in 1 234 567, when they are the kind that does not break.
  "(?<=\\p{Nd})[\\u00a0\\u2007\\u2009\\u202f](?=\\p{Nd}{3}(?!\\p{Nd}))",
].join("|");
const PLAIN = `([${SIGNS}])|([${LISTED}][${LISTED}\\p{M}\\u200b-\\u200d]*)|${LETTERS}(?:(?:${JOINTS})${LETTERS})*`;
/** A domain with a path is a link even when nobody typed the https: github.com/pie. */
const PATH = "(?<![\\p{L}\\p{N}_.@/-])(?:[\\p{L}\\p{N}-]+\\.)+\\p{L}{2,}/[^\\s<>\"'`{}|\\\\^]*";

/** The groups of both: a link or an address, a Chinese or Japanese character, a run for the dictionary. */
const plainText = new RegExp(`((?!))|${PLAIN}`, "gu");
const withLinks = new RegExp(`(${LINK}|${PATH}|${ADDRESS})|${PLAIN}`, "gu");

type Segmenter = { segment(input: string): Iterable<{ segment: string; index: number; isWordLike?: boolean }> };
let dictionary: Segmenter | null | undefined;

/** The words of a run without gaps. A browser without a dictionary takes the run for one word. */
function lookUp(run: string): [from: number, to: number][] {
  dictionary ??= typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("th", { granularity: "word" }) : null;
  if (!dictionary) return [[0, run.length]];
  const found: [number, number][] = [];
  for (const { segment, index, isWordLike } of dictionary.segment(run)) if (isWordLike) found.push([index, index + segment.length]);
  return found;
}

/** Calls `visit` with every word, in order. A visit that returns false ends the walk. */
export function eachWord(text: string, visit: (from: number, to: number, kind: WordKind) => unknown): void {
  const pattern = /[@/]|www\./i.test(text) ? withLinks : plainText;
  let at = 0;
  for (;;) {
    pattern.lastIndex = at;
    const match = pattern.exec(text);
    if (!match) return;
    const [whole, address, sign, listed] = match;
    const from = match.index;
    at = from + whole.length;
    if (address !== undefined) {
      // The full stop behind a link is not part of it.
      at = from + trimUrl(whole).length;
      if (visit(from, at, "address") === false) return;
    } else if (listed !== undefined) {
      for (const [start, end] of lookUp(whole)) if (visit(from + start, from + end, "word") === false) return;
    } else if (visit(from, at, sign === undefined ? "word" : "sign") === false) return;
  }
}

export function countWords(text: string): number {
  let count = 0;
  eachWord(text, () => {
    count += 1;
  });
  return count;
}

export function getWords(text: string): string[] {
  const words: string[] = [];
  eachWord(text, (from, to) => words.push(text.slice(from, to)));
  return words;
}

/** A word as it is compared with others: without the marks that nobody sees. */
export const bareWord = (word: string): string => word.replace(/[\u00ad\u061c\u200b\u200e\u200f\u2060\ufeff]/g, "");
