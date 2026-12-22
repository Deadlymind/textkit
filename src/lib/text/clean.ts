import { removeInvisible } from "./hidden";
import { guessLanguage } from "./language";
import { curlQuotes, normalizeQuotes } from "./quotes";

export { normalizeQuotes, removeInvisible };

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
  collapseSpaces: boolean;
  trimLines: boolean;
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
  collapseBlankLines: false,
};

export interface CleanResult {
  output: string;
  /** What each step changed, in the order the steps ran. */
  steps: { id: keyof CleanOptions; label: string; count: number }[];
}

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©", reg: "®", trade: "™", hellip: "…",
  mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", sbquo: "‚", bdquo: "„", bull: "•",
  middot: "·", euro: "€", pound: "£", yen: "¥", cent: "¢", deg: "°", times: "×", divide: "÷", laquo: "«",
  raquo: "»", sect: "§", para: "¶", plusmn: "±", frac12: "½", frac14: "¼", frac34: "¾", iexcl: "¡", iquest: "¿",
  larr: "←", rarr: "→", uarr: "↑", darr: "↓", ensp: " ", emsp: " ", thinsp: " ", shy: "", zwnj: "", zwj: "",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", agrave: "à", egrave: "è", igrave: "ì", ograve: "ò",
  ugrave: "ù", acirc: "â", ecirc: "ê", icirc: "î", ocirc: "ô", ucirc: "û", auml: "ä", euml: "ë", iuml: "ï", ouml: "ö",
  uuml: "ü", atilde: "ã", otilde: "õ", ntilde: "ñ", ccedil: "ç", aring: "å", oslash: "ø", aelig: "æ", szlig: "ß",
  Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Agrave: "À", Egrave: "È", Igrave: "Ì", Ograve: "Ò",
  Ugrave: "Ù", Acirc: "Â", Ecirc: "Ê", Icirc: "Î", Ocirc: "Ô", Ucirc: "Û", Auml: "Ä", Euml: "Ë", Iuml: "Ï", Ouml: "Ö",
  Uuml: "Ü", Atilde: "Ã", Otilde: "Õ", Ntilde: "Ñ", Ccedil: "Ç", Aring: "Å", Oslash: "Ø", AElig: "Æ",
};

/** Old pages number the marks of Windows-1252, and browsers read them that way: &#146; is an apostrophe. */
const WINDOWS_1252 = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";

/** Turn &amp;, &#8217; and &#x2019; style entities into the characters they stand for. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const point = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      if (!Number.isFinite(point) || point <= 0 || point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) return whole;
      return point >= 0x80 && point <= 0x9f ? WINDOWS_1252[point - 0x80] : String.fromCodePoint(point);
    }
    // Own entries only: &constructor; used to print the source of a built-in function.
    const named = (key: string) => (Object.prototype.hasOwnProperty.call(ENTITIES, key) ? ENTITIES[key] : undefined);
    return named(code) ?? named(code.toLowerCase()) ?? whole;
  });
}

const BLOCK = "p|div|h[1-6]|li|tr|blockquote|section|article|header|footer|ul|ol|table|pre|dd|dt|figure|figcaption|title|option";
const BLOCK_END = new RegExp(`</(?:${BLOCK})\\s*>`, "gi");
// Text right before an opening block tag ends its own line: "Intro<p>para</p>", "<li>Parent<ul>…".
const BLOCK_START = new RegExp(`(?<=[^\\s>])(?:</?(?:span|a|b|i|em|strong|u|small|code|label)\\b[^<>]*>)*(?=<(?:${BLOCK})\\b[^<>]*>)`, "gi");

// A tag is a name, then nothing or a space and attributes: "Jane <jane@example.com>" and <https://x.com> are text.
// Attributes may hold a > of their own inside quotes; the second form is for tags whose quotes are never closed.
const TAG =
  /<\/?[a-z][a-z0-9:-]*(?:\s(?:[^<>"']|"[^"]{0,4000}"|'[^']{0,4000}')*)?\/?>|<\/?[a-z][a-z0-9:-]*(?:\s[^<>]*)?\/?>|<!doctype[^>]*>/gi;

/** Whether the text holds at least one HTML tag, and where they are. */
export function findTags(text: string, limit = Infinity): { from: number; to: number }[] {
  const places: { from: number; to: number }[] = [];
  TAG.lastIndex = 0;
  for (let match = TAG.exec(text); match && places.length < limit; match = TAG.exec(text)) places.push({ from: match.index, to: match.index + match[0].length });
  return places;
}

/** Remove markup and keep the readable text. Paragraphs, list items and <br> become line breaks. */
export function stripHtml(html: string): { text: string; tags: number } {
  let tags = 0;
  const text = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, () => {
      tags += 1;
      return "";
    })
    .replace(/<(?:br|hr)\b[^<>]*>/gi, () => {
      tags += 1;
      return "\n";
    })
    // Cells of a table row are kept apart.
    .replace(/<\/t[dh]\s*>(?=\s*<t[dh][\s>])/gi, () => {
      tags += 1;
      return "\t";
    })
    .replace(BLOCK_START, (inline) => `\n${inline}`)
    .replace(BLOCK_END, () => {
      tags += 1;
      return "\n";
    })
    .replace(TAG, () => {
      tags += 1;
      return "";
    });
  return { text: decodeEntities(text), tags };
}

