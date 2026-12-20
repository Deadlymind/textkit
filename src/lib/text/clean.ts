export interface CleanOptions {
  stripHtml: boolean;
  removeInvisible: boolean;
  normalizeQuotes: boolean;
  normalizeDashes: boolean;
  removeAccents: boolean;
  stripEmoji: boolean;
  /** keep: leave line breaks alone. unwrap: rejoin hard-wrapped paragraphs. remove: put everything on one line. */
  lineBreaks: "keep" | "unwrap" | "remove";
  collapseSpaces: boolean;
  trimLines: boolean;
  collapseBlankLines: boolean;
}

export const defaultCleanOptions: CleanOptions = {
  stripHtml: false,
  removeInvisible: true,
  normalizeQuotes: false,
  normalizeDashes: false,
  removeAccents: false,
  stripEmoji: false,
  lineBreaks: "keep",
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

/** Turn &amp;, &#8217; and &#x2019; style entities into the characters they stand for. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const point = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      if (!Number.isFinite(point) || point <= 0 || point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) return whole;
      return String.fromCodePoint(point);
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
    // A tag is a name, then nothing or a space and attributes: "Jane <jane@example.com>" and <https://x.com>
    // are text, and used to be deleted.
    .replace(/<\/?[a-z][a-z0-9:-]*(?:\s[^<>]*)?\/?>|<!doctype[^>]*>/gi, () => {
      tags += 1;
      return "";
    });
  return { text: decodeEntities(text), tags };
}

const ZWNJ_SCRIPTS =
  "\\p{Script=Arabic}\\p{Script=Devanagari}\\p{Script=Bengali}\\p{Script=Gujarati}\\p{Script=Gurmukhi}\\p{Script=Kannada}\\p{Script=Malayalam}\\p{Script=Tamil}\\p{Script=Telugu}\\p{Script=Sinhala}";

const INVISIBLE = new RegExp(
  [
    // Control characters other than tab and line breaks.
    "[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f-\\u009f]",
    // Zero-width space, word joiner, byte order mark, soft hyphen, Mongolian vowel separator.
    "[\\u200b\\u2060\\ufeff\\u00ad\\u180e]",
    // Direction marks and embeddings.
    "[\\u200e\\u200f\\u061c\\u202a-\\u202e\\u2066-\\u2069]",
    // Invisible operators and tag characters.
    "[\\u2061-\\u2064]",
    // Zero-width joiner, unless it is gluing an emoji sequence together.
    // ... or joining letters in a script that needs it (Sinhala and Bengali conjuncts).
    `(?<![\\p{Extended_Pictographic}\\ufe0f\\u{1f3fb}-\\u{1f3ff}${ZWNJ_SCRIPTS}])\\u200d`,
    `\\u200d(?![\\p{Extended_Pictographic}${ZWNJ_SCRIPTS}])`,
    // Zero-width non-joiner, unless it sits inside a word in a script that needs it.
    `(?<![${ZWNJ_SCRIPTS}])\\u200c`,
    `\\u200c(?![${ZWNJ_SCRIPTS}])`,
  ].join("|"),
  "gu",
);

const ODD_SPACES = /[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g;

/** Delete characters that take no space on screen, and turn non-breaking and other unusual spaces into plain ones. */
export function removeInvisible(text: string): { text: string; count: number } {
  let count = 0;
  const out = text
    .replace(INVISIBLE, () => {
      count += 1;
      return "";
    })
    .replace(ODD_SPACES, () => {
      count += 1;
      return " ";
    });
  return { text: out, count };
}

export function normalizeQuotes(text: string): { text: string; count: number } {
  let count = 0;
  // Not the backtick: it marks code, as in `npm i`.
  const out = text.replace(/[‘’‚‛′‹›´]|[“”„‟″«»]/g, (ch) => {
    count += 1;
    return "‘’‚‛′‹›´".includes(ch) ? "'" : '"';
  });
  return { text: out, count };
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

const LIST_ITEM = /^\s*(?:[-*•‣◦▪]|\d{1,3}[.)]|[a-zA-Z][.)])\s/;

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
    if (!open || blank || LIST_ITEM.test(line) || /^(?:\t| {4,})/.test(line)) {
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
    parts.push(/[\p{L}]-$/u.test(head) && /^\p{Ll}/u.test(tail) ? tail : ` ${tail}`);
  }
  flush();
  return { text: out.join("\n"), count };
}

export function cleanText(text: string, options: CleanOptions): CleanResult {
  const steps: CleanResult["steps"] = [];
  const anyOn = Object.entries(options).some(([key, value]) => (key === "lineBreaks" ? value !== "keep" : value === true));
  if (!anyOn || text.length === 0) return { output: text, steps };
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
  if (options.normalizeQuotes) {
    const r = normalizeQuotes(out);
    out = r.text;
    record("normalizeQuotes", "Quotes straightened", r.count);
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
  if (options.collapseSpaces) {
    let count = 0;
    out = out.replace(/[ \t]{2,}|\t/g, () => {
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
    out = out.replace(/\n{3,}/g, () => {
      count += 1;
      return "\n\n";
    });
    record("collapseBlankLines", "Blank-line gaps reduced", count);
  }
  return { output: out, steps };
}
