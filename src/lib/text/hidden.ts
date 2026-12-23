/**
 * Characters that nobody sees: gaps without width, spaces that do not break, control codes,
 * direction marks, and letters borrowed from another alphabet because they look the same.
 */

import { locate } from "./marks";
import type { Span } from "./sentences";

export type HiddenKind = "zeroWidth" | "spaces" | "controls" | "direction" | "lookAlikes" | "styled";
export const hiddenKinds: readonly HiddenKind[] = ["zeroWidth", "spaces", "controls", "direction", "lookAlikes", "styled"];

export interface HiddenOptions extends Record<HiddenKind, boolean> {
  /** Leave what somebody put there with care: spaces that hold a number and its unit together, and direction marks in Arabic. */
  keepTypography: boolean;
}

export const defaultHiddenOptions: HiddenOptions = {
  zeroWidth: true,
  spaces: true,
  controls: true,
  direction: true,
  lookAlikes: true,
  styled: true,
  keepTypography: true,
};

export interface HiddenHit {
  at: number;
  /** Length in UTF-16 code units. */
  length: number;
  code: number;
  kind: HiddenKind;
  /** What takes its place; empty when it is simply removed. */
  to: string;
}

export interface HiddenRow {
  code: number;
  kind: HiddenKind;
  /** The name in the Unicode standard. */
  name: CharacterName;
  to: string;
  count: number;
  /** The first few lines it is on, counted from 1. */
  lines: number[];
}

export interface HiddenResult {
  output: string;
  /** How many characters were removed or replaced. */
  count: number;
  /** Everything found in the text, also what the options leave alone. Most frequent first. */
  rows: HiddenRow[];
  /** Texts written in tag characters, which no app shows. */
  messages: string[];
}

// Scripts in which a zero-width joiner or non-joiner between letters changes the spelling.
const JOINING =
  "\\p{Script=Arabic}\\p{Script=Devanagari}\\p{Script=Bengali}\\p{Script=Gujarati}\\p{Script=Gurmukhi}\\p{Script=Kannada}\\p{Script=Malayalam}\\p{Script=Tamil}\\p{Script=Telugu}\\p{Script=Sinhala}\\p{Script=Oriya}\\p{Script=Khmer}\\p{Script=Mongolian}";

const INVISIBLE = new RegExp(
  [
    // Control codes other than tab and line breaks.
    "[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f-\\u009f]",
    // Zero-width space, word joiner, byte order mark, soft hyphen, combining grapheme joiner, invisible operators.
    "[\\u200b\\u2060-\\u2065\\ufeff\\u00ad\\u034f\\ufff9-\\ufffb\\u{1d173}-\\u{1d17a}]",
    // The Mongolian vowel separator belongs between Mongolian letters only.
    "(?<!\\p{Script=Mongolian})\\u180e",
    // Letters without a shape: Hangul fillers and the empty Braille cell.
    "[\\u3164\\uffa0\\u2800]",
    "(?<!\\p{Script=Hangul})[\\u115f\\u1160](?!\\p{Script=Hangul})",
    // Direction marks, embeddings, isolates and their outdated relatives.
    "[\\u200e\\u200f\\u061c\\u202a-\\u202e\\u2066-\\u206f]",
    // The joiner, unless it holds an emoji together or joins letters that need it.
    `(?<![\\p{Extended_Pictographic}\\ufe0f\\u{1f3fb}-\\u{1f3ff}${JOINING}])\\u200d`,
    `\\u200d(?![\\p{Extended_Pictographic}${JOINING}])`,
    `(?<![${JOINING}])\\u200c`,
    `\\u200c(?![${JOINING}])`,
    // Variation selectors with nothing to vary.
    "(?<![\\p{Emoji}\\p{Extended_Pictographic}\\p{S}])[\\ufe0e\\ufe0f]",
    "(?<![\\p{S}\\p{Script=Han}\\p{Script=Phags_Pa}\\p{Script=Mongolian}\\p{Script=Myanmar}])[\\ufe00-\\ufe0d]",
    "(?<!\\p{Script=Han})[\\u{e0100}-\\u{e01ef}]",
    // Tag characters, except in the flags of England, Scotland and Wales.
    "(?<!\\u{1f3f4}[\\u{e0020}-\\u{e007f}]{0,8})[\\u{e0000}-\\u{e007f}]",
    // Spaces other than the plain one, and the two line breaks of their own kind.
    "[\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]",
    // Letters drawn as symbols: bold, script and double-struck, in circles, full width.
    "[\\u{1d400}-\\u{1d7ff}\\u24b6-\\u24e9\\u{1f130}-\\u{1f149}\\uff10-\\uff19\\uff21-\\uff3a\\uff41-\\uff5a]",
  ].join("|"),
  "gu",
);

