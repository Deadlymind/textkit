import { splitGraphemes, splitLines } from "./segment";
import { eachWord } from "./words";

export type DiffMode = "line" | "word" | "char";

export interface DiffOptions {
  mode: DiffMode;
  ignoreCase: boolean;
  /** Spaces, tabs and blank lines have no say. When words are compared, line breaks have none either. */
  ignoreWhitespace: boolean;
  /** Hide long unchanged stretches and keep a little context around each change. */
  collapse: boolean;
}

export const defaultDiffOptions: DiffOptions = { mode: "line", ignoreCase: false, ignoreWhitespace: false, collapse: false };

/** -1 only in the original, 0 in both, 1 only in the changed text. */
export type Side = -1 | 0 | 1;

/** A stretch of text. For unchanged stretches `b` is given only when it differs from `a` (ignored case or spacing). */
export interface DiffPart {
  t: Side;
  a?: string;
  b?: string;
  /** Only generated context markers have this property. Never parse the user's text for them. */
  hiddenCharacters?: number;
}

export type DiffRow =
  | { t: "equal"; a: string; b: string; an: number; bn: number }
  | { t: "delete"; a: string; an: number }
  | { t: "insert"; b: string; bn: number }
  | { t: "change"; a: string; b: string; an: number; bn: number; parts?: DiffPart[] }
  | { t: "skip"; count: number };

export interface DiffStats {
  /** Lines, words or characters, whichever is compared. Punctuation and gaps are not words. */
  added: number;
  removed: number;
  unchanged: number;
  /**
   * 0 to 100: how many of the characters in both texts belong to what they share. Measured the same
   * way in every mode, and 100 only when there is no difference at all.
   */
  similarity: number;
}

export interface DiffResult {
  mode: DiffMode;
  identical: boolean;
  /** Only this text ends with a line break. No line is missing on the other side, so it is not counted as one. */
  lastBreak?: "a" | "b";
  /** Changes in word mode that only touch punctuation or gaps. */
  others?: number;
  /** True when the texts were too different to align in detail within the time limit. */
  approximate: boolean;
  stats: DiffStats;
  /** Line mode. */
  rows?: DiffRow[];
  /** Word and character modes. */
  parts?: DiffPart[];
}

/** [side, start in a, end in a, start in b, end in b] */
type Run = [Side, number, number, number, number];

const MAX_D = 4000;
const TIME_LIMIT_MS = 6000;

/**
 * Myers' shortest edit script over two integer sequences. Returns runs covering both sequences,
 * or null when the edit distance is beyond what is worth computing.
 */
function myers(a: Int32Array, b: Int32Array, aStart: number, aEnd: number, bStart: number, bEnd: number, time: number): Run[] | null {
  const n = aEnd - aStart;
  const m = bEnd - bStart;
  if (n === 0 && m === 0) return [];
  if (n === 0) return [[1, aStart, aStart, bStart, bEnd]];
  if (m === 0) return [[-1, aStart, aEnd, bStart, bStart]];
  const max = Math.min(n + m, MAX_D);
  const offset = max + 1;
  const v = new Int32Array(2 * max + 3);
  const trace: Int32Array[] = [];
  const deadline = Date.now() + time;
  let found = -1;
  for (let d = 0; d <= max; d++) {
    if ((d & 63) === 63 && Date.now() > deadline) return null;
    trace.push(v.slice(offset - d - 1, offset + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x: number;
      if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) x = v[offset + k + 1];
      else x = v[offset + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[aStart + x] === b[bStart + y]) {
        x += 1;
        y += 1;
      }
      v[offset + k] = x;
      if (x >= n && y >= m) {
        found = d;
        break;
      }
    }
    if (found >= 0) break;
  }
  if (found < 0) return null;

  // Walk back through the saved rounds to recover the path.
  const steps: Run[] = [];
  let x = n;
  let y = m;
  for (let d = found; d > 0; d--) {
    const saved = trace[d];
    const at = (k: number) => saved[k + d + 1];
    const k = x - y;
    const down = k === -d || (k !== d && at(k - 1) < at(k + 1));
    const prevK = down ? k + 1 : k - 1;
    const prevX = at(prevK);
    const prevY = prevX - prevK;
    const midX = down ? prevX : prevX + 1;
    const midY = down ? prevY + 1 : prevY;
    if (x > midX) steps.push([0, aStart + midX, aStart + x, bStart + midY, bStart + y]);
    if (down) steps.push([1, aStart + prevX, aStart + prevX, bStart + prevY, bStart + midY]);
    else steps.push([-1, aStart + prevX, aStart + midX, bStart + prevY, bStart + prevY]);
    x = prevX;
    y = prevY;
  }
  if (x > 0) steps.push([0, aStart, aStart + x, bStart, bStart + y]);
  steps.reverse();
  return steps;
}

