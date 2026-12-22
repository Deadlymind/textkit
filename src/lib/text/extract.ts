import { unescapeText } from "./segment";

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

const PATTERNS: Record<ExtractKind, RegExp> = {
  emails: /[\p{L}\p{N}_%+-]+(?:\.[\p{L}\p{N}_%+-]+)*@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu,
  urls: /(?<![\p{L}\p{N}@.])(?:(?:https?|ftp):\/\/|www\.)[^\s<>"'`{}|\\^]+/giu,
  numbers: /(?:(?<![\p{L}\p{N}])-)?(?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)(?:\.\d+)?|(?<![\p{L}\p{N}.])-?\.\d+/gu,
  hashtags: /(?<![\p{L}\p{N}_&\/])#[\p{L}\p{N}_]*[\p{L}_][\p{L}\p{N}\p{M}_]*/gu,
  mentions: /(?<![\p{L}\p{N}_@.\/])@[A-Za-z0-9_](?:[A-Za-z0-9_.]*[A-Za-z0-9_])?/gu,
};

/** Drop punctuation that follows a link in running text, such as a full stop or a closing bracket. */
function trimUrl(url: string): string {
  let out = url;
  for (;;) {
    const last = out[out.length - 1];
    if (/[.,;:!?…”’»›]/.test(last)) out = out.slice(0, -1);
    else if (last === ")" && !out.includes("(")) out = out.slice(0, -1);
    else if (last === "]" && !out.includes("[")) out = out.slice(0, -1);
    else break;
  }
  return out;
}

export function findAll(text: string, kind: ExtractKind): string[] {
  const found = text.match(PATTERNS[kind]) ?? [];
  return kind === "urls" ? found.map(trimUrl).filter((u) => u.length > 4) : found;
}

export function extract(text: string, options: ExtractOptions): ExtractResult {
  const found = findAll(text, options.kind);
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
      const value = (s: string) => Number(s.replace(/,/g, ""));
      items = items.slice().sort((a, b) => value(a) - value(b));
    } else {
      const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "accent" });
      items = items.slice().sort(collator.compare);
    }
  }
  return { items, total: found.length, output: items.join(unescapeText(options.separator)) };
}