function kindOf(code: number): HiddenKind {
  if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) return "controls";
  if (code === 0xa0 || code === 0x1680 || (code >= 0x2000 && code <= 0x200a) || code === 0x2028 || code === 0x2029 || code === 0x202f || code === 0x205f || code === 0x3000) return "spaces";
  if (code === 0x200e || code === 0x200f || code === 0x61c || (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x206f)) return "direction";
  if ((code >= 0x1d400 && code <= 0x1d7ff) || (code >= 0x24b6 && code <= 0x24e9) || (code >= 0x1f130 && code <= 0x1f149) || (code >= 0xff10 && code <= 0xff5a)) return "styled";
  return "zeroWidth";
}

function replacementFor(char: string, code: number, kind: HiddenKind): string {
  if (kind === "styled") return char.normalize("NFKC");
  // Vertical tab, form feed, next line and the two separators stand for a new line.
  if (code === 0x0b || code === 0x0c || code === 0x85 || code === 0x2028 || code === 0x2029) return "\n";
  return kind === "spaces" ? " " : "";
}

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}、。，．「」『』（）！？：；・]/u;

/** Scripts that some marks belong to: there they are no leftovers. */
const RIGHT_TO_LEFT = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}]/u;
const WITHOUT_GAPS = /[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

/**
 * Tells for one text whether a character is where the rules of the language want it: "10 kg" and
 * "Dr. Li" that must not be torn apart, the gap in « oui », the marks that keep a phone number in
 * an Arabic text the right way round, the places where a Khmer line may break.
 */
function inPlace(text: string): (at: number, code: number, kind: HiddenKind) => boolean {
  let rightToLeft: boolean | undefined;
  return (at, code, kind) => {
    const before = text[at - 1] ?? "";
    const after = text[at + (code > 0xffff ? 2 : 1)] ?? "";
    if (code === 0xa0 || code === 0x202f || code === 0x2009) {
      if (/\p{N}/u.test(before) && /[\p{L}\p{N}%‰°€$£¥]/u.test(after)) return true;
      if (code === 0x2009) return false;
      if (/[;:!?»›%]/.test(after) || /[«‹§№$€£¥]/.test(before)) return true;
      return before === "." && /(?:^|[^\p{L}\p{M}])(?:\p{Lu}\p{Ll}?|\p{Ll})\.$/u.test(text.slice(Math.max(0, at - 4), at));
    }
    // An override shows a text in another order than it has: that one is never needed.
    if (kind === "direction") return code !== 0x202d && code !== 0x202e && (rightToLeft ??= RIGHT_TO_LEFT.test(text));
    if (code === 0x200b) return WITHOUT_GAPS.test(before) && WITHOUT_GAPS.test(after);
    if (code === 0x3000 || (kind === "styled" && code >= 0xff10 && code <= 0xff5a)) return CJK.test(before) || CJK.test(after) || (code !== 0x3000 && /[\uff10-\uff5a]/.test(before + after));
    return false;
  };
}

/** Letters of other alphabets with a Latin twin. Each entry: the letter, its twin, what the letter is called. */
const TWINS: readonly (readonly [string, string, string])[] = [
  ["а", "a", "a"], ["е", "e", "ie"], ["о", "o", "o"], ["р", "p", "er"], ["с", "c", "es"], ["у", "y", "u"],
  ["х", "x", "ha"], ["і", "i", "Byelorussian-Ukrainian i"], ["ј", "j", "je"], ["ѕ", "s", "dze"], ["һ", "h", "shha"], ["ԁ", "d", "Komi de"],
  ["ԛ", "q", "qa"], ["ԝ", "w", "we"], ["ӏ", "l", "palochka"], ["ѵ", "v", "izhitsa"], ["ё", "ë", "io"], ["ї", "ï", "yi"],
  ["А", "A", "a"], ["В", "B", "ve"], ["Е", "E", "ie"], ["Ѕ", "S", "dze"], ["І", "I", "Byelorussian-Ukrainian i"], ["Ј", "J", "je"],
  ["К", "K", "ka"], ["М", "M", "em"], ["Н", "H", "en"], ["О", "O", "o"], ["Р", "P", "er"], ["С", "C", "es"],
  ["Т", "T", "te"], ["У", "Y", "u"], ["Х", "X", "ha"], ["Ԛ", "Q", "qa"], ["Ԝ", "W", "we"], ["Ӏ", "I", "palochka"],
  ["Ё", "Ë", "io"], ["Ї", "Ï", "yi"], ["ο", "o", "omicron"], ["ν", "v", "nu"], ["Α", "A", "alpha"], ["Β", "B", "beta"],
  ["Ε", "E", "epsilon"], ["Ζ", "Z", "zeta"], ["Η", "H", "eta"], ["Ι", "I", "iota"], ["Κ", "K", "kappa"], ["Μ", "M", "mu"],
  ["Ν", "N", "nu"], ["Ο", "O", "omicron"], ["Ρ", "P", "rho"], ["Τ", "T", "tau"], ["Υ", "Y", "upsilon"], ["Χ", "X", "chi"],
  ["օ", "o", "oh"], ["ս", "u", "seh"], ["հ", "h", "ho"],
];
const toLatin = new Map(TWINS.map(([letter, twin]) => [letter, twin]));
const letterNames = new Map(TWINS.map(([letter, , called]) => [letter, called]));
const isCyrillic = (letter: string) => letter >= "\u0400" && letter <= "\u052f";
/** The other way round, for a Latin letter that slipped into a Russian or Ukrainian word. */
const toCyrillic = new Map(TWINS.filter(([letter]) => isCyrillic(letter)).map(([letter, twin]) => [twin, letter]));

const WORD = /[\p{L}\p{M}]+/gu;
const FOREIGN = /[\u0370-\u058f]/;
const LATIN = /\p{Script=Latin}/u;

/**
 * Finds letters that only pretend to belong to their word. A letter from another alphabet is false
 * when the rest of its word could not be written in that alphabet. A word in which every letter
 * exists in both is judged by its surroundings: whether the text really uses the other alphabet.
 */
function eachLookAlike(text: string, visit: (at: number, letter: string, to: string) => void): void {
  if (!FOREIGN.test(text)) return;
  let genuine = false;
  let latinText = false;
  const doubtful: { at: number; word: string; mixed: boolean }[] = [];
  const found: [number, string, string][] = [];
  const swap = (at: number, word: string, twins: ReadonlyMap<string, string>) => {
    let place = at;
    for (const letter of word) {
      const to = twins.get(letter);
      if (to) found.push([place, letter, to]);
      place += letter.length;
    }
  };
  for (const match of text.matchAll(WORD)) {
    const word = match[0];
    if (!FOREIGN.test(word)) {
      latinText ||= LATIN.test(word);
      continue;
    }
    const letters = [...word].filter((letter) => /\p{L}/u.test(letter));
    const latin = letters.filter((letter) => LATIN.test(letter));
    const other = letters.filter((letter) => !LATIN.test(letter));
    const ownOther = other.some((letter) => !toLatin.has(letter));
    const ownLatin = latin.some((letter) => !toCyrillic.has(letter));
    if (ownOther) genuine = true;
    if (ownLatin) latinText = true;
    if (ownOther && ownLatin) continue; // two alphabets on purpose, as in "TikTok-канал"
    if (ownLatin) swap(match.index, word, toLatin);
    else if (ownOther && latin.length && other.every(isCyrillic)) swap(match.index, word, toCyrillic);
    else if (!ownOther) doubtful.push({ at: match.index, word, mixed: latin.length > 0 && other.every(isCyrillic) });
  }
  for (const { at, word, mixed } of doubtful) {
    if (genuine && mixed) swap(at, word, toCyrillic);
    else if (!genuine && latinText) swap(at, word, toLatin);
  }
  found.sort((a, b) => a[0] - b[0]);
  for (const [at, letter, to] of found) visit(at, letter, to);
}

/** What the Unicode standard calls a character. A letter in the name stands apart, so that the rest can be said in every language. */
export interface CharacterName {
  /** "Zero width space", or with a gap for the letter: "Cyrillic small letter {letter}". */
  text: string;
  letter?: string;
  /** Known only by its English name in the standard, which stays as it is. */
  rare?: boolean;
}

const CONTROL_NAMES = (
  "Null|Start of heading|Start of text|End of text|End of transmission|Enquiry|Acknowledge|Alert|Backspace|Character tabulation|" +
  "Line feed|Line tabulation|Form feed|Carriage return|Shift out|Shift in|Data link escape|Device control one|Device control two|" +
  "Device control three|Device control four|Negative acknowledge|Synchronous idle|End of transmission block|Cancel|End of medium|" +
  "Substitute|Escape|Information separator four|Information separator three|Information separator two|Information separator one"
).split("|");

/** The ones that people meet. */
const NAMES: Record<number, string | undefined> = {
  0x2e: "Full stop", 0xa0: "No-break space", 0xad: "Soft hyphen", 0x406: "Cyrillic capital letter Byelorussian-Ukrainian i",
  0x456: "Cyrillic small letter Byelorussian-Ukrainian i", 0x2002: "En space", 0x2003: "Em space", 0x2007: "Figure space", 0x2009: "Thin space",
  0x200a: "Hair space", 0x200b: "Zero width space", 0x200c: "Zero width non-joiner", 0x200d: "Zero width joiner", 0x200e: "Left-to-right mark",
  0x200f: "Right-to-left mark", 0x2028: "Line separator", 0x2029: "Paragraph separator", 0x202a: "Left-to-right embedding",
  0x202b: "Right-to-left embedding", 0x202c: "Pop directional formatting", 0x202d: "Left-to-right override", 0x202e: "Right-to-left override",
  0x202f: "Narrow no-break space", 0x2060: "Word joiner", 0x2066: "Left-to-right isolate", 0x2067: "Right-to-left isolate",
  0x2068: "First strong isolate", 0x2069: "Pop directional isolate", 0x3000: "Ideographic space", 0xfeff: "Zero width no-break space",
  0xe0020: "Tag space",
};
const RARE_NAMES: Record<number, string | undefined> = {
  0x7f: "Delete", 0x85: "Next line", 0x34f: "Combining grapheme joiner", 0x4c0: "Cyrillic letter palochka", 0x61c: "Arabic letter mark",
  0x115f: "Hangul choseong filler", 0x1160: "Hangul jungseong filler", 0x1680: "Ogham space mark", 0x180e: "Mongolian vowel separator",
  0x2000: "En quad", 0x2001: "Em quad", 0x2004: "Three-per-em space", 0x2005: "Four-per-em space", 0x2006: "Six-per-em space",
  0x2008: "Punctuation space", 0x205f: "Medium mathematical space", 0x2061: "Function application", 0x2062: "Invisible times",
  0x2063: "Invisible separator", 0x2064: "Invisible plus", 0x206a: "Inhibit symmetric swapping", 0x206b: "Activate symmetric swapping",
  0x206c: "Inhibit Arabic form shaping", 0x206d: "Activate Arabic form shaping", 0x206e: "National digit shapes", 0x206f: "Nominal digit shapes",
  0x2800: "Braille pattern blank", 0x3164: "Hangul filler", 0xffa0: "Halfwidth Hangul filler", 0xfff9: "Interlinear annotation anchor",
  0xfffa: "Interlinear annotation separator", 0xfffb: "Interlinear annotation terminator", 0xe0001: "Language tag", 0xe007f: "Cancel tag",
};
/** Up to which code point an alphabet reaches, and how its letters are introduced. */
const ALPHABETS: readonly (readonly [last: number, small: string, capital?: string])[] = [
  [0x24f, "Latin small letter {letter}", "Latin capital letter {letter}"],
  [0x3ff, "Greek small letter {letter}", "Greek capital letter {letter}"],
  [0x52f, "Cyrillic small letter {letter}", "Cyrillic capital letter {letter}"],
  [0x58f, "Armenian small letter {letter}"],
];

const pad = (n: number) => n.toString(16).toUpperCase().padStart(4, "0");
/** The way code points are written: U+200B. */
export const codePoint = (code: number): string => `U+${pad(code)}`;

function nameOfLetter(char: string, called: string): CharacterName {
  const [, small, capital = small] = ALPHABETS.find(([last]) => char.charCodeAt(0) <= last) ?? ALPHABETS[0];
  return { text: char === char.toLowerCase() ? small : capital, letter: called };
}

export function hiddenName(code: number): CharacterName {
  const rare = code < 32 ? CONTROL_NAMES[code] : RARE_NAMES[code];
  if (rare) return { text: rare, rare: true };
  const name = NAMES[code];
  if (name) return { text: name };
  const char = String.fromCodePoint(code);
  const called = letterNames.get(char);
  if (called) return nameOfLetter(char, called);
  if (code < 0x250 && /\p{L}/u.test(char)) return nameOfLetter(char, char.toLowerCase());
  const letter = char.normalize("NFKC");
  if (code >= 0xe0020 && code <= 0xe007e) return { text: "Tag character {letter}", letter: String.fromCharCode(code - 0xe0000) };
  if (code >= 0xff10 && code <= 0xff5a) return { text: "Fullwidth {letter}", letter };
  if (code >= 0x24b6 && code <= 0x24e9) return { text: "Circled {letter}", letter };
  if (code >= 0x1f130 && code <= 0x1f149) return { text: "Squared {letter}", letter };
  if (code >= 0x1d400 && code <= 0x1d7ff) return { text: "Mathematical {letter}", letter };
  if (code >= 0xfe00 && code <= 0xfe0f) return { text: `Variation selector-${code - 0xfe00 + 1}`, rare: true };
  if (code >= 0xe0100 && code <= 0xe01ef) return { text: `Variation selector-${code - 0xe0100 + 17}`, rare: true };
  return { text: `${code >= 0x80 && code <= 0x9f ? "Control" : "Character"} ${pad(code)}`, rare: true };
}

/** Where the hidden characters are, in order, at most `limit` of them. */
export function findHidden(text: string, options: HiddenOptions = defaultHiddenOptions, limit = 5000): HiddenHit[] {
  const hits: HiddenHit[] = [];
  const belongs = inPlace(text);
  INVISIBLE.lastIndex = 0;
  for (let match = INVISIBLE.exec(text); match && hits.length < limit; match = INVISIBLE.exec(text)) {
    const code = match[0].codePointAt(0) ?? 0;
    const kind = kindOf(code);
    if (options[kind] && !(options.keepTypography && belongs(match.index, code, kind))) hits.push({ at: match.index, length: match[0].length, code, kind, to: replacementFor(match[0], code, kind) });
  }
  if (options.lookAlikes) {
    let more = 0;
    eachLookAlike(text, (at, letter, to) => {
      more += 1;
      if (more <= limit) hits.push({ at, length: letter.length, code: letter.codePointAt(0) ?? 0, kind: "lookAlikes", to });
    });
    hits.sort((a, b) => a.at - b.at);
  }
  return hits;
}

/** Texts hidden in tag characters. Each run of them stands for plain letters that no app shows. */
export function hiddenMessages(text: string): string[] {
  return (text.match(/(?<!\u{1f3f4}[\u{e0020}-\u{e007f}]{0,8})[\u{e0020}-\u{e007e}]+/gu) ?? [])
    .map((run) => [...run].map((char) => String.fromCharCode((char.codePointAt(0) ?? 0) - 0xe0000)).join("").trim())
    .filter((message) => message.length > 1);
}

/** Remove or replace what the options name, and list everything there is. */
export function fixHidden(text: string, options: HiddenOptions = defaultHiddenOptions): HiddenResult {
  const rows = new Map<number, HiddenRow>();
  let count = 0;
  let line = 1;
  let cursor = 0;
  const note = (at: number, code: number, kind: HiddenKind, to: string) => {
    for (; cursor < at; cursor += 1) if (text.charCodeAt(cursor) === 10) line += 1;
    const row = rows.get(code);
    if (!row) rows.set(code, { code, kind, name: hiddenName(code), to, count: 1, lines: [line] });
    else {
      row.count += 1;
      if (row.lines.length < 6 && row.lines.at(-1) !== line) row.lines.push(line);
    }
  };

  // The look-alikes are found in the text as it is, so their places are still right when they are put in.
  const swaps = new Map<number, string>();
  eachLookAlike(text, (at, letter, to) => {
    note(at, letter.codePointAt(0) ?? 0, "lookAlikes", to);
    if (options.lookAlikes) swaps.set(at, to);
  });
  line = 1;
  cursor = 0;

  let shifted = text;
  if (swaps.size) {
    const parts: string[] = [];
    let from = 0;
    for (const [at, to] of swaps) {
      parts.push(text.slice(from, at), to);
      from = at + 1;
      count += 1;
    }
    parts.push(text.slice(from));
    shifted = parts.join("");
  }
  const belongs = inPlace(text);
  // Every look-alike and its twin are one code unit long, so `shifted` lines up with `text`.
  const output = shifted.replace(INVISIBLE, (char: string, at: number) => {
    const code = char.codePointAt(0) ?? 0;
    const kind = kindOf(code);
    if (options.keepTypography && belongs(at, code, kind)) return char;
    const to = replacementFor(char, code, kind);
    note(at, code, kind, to);
    if (!options[kind]) return char;
    count += 1;
    return to;
  });
  return { output, count, rows: [...rows.values()].sort((a, b) => b.count - a.count || a.code - b.code), messages: hiddenMessages(text) };
}

/** Where `removeInvisible` changes something. */
export function findInvisible(text: string): Span[] {
  const belongs = inPlace(text);
  return locate(text, INVISIBLE).filter(({ from }) => {
    const code = text.codePointAt(from) ?? 0;
    const kind = kindOf(code);
    return kind !== "styled" && !belongs(from, code, kind);
  });
}

/** Used by the text cleaner: everything without width goes, every odd space becomes a plain one. What belongs there stays. */
export function removeInvisible(text: string): { text: string; count: number } {
  let count = 0;
  const belongs = inPlace(text);
  const output = text.replace(INVISIBLE, (char: string, at: number) => {
    const code = char.codePointAt(0) ?? 0;
    const kind = kindOf(code);
    if (kind === "styled" || belongs(at, code, kind)) return char;
    count += 1;
    return replacementFor(char, code, kind);
  });
  return { text: output, count };
}