/** Join neighbouring runs of the same kind, and put deletions before insertions inside one change. */
function tidy(runs: Run[]): Run[] {
  const out: Run[] = [];
  let i = 0;
  while (i < runs.length) {
    if (runs[i][0] === 0) {
      const last = out[out.length - 1];
      if (last && last[0] === 0) {
        last[2] = runs[i][2];
        last[4] = runs[i][4];
      } else out.push(runs[i].slice() as Run);
      i += 1;
      continue;
    }
    // A block of edits: gather it into at most one deletion and one insertion.
    const aFrom = runs[i][1];
    const bFrom = runs[i][3];
    let aTo = aFrom;
    let bTo = bFrom;
    while (i < runs.length && runs[i][0] !== 0) {
      aTo = Math.max(aTo, runs[i][2]);
      bTo = Math.max(bTo, runs[i][4]);
      i += 1;
    }
    if (aTo > aFrom) out.push([-1, aFrom, aTo, bFrom, bFrom]);
    if (bTo > bFrom) out.push([1, aTo, aTo, bFrom, bTo]);
  }
  return out;
}

/** Compare two sequences of keys. `approximate` is set when the middle could not be aligned. */
export function diffKeys(aKeys: string[], bKeys: string[], time = TIME_LIMIT_MS): { runs: Run[]; approximate: boolean } {
  const ids = new Map<string, number>();
  const encode = (keys: string[]) => {
    const out = new Int32Array(keys.length);
    for (let i = 0; i < keys.length; i++) {
      let id = ids.get(keys[i]);
      if (id === undefined) {
        id = ids.size;
        ids.set(keys[i], id);
      }
      out[i] = id;
    }
    return out;
  };
  const a = encode(aKeys);
  const b = encode(bKeys);
  let start = 0;
  const shortest = Math.min(a.length, b.length);
  while (start < shortest && a[start] === b[start]) start += 1;
  let aEnd = a.length;
  let bEnd = b.length;
  while (aEnd > start && bEnd > start && a[aEnd - 1] === b[bEnd - 1]) {
    aEnd -= 1;
    bEnd -= 1;
  }
  const runs: Run[] = [];
  if (start > 0) runs.push([0, 0, start, 0, start]);
  let approximate = false;
  const middle = myers(a, b, start, aEnd, start, bEnd, time);
  if (middle) runs.push(...middle);
  else {
    approximate = true;
    if (aEnd > start) runs.push([-1, start, aEnd, start, start]);
    if (bEnd > start) runs.push([1, aEnd, aEnd, start, bEnd]);
  }
  if (aEnd < a.length) runs.push([0, aEnd, a.length, bEnd, b.length]);
  return { runs: tidy(runs), approximate };
}

/** Gaps in one piece, everything else sign by sign: an emoji or a letter with its accents is one sign. */
function pushBetween(tokens: string[], text: string): void {
  for (const piece of text.match(/\s+|\S+/g) ?? []) {
    if (/\s/.test(piece[0])) tokens.push(piece);
    else tokens.push(...splitGraphemes(piece));
  }
}

export function tokenize(text: string, mode: DiffMode): string[] {
  if (mode === "line") return text.length === 0 ? [] : splitLines(text);
  // Graphemes keep emoji and accented letters whole; very long texts fall back to code points.
  if (mode === "char") return text.length <= 200_000 ? splitGraphemes(text) : Array.from(text);
  const tokens: string[] = [];
  let at = 0;
  eachWord(text, (from, to) => {
    if (from > at) pushBetween(tokens, text.slice(at, from));
    tokens.push(text.slice(from, to));
    at = to;
  });
  if (at < text.length) pushBetween(tokens, text.slice(at));
  return tokens;
}

