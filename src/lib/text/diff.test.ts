import { describe, expect, it } from "vitest";
import { changeStarts, defaultDiffOptions, diffKeys, diffTexts, formatDiff, tokenize, type DiffOptions, type DiffPart } from "./diff";

const run = (a: string, b: string, options: Partial<DiffOptions> = {}) => diffTexts(a, b, { ...defaultDiffOptions, ...options });

/** Rebuild both texts from a part list, to prove nothing was lost or invented. */
function rebuild(parts: DiffPart[]) {
  let a = "";
  let b = "";
  for (const p of parts) {
    if (p.t <= 0) a += p.a ?? "";
    if (p.t === 0) b += p.b ?? p.a ?? "";
    if (p.t === 1) b += p.b ?? "";
  }
  return { a, b };
}

describe("diffKeys", () => {
  it("finds a shortest edit script", () => {
    const { runs, approximate } = diffKeys("ABCABBA".split(""), "CBABAC".split(""));
    expect(approximate).toBe(false);
    const edits = runs.filter((r) => r[0] !== 0).reduce((n, r) => n + (r[2] - r[1]) + (r[4] - r[3]), 0);
    expect(edits).toBe(5);
  });

  it("handles empty sides", () => {
    expect(diffKeys([], []).runs).toEqual([]);
    expect(diffKeys(["a"], []).runs).toEqual([[-1, 0, 1, 0, 0]]);
    expect(diffKeys([], ["a"]).runs).toEqual([[1, 0, 0, 0, 1]]);
  });

  it("covers both sequences completely and in order", () => {
    const a = "the quick brown fox jumps over the lazy dog".split(" ");
    const b = "a quick red fox leaps over the very lazy dog today".split(" ");
    let ai = 0;
    let bi = 0;
    for (const [t, a0, a1, b0, b1] of diffKeys(a, b).runs) {
      expect(a0).toBe(ai);
      expect(b0).toBe(bi);
      if (t === 0) expect(a.slice(a0, a1)).toEqual(b.slice(b0, b1));
      ai = a1;
      bi = b1;
    }
    expect(ai).toBe(a.length);
    expect(bi).toBe(b.length);
  });
});

describe("line diff", () => {
  it("reports identical texts", () => {
    const result = run("a\nb", "a\nb");
    expect(result.identical).toBe(true);
    expect(result.stats).toEqual({ added: 0, removed: 0, unchanged: 2, similarity: 100 });
  });

  it("marks added, removed and changed lines with their numbers", () => {
    const result = run("one\ntwo\nthree\nfour", "one\n2\nthree\nfour\nfive");
    expect(result.rows?.map((r) => r.t)).toEqual(["equal", "change", "equal", "equal", "insert"]);
    expect(result.rows?.[1]).toMatchObject({ t: "change", a: "two", b: "2", an: 2, bn: 2 });
    expect(result.rows?.[4]).toEqual({ t: "insert", b: "five", bn: 5 });
    expect(result.stats).toMatchObject({ added: 2, removed: 1, unchanged: 3 });
  });

  it("adds word-level detail to similar changed lines", () => {
    const result = run("The quick brown fox", "The quick red fox");
    const row = result.rows?.[0];
    expect(row?.t).toBe("change");
    if (row?.t !== "change") return;
    expect(row.parts).toEqual([{ t: 0, a: "The quick " }, { t: -1, a: "brown" }, { t: 1, b: "red" }, { t: 0, a: " fox" }]);
  });

  it("leaves out word detail when the lines have little in common", () => {
    const row = run("completely different words here", "nothing shared at all").rows?.[0];
    expect(row).toMatchObject({ t: "change" });
    if (row?.t === "change") expect(row.parts).toBeUndefined();
  });

  it("can ignore case and spacing", () => {
    expect(run("Hello  World", "hello world").identical).toBe(false);
    expect(run("Hello  World", "hello world", { ignoreCase: true }).identical).toBe(false);
    expect(run("Hello  World ", "hello world", { ignoreCase: true, ignoreWhitespace: true }).identical).toBe(true);
  });

  it("collapses long unchanged stretches", () => {
    const base = Array.from({ length: 30 }, (_, i) => `line ${i + 1}`);
    const changed = base.slice();
    changed[14] = "CHANGED";
    const rows = run(base.join("\n"), changed.join("\n"), { collapse: true }).rows ?? [];
    expect(rows.map((r) => r.t)).toEqual(["skip", "equal", "equal", "equal", "change", "equal", "equal", "equal", "skip"]);
    expect(rows[0]).toEqual({ t: "skip", count: 11 });
    expect(rows[8]).toEqual({ t: "skip", count: 12 });
  });

  it("treats an empty side as all added or all removed", () => {
    expect(run("", "a\nb").stats).toMatchObject({ added: 2, removed: 0 });
    expect(run("a\nb", "").stats).toMatchObject({ added: 0, removed: 2 });
  });
});