export function normalizeDashes(text: string): { text: string; count: number } {
  let count = 0;
  const out = text.replace(/[‐‑‒–—―−]|…/g, (ch) => {
    count += 1;
    return ch === "…" ? "..." : "-";
  });
  return { text: out, count };
}

const SPECIAL_LETTERS: Record<string, string> = {
  ß: "ss", ẞ: "SS", æ: "ae", Æ: "AE", œ: "oe", Œ: "OE", ø: "o", Ø: "O", đ: "d", Đ: "D", ł: "l", Ł: "L",
  þ: "th", Þ: "Th", ð: "d", Ð: "D", ı: "i", ħ: "h", Ħ: "H",
};

/** résumé → resume. Only Latin-style accents are removed, so other scripts are left intact. */
export function removeAccents(text: string): string {
  return text
    .normalize("NFD")
    // After a Latin letter only: in Cyrillic and Greek the mark makes another letter (й, ё, ї, ή).
    .replace(/(\p{Script=Latin})[\u0300-\u036f]+/gu, "$1")
    .normalize("NFC")
    .replace(/[ßẞæÆœŒøØđĐłŁþÞðÐıħĦ]/g, (ch) => SPECIAL_LETTERS[ch] ?? ch);
}

const EMOJI = new RegExp(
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
/** Languages that double words as part of their grammar: yavaş yavaş, धीरे धीरे, xanh xanh. */
const DOUBLING = new Set(["tr", "hi", "vi", "id", "bn", "ur", "ko", "th"]);
const DOUBLED = /(?<![\p{L}\p{N}\p{M}'’_-])(\p{L}[\p{L}\p{M}'’]*)([ \t]+)\1(?![\p{L}\p{N}\p{M}'’_-])/giu;

/** Words typed twice in a row. The place covers the gap and the second word: what goes. */
export function findDoubledWords(text: string, language: string | null = guessLanguage(text), limit = Infinity): { from: number; to: number }[] {
  if (language && DOUBLING.has(language)) return [];
  const fine = new Set((DOUBLED_ON_PURPOSE[language ?? "en"] ?? "").split(" "));
  const places: { from: number; to: number }[] = [];
  DOUBLED.lastIndex = 0;
  for (let match = DOUBLED.exec(text); match && places.length < limit; match = DOUBLED.exec(text)) {
    const [whole, word] = match;
    if (fine.has(word.toLowerCase())) continue;
    places.push({ from: match.index + word.length, to: match.index + whole.length });
    // "the the the": look again from the second word.
    DOUBLED.lastIndex = match.index + whole.length - word.length;
  }
  return places;
}

/** Gaps before a comma or a full stop, and outside French also before ; : ! and ?. */
export function findPunctuationSpaces(text: string, language: string | null = guessLanguage(text), limit = Infinity): { from: number; to: number }[] {
  const places: { from: number; to: number }[] = [];
  // Not before a colon after a number: 5 : 3 is a ratio.
  const pattern = language === "fr" ? /(?<=[^\s])[ \t]+(?=[,.](?:\s|$))/gm : /(?<=[^\s])[ \t]+(?=[,.;!?](?:\s|$))|(?<=[^\s\d])[ \t]+(?=:(?:\s|$))/gm;
  for (const match of text.matchAll(pattern)) {
    if (places.length >= limit) break;
    places.push({ from: match.index, to: match.index + match[0].length });
  }
  return places;
}

/** Take the given stretches out of a text. */
function cutOut(text: string, places: { from: number; to: number }[]): string {
  const parts: string[] = [];
  let at = 0;
  for (const { from, to } of places) {
    parts.push(text.slice(at, from));
    at = to;
  }
  parts.push(text.slice(at));
  return parts.join("");
}

const LIST_ITEM = /^\s*(?:[-*•‣◦▪]|\d{1,3}[.)]|[a-zA-Z][.)])\s/;

/** Chinese and Japanese are written without gaps, so their lines are joined without one. */
const NO_GAPS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff00-\uffef]/u;

/** Whether a line is an item of a list or indented on purpose, so that it always starts on its own. */
export const startsAnew = (line: string): boolean => LIST_ITEM.test(line) || /^(?:\t| {4,})/.test(line);

/**
 * Rejoin text that was wrapped at a fixed width (emails, PDFs, terminal output). Lines inside a
 * paragraph are joined with a space; blank lines, list items and indented lines still start a new line.
 */
