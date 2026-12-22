import { countGraphemes, splitLines } from "./segment";

export interface CountOptions {
  /** Silent reading speed, words per minute. */
  readingWpm: number;
  /** Speaking speed, words per minute. */
  speakingWpm: number;
  /** Phrase length for the keyword table. */
  keywordSize: 1 | 2 | 3;
  /** Leave out common English words such as "the" and "and". */
  excludeStopWords: boolean;
  /** Shortest word to list. */
  minWordLength: number;
}

export const defaultCountOptions: CountOptions = {
  readingWpm: 238,
  speakingWpm: 150,
  keywordSize: 1,
  excludeStopWords: true,
  minWordLength: 2,
};

export interface KeywordRow {
  term: string;
  count: number;
  /** Share of all words (or of all phrases of that length), 0 to 100. */
  percent: number;
}

export interface SmsInfo {
  encoding: "GSM-7" | "Unicode";
  /** Units the message takes up: septets for GSM-7, UTF-16 code units for Unicode. */
  units: number;
  /** Text messages needed to send it. */
  segments: number;
  /** Units that fit in one message at the current segment count. */
  perSegment: number;
}

export interface TextStats {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  uniqueWords: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  /** Size in bytes when saved as UTF-8. */
  bytes: number;
  averageWordLength: number;
  longestWord: string;
  readingSeconds: number;
  speakingSeconds: number;
  /** Length as X (Twitter) counts it: links are 23, emoji and CJK characters are 2. */
  xLength: number;
  sms: SmsInfo;
  keywords: KeywordRow[];
}

const CJK = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}";
/**
 * A word is a run of letters and digits that may contain single apostrophes, hyphens, dots or
 * underscores (don't, well-known, example.com) or a comma between digits (1,000). Chinese and
 * Japanese have no spaces, so each of their characters counts as a word, as word processors do.
 */
const WORD = new RegExp(
  // \p{M}: the vowel signs of Hindi and Thai and the marks of decomposed accents are part of the word.
  `[${CJK}]|(?:(?![${CJK}])[\\p{L}\\p{N}\\p{M}])+(?:(?:['’._-]|,(?=\\d))(?:(?![${CJK}])[\\p{L}\\p{N}\\p{M}])+)*`,
  "gu",
);
const CJK_CHAR = new RegExp(`^[${CJK}]$`, "u");

export function getWords(text: string): string[] {
  return text.match(WORD) ?? [];
}

export function countWords(text: string): number {
  let n = 0;
  WORD.lastIndex = 0;
  while (WORD.exec(text) !== null) n += 1;
  return n;
}

const ABBREVIATIONS = new Set([
  "mr", "mrs", "ms", "dr", "prof", "sr", "jr", "st", "vs", "etc", "e.g", "i.e", "fig", "inc", "ltd", "co", "mt",
  "gen", "col", "lt", "sgt", "rev", "approx", "est", "dept", "vol", "pp", "ca", "cf",
]);

