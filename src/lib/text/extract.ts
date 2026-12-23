import { guessLanguage } from "./language";
import { decimalMark, findNumbers, numberValue } from "./numbers";
import { unescapeText } from "./segment";
import type { Span } from "./sentences";

export type ExtractKind = "emails" | "urls" | "numbers" | "hashtags" | "mentions";

export interface ExtractOptions {
  kind: ExtractKind;
  /** List each value once. */
  unique: boolean;
  /** Treat "A@B.com" and "a@b.com" as the same value. */
  ignoreCase: boolean;
  sort: boolean;
  /** Text placed between the values in the result; \n and \t are understood. */
  separator: string;
}

export const defaultExtractOptions: ExtractOptions = { kind: "emails", unique: true, ignoreCase: true, sort: false, separator: "\\n" };

export interface ExtractResult {
  items: string[];
  /** Matches found before duplicates were removed. */
  total: number;
  output: string;
}

// The two look behinds start a match only where an address can start, so a long run of letters is read once.
export const ADDRESS = "(?<![\\p{L}\\p{N}_%+-])(?<![\\p{L}\\p{N}_%+-]\\.)[\\p{L}\\p{N}_%+-]+(?:\\.[\\p{L}\\p{N}_%+-]+)*@[\\p{L}\\p{N}-]+(?:\\.[\\p{L}\\p{N}-]+)*\\.\\p{L}{2,}";
// Chinese and Japanese have no gaps, so a link may follow one of their letters and ends at their punctuation.
export const LINK =
  "(?<![\\p{L}\\p{N}@.](?<![\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}]))(?:(?:[Hh][Tt][Tt][Pp][Ss]?|[Ff][Tt][Pp])://|[Ww]{3}\\.)(?=[\\p{L}\\p{N}[])" +
  "[^\\s<>\"'`{}|\\\\^\\u3000-\\u303f\\uff00-\\uff0f\\uff1a-\\uff20\\uff3b-\\uff40\\uff5b-\\uff65]+";

const PATTERNS: Record<Exclude<ExtractKind, "numbers">, RegExp> = {
  emails: new RegExp(ADDRESS, "gu"),
  urls: new RegExp(LINK, "gu"),
  hashtags: /(?<![\p{L}\p{N}_&\/])#[\p{L}\p{N}_]*[\p{L}_][\p{L}\p{N}\p{M}_]*/gu,
  mentions: /(?<![\p{L}\p{N}_@.\/])@[A-Za-z0-9_](?:[A-Za-z0-9_.]*[A-Za-z0-9_])?/gu,
};

/** Drop punctuation that follows a link in running text, such as a full stop or a closing bracket. */
export function trimUrl(url: string): string {
  const count = (mark: string, end: number) => {
    let n = 0;
    for (let i = 0; i < end; i++) if (url[i] === mark) n += 1;
    return n;
  };
  let end = url.length;
  while (end > 0) {
    const last = url[end - 1];
    // A closing bracket belongs to the link only when it was opened in there: /wiki/Pie_(food).
    const extra = (last === ")" && count(")", end) > count("(", end)) || (last === "]" && count("]", end) > count("[", end));
    if (!extra && !/[.,;:!?…”’»›*_~]/.test(last)) break;
    end -= 1;
  }
  return url.slice(0, end);
}

/** Where the matches are, in order. The language of the page only helps with a number like 1.234. */
export function findPlaces(text: string, kind: ExtractKind, limit = Infinity, language?: string): Span[] {
  if (kind === "numbers") return findNumbers(text, decimalMark(text, guessLanguage(text) ?? language), limit);
  const places: Span[] = [];
  const pattern = PATTERNS[kind];
  pattern.lastIndex = 0;
  for (let match = pattern.exec(text); match && places.length < limit; match = pattern.exec(text)) {
    const value = kind === "urls" ? trimUrl(match[0]) : match[0];
    places.push({ from: match.index, to: match.index + value.length });
  }
  return places;
}

export function findAll(text: string, kind: ExtractKind, language?: string): string[] {
  return findPlaces(text, kind, Infinity, language).map(({ from, to }) => text.slice(from, to));
}

export function extract(text: string, options: ExtractOptions, language?: string): ExtractResult {
  const found = findAll(text, options.kind, language);
  let items = found;
  if (options.unique) {
    const seen = new Set<string>();
    items = found.filter((item) => {
      // Not for links: the path of a link is case-sensitive, youtu.be/AbC and youtu.be/abc are two videos.
      const key = options.ignoreCase && options.kind !== "urls" ? item.toLowerCase() : item;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  if (options.sort) {
    if (options.kind === "numbers") {
      const mark = decimalMark(text, guessLanguage(text) ?? language);
      items = items.slice().sort((a, b) => numberValue(a, mark) - numberValue(b, mark));
    } else {
      const collator = new Intl.Collator(language, { numeric: true, sensitivity: "accent" });
      items = items.slice().sort(collator.compare);
    }
  }
  return { items, total: found.length, output: items.join(unescapeText(options.separator)) };
}
