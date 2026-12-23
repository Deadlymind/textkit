import { stopWords } from "./stopwords";
import { wrapPlaces } from "./wraps";

/** A stretch of a text: from the first character up to, but not including, the last. */
export interface Span {
  from: number;
  to: number;
}

/** Shortened words that something always follows. */
const ABBREVIATIONS = new Set(
  (
    "mr mrs ms mx dr prof sr jr st vs e.g i.e fig figs gen col lt sgt capt rev hon approx est dept vol pp ca cf mt incl excl www " +
    "bzw z.b d.h u.a nr evtl ggf inkl exkl zzgl str vgl abb dipl ing sog sra dra ud uds pág p.ej p.ex ee sig dott pag " +
    "bijv dhr mevr o.a d.w.z np tzn ul godz m.in т.е г им ул стр örn bkz sn"
  ).split(" "),
);
/** These can end a sentence: they only count as shortened when it visibly goes on. */
const TRAILING = new Set(
  "etc inc ltd co corp bros usw ecc itd itp enz vb др т.д т.п uu ok max min tel std jan feb apr jun jul aug sep sept oct okt nov dec dez abs art kap bd ave blvd".split(" "),
);
/** Shortened only in front of a number: No. 5, ch. 3. */
const BEFORE_NUMBER = new Set("no nos nº n° núm ch sec pt ver mar".split(" "));
/** German puts a full stop behind ordinals, and nouns have capitals: der 1. FC, am 3. März. */
const ARTICLES = new Set("der die das den dem des am im zum zur vom beim ein eine einen einem einer eines jeder jede jedes jeden".split(" "));
const MONTHS = /^(?:Jan(?:uar)?|Jänner|Feb(?:ruar)?|März?|Apr(?:il)?|Mai|Juni?|Juli?|Aug(?:ust)?|Sept?(?:ember)?|Okt(?:ober)?|Nov(?:ember)?|Dez(?:ember)?)$/;