const TERMINATOR = /[.!?…]+["'”’)\]]*(?=\s|$)|[。！？]+|[\r\n]+/g;
const HAS_CONTENT = /[\p{L}\p{N}]/u;

/** Count sentences: text ending in . ! ? … (or a line break), ignoring common abbreviations and initials. */
export function countSentences(text: string): number {
  let count = 0;
  let start = 0;
  TERMINATOR.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TERMINATOR.exec(text)) !== null) {
    const end = match.index + match[0].length;
    if (match[0][0] === "." && match[0].replace(/["'”’)\]]/g, "") === "." && end < text.length) {
      // A single full stop that is not at the very end: skip it after an abbreviation or an initial.
      let wordStart = match.index;
      while (wordStart > start && !/\s/.test(text[wordStart - 1])) wordStart -= 1;
      const before = text.slice(wordStart, match.index).replace(/^[("'“‘[]+/, "");
      const lower = before.toLowerCase();
      if (ABBREVIATIONS.has(lower) || /^\p{Lu}$/u.test(before)) continue;
      // "No. 5" is an abbreviation; a plain "No." ends a sentence.
      if (lower === "no" && /^\s*\d/.test(text.slice(end, end + 8))) continue;
      // "1." at the start of a line is a list marker, not a sentence.
      if (/^\d{1,3}$/.test(before) && !HAS_CONTENT.test(text.slice(start, wordStart))) continue;
    }
    if (HAS_CONTENT.test(text.slice(start, match.index))) count += 1;
    start = end;
  }
  if (start < text.length && HAS_CONTENT.test(text.slice(start))) count += 1;
  return count;
}

const STOP_WORDS = new Set(
  (
    "a about above after again against all am an and any are aren't as at be because been before being below between " +
    "both but by can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from " +
    "further had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his " +
    "how how's i i'd i'll i'm i've if in into is isn't it it's its itself let's me more most mustn't my myself no nor " +
    "not of off on once only or other ought our ours ourselves out over own same shan't she she'd she'll she's should " +
    "shouldn't so some such than that that's the their theirs them themselves then there there's these they they'd " +
    "they'll they're they've this those through to too under until up very was wasn't we we'd we'll we're we've were " +
    "weren't what what's when when's where where's which while who who's whom why why's will with won't would wouldn't " +
    "you you'd you'll you're you've your yours yourself yourselves also just get got us"
  ).split(" "),
);

export function isStopWord(word: string): boolean {
  return STOP_WORDS.has(word.toLowerCase().replace(/’/g, "'"));
}

/** The most frequent words or phrases, with their share of the text. */
export function keywordDensity(
  words: string[],
  options: Pick<CountOptions, "keywordSize" | "excludeStopWords" | "minWordLength">,
  limit = 40,
): KeywordRow[] {
  const size = options.keywordSize;
  const lower = words.map((w) => w.toLowerCase().replace(/’/g, "'"));
  const counts = new Map<string, number>();
  const skip = (w: string) =>
    (options.excludeStopWords && STOP_WORDS.has(w)) || (size === 1 && w.length < options.minWordLength && !CJK_CHAR.test(w));
  const total = Math.max(0, lower.length - size + 1);
  for (let i = 0; i < total; i++) {
    // Phrases may contain small words in the middle, but not at either end.
    if (skip(lower[i]) || (size > 1 && skip(lower[i + size - 1]))) continue;
    const term = size === 1 ? lower[i] : lower.slice(i, i + size).join(" ");
    counts.set(term, (counts.get(term) ?? 0) + 1);
  }
  const rows: KeywordRow[] = [];
  for (const [term, count] of counts) {
    if (size > 1 && count < 2) continue;
    rows.push({ term, count, percent: total === 0 ? 0 : (count / total) * 100 });
  }
  rows.sort((a, b) => b.count - a.count || (a.term < b.term ? -1 : a.term > b.term ? 1 : 0));
  return rows.slice(0, limit);
}

const GSM_BASIC = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà",
);
const GSM_EXTENDED = new Set("^{}\\[~]|€\f");

/** How a text message would be sent: which alphabet it needs and how many messages it is split into. */
export function smsInfo(text: string): SmsInfo {
  let septets = 0;
  let gsm = true;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (GSM_BASIC.has(ch)) septets += 1;
    else if (GSM_EXTENDED.has(ch)) septets += 2;
    else {
      gsm = false;
      break;
    }
  }
  if (gsm) {
    const segments = septets === 0 ? 0 : septets <= 160 ? 1 : Math.ceil(septets / 153);
    return { encoding: "GSM-7", units: septets, segments, perSegment: segments > 1 ? 153 : 160 };
  }
  const units = text.length;
  const segments = units <= 70 ? 1 : Math.ceil(units / 67);
  return { encoding: "Unicode", units, segments, perSegment: segments > 1 ? 67 : 70 };
}

const LINK = /\bhttps?:\/\/[^\s<>"']+/gi;
const EMOJI =
  /[\u{1f1e6}-\u{1f1ff}]{2}|\p{Extended_Pictographic}(?:\ufe0f|[\u{1f3fb}-\u{1f3ff}]|\u200d\p{Extended_Pictographic})*/gu;

/** Length the way X counts a post: every link is 23, every emoji is 2, wide scripts are 2 per character. */
export function xWeightedLength(text: string): number {
  let total = 0;
  const rest = text
    .normalize("NFC")
    .replace(LINK, () => {
      total += 23;
      return "";
    })
    .replace(EMOJI, () => {
      total += 2;
      return "";
    });
  for (const ch of rest) {
    const cp = ch.codePointAt(0) ?? 0;
    const light = cp <= 4351 || (cp >= 8192 && cp <= 8205) || (cp >= 8208 && cp <= 8223) || (cp >= 8242 && cp <= 8247);
    total += light ? 1 : 2;
  }
  return total;
}

function utf8Bytes(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) bytes += 1;
    else if (c < 0x800) bytes += 2;
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < text.length) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

export function analyzeText(text: string, options: CountOptions = defaultCountOptions): TextStats {
  const characters = countGraphemes(text);
  let whitespace = 0;
  let crlf = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 32 || (c >= 9 && c <= 13) || c === 0xa0 || c === 0x1680 || (c >= 0x2000 && c <= 0x200a) || c === 0x2028 || c === 0x2029 || c === 0x202f || c === 0x205f || c === 0x3000 || c === 0xfeff) {
      whitespace += 1;
      if (c === 10 && i > 0 && text.charCodeAt(i - 1) === 13) crlf += 1;
    }
  }
  const words = getWords(text);
  const unique = new Set<string>();
  let letters = 0;
  let longestWord = "";
  let longestLength = 0;
  for (const w of words) {
    unique.add(w.toLowerCase());
    const length = w.length < 3 ? w.length : countGraphemes(w);
    letters += length;
    if (length > longestLength) {
      longestLength = length;
      longestWord = w;
    }
  }
  const lines = text.length === 0 ? [] : splitLines(text);
  // A final line break ends the last line; it does not start another one.
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  let paragraphs = 0;
  for (const line of lines) if (/\S/.test(line)) paragraphs += 1;
  const tooLongForX = text.length > 200_000;
  return {
    characters,
    charactersNoSpaces: characters - (whitespace - crlf),
    words: words.length,
    uniqueWords: unique.size,
    sentences: countSentences(text),
    paragraphs,
    lines: lines.length,
    bytes: utf8Bytes(text),
    averageWordLength: words.length === 0 ? 0 : letters / words.length,
    longestWord: longestWord.length > 60 ? `${longestWord.slice(0, 60)}…` : longestWord,
    readingSeconds: (words.length / Math.max(1, options.readingWpm)) * 60,
    speakingSeconds: (words.length / Math.max(1, options.speakingWpm)) * 60,
    xLength: tooLongForX ? characters : xWeightedLength(text),
    sms: smsInfo(text),
    keywords: keywordDensity(words, options),
  };
}