describe("word and character diff", () => {
  it("diffs by word", () => {
    const result = run("the quick brown fox", "the slow brown dog", { mode: "word" });
    expect(result.parts).toEqual([
      { t: 0, a: "the " },
      { t: -1, a: "quick" },
      { t: 1, b: "slow" },
      { t: 0, a: " brown " },
      { t: -1, a: "fox" },
      { t: 1, b: "dog" },
    ]);
    expect(result.stats).toMatchObject({ added: 2, removed: 2, unchanged: 2 });
  });

  it("diffs by character", () => {
    const result = run("kitten", "sitting", { mode: "char" });
    expect(rebuild(result.parts ?? [])).toEqual({ a: "kitten", b: "sitting" });
    expect(result.stats.added + result.stats.removed).toBe(5);
  });

  it("keeps emoji whole in a character diff", () => {
    const result = run("a👨‍👩‍👧‍👦b", "a👍🏽b", { mode: "char" });
    expect(result.parts).toEqual([{ t: 0, a: "a" }, { t: -1, a: "👨‍👩‍👧‍👦" }, { t: 1, b: "👍🏽" }, { t: 0, a: "b" }]);
  });

  it("keeps both spellings when case is ignored", () => {
    const result = run("Hello there", "hello THERE friend", { mode: "word", ignoreCase: true });
    expect(result.parts?.[0]).toEqual({ t: 0, a: "Hello there", b: "hello THERE" });
    expect(rebuild(result.parts ?? [])).toEqual({ a: "Hello there", b: "hello THERE friend" });
  });

  it("round-trips random edits", () => {
    let seed = 42;
    const random = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const words = ["alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta", "theta"];
    for (let round = 0; round < 40; round++) {
      const a = Array.from({ length: 5 + Math.floor(random() * 60) }, () => words[Math.floor(random() * words.length)]);
      const b = a.filter(() => random() > 0.2).flatMap((w) => (random() > 0.8 ? [w, words[Math.floor(random() * words.length)]] : [w]));
      for (const mode of ["word", "char"] as const) {
        const result = run(a.join(" "), b.join(" "), { mode });
        expect(rebuild(result.parts ?? [])).toEqual({ a: a.join(" "), b: b.join(" ") });
      }
      const lines = run(a.join("\n"), b.join("\n"));
      const left = (lines.rows ?? []).flatMap((r) => ("a" in r ? [r.a] : []));
      const right = (lines.rows ?? []).flatMap((r) => ("b" in r ? [r.b] : []));
      expect(left).toEqual(a);
      expect(right).toEqual(b);
    }
  });

  it("shortens long unchanged text when collapsed", () => {
    const filler = "word ".repeat(400);
    const result = run(`${filler}old ${filler}`, `${filler}new ${filler}`, { mode: "word", collapse: true });
    const text = (result.parts ?? []).map((p) => p.a ?? p.b ?? "").join("");
    expect(text.length).toBeLessThan(1000);
    expect(text).toContain("unchanged characters");
  });

  it("keeps both spellings beside what is hidden", () => {
    const filler = "Word ".repeat(400);
    const result = run(`${filler}old`, `${filler.toLowerCase()}new`, { mode: "word", ignoreCase: true, collapse: true });
    const beside = (result.parts ?? []).filter((part) => part.t === 0 && !part.hiddenCharacters);
    expect(beside).toHaveLength(1);
    expect(beside[0].a).toContain("Word Word");
    expect(beside[0].b).toBe(beside[0].a?.toLowerCase());
  });
});

describe("words", () => {
  const words = (a: string, b: string, options: Partial<DiffOptions> = {}) => {
    const { stats, others, identical } = run(a, b, { mode: "word", ...options });
    return { added: stats.added, removed: stats.removed, others: others ?? 0, identical };
  };
  it("takes a word with an apostrophe for one word", () => {
    expect(words("I don't know", "I cannot know")).toEqual({ added: 1, removed: 1, others: 0, identical: false });
  });
  it("does not call a comma a word", () => {
    expect(words("Eggs, milk and tea", "Eggs milk and tea")).toEqual({ added: 0, removed: 0, others: 1, identical: false });
  });
  it("finds the changed word in scripts without gaps", () => {
    expect(words("我喜欢红茶", "我喜欢绿茶")).toEqual({ added: 1, removed: 1, others: 0, identical: false });
    expect(words("ฉันรักภาษาไทย", "ฉันรักภาษาลาว")).toEqual({ added: 1, removed: 1, others: 0, identical: false });
  });
  it("can overlook where the lines end", () => {
    expect(words("one two\nthree", "one two three", { ignoreWhitespace: true })).toEqual({ added: 0, removed: 0, others: 0, identical: true });
    expect(words("one two\nthree", "one two three")).toEqual({ added: 0, removed: 0, others: 1, identical: false });
  });
});