const isGap = (token: string): boolean => !/\S/.test(token);
const isWord = (token: string): boolean => /[\p{L}\p{N}]/u.test(token);

/** What is compared, and what is shown for it. */
interface Pieces {
  tokens: string[];
  keys: string[];
}

/** Words or characters. When gaps have no say, each one is shown with the piece in front of it and not compared. */
function piecesOf(text: string, mode: "word" | "char", { ignoreCase, ignoreWhitespace }: Pick<DiffOptions, "ignoreCase" | "ignoreWhitespace">): Pieces {
  const all = tokenize(text, mode);
  const keyOf = (token: string) => (ignoreCase ? token.toLowerCase() : token);
  if (!ignoreWhitespace) return { tokens: all, keys: all.map(keyOf) };
  const tokens: string[] = [];
  const keys: string[] = [];
  let lead = "";
  for (const token of all) {
    if (!isGap(token)) {
      tokens.push(lead + token);
      keys.push(keyOf(token));
      lead = "";
    } else if (tokens.length) tokens[tokens.length - 1] += token;
    else lead += token;
  }
  return { tokens, keys };
}

/** Letters, digits and signs: the length of a text without its gaps. */
const weigh = (text: string): number => {
  let gaps = 0;
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) <= 32 || (text.charCodeAt(i) > 127 && /\s/.test(text[i]))) gaps += 1;
  return text.length - gaps;
};
const weighAll = (tokens: readonly string[], from = 0, to = tokens.length): number => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += weigh(tokens[i]);
  return sum;
};
function alike(shared: number, total: number, identical: boolean): number {
  if (identical) return 100;
  return total === 0 ? 0 : Math.min(99.9, (shared * 100) / total);
}

function toParts(aTokens: string[], bTokens: string[], runs: Run[]): DiffPart[] {
  return runs.map(([t, a0, a1, b0, b1]) => {
    if (t === -1) return { t, a: aTokens.slice(a0, a1).join("") };
    if (t === 1) return { t, b: bTokens.slice(b0, b1).join("") };
    const a = aTokens.slice(a0, a1).join("");
    const b = bTokens.slice(b0, b1).join("");
    return a === b ? { t, a } : { t, a, b };
  });
}

const CONTEXT_LINES = 3;
const CONTEXT_CHARS = 160;

/** Shorten long unchanged stretches of a word or character diff to a little context on each side. */
function collapseParts(parts: DiffPart[]): DiffPart[] {
  return parts.flatMap((part, i): DiffPart[] => {
    const text = part.a ?? "";
    if (part.t !== 0 || text.length <= CONTEXT_CHARS * 3) return [part];
    const first = i === 0 ? 0 : CONTEXT_CHARS;
    const last = i === parts.length - 1 ? 0 : CONTEXT_CHARS;
    const hidden = text.length - first - last;
    // With case or spacing ignored the changed text may spell the same stretch differently: keep its own spelling.
    const piece = (from: number, to?: number): DiffPart => {
      const cut = (whole: string) => (to === undefined ? whole.slice(whole.length - from) : whole.slice(from, to));
      const a = cut(text);
      const b = part.b === undefined ? a : cut(part.b);
      return a === b ? { t: 0, a } : { t: 0, a, b };
    };
    const out: DiffPart[] = [];
    if (first) out.push(piece(0, first));
    out.push({ t: 0, hiddenCharacters: hidden, a: `\n⋯ ${hidden.toLocaleString("en-US")} unchanged characters ⋯\n` });
    if (last) out.push(piece(last));
    return out;
  });
}

function collapseRows(rows: DiffRow[]): DiffRow[] {
  const keep = new Uint8Array(rows.length);
  rows.forEach((row, i) => {
    if (row.t === "equal") return;
    for (let j = Math.max(0, i - CONTEXT_LINES); j <= Math.min(rows.length - 1, i + CONTEXT_LINES); j++) keep[j] = 1;
  });
  const out: DiffRow[] = [];
  let hidden = 0;
  rows.forEach((row, i) => {
    if (keep[i]) {
      if (hidden > 0) out.push({ t: "skip", count: hidden });
      hidden = 0;
      out.push(row);
    } else hidden += 1;
  });
  if (hidden > 0) out.push({ t: "skip", count: hidden });
  return out;
}

