import { maskCode } from "./code";
import { removeInvisible } from "./hidden";
import { decodeEntities, findMarkup, findTags, stripHtml } from "./html";
import { guessLanguage } from "./language";
import { linesOf } from "./lines";
import { locate } from "./marks";
import { curlQuotes, normalizeQuotes } from "./quotes";
import type { Span } from "./sentences";
import { isStopWord } from "./stopwords";
import { joinedLines, meetsWithoutGap, writesClose } from "./wraps";

export { decodeEntities, findMarkup, findTags, normalizeQuotes, removeInvisible, stripHtml };

/**
 * What the cleaner can do. The code in a text (```blocks``` and `pieces`) keeps its gaps, quotes,
 * tags and line breaks: they mean something there.
 */
export interface CleanOptions {
  stripHtml: boolean;
  removeInvisible: boolean;
  /** straight: " and '. curly: the quotation marks of the language the text is in. */
  quotes: "keep" | "straight" | "curly";
  normalizeDashes: boolean;
  removeAccents: boolean;
  stripEmoji: boolean;
  /** keep: leave line breaks alone. unwrap: rejoin hard-wrapped paragraphs. remove: put everything on one line. */
  lineBreaks: "keep" | "unwrap" | "remove";
  /** The same word twice in a row: the the. */
  doubledWords: boolean;
  /** Gaps before a comma or a full stop. */
  punctuationSpaces: boolean;
  /** Two and more spaces between words. Tabs, indentation and columns stay. */
  collapseSpaces: boolean;
  /** Spaces and tabs at the end of a line. */
  trimLines: boolean;
  /** Spaces and tabs at the start of a line. They can mean something: a list in a list, code, a poem. */
  trimIndents: boolean;
  collapseBlankLines: boolean;
}

export const defaultCleanOptions: CleanOptions = {
  stripHtml: false,
  removeInvisible: true,
  quotes: "keep",
  normalizeDashes: false,
  removeAccents: false,
  stripEmoji: false,
  lineBreaks: "keep",
  doubledWords: false,
  punctuationSpaces: false,
  collapseSpaces: true,
  trimLines: true,
  trimIndents: false,
  collapseBlankLines: false,
};

export interface CleanResult {
  output: string;
  /** What each step changed, in the order the steps ran. */
  steps: { id: keyof CleanOptions; count: number }[];
}

export const DASHES = /[‐‑‒–—―−]|…/g;

export function normalizeDashes(text: string): { text: string; count: number } {
  let count = 0;
  const out = text.replace(DASHES, (ch) => {
    count += 1;
    return ch === "…" ? "..." : "-";
  });
  return { text: out, count };
}

const SPECIAL_LETTERS: Record<string, string> = {
  ß: "ss", ẞ: "SS", æ: "ae", Æ: "AE", œ: "oe", Œ: "OE", ø: "o", Ø: "O", đ: "d", Đ: "D", ł: "l", Ł: "L",
  þ: "th", Þ: "Th", ð: "d", Ð: "D", ı: "i", ħ: "h", Ħ: "H",
};

/** A Latin letter with everything that hangs on it. In Cyrillic and Greek the mark makes another letter (й, ё, ї, ή). */
const ACCENTED = /[A-Za-z]\p{M}+|(?![\x00-\x7f])\p{Script=Latin}\p{M}*/gu;
const plainLetter = (letter: string): string => {
  const split = letter.normalize("NFD");
  const bare = split.length > 1 ? split.replace(/(?<=\p{Script=Latin})[\u0300-\u036f]+/u, "").normalize("NFC") : letter;
  return SPECIAL_LETTERS[bare] ?? bare;
};

/** Where the letters are that `removeAccents` changes. */
export const findAccents = (text: string): Span[] =>
  locate(text, ACCENTED).filter(({ from, to }) => {
    const letter = text.slice(from, to);
    return plainLetter(letter) !== letter;
  });

/** résumé → resume. Only Latin-style accents are removed, so other scripts are left intact. */
export const removeAccents = (text: string): string => text.replace(ACCENTED, plainLetter);

