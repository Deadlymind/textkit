/**
 * Grapheme helpers. A grapheme is what a reader sees as one character: "é" typed as e + a
 * combining accent, a flag, or a family emoji made of several code points all count as one.
 */

type GraphemeSegmenter = { segment(input: string): Iterable<{ segment: string }> };

let cached: GraphemeSegmenter | null | undefined;

function segmenter(): GraphemeSegmenter | null {
  if (cached === undefined) {
    cached =
      typeof Intl !== "undefined" && "Segmenter" in Intl
        ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
        : null;
  }
  return cached;
}

/** A run of non-ASCII code units, plus the ASCII character before it (it may be the base of a combining mark). */
const NON_ASCII_RUN = /[^\r\n\x80-\uffff]?[\x80-\uffff]+/g;
const ASCII_ONLY = /^[\x00-\x7f]*$/;

/** Fallback for browsers without Intl.Segmenter: code points, minus marks and joiners. */
function approximate(run: string): string[] {
  const out: string[] = [];
  for (const ch of run) {
    if (out.length > 0 && /[\p{M}\u200d\ufe0e\ufe0f\u{1f3fb}-\u{1f3ff}]/u.test(ch)) out[out.length - 1] += ch;
    else if (out.length > 0 && out[out.length - 1].endsWith("\u200d")) out[out.length - 1] += ch;
    else out.push(ch);
  }
  return out;
}

function countRun(run: string): number {
  const seg = segmenter();
  if (!seg) return approximate(run).length;
  let n = 0;
  for (const part of seg.segment(run)) {
    void part;
    n += 1;
  }
  return n;
}

function countOccurrences(text: string, needle: string): number {
  let n = 0;
  let at = text.indexOf(needle);
  while (at !== -1) {
    n += 1;
    at = text.indexOf(needle, at + needle.length);
  }
  return n;
}

/**
 * Number of graphemes in `text`. ASCII stretches are counted by length and only the
 * non-ASCII runs go through the segmenter, so mostly-English text of several MB stays fast.
 */
export function countGraphemes(text: string): number {
  // A Windows line break (CR LF) is a single grapheme.
  let count = text.length - countOccurrences(text, "\r\n");
  NON_ASCII_RUN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = NON_ASCII_RUN.exec(text)) !== null) {
    const run = match[0];
    count += countRun(run) - run.length;
  }
  return count;
}

/** Split `text` into graphemes. */
export function splitGraphemes(text: string): string[] {
  if (ASCII_ONLY.test(text) && !text.includes("\r\n")) return text.split("");
  const seg = segmenter();
  if (!seg) return approximate(text);
  const out: string[] = [];
  for (const part of seg.segment(text)) out.push(part.segment);
  return out;
}

/** Split into lines on any of the three line-break conventions. */
export function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

/** Deterministic pseudo-random generator (mulberry32). Not suitable for secrets. */
export function createRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turn the escapes people type in a delimiter box (\n, \t, \r, \\) into the real characters. */
export function unescapeText(value: string): string {
  return value.replace(/\\(n|t|r|\\)/g, (_, c: string) => (c === "n" ? "\n" : c === "t" ? "\t" : c === "r" ? "\r" : "\\"));
}