export function unwrapLines(text: string): { text: string; count: number } {
  const lines = text.split("\n");
  const out: string[] = [];
  // The paragraph being built is kept in pieces and joined once, so a long paragraph stays linear.
  let parts: string[] = [];
  let open = false;
  let count = 0;
  const flush = () => {
    if (open) out.push(parts.join(""));
    parts = [];
    open = false;
  };
  for (const line of lines) {
    const blank = line.trim() === "";
    if (!open || blank || startsAnew(line)) {
      flush();
      if (blank) out.push(line);
      else {
        parts.push(line);
        open = true;
      }
      continue;
    }
    count += 1;
    const head = parts[parts.length - 1].trimEnd();
    const tail = line.trimStart();
    parts[parts.length - 1] = head;
    // A word split across the wrap keeps its hyphen and loses the gap.
    const together = (/[\p{L}]-$/u.test(head) && /^\p{Ll}/u.test(tail)) || (NO_GAPS.test(head.slice(-1)) && NO_GAPS.test(tail.slice(0, 1)));
    parts.push(together ? tail : ` ${tail}`);
  }
  flush();
  return { text: out.join("\n"), count };
}

/** Whether these options would leave every text as it is. */
export function cleansNothing(options: CleanOptions): boolean {
  return Object.values(options).every((value) => value === false || value === "keep");
}

export function cleanText(text: string, options: CleanOptions, language?: string): CleanResult {
  const steps: CleanResult["steps"] = [];
  if (cleansNothing(options) || text.length === 0) return { output: text, steps };
  let out = text.replace(/\r\n?/g, "\n");
  const record = (id: keyof CleanOptions, label: string, count: number) => steps.push({ id, label, count });

  if (options.stripHtml) {
    const r = stripHtml(out);
    out = r.text;
    record("stripHtml", "HTML tags removed", r.tags);
  }
  if (options.removeInvisible) {
    const r = removeInvisible(out);
    out = r.text;
    record("removeInvisible", "Hidden characters fixed", r.count);
  }
  // The language of the text itself decides about quotes and doubled words; the page's is only a fallback.
  const own = options.quotes === "curly" || options.doubledWords || options.punctuationSpaces ? (guessLanguage(out) ?? language ?? "en") : "en";
  if (options.quotes === "straight") {
    const r = normalizeQuotes(out);
    out = r.text;
    record("quotes", "Quotes straightened", r.count);
  } else if (options.quotes === "curly") {
    const r = curlQuotes(out, own);
    out = r.text;
    record("quotes", "Quotes curled", r.count);
  }
  if (options.normalizeDashes) {
    const r = normalizeDashes(out);
    out = r.text;
    record("normalizeDashes", "Dashes and ellipses replaced", r.count);
  }
  if (options.removeAccents) {
    const before = out;
    out = removeAccents(out);
    let changed = 0;
    if (before !== out) {
      const split = before.normalize("NFD");
      const marks = split.length - split.replace(/(\p{Script=Latin})[\u0300-\u036f]+/gu, "$1").length;
      const letters = before.match(/[ßẞæÆœŒøØđĐłŁþÞðÐıħĦ]/g)?.length ?? 0;
      changed = marks + letters;
    }
    record("removeAccents", "Accents removed", changed);
  }
  if (options.stripEmoji) {
    const r = stripEmoji(out);
    out = r.text;
    record("stripEmoji", "Emoji removed", r.count);
  }
  if (options.lineBreaks === "unwrap") {
    const r = unwrapLines(out);
    out = r.text;
    record("lineBreaks", "Wrapped lines rejoined", r.count);
  } else if (options.lineBreaks === "remove") {
    let count = 0;
    out = out
      .replace(/[ \t]*\n+[ \t]*/g, () => {
        count += 1;
        return " ";
      })
      .trim();
    record("lineBreaks", "Line breaks removed", count);
  }
  if (options.doubledWords) {
    const places = findDoubledWords(out, own);
    out = cutOut(out, places);
    record("doubledWords", "Doubled words removed", places.length);
  }
  if (options.punctuationSpaces) {
    const places = findPunctuationSpaces(out, own);
    out = cutOut(out, places);
    record("punctuationSpaces", "Gaps before punctuation closed", places.length);
  }
  if (options.collapseSpaces) {
    let count = 0;
    // The indentation of a line is left alone here: trimming is a choice of its own.
    out = out.replace(/(?<=[^ \t\n])(?:[ \t]{2,}|\t)/g, () => {
      count += 1;
      return " ";
    });
    record("collapseSpaces", "Runs of spaces collapsed", count);
  }
  if (options.trimLines) {
    let count = 0;
    out = out.replace(/^[ \t]+|[ \t]+$/gm, () => {
      count += 1;
      return "";
    });
    record("trimLines", "Line ends trimmed", count);
  }
  if (options.collapseBlankLines) {
    let count = 0;
    // Lines that hold nothing but spaces are blank too.
    out = out.replace(/\n(?:[ \t]*\n){2,}/g, () => {
      count += 1;
      return "\n\n";
    });
    record("collapseBlankLines", "Blank-line gaps reduced", count);
  }
  return { output: out, steps };
}