const LONGEST_LINE = 200_000;
const DETAIL_TIME_MS = 2500;

/** Word-level detail for a pair of changed lines, when the lines are similar enough for it to help. */
function inlineParts(a: string, b: string, options: DiffOptions, time: number): { parts: DiffPart[]; shared: number } | undefined {
  if (time <= 0 || a.length > LONGEST_LINE || b.length > LONGEST_LINE) return undefined;
  const left = piecesOf(a, "word", options);
  const right = piecesOf(b, "word", options);
  const { runs, approximate } = diffKeys(left.keys, right.keys, time);
  if (approximate) return undefined;
  let shared = 0;
  for (const [t, a0, a1, b0, b1] of runs) if (t === 0) shared += weighAll(left.tokens, a0, a1) + weighAll(right.tokens, b0, b1);
  const total = weigh(a) + weigh(b);
  if (total === 0 || shared / total < 0.3) return undefined;
  return { parts: toParts(left.tokens, right.tokens, runs), shared };
}

const PAIRS = 150_000;
const RELATED = 0.4;

/**
 * Which removed line became which added one. The order stays, and the pairs have as many words in
 * common as possible, so a line put in between does not shift all the others.
 */
function pairUp(before: readonly string[], after: readonly string[], options: DiffOptions): [number, number][] {
  const n = before.length;
  const m = after.length;
  if (n === 0 || m === 0 || (n === 1 && m === 1)) return [];
  const bags = (lines: readonly string[]) =>
    lines.map((line) => {
      const words = new Map<string, number>();
      let weight = 0;
      // The beginning of a very long line says enough.
      for (const [index, key] of piecesOf(line.slice(0, 4000), "word", options).keys.entries()) {
        if (index > 400 || isGap(key)) continue;
        words.set(key, (words.get(key) ?? 0) + 1);
        weight += key.length;
      }
      return { words, weight };
    });
  const left = bags(before);
  const right = bags(after);
  const likeness = (i: number, j: number): number => {
    const [small, large] = left[i].words.size < right[j].words.size ? [left[i], right[j]] : [right[j], left[i]];
    let shared = 0;
    for (const [word, count] of small.words) shared += Math.min(count, large.words.get(word) ?? 0) * word.length;
    const total = small.weight + large.weight;
    return total ? (2 * shared) / total : 0;
  };
  // Long blocks, and those of long lines, are only searched near the diagonal.
  const words = left.reduce((sum, bag) => sum + bag.words.size, 0) / n;
  const reach = Math.min(PAIRS, (PAIRS * 20) / Math.max(1, words)) / n;
  const half = Math.max(2, Math.ceil(reach / 2), Math.abs(n - m) > reach ? 2 : Math.abs(n - m));
  const width = 2 * half + 1;
  const first = (i: number) => Math.round((i * m) / n) - half;
  const score = new Float32Array((n + 1) * width);
  const from = new Uint8Array((n + 1) * width);
  const at = (i: number, j: number): number => {
    const k = j - first(i);
    return i < 0 || j < 0 || j > m || k < 0 || k >= width ? -1 : i * width + k;
  };
  for (let i = 0; i <= n; i++) {
    for (let j = Math.max(0, first(i)); j <= Math.min(m, first(i) + width - 1); j++) {
      const here = at(i, j);
      let best = 0;
      let way = 0;
      const up = at(i - 1, j);
      const back = at(i, j - 1);
      if (up >= 0 && score[up] >= best) [best, way] = [score[up], 1];
      if (back >= 0 && score[back] > best) [best, way] = [score[back], 2];
      const both = i && j ? at(i - 1, j - 1) : -1;
      if (both >= 0) {
        const like = likeness(i - 1, j - 1);
        if (like >= RELATED && score[both] + like > best) [best, way] = [score[both] + like, 3];
      }
      if (!way && j) way = 2;
      score[here] = best;
      from[here] = way;
    }
  }
  const pairs: [number, number][] = [];
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const here = at(i, j);
    if (here < 0) break;
    if (from[here] === 3) pairs.push([--i, --j]);
    else if (from[here] === 1) i -= 1;
    else j -= 1;
  }
  return pairs.reverse();
}