// Western marks need a gap after them (3.14, example.com). Closing quotes belong to the mark, the French ones with their gap,
// and so does a footnote: "… in 1999.[3]". The marks of other scripts end a sentence by themselves.
// The look behind keeps a long run of dots from being tried again at every dot.
const TERMINATOR = /(?<![.!?…؟۔])[.!?…؟۔]+(?:["'”’»)\]]|[ \u00a0\u202f]»)*(?:\[[^\]\s]{1,12}\]|[⁰¹²³⁴-⁹])*(?=\s|$)|[।॥።။។]+["'”’»)\]]*|[。！？｡]+[」』”’）)\]]*|[\r\n]+/g;
const HAS_CONTENT = /[\p{L}\p{N}]/u;
/** The next word on the same line. */
const NEXT = /^[^\S\r\n]+["'“‘„«‚‹([¿¡]*([\p{L}\p{N}][\p{L}\p{N}\p{M}'’]*)/u;

function wordBefore(text: string, at: number, start: number): string {
  let from = at;
  while (from > start && at - from < 40 && !/\s/.test(text[from - 1])) from -= 1;
  return text.slice(from, at).replace(/^[("'“‘„«[]+/, "");
}

/** Whether the full stop at `at` belongs to a shortened word or a number and not to the sentence. */
function isShortened(text: string, at: number, start: number, next: string): boolean {
  const before = wordBefore(text, at, start);
  const lower = before.toLowerCase();
  if (ABBREVIATIONS.has(lower)) return true;
  const capital = /^\p{Lu}/u.test(next);
  // "J. K. Rowling" goes on, "Plan B. We left" does not.
  const opens = capital && stopWords("en").has(next.toLowerCase());
  if (/^\p{L}$/u.test(before)) return !opens;
  if (!next) return false;
  if (TRAILING.has(lower)) return !capital;
  if (BEFORE_NUMBER.has(lower)) return /^\p{N}/u.test(next);
  if (/^\d{1,3}$/.test(before)) {
    const ahead = text.slice(Math.max(start, at - 60), at - before.length);
    // "1." at the start of a line is a list marker, not a sentence.
    if (!HAS_CONTENT.test(ahead)) return true;
    return !capital ? /^\p{Ll}/u.test(next) : MONTHS.test(next) || ARTICLES.has(/(\p{L}+)\s+$/u.exec(ahead)?.[1].toLowerCase() ?? "");
  }
  // p.m., U.S., Ph.D.: in front of a capital only names like "U.S. Senate" go on.
  if (/^(?:\p{L}{1,3}\.)+\p{L}{1,3}$/u.test(before)) return !capital || (before === before.toUpperCase() && !opens);
  return false;
}

/** Whether somebody writes without capitals, as in a quick chat. A small letter behind a full stop says nothing then. */
function isCareless(text: string): boolean {
  let small = 0;
  let capital = 0;
  for (const { index } of text.matchAll(/(?<![.!?…])[.!?](?=[^\S\r\n]+["'“‘„«(]*\p{L})/gu)) {
    const next = NEXT.exec(text.slice(index + 1, index + 60))?.[1] ?? "";
    if (text[index] === "." && (isShortened(text, index, 0, next) || /[.\d]/.test(wordBefore(text, index, 0)))) continue;
    if (/^\p{Ll}/u.test(next)) small += 1;
    else if (/^\p{Lu}/u.test(next)) capital += 1;
  }
  return small > capital;
}

/**
 * Calls `visit` with every sentence of the text. A sentence ends with a full stop, a question or
 * exclamation mark, their counterparts in other scripts, or a line break; shortened words, initials,
 * ordinals, list numbers and lines cut at a fixed width do not end one. Neither does a mark that a
 * small letter follows ("“Really?” she asked"), unless the text does without capitals: `careless`
 * says so when the caller knows better. The counter, the readability tool and sentence case share
 * these rules.
 */
export function eachSentence(text: string, visit: (from: number, to: number) => void, careless?: boolean): void {
  const wraps = wrapPlaces(text);
  let loose = careless;
  let start = 0;
  const give = (end: number) => {
    let from = start;
    let to = end;
    while (from < to && /\s/.test(text[from])) from += 1;
    while (to > from && /\s/.test(text[to - 1])) to -= 1;
    if (HAS_CONTENT.test(text.slice(from, to))) visit(from, to);
  };
  const goesOn = (at: number, whole: string): boolean => {
    const end = at + whole.length;
    if (end >= text.length) return false;
    // 「はい。」と言った: the quotation is a part of its sentence.
    if (/[」』]$/.test(whole)) return /^(?:と|って)/.test(text.slice(end, end + 2));
    const marks = /^[.!?…]+/.exec(whole)?.[0];
    if (!marks) return false;
    const next = NEXT.exec(text.slice(end, end + 60))?.[1] ?? "";
    if (marks === "." && isShortened(text, at, start, next)) return true;
    // «Правда?» — спросила она. A small letter behind the dash belongs to whoever tells it.
    if (/^[^\S\r\n]+[—–][^\S\r\n]*\p{Ll}/u.test(text.slice(end, end + 12))) return true;
    if (!/^\p{Ll}/u.test(next) || /^[^\p{L}\p{N}]*\p{Ll}/u.test(text.slice(start, start + 200))) return false;
    if (whole.length > marks.length || /^(?:…|\.\.)/.test(marks)) return true;
    loose ??= isCareless(text);
    return !loose;
  };
  // A pattern of its own: `visit` may count sentences too.
  const pattern = new RegExp(TERMINATOR);
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    if (/[\r\n]/.test(match[0][0]) ? wraps.has(match.index) : goesOn(match.index, match[0])) continue;
    const end = match.index + match[0].length;
    give(end);
    start = end;
  }
  if (start < text.length) give(text.length);
}

export function countSentences(text: string): number {
  let count = 0;
  eachSentence(text, () => {
    count += 1;
  });
  return count;
}

export function sentenceSpans(text: string): Span[] {
  const spans: Span[] = [];
  eachSentence(text, (from, to) => spans.push({ from, to }));
  return spans;
}
