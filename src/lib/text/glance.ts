import { convertCase } from "./case";
import { analyzeText, countWords, defaultCountOptions } from "./count";
import { defaultDiffOptions, diffTexts } from "./diff";
import { findAll } from "./extract";
import { readText } from "./findings";
import { defaultSlugOptions, slugify } from "./generate";
import { findHidden, hiddenName, removeInvisible, type CharacterName } from "./hidden";
import { guessLanguage } from "./language";
import { sentenceSpans } from "./sentences";
import { countGraphemes, splitGraphemes } from "./segment";
import { tidy } from "./tidy";
import { reverseText } from "./transform";

/** One fact per tool about one text: what each of them would answer if it were asked. */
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
  /** Lines that would be different with everything fixed. */
  linesToChange: number;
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

export function glance(text: string, language?: string): Glance {
  const own = guessLanguage(text) ?? "en";
  const stats = analyzeText(text, { ...defaultCountOptions, excludeStopWords: true, minWordLength: 3 }, own);
  const findings = readText(text, 1);
  const fixed = tidy(text, [], language).output;
  const compared = fixed === text ? null : diffTexts(text, fixed, { ...defaultDiffOptions, mode: "line" });
  const filled = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const hidden = findHidden(text);
  const line = opening(text);
  const kind = (["emails", "urls", "numbers"] as const).find((one) => findAll(text, one).length > 0);
  const found = kind ? findAll(text, kind) : [];
  const top = stats.keywords[0];
  return {
    words: stats.words,
    characters: countGraphemes(text),
    readingSeconds: stats.readingSeconds,
    troubles: findings.filter((finding) => finding.kind !== "addresses").length,
    lines: filled.length,
    repeatedLines: filled.length - new Set(filled.map((one) => one.replace(/\s+/g, " "))).size,
    top: top && top.count > 1 ? { term: top.term, count: top.count } : null,
    linesToChange: compared ? Math.max(compared.stats.added, compared.stats.removed) : 0,
    found: kind ? { kind, first: found[0], total: found.length } : null,
    hidden: hidden.length ? { name: hiddenName(hidden[0].code), total: hidden.length } : null,
    longestSentence: sentenceSpans(text).reduce((most, span) => Math.max(most, countWords(text.slice(span.from, span.to))), 0),
    title: convertCase(line, "title", language),
    reversed: reverseText(line, "characters"),
    slug: slugify(line, defaultSlugOptions, own),
  };
}