function diffLines(a: string, b: string, options: DiffOptions): DiffResult {
  const left = tokenize(a, "line");
  const right = tokenize(b, "line");
  // A final line break ends the last line; it is not one more (empty) line.
  const ends = (lines: string[]) => lines.length > 1 && lines[lines.length - 1] === "";
  const [aEnds, bEnds] = [ends(left), ends(right)];
  if (aEnds) left.pop();
  if (bEnds) right.pop();
  const lastBreak = aEnds === bEnds || options.ignoreWhitespace || !a || !b ? undefined : aEnds ? "a" : "b";

  // Without a say, blank lines are left out here and put back between two lines that both texts have.
  const numbers = (lines: readonly string[]) => lines.flatMap((line, index) => (options.ignoreWhitespace && isGap(line) ? [] : [index]));
  const aAt = numbers(left);
  const bAt = numbers(right);
  const keyOf = (line: string) => {
    const key = options.ignoreWhitespace ? line.trim().replace(/\s+/g, " ") : line;
    return options.ignoreCase ? key.toLowerCase() : key;
  };
  const { runs, approximate } = diffKeys(aAt.map((at) => keyOf(left[at])), bAt.map((at) => keyOf(right[at])));

  const rows: DiffRow[] = [];
  const deadline = Date.now() + DETAIL_TIME_MS;
  let added = 0;
  let removed = 0;
  let unchanged = 0;
  let shared = 0;
  let total = 0;
  const equal = (i: number, j: number) => {
    const an = aAt[i];
    const bn = bAt[j];
    if (options.ignoreWhitespace) {
      const gap = Math.min(an - (i ? aAt[i - 1] : -1), bn - (j ? bAt[j - 1] : -1)) - 1;
      for (let k = gap; k > 0; k--) rows.push({ t: "equal", a: left[an - k], b: right[bn - k], an: an - k + 1, bn: bn - k + 1 });
    }
    rows.push({ t: "equal", a: left[an], b: right[bn], an: an + 1, bn: bn + 1 });
    unchanged += 1;
    const weight = weigh(left[an]) + weigh(right[bn]);
    shared += weight;
    total += weight;
  };
  const change = (i: number, j: number) => {
    const [an, bn] = [aAt[i], bAt[j]];
    const detail = inlineParts(left[an], right[bn], options, deadline - Date.now());
    shared += detail?.shared ?? 0;
    rows.push({ t: "change", a: left[an], b: right[bn], an: an + 1, bn: bn + 1, parts: detail?.parts });
  };
  for (let r = 0; r < runs.length; r++) {
    const [t, a0, a1, b0, b1] = runs[r];
    if (t === 0) {
      for (let i = 0; i < a1 - a0; i++) equal(a0 + i, b0 + i);
      continue;
    }
    // A deletion with the insertion behind it: some of the lines were changed, others are gone or new.
    const next = t === -1 && runs[r + 1]?.[0] === 1 ? runs[r + 1] : null;
    if (next) r += 1;
    const [aFrom, aTo, bFrom, bTo] = next ? [a0, a1, next[3], next[4]] : [a0, a1, b0, b1];
    const gone = aAt.slice(aFrom, aTo).map((at) => left[at]);
    const come = bAt.slice(bFrom, bTo).map((at) => right[at]);
    removed += gone.length;
    added += come.length;
    total += weighAll(gone) + weighAll(come);
    let i = 0;
    let j = 0;
    for (const [pi, pj] of [...pairUp(gone, come, options), [gone.length, come.length] as [number, number]]) {
      // As many lines on both sides: each stands beside the one that took its place.
      if (pi - i === pj - j) while (i < pi) change(aFrom + i++, bFrom + j++);
      while (i < pi) rows.push({ t: "delete", a: gone[i], an: aAt[aFrom + i++] + 1 });
      while (j < pj) rows.push({ t: "insert", b: come[j], bn: bAt[bFrom + j++] + 1 });
      if (pi < gone.length && pj < come.length) change(aFrom + i++, bFrom + j++);
    }
  }
  const identical = !lastBreak && added === 0 && removed === 0;
  const stats: DiffStats = { added, removed, unchanged, similarity: alike(shared, total, identical) };
  return { mode: "line", identical, approximate, ...(lastBreak ? { lastBreak } : {}), stats, rows: options.collapse ? collapseRows(rows) : rows };
}