export const EMOJI = new RegExp(
  [
    // Flags.
    "[\\u{1f1e6}-\\u{1f1ff}]{2}",
    // Keycaps such as 1️⃣.
    "[#*0-9]\\ufe0f?\\u20e3",
    // Pictographs, with skin tones, variation selectors, joined sequences and tag sequences.
    // In the symbols block only real emoji go: rating stars, check marks, arrows and music notes are text.
    "(?:\\p{Emoji_Presentation}|\\p{Extended_Pictographic}\\ufe0f|(?=[\\u2600-\\u27bf])\\p{Emoji}|[\\u{1f000}-\\u{1faff}])" +
      "(?:[\\ufe0e\\ufe0f]|[\\u{1f3fb}-\\u{1f3ff}]|[\\u{e0020}-\\u{e007f}]|\\u200d(?:\\p{Extended_Pictographic}|[\\u2600-\\u27bf]))*",
  ].join("|"),
  "gu",
);

export function stripEmoji(text: string): { text: string; count: number } {
  let count = 0;
  const out = text.replace(EMOJI, () => {
    count += 1;
    return "";
  });
  return { text: out, count };
}

/** Doubled on purpose: "all that that implies", "nous nous voyons", "die, die die Wahl haben". */
const DOUBLED_ON_PURPOSE: Record<string, string> = {
  en: "had that is do so no very really bye ha ho now there her knock out in on long far many much",
  de: "die der das sie was so sehr ja nein weit immer",
  fr: "nous vous si très oui non se",
  es: "no sí muy se que",
  it: "piano via no sì molto quasi quatto",
  pt: "que não sim muito já",
  nl: "die dat is heel ja nee",
  pl: "nie tak bardzo się",
  ru: "да нет очень что это еле чуть",
  uk: "так ні дуже що це ледь",
};
/** Languages that double words as part of their grammar: yavaş yavaş, धीरे धीरे, xanh xanh. Some of them nobody recognises here, so there only English slips count. */
const DOUBLING = new Set(["tr", "hi", "vi", "id", "bn", "ur", "ko", "th"]);
const DOUBLED = /(?<![\p{L}\p{N}\p{M}'’_-])(\p{L}[\p{L}\p{M}'’]*)([ \t]+)\1(?!\.?[\p{L}\p{N}\p{M}'’_-])/giu;

/** Words typed twice in a row. The place covers the gap and the second word: what goes. */
export function findDoubledWords(text: string, language: string | null = guessLanguage(text), limit = Infinity): Span[] {
  if (language && DOUBLING.has(language)) return [];
  const own = language ?? "en";
  const fine = new Set((DOUBLED_ON_PURPOSE[own] ?? "").split(" "));
  const seen = maskCode(text);
  const places: Span[] = [];
  DOUBLED.lastIndex = 0;
  for (let match = DOUBLED.exec(seen); match && places.length < limit; match = DOUBLED.exec(seen)) {
    const [whole, word] = match;
    if (fine.has(word.toLowerCase()) || (!language && !isStopWord(word))) continue;
    // Bora Bora, Baden Baden: a name may hold a word twice. "The The" is still a slip.
    if (/^\p{Lu}/u.test(word) && /^\p{Lu}/u.test(whole.slice(-word.length)) && !isStopWord(word, own)) continue;
    places.push({ from: match.index + word.length, to: match.index + whole.length });
    // "the the the": look again from the second word.
    DOUBLED.lastIndex = match.index + whole.length - word.length;
  }
  return places;
}

/**
 * Gaps before a comma or a full stop, and before ; : ! and ? where that is a mistake. In French
 * it is not, so they stay in a text whose language nobody can tell.
 */
export function findPunctuationSpaces(text: string, language: string | null = guessLanguage(text), limit = Infinity): Span[] {
  // Not before a colon after a number: 5 : 3 is a ratio.
  const pattern =
    language === null || language === "fr"
      ? /(?<=[^\s])[ \t]+(?=[,.](?:\s|$))/gm
      : /(?<=[^\s])[ \t]+(?=[,.;!?](?:\s|$))|(?<=[^\s\d])[ \t]+(?=:(?:\s|$))/gm;
  return locate(maskCode(text), pattern, limit);
}

/**
 * Two and more spaces between words. Where they line up with those of a neighbouring line they
 * make a column, and stay.
 */
export function findDoubleSpaces(text: string, limit = Infinity): Span[] {
  if (!text.includes("  ")) return [];
  type Gap = Span & { end: number; wordEnd: number };
  const lines = linesOf(maskCode(text)).map((line) => {
    const gaps: Gap[] = [];
    if (line.text.includes("  "))
      for (const { index, 0: gap } of line.text.matchAll(/(?<=[^ \t]) {2,}(?=[^ \t])/g)) {
        const end = index + gap.length;
        const word = /\s/.exec(line.text.slice(end, end + 400))?.index;
        gaps.push({ from: line.from + index, to: line.from + end, end, wordEnd: word === undefined ? line.text.length : end + word });
      }
    return { gaps, blank: !line.text.trim() };
  });
  const aligned = (gap: Gap, index: number): boolean => {
    // Two lines up and two down: there may be a ruler under the head of a table.
    for (const step of [-1, 1])
      for (let near = index + step, looked = 0; looked < 2 && lines[near] && !lines[near].blank; near += step, looked += 1)
        if (lines[near].gaps.some((other) => (other.end === gap.end || other.wordEnd === gap.wordEnd) && Math.max(other.to - other.from, gap.to - gap.from) > 2)) return true;
    return false;
  };
  const places: Span[] = [];
  for (const [index, { gaps }] of lines.entries())
    for (const gap of gaps) {
      if (places.length >= limit) return places;
      if (!aligned(gap, index)) places.push({ from: gap.from, to: gap.to });
    }
  return places;
}

/** Spaces and tabs behind the last word of a line, and on lines that hold nothing else. */
export const findLineEnds = (text: string, limit = Infinity): Span[] => locate(maskCode(text), /(?<![ \t])[ \t]+$/gm, limit);
/** Spaces and tabs in front of the first word of a line. */
export const findIndents = (text: string, limit = Infinity): Span[] => locate(maskCode(text), /^[ \t]+(?=[^ \t\n])/gm, limit);
/** Two and more blank lines in a row: all that goes when one of them stays. Lines that hold nothing but spaces are blank too. */
export const findBlankGaps = (text: string, limit = Infinity): Span[] =>
  locate(maskCode(text), /(?<=\n)[ \t]*\n(?:[ \t]*\n)+/g, limit).map(({ from, to }) => ({ from, to: to - 1 }));

/** Take the given stretches out of a text. */
export function cutOut(text: string, places: readonly Span[]): string {
  const parts: string[] = [];
  let at = 0;
  for (const { from, to } of places) {
    parts.push(text.slice(at, from));
    at = to;
  }
  parts.push(text.slice(at));
  return parts.join("");
}

/** "Vor- und Nachteile", "pre- and post-war": here the hyphen stands for a word that is left out. */
const LEFT_OUT = /^(?:und|oder|bzw|sowie|bis|en|of|och|og|eller|and|or|to)(?![\p{L}-])/u;
/** First halves that keep their hyphen: well-known, self-made, half-hour. */
const HALVES = /(?:^|[^\p{L}])(?:well|self|half|all|ex|high|low|long|short|full|part|cross|so|non|one|two|three|four|five|six|ten)-$/iu;

export interface Joint extends Span {
  /** What takes the place of the line break. */
  gap: "" | " ";
}

/** The line breaks inside paragraphs that were cut at a fixed width, and what goes in their place. */
export function findJoints(text: string): Joint[] {
  if (!text.includes("\n")) return [];
  const lines = linesOf(maskCode(text));
  const joined = joinedLines(lines.map((line) => line.text));
  const pairs = lines.flatMap((line, index) => (joined[index] ? [{ head: lines[index - 1], tail: line }] : []));
  const cut = pairs.filter(({ head, tail }) => /\p{L}-[ \t]*$/u.test(head.text) && /^[ \t]*\p{Ll}/u.test(tail.text)).length;
  // One hyphen at the end of a line belongs to its word. Many of them come from a program that splits words.
  const splitting = cut > 2 && cut >= pairs.length * 0.08;
  const close = pairs.length > 0 && writesClose(text);
  let words: Set<string> | undefined;
  let german: boolean | undefined;
  return pairs.map(({ head, tail }): Joint => {
    const before = head.text.trimEnd();
    const after = tail.text.trimStart();
    const from = head.from + before.length;
    const to = tail.to - after.length;
    if (meetsWithoutGap(before, after, close)) return { from, to, gap: "" };
    if (before.endsWith("\u00ad")) return { from: from - 1, to, gap: "" };
    if (!/\p{L}-$/u.test(before) || !/^\p{L}/u.test(after)) return { from, to, gap: " " };
    if (LEFT_OUT.test(after)) return { from, to, gap: " " };
    if (!/^\p{Ll}/u.test(after)) return { from, to, gap: "" };
    // A word that was split loses its hyphen again. It is one when the text has the whole word elsewhere.
    const first = /[\p{L}\p{M}'’-]+(?=-$)/u.exec(before)?.[0].toLowerCase() ?? "";
    const last = /^[\p{L}\p{M}'’-]+/u.exec(after)?.[0].toLowerCase() ?? "";
    words ??= new Set(text.toLowerCase().match(/[\p{L}\p{M}'’-]+/gu));
    german ??= guessLanguage(text) === "de";
    const split = words.has(first + last) || (!words.has(`${first}-${last}`) && (german || (splitting && !first.includes("-") && !HALVES.test(before))));
    return { from: split ? from - 1 : from, to, gap: "" };
  });
}

/**
 * Rejoin text that was wrapped at a fixed width (emails, PDFs, terminal output). Lines inside a
 * paragraph are joined with a space. Blank lines, list items, indented lines and lines that had
 * room for the next word (an address, a poem) still end where they did.
 */
export function unwrapLines(text: string): { text: string; count: number } {
  const joints = findJoints(text);
  const parts: string[] = [];
  let at = 0;
  for (const { from, to, gap } of joints) {
    parts.push(text.slice(at, from), gap);
    at = to;
  }
  parts.push(text.slice(at));
  return { text: parts.join(""), count: joints.length };
}

/** Everything on one line. */
function joinLines(text: string): { text: string; count: number } {
  let count = 0;
  const close = writesClose(text);
  const joined = text.replace(/(?<![ \t\n])[ \t]*\n[ \t\n]*|^[ \t]*\n[ \t\n]*/g, (gap: string, at: number) => {
    count += 1;
    const end = at + gap.length;
    return at === 0 || end === text.length || meetsWithoutGap(text.slice(at - 1, at), text.slice(end, end + 1), close) ? "" : " ";
  });
  return { text: joined, count };
}

/** Whether these options would leave every text as it is. */
export function cleansNothing(options: CleanOptions): boolean {
  return Object.values(options).every((value) => value === false || value === "keep");
}

/** `text` has plain line breaks: see `steps.ts` for texts from Windows. */
export function cleanText(text: string, options: CleanOptions, language?: string): CleanResult {
  const steps: CleanResult["steps"] = [];
  if (cleansNothing(options) || text.length === 0) return { output: text, steps };
  let out = text;
  const record = (id: keyof CleanOptions, count: number) => steps.push({ id, count });
  const take = (id: keyof CleanOptions, changed: { text: string; count: number }) => {
    out = changed.text;
    record(id, changed.count);
  };
  const cut = (id: keyof CleanOptions, places: readonly Span[]) => {
    out = cutOut(out, places);
    record(id, places.length);
  };

  if (options.stripHtml) {
    const { text: bare, tags } = stripHtml(out);
    take("stripHtml", { text: bare, count: tags });
  }
  if (options.removeInvisible) take("removeInvisible", removeInvisible(out));
  // The language of the text itself decides about quotes, doubled words and gaps; the page's is only a fallback for quotes.
  const own = options.quotes === "curly" || options.doubledWords || options.punctuationSpaces ? guessLanguage(out) : null;
  if (options.quotes === "straight") take("quotes", normalizeQuotes(out));
  else if (options.quotes === "curly") take("quotes", curlQuotes(out, own ?? language ?? "en"));
  if (options.normalizeDashes) take("normalizeDashes", normalizeDashes(out));
  if (options.removeAccents) take("removeAccents", { count: findAccents(out).length, text: removeAccents(out) });
  if (options.stripEmoji) take("stripEmoji", stripEmoji(out));
  if (options.lineBreaks === "unwrap") take("lineBreaks", unwrapLines(out));
  else if (options.lineBreaks === "remove") take("lineBreaks", joinLines(out));
  if (options.doubledWords) cut("doubledWords", findDoubledWords(out, own));
  if (options.punctuationSpaces) cut("punctuationSpaces", findPunctuationSpaces(out, own));
  if (options.collapseSpaces) {
    // One of the spaces stays.
    cut("collapseSpaces", findDoubleSpaces(out).map(({ from, to }) => ({ from: from + 1, to })));
  }
  if (options.trimLines) cut("trimLines", findLineEnds(out));
  if (options.trimIndents) cut("trimIndents", findIndents(out));
  if (options.collapseBlankLines) cut("collapseBlankLines", findBlankGaps(out));
  return { output: out, steps };
}