export interface LengthLimit {
  id: string;
  label: string;
  limit: number;
  /** Which measure the platform uses. */
  measure: "characters" | "x";
  note?: string;
}

/** Published length limits for common posts and page metadata. */
export const lengthLimits: LengthLimit[] = [
  { id: "x", label: "X (Twitter) post", limit: 280, measure: "x", note: "Links count as 23, emoji as 2" },
  { id: "bluesky", label: "Bluesky post", limit: 300, measure: "characters" },
  { id: "threads", label: "Threads post", limit: 500, measure: "characters" },
  { id: "mastodon", label: "Mastodon post", limit: 500, measure: "characters" },
  { id: "instagram", label: "Instagram caption", limit: 2200, measure: "characters" },
  { id: "linkedin", label: "LinkedIn post", limit: 3000, measure: "characters" },
  { id: "youtube-title", label: "YouTube title", limit: 100, measure: "characters" },
  { id: "meta-title", label: "Page title (SEO)", limit: 60, measure: "characters", note: "Longer titles are cut off in search results" },
  { id: "meta-description", label: "Meta description (SEO)", limit: 160, measure: "characters", note: "Longer descriptions are cut off in search results" },
];

/** "1 min 20 sec", "45 sec", "2 hr 5 min". */
export function formatDuration(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s} sec`;
  const minutes = Math.floor(s / 60);
  if (minutes < 60) {
    const rest = s % 60;
    return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} sec`;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}