/** Both texts have plain line breaks: whoever has read them from files knows whether their ends were the same. */
export function diffTexts(a: string, b: string, options: DiffOptions = defaultDiffOptions): DiffResult {
  const { mode } = options;
  if (mode === "line") return diffLines(a, b, options);
  const left = piecesOf(a, mode, options);
  const right = piecesOf(b, mode, options);
  const { runs, approximate } = diffKeys(left.keys, right.keys);
  let added = 0;
  let removed = 0;
  let unchanged = 0;
  let shared = 0;
  let others = 0;
  const countIn = (tokens: string[], from: number, to: number) => {
    if (mode === "char") return to - from;
    let n = 0;
    for (let i = from; i < to; i++) if (isWord(tokens[i])) n += 1;
    return n;
  };
  runs.forEach(([t, a0, a1, b0, b1], index) => {
    if (t === 0) {
      unchanged += countIn(left.tokens, a0, a1);
      shared += weighAll(left.tokens, a0, a1) + weighAll(right.tokens, b0, b1);
      return;
    }
    const gone = countIn(left.tokens, a0, a1);
    const come = countIn(right.tokens, b0, b1);
    removed += gone;
    added += come;
    // The second half of a replacement was looked at with the first.
    if (t === 1 && runs[index - 1]?.[0] === -1) return;
    const next = t === -1 && runs[index + 1]?.[0] === 1 ? runs[index + 1] : null;
    if (gone + come + (next ? countIn(right.tokens, next[3], next[4]) : 0) === 0) others += 1;
  });
  const identical = runs.every((run) => run[0] === 0);
  const stats: DiffStats = { added, removed, unchanged, similarity: alike(shared, weighAll(left.tokens) + weighAll(right.tokens), identical) };
  const parts = toParts(left.tokens, right.tokens, runs);
  return { mode, identical, approximate, ...(others ? { others } : {}), stats, parts: options.collapse ? collapseParts(parts) : parts };
}

/**
 * The comparison as plain text. Lines are prefixed with "+ ", "- " or two spaces; word and
 * character diffs use the wdiff notation, [-removed-] and {+added+}.
 */
export function formatDiff(result: DiffResult, marker?: (count: number, unit: "line" | "char") => string): string {
  if (result.rows) {
    const out: string[] = [];
    for (const row of result.rows) {
      if (row.t === "equal") out.push(`  ${row.b}`);
      else if (row.t === "delete") out.push(`- ${row.a}`);
      else if (row.t === "insert") out.push(`+ ${row.b}`);
      else if (row.t === "change") out.push(`- ${row.a}`, `+ ${row.b}`);
      else if (marker) out.push(`@@ ${marker(row.count, "line")} @@`);
      else out.push(`@@ ${row.count} unchanged line${row.count === 1 ? "" : "s"} @@`);
    }
    return out.join("\n");
  }
  return (result.parts ?? [])
    .map((p) => p.hiddenCharacters && marker ? `\n⋯ ${marker(p.hiddenCharacters, "char")} ⋯\n` : (p.t === 0 ? (p.b ?? p.a ?? "") : p.t === -1 ? `[-${p.a ?? ""}-]` : `{+${p.b ?? ""}+}`))
    .join("");
}

/** Where each change begins: the index of its first row or part. */
export function changeStarts({ rows, parts }: DiffResult): number[] {
  const starts: number[] = [];
  let before = false;
  const look = (changed: boolean, index: number) => {
    if (changed && !before) starts.push(index);
    before = changed;
  };
  rows?.forEach((row, index) => look(row.t !== "equal" && row.t !== "skip", index));
  parts?.forEach((part, index) => look(part.t !== 0, index));
  return starts;
}
