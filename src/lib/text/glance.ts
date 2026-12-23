import { convertCase } from "./case";
import { analyzeText, countWords, defaultCountOptions } from "./count";
import { defaultDiffOptions, diffTexts } from "./diff";
import { defaultExtractOptions, extract } from "./extract";
import { readText } from "./findings";
import { defaultSlugOptions, slugify } from "./generate";
import { findHidden, hiddenName, removeInvisible, type CharacterName } from "./hidden";
import { guessLanguage } from "./language";
import { findCopies } from "./lines";
import { defaultReplaceOptions, findAndReplace, type ReplaceOptions } from "./replace";
import { sentenceSpans } from "./sentences";
import { countGraphemes, splitGraphemes, splitLines } from "./segment";
import { tidy } from "./tidy";
import { reverseText } from "./transform";

/** How "Find and replace" opens for a word of the text. */
export const searchFor = (word: string): ReplaceOptions => ({ ...defaultReplaceOptions, find: word, wholeWord: true });

/** One fact per tool about one text: what each of them says when it is opened with it. */
export interface Glance {
  words: number;
  characters: number;
  readingSeconds: number;
  /** Kinds of mistakes, not single ones. */
  troubles: number;
  lines: number;
  repeatedLines: number;
  /** The word used most, common ones aside. */
  top: { term: string; count: number } | null;
  /** Lines that would be different with everything fixed, and that text. */
  linesToChange: number;
  tidied: string | null;
  /** Addresses, else links, else numbers. */
  found: { kind: "emails" | "urls" | "numbers"; first: string; total: number } | null;
  hidden: { name: CharacterName; total: number } | null;
  longestSentence: number;
  /** The first line that says something, in three of its possible shapes. */
  title: string;
  reversed: string;
  slug: string;
}

function opening(text: string): string {
  const line =
    text
      .split("\n")
      .map((one) => removeInvisible(one).text.replace(/\s+/g, " ").trim())
      .find((one) => /[\p{L}\p{N}]/u.test(one)) ?? "";
  const letters = splitGraphemes(line);
  if (letters.length <= 40) return line;
  const cut = letters.slice(0, 40).join("");
  const gap = cut.lastIndexOf(" ");
  return (gap > 16 ? cut.slice(0, gap) : cut).replace(/[\s,;:.–—-]+$/u, "");
}

/** The word used most, as often as a search for it finds it. */
function topWord(text: string, terms: readonly string[]): Glance["top"] {
  for (const term of terms) {
    const { count } = findAndReplace(text, searchFor(term));
    if (count > 1) return { term, count };
  }
  return null;
}

export function glance(text: string, language?: string): Glance {
  const own = guessLanguage(text);
  const stats = analyzeText(text, { ...defaultCountOptions, excludeStopWords: true, minWordLength: 3 }, own ?? "en");
  const findings = readText(text, 1);
  const fixed = tidy(text, [], language).output;
  const compared = fixed === text ? null : diffTexts(text, fixed, { ...defaultDiffOptions, mode: "line" });
  const hidden = findHidden(text, undefined, Infinity);
  const line = opening(text);
  const kinds = ["emails", "urls", "numbers"] as const;
  const found = kinds.map((kind) => ({ kind, items: extract(text, { ...defaultExtractOptions, kind }, language).items })).find(({ items }) => items.length > 0);
  const terms = stats.keywords.filter((row) => row.count > 1).slice(0, 5).map((row) => row.term);
  return {
    words: stats.words,
    characters: countGraphemes(text),
    readingSeconds: stats.readingSeconds,
    troubles: findings.filter((finding) => finding.kind !== "addresses").length,
    lines: stats.lines,
    repeatedLines: findCopies(splitLines(text)).size,
    top: topWord(text, terms),
    linesToChange: compared ? Math.max(compared.stats.added, compared.stats.removed) : 0,
    tidied: compared ? fixed : null,
    found: found ? { kind: found.kind, first: found.items[0], total: found.items.length } : null,
    hidden: hidden.length ? { name: hiddenName(hidden[0].code), total: hidden.length } : null,
    longestSentence: sentenceSpans(text).reduce((most, span) => Math.max(most, countWords(text.slice(span.from, span.to))), 0),
    title: convertCase(line, "title", own ?? language),
    reversed: reverseText(line, "characters"),
    slug: slugify(line, defaultSlugOptions, own ?? language),
  };
}
