import { guessLanguage } from "./language";
import { countGraphemes } from "./segment";
import { eachSentence, type Span } from "./sentences";
import { bareWord, countWords, eachWord } from "./words";

export interface Sentence extends Span {
  /** Words; in Chinese and Japanese, characters. */
  words: number;
}

/** A published formula that turns sentence length and syllables into a score from 0 (hard) to 100 (easy). */
export interface ReadingEase {
  language: string;
  score: number;
}

export interface ReadabilityResult {
  sentences: Sentence[];
  /** True when there were more sentences than are listed. */
  cut: boolean;
  total: number;
  words: number;
  average: number;
  /** Half of the sentences are shorter than this. */
  median: number;
  longest: number;
  /** Words of more than six letters, 0 to 100. */
  longWords: number;
  /** Läsbarhetsindex: words per sentence plus the share of long words. Null for scripts without word gaps. */
  lix: number | null;
  ease: ReadingEase | null;
}

export const sentenceLimit = 5000;

/** Points taken from `base` per word in a sentence and per syllable in a word. */
const FORMULAS: Record<string, { base: number; perWord: number; perSyllable: number }> = {
  // Flesch 1948
  en: { base: 206.835, perWord: 1.015, perSyllable: 84.6 },
  // Amstad 1978
  de: { base: 180, perWord: 1, perSyllable: 58.5 },
  // Fernández Huerta 1959
  es: { base: 206.84, perWord: 1.02, perSyllable: 60 },
  // Kandel and Moles 1958
  fr: { base: 207, perWord: 1.015, perSyllable: 73.6 },
  // Franchina and Vacca 1972
  it: { base: 217, perWord: 1.3, perSyllable: 60 },
  // Douma 1960
  nl: { base: 206.84, perWord: 0.93, perSyllable: 77 },
  // Martins and others 1996
  pt: { base: 248.835, perWord: 1.015, perSyllable: 84.6 },
  // Oborneva 2006
  ru: { base: 206.835, perWord: 1.3, perSyllable: 60.1 },
};
export const easeLanguages: readonly string[] = Object.keys(FORMULAS);

const VOWELS = /[aeiouyáàâäãåæéèêëíìîïóòôöõøœúùûüýÿ]+/g;

/** Syllables of a word, counted by its groups of vowels. Good to a few per cent over a whole text. */
export function countSyllables(word: string, language = "en"): number {
  let w = word.toLowerCase();
  if (language === "ru") return Math.max(1, w.match(/[аеёиоуыэюя]/g)?.length ?? 0);
  if (language === "en") {
    if (w.length <= 3) return 1;
    // Silent endings: time, asked, sizes. But table and wanted keep theirs.
    w = w.replace(/(?:[^laeiouy]es|[^tdaeiouy]ed|[^laeiouy]e)$/, (end) => end[0]).replace(/^y/, "");
    const pairs = w.match(/i[ao]|eo(?!u)|ua(?!r)|[^q]ue[nt]/g)?.length ?? 0;
    const fused = w.match(/[tcgsx]i[ao]/g)?.length ?? 0;
    return Math.max(1, (w.match(/[aeiouy]+/g)?.length ?? 0) + pairs - fused);
  }
  if (language === "de" || language === "nl") return Math.max(1, w.match(language === "nl" ? /ij|[aeiouyäëïöüéè]+/g : VOWELS)?.length ?? 0);
  if (language === "fr") {
    if (w.length > 3) w = w.replace(/(?:e|es|ent)$/, "");
    return Math.max(1, w.match(VOWELS)?.length ?? 0);
  }
  // Spanish, Italian, Portuguese: i and u glide into a neighbouring vowel, two strong vowels are two syllables.
  const groups = w.match(/[aeiouáàâãéèêíìóòôõúùü]+/g) ?? [];
  let count = 0;
  for (const group of groups) count += Math.max(1, group.match(/[aeoáàâãéèêíìóòôõú]/g)?.length ?? 0);
  return Math.max(1, count);
}

/** Sentence lengths and how hard a text is to read, measured, not judged. */
export function readability(text: string): ReadabilityResult {
  const sentences: Sentence[] = [];
  const lengths: number[] = [];
  let words = 0;
  eachSentence(text, (from, to) => {
    const count = countWords(text.slice(from, to));
    if (count === 0) return;
    words += count;
    lengths.push(count);
    if (sentences.length < sentenceLimit) sentences.push({ from, to, words: count });
  });
  const total = lengths.length;
  const empty: ReadabilityResult = { sentences, cut: false, total, words, average: 0, median: 0, longest: 0, longWords: 0, lix: null, ease: null };
  if (total === 0) return empty;

  const sorted = lengths.slice().sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  // A link is one word to count, but nobody spells it out while reading.
  const list: string[] = [];
  let signs = 0;
  eachWord(text, (from, to, kind) => {
    if (kind === "sign") signs += 1;
    if (kind !== "address") list.push(bareWord(text.slice(from, to)));
  });
  const gapless = signs > list.length * 0.3;
  const long = gapless ? 0 : list.filter((word) => word.length > 6 && countGraphemes(word) > 6).length;
  const average = words / total;
  const longWords = list.length ? (long / list.length) * 100 : 0;

  let ease: ReadingEase | null = null;
  const language = guessLanguage(text);
  const formula = language ? FORMULAS[language] : undefined;
  if (language && formula && list.length >= 20) {
    let syllables = 0;
    for (const word of list) syllables += countSyllables(word, language);
    const score = formula.base - formula.perWord * average - formula.perSyllable * (syllables / list.length);
    ease = { language, score: Math.max(0, Math.min(100, score)) };
  }
  return {
    sentences,
    cut: total > sentences.length,
    total,
    words,
    average,
    median,
    longest: sorted[sorted.length - 1],
    longWords,
    lix: gapless ? null : average + longWords,
    ease,
  };
}

/** Lengths in groups, for a skyline of a text with thousands of sentences: each entry covers a few neighbours. */
export function skyline(sentences: readonly Sentence[], columns: number): { first: number; last: number; words: number }[] {
  const per = Math.max(1, Math.ceil(sentences.length / Math.max(1, columns)));
  const out: { first: number; last: number; words: number }[] = [];
  for (let i = 0; i < sentences.length; i += per) {
    const group = sentences.slice(i, i + per);
    out.push({ first: i, last: i + group.length - 1, words: Math.max(...group.map((sentence) => sentence.words)) });
  }
  return out;
}