describe("changeStarts", () => {
  it("takes neighbouring lines for one change", () => {
    // Line 2 is another one, line 5 is new, and so is line 6.
    expect(changeStarts(run("one\ntwo\nthree\nfour", "one\n2\nthree\nfour\nfive\nsix"))).toHaveLength(2);
    expect(changeStarts(run("one\ntwo", "one\ntwo"))).toEqual([]);
  });
  it("finds the same places among words, also where much was left out", () => {
    const long = Array.from({ length: 400 }, (_, index) => `w${index}`);
    const other = long.with(50, "pie").with(300, "tea");
    for (const collapse of [true, false]) expect(changeStarts(run(long.join(" "), other.join(" "), { mode: "word", collapse }))).toHaveLength(2);
    expect(changeStarts(run(long.join("\n"), other.join("\n"), { collapse: true }))).toHaveLength(2);
  });
});

describe("the smallest honest difference", () => {
  it("shows two swapped paragraphs as one of them moved", () => {
    const [one, two] = ["Pie is served at noon.", "Tea is served at four."];
    const { stats, rows = [] } = run(`${one}\n\n${two}`, `${two}\n\n${one}`);
    // One of the three lines stays where it is, whichever it may be.
    expect(stats).toMatchObject({ added: 2, removed: 2, unchanged: 1 });
    expect(rows.some((row) => row.t === "change")).toBe(false);
  });

  it("puts a changed line beside its own old version, not beside a new one", () => {
    const { rows = [] } = run("Bake the pie for an hour.\nServe.", "Wash your hands.\nBake the pie for two hours.\nServe.");
    expect(rows.map(({ t }) => t)).toEqual(["insert", "change", "equal"]);
  });

  it("does not hide a last line break, and counts no line for it", () => {
    const result = run("a\nb", "a\nb\n");
    expect(result).toMatchObject({ identical: false, lastBreak: "b", stats: { added: 0, removed: 0 } });
    expect(result.stats.similarity).toBeLessThan(100);
    expect(run("a\nb\n", "a\nb")).toMatchObject({ identical: false, lastBreak: "a" });
    expect(run("a\nb\n", "a\nb", { ignoreWhitespace: true }).identical).toBe(true);
  });

  it("gives blank lines no say when gaps are overlooked", () => {
    expect(run("a  b\n\n\nc", "a b\nc", { ignoreWhitespace: true })).toMatchObject({ identical: true, stats: { added: 0, removed: 0 } });
    expect(run("a  b\n\n\nc", "a b\nd", { ignoreWhitespace: true })).toMatchObject({ identical: false, stats: { added: 1, removed: 1 } });
  });

  it("marks one word in a line of twenty thousand", () => {
    const line = Array.from({ length: 20_000 }, (_, index) => `word${index % 977}`);
    const changed = line.with(10_000, "pie");
    const started = Date.now();
    const { rows = [], stats } = run(line.join(" "), changed.join(" "));
    expect(Date.now() - started).toBeLessThan(5000);
    expect(stats).toMatchObject({ added: 1, removed: 1 });
    const row = rows[0];
    expect(row.t === "change" && row.parts?.filter((part) => part.t !== 0).map((part) => part.a ?? part.b)).toEqual([line[10_000], "pie"]);
  });

  it("only says that two texts are alike to the last letter when they are", () => {
    const long = "The pie was good. ".repeat(4000);
    expect(run(long, `${long}!`, { mode: "char" }).stats.similarity).toBeLessThan(100);
    expect(run(long, long, { mode: "char" }).stats.similarity).toBe(100);
  });
});

describe("large inputs", () => {
  it("compares 200,000 lines with a few edits quickly", () => {
    const lines = Array.from({ length: 200_000 }, (_, i) => `row ${i} ${(i * 7919) % 1000}`);
    const changed = lines.slice();
    changed[500] = "edited";
    changed.splice(100_000, 3);
    changed.push("appended");
    const started = Date.now();
    const result = run(lines.join("\n"), changed.join("\n"), { collapse: true });
    expect(Date.now() - started).toBeLessThan(5000);
    expect(result.approximate).toBe(false);
    expect(result.stats).toMatchObject({ added: 2, removed: 4 });
  });
});

describe("formatDiff", () => {
  it("writes a line diff with markers", () => {
    expect(formatDiff(run("a\nb\nc", "a\nB\nc\nd"))).toBe("  a\n- b\n+ B\n  c\n+ d");
  });

  it("writes a word diff in wdiff notation", () => {
    expect(formatDiff(run("big red car", "big blue car", { mode: "word" }))).toBe("big [-red-]{+blue+} car");
  });
});

describe("tokenize", () => {
  it("splits words, spaces and punctuation", () => {
    expect(tokenize("Hi, there  you", "word")).toEqual(["Hi", ",", " ", "there", "  ", "you"]);
  });

  it("returns no lines for empty text", () => {
    expect(tokenize("", "line")).toEqual([]);
    expect(tokenize("a\r\nb", "line")).toEqual(["a", "b"]);
  });
});
