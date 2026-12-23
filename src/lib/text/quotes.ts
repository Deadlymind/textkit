/** Quotation marks: every curly kind to straight ones, or straight ones to those of the language. */
import { maskCode } from "./code";
import { locate } from "./marks";
import type { Span } from "./sentences";

/** [opening, closing, opening inside, closing inside] */
type Marks = readonly [string, string, string, string];

const ENGLISH: Marks = ["“", "”", "‘", "’"];
const STYLES: Record<string, Marks> = {
  en: ENGLISH,
  de: ["„", "“", "‚", "‘"],
  fr: ["«\u00a0", "\u00a0»", "“", "”"],
  es: ["«", "»", "“", "”"],
  it: ["«", "»", "“", "”"],
  pl: ["„", "”", "«", "»"],
  ru: ["«", "»", "„", "“"],
  uk: ["«", "»", "„", "“"],
  ar: ["«", "»", "“", "”"],
};

const SINGLE = "‘’‚‛′‹›´";
/** Not the backtick: it marks code, as in `npm i`. French marks lose the gap inside them as well. */
const CURLY = /(?<=^|[\s([{—–-])«[ \u00a0\u202f]|[ \u00a0\u202f]»(?=$|[\s)\]}.,;:!?…—–-])|[‘’‚‛′‹›´“”„‟″«»]/gmu;

export function normalizeQuotes(text: string): { text: string; count: number } {
  let count = 0;
  const out = text.replace(CURLY, (mark) => {
    count += 1;
    return SINGLE.includes(mark) ? "'" : '"';
  });
  return { text: out, count };
}

/** Where the marks are that `normalizeQuotes` would change. */
export const curlyQuotes = (text: string, limit = Infinity): Span[] => locate(text, CURLY, limit);

const LETTER = /[\p{L}\p{N}]/u;
const BEFORE_OPENING = /[\s([{—–\-/“„«‘‚]/u;
/** Words that begin with an apostrophe: 'tis, 'em, 's avonds, rock 'n' roll. */
const CLIPPED = /^(?:tis|twas|twere|em|til|till|cause|bout|round|n|s|t|k|ns)(?![\p{L}\p{N}])/iu;

/** Straight quotes become the curly ones of the language, apostrophes included. Feet, inches and code stay. */
export function curlQuotes(text: string, language = "en"): { text: string; count: number } {
  const { out, places } = curl(text, language);
  return { text: out, count: places.length };
}

/** Where the marks are that `curlQuotes` would change. */
export const straightQuotes = (text: string, language = "en"): Span[] => curl(text, language).places;

function curl(whole: string, language: string): { out: string; places: Span[] } {
  const [open, close, openInside, closeInside] = STYLES[language] ?? ENGLISH;
  const text = maskCode(whole);
  const places: Span[] = [];
  let double = false;
  let single = false;
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const mark = text[i];
    if (mark === "\n" && text[i + 1] === "\n") {
      // A quotation that was never closed does not turn the rest of the text around.
      double = false;
      single = false;
    }
    if (mark !== '"' && mark !== "'") {
      out += whole[i];
      continue;
    }
    const before = i === 0 ? " " : text[i - 1];
    const after = text[i + 1] ?? " ";
    let to: string;
    if (mark === '"') {
      if (/\d/.test(before) && !double) to = mark;
      else if (!double && (BEFORE_OPENING.test(before) || before === "'") && /\S/.test(after)) {
        double = true;
        to = open;
      } else {
        double = false;
        to = close;
      }
    } else if (LETTER.test(before)) {
      const closing = single && !LETTER.test(after);
      // 6' and 5'10" are feet and inches.
      if (/\d/.test(before) && !closing && (/\d/.test(after) || !LETTER.test(after))) to = mark;
      else to = closing ? closeInside : "’";
      if (closing) single = false;
    } else if (LETTER.test(after)) {
      const rest = text.slice(i + 1, i + 200).split("\n", 1)[0];
      const closes = /['’](?![\p{L}\p{N}])/u.test(rest);
      if (/\d/.test(after) || CLIPPED.test(rest) || !closes) to = "’";
      else {
        single = true;
        to = openInside;
      }
    } else if (single) {
      single = false;
      to = closeInside;
    } else to = before === " " && after === " " ? mark : "’";
    if (to !== mark) places.push({ from: i, to: i + 1 });
    out += to;
  }
  return { out, places };
}

/** Marks that only these languages use. Made straight, a text in one of them would lose its spelling. */
const THEIR_OWN = /[«»„‚‹›]/;

/**
 * Straight and curly marks for the same thing in one text: "one” of these. The kind there are fewer
 * of gives way, and with as many of both the straight ones stay. Null when the marks agree: curly
 * quotes beside a typewriter's apostrophe are common, and nobody reads them as a slip.
 */
export function mixedQuotes(text: string, language = "en"): { to: "straight" | "curly"; places: Span[] } | null {
  if (!/["']/.test(text)) return null;
  const curly = curlyQuotes(text);
  if (!curly.length) return null;
  const straight = straightQuotes(text, language);
  const has = (places: readonly Span[], marks: RegExp) => places.some(({ from, to }) => marks.test(text.slice(from, to)));
  const mixed = (has(straight, /"/) && has(curly, /[“”„‟«»]/)) || (has(straight, /'/) && has(curly, /[‘’‚‛‹›]/));
  if (!mixed) return null;
  return curly.length > straight.length || curly.some(({ from, to }) => THEIR_OWN.test(text.slice(from, to))) ? { to: "curly", places: straight } : { to: "straight", places: curly };
}
