import { splitGraphemes, splitLines } from "./segment";

export type DiffMode = "line" | "word" | "char";

export interface DiffOptions {
  mode: DiffMode;
  ignoreCase: boolean;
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
  added: number;
  removed: number;
  unchanged: number;
  /** 0 to 100: how much of the two texts is shared. */
  similarity: number;
}

export interface DiffResult {
  mode: DiffMode;
  identical: boolean;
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
function myers(a: Int32Array, b: Int32Array, aStart: number, aEnd: number, bStart: number, bEnd: number): Run[] | null {
  const n = aEnd - aStart;
  const m = bEnd - bStart;
  if (n === 0 && m === 0) return [];
  if (n === 0) return [[1, aStart, aStart, bStart, bEnd]];
  if (m === 0) return [[-1, aStart, aEnd, bStart, bStart]];
  const max = Math.min(n + m, MAX_D);
  const offset = max + 1;
  const v = new Int32Array(2 * max + 3);
  const trace: Int32Array[] = [];
  const deadline = Date.now() + TIME_LIMIT_MS;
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
export function diffKeys(aKeys: string[], bKeys: string[]): { runs: Run[]; approximate: boolean } {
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
  const middle = myers(a, b, start, aEnd, start, bEnd);
  if (middle) runs.push(...middle);
  else {
    approximate = true;
    if (aEnd > start) runs.push([-1, start, aEnd, start, start]);
    if (bEnd > start) runs.push([1, aEnd, aEnd, start, bEnd]);
  }
  if (aEnd < a.length) runs.push([0, aEnd, a.length, bEnd, b.length]);
  return { runs: tidy(runs), approximate };
}

// Marks stay with their letter: Hindi and Thai vowel signs and decomposed accents are not words of their own.
const WORD_TOKEN = /\s+|[\p{L}\p{N}_][\p{L}\p{N}\p{M}_]*|[^\s\p{L}\p{N}_]\p{M}*/gu;

export function tokenize(text: string, mode: DiffMode): string[] {
  if (mode === "line") return text.length === 0 ? [] : splitLines(text);
  if (mode === "word") return text.match(WORD_TOKEN) ?? [];
  // Graphemes keep emoji and accented letters whole; very long texts fall back to code points.
  return text.length <= 200_000 ? splitGraphemes(text) : Array.from(text);
}

function keyOf(token: string, mode: DiffMode, options: Pick<DiffOptions, "ignoreCase" | "ignoreWhitespace">): string {
  let key = token;
  if (options.ignoreWhitespace) {
    if (mode === "line") key = key.trim().replace(/\s+/g, " ");
    else if (/^\s+$/.test(key)) key = " ";
  }
  if (options.ignoreCase) key = key.toLowerCase();
  return key;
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

/** Word-level detail for a pair of changed lines, when the lines are similar enough for it to help. */
function inlineParts(a: string, b: string, options: DiffOptions): DiffPart[] | undefined {
  if (a.length > 4000 || b.length > 4000) return undefined;
  const aTokens = tokenize(a, "word");
  const bTokens = tokenize(b, "word");
  const { runs } = diffKeys(
    aTokens.map((t) => keyOf(t, "word", options)),
    bTokens.map((t) => keyOf(t, "word", options)),
  );
  let shared = 0;
  for (const [t, a0, a1] of runs) if (t === 0) for (let i = a0; i < a1; i++) if (/\S/.test(aTokens[i])) shared += 1;
  const meaningful = (tokens: string[]) => tokens.filter((t) => /\S/.test(t)).length;
  const total = Math.max(meaningful(aTokens), meaningful(bTokens));
  if (total === 0 || shared / total < 0.3) return undefined;
  return toParts(aTokens, bTokens, runs);
}

export function diffTexts(a: string, b: string, options: DiffOptions = defaultDiffOptions): DiffResult {
  const { mode } = options;
  const aTokens = tokenize(a, mode);
  const bTokens = tokenize(b, mode);
  // A final line break ends the last line on both sides; it is not one more (empty) line.
  if (mode === "line" && aTokens.length > 1 && bTokens.length > 1 && aTokens[aTokens.length - 1] === "" && bTokens[bTokens.length - 1] === "") {
    aTokens.pop();
    bTokens.pop();
  }
  const { runs, approximate } = diffKeys(
    aTokens.map((t) => keyOf(t, mode, options)),
    bTokens.map((t) => keyOf(t, mode, options)),
  );

  let added = 0;
  let removed = 0;
  let unchanged = 0;
  const visible = (tokens: string[], from: number, to: number) => {
    if (mode !== "word") return to - from;
    let n = 0;
    for (let i = from; i < to; i++) if (/\S/.test(tokens[i])) n += 1;
    return n;
  };
  for (const [t, a0, a1, b0, b1] of runs) {
    if (t === 0) unchanged += visible(aTokens, a0, a1);
    else if (t === -1) removed += visible(aTokens, a0, a1);
    else added += visible(bTokens, b0, b1);
  }
  const total = unchanged * 2 + added + removed;
  const stats: DiffStats = { added, removed, unchanged, similarity: total === 0 ? 100 : (unchanged * 2 * 100) / total };
  const identical = runs.every((r) => r[0] === 0);

  if (mode !== "line") {
    const parts = toParts(aTokens, bTokens, runs);
    return { mode, identical, approximate, stats, parts: options.collapse ? collapseParts(parts) : parts };
  }

  const rows: DiffRow[] = [];
  let detailed = 0;
  for (let r = 0; r < runs.length; r++) {
    const [t, a0, a1, b0, b1] = runs[r];
    if (t === 0) {
      for (let i = 0; i < a1 - a0; i++) rows.push({ t: "equal", a: aTokens[a0 + i], b: bTokens[b0 + i], an: a0 + i + 1, bn: b0 + i + 1 });
      continue;
    }
    const next = runs[r + 1];
    if (t === -1 && next && next[0] === 1) {
      // A deletion followed by an insertion: pair the lines up as changes.
      const pairs = Math.min(a1 - a0, next[4] - next[3]);
      for (let i = 0; i < pairs; i++) {
        const left = aTokens[a0 + i];
        const right = bTokens[next[3] + i];
        const parts = detailed < 3000 ? inlineParts(left, right, options) : undefined;
        if (parts) detailed += 1;
        rows.push({ t: "change", a: left, b: right, an: a0 + i + 1, bn: next[3] + i + 1, parts });
      }
      for (let i = a0 + pairs; i < a1; i++) rows.push({ t: "delete", a: aTokens[i], an: i + 1 });
      for (let i = next[3] + pairs; i < next[4]; i++) rows.push({ t: "insert", b: bTokens[i], bn: i + 1 });
      r += 1;
      continue;
    }
    if (t === -1) for (let i = a0; i < a1; i++) rows.push({ t: "delete", a: aTokens[i], an: i + 1 });
    else for (let i = b0; i < b1; i++) rows.push({ t: "insert", b: bTokens[i], bn: i + 1 });
  }
  return { mode, identical, approximate, stats, rows: options.collapse ? collapseRows(rows) : rows };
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
