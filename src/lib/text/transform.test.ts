import { describe, expect, it } from "vitest";
import { runJob } from "./engine";
import { countGraphemes } from "./segment";
import { defaultTruncateOptions, repeatText, reverseText, truncateText, wrapText, type TruncateOptions } from "./transform";

describe("reverseText", () => {
  it("reverses characters without breaking emoji or accents", () => {
    expect(reverseText("abc", "characters")).toBe("cba");
    expect(reverseText("a👨‍👩‍👧‍👦e\u0301🇯🇵", "characters")).toBe("🇯🇵e\u0301👨‍👩‍👧‍👦a");
  });

  it("reverses each line, the word order, or the line order", () => {
    expect(reverseText("abc\ndef", "each-line")).toBe("cba\nfed");
    expect(reverseText("one two  three\nfour five", "words")).toBe("three  two one\nfive four");
    expect(reverseText("1\n2\n3", "lines")).toBe("3\n2\n1");
  });
});

describe("repeatText", () => {
  it("repeats with a separator", () => {
    expect(repeatText("ab", 3, "")).toEqual({ output: "ababab", times: 3 });
    expect(repeatText("ab", 3, "\\n").output).toBe("ab\nab\nab");
    expect(repeatText("ab", 2, ", ").output).toBe("ab, ab");
  });

  it("clamps the count and the output size", () => {
    expect(repeatText("ab", 0, "").times).toBe(1);
    expect(repeatText("", 5, "-")).toEqual({ output: "", times: 0 });
    const big = repeatText("x".repeat(1_000_000), 50, "");
    expect(big.times).toBe(10);
    expect(big.output.length).toBe(10_000_000);
  });
});

describe("truncateText", () => {
  const run = (text: string, options: Partial<TruncateOptions>) => truncateText(text, { ...defaultTruncateOptions, ...options });

  it("leaves short text alone", () => {
    expect(run("short", { limit: 10 })).toBe("short");
    expect(run("exactly 10", { limit: 10 })).toBe("exactly 10");
  });

  it("cuts at a word boundary and counts the ellipsis", () => {
    const out = run("The quick brown fox jumps over the lazy dog", { limit: 20 });
    expect(out).toBe("The quick brown fox…");
    expect(countGraphemes(out)).toBeLessThanOrEqual(20);
  });

  it("can cut mid-word and leave the ellipsis out of the count", () => {
    expect(run("The quick brown fox", { limit: 12, wordBoundary: false })).toBe("The quick b…");
    expect(run("The quick brown fox", { limit: 12, wordBoundary: false, countEllipsis: false, ellipsis: "..." })).toBe("The quick br...");
  });

  it("cuts a single long word rather than returning nothing", () => {
    expect(run("Supercalifragilistic", { limit: 6 })).toBe("Super…");
  });

  it("counts emoji as one character", () => {
    expect(run("👨‍👩‍👧‍👦👨‍👩‍👧‍👦👨‍👩‍👧‍👦👨‍👩‍👧‍👦", { limit: 3, wordBoundary: false })).toBe("👨‍👩‍👧‍👦👨‍👩‍👧‍👦…");
  });

  it("truncates by words", () => {
    expect(run("one two three four", { unit: "words", limit: 2 })).toBe("one two…");
    expect(run("one two", { unit: "words", limit: 2 })).toBe("one two");
  });

  it("truncates each line", () => {
    expect(run("first line here\nshort\nthird line here", { limit: 8, perLine: true })).toBe("first…\nshort\nthird…");
  });
});

describe("wrapText", () => {
  it("wraps at the column and never exceeds it", () => {
    const text = "The quick brown fox jumps over the lazy dog and keeps running through the forest";
    const out = wrapText(text, { width: 20, breakLongWords: false });
    expect(out.split("\n").every((l) => l.length <= 20)).toBe(true);
    expect(out.replace(/\n/g, " ")).toBe(text);
    expect(out.split("\n")[0]).toBe("The quick brown fox");
  });

  it("keeps existing line breaks and blank lines", () => {
    expect(wrapText("aaa bbb ccc\n\nddd", { width: 7, breakLongWords: false })).toBe("aaa bbb\nccc\n\nddd");
  });

  it("leaves long words whole unless told to break them", () => {
    expect(wrapText("a verylongwordhere b", { width: 6, breakLongWords: false })).toBe("a\nverylongwordhere\nb");
    expect(wrapText("a verylongwordhere b", { width: 6, breakLongWords: true })).toBe("a very\nlongwo\nrdhere\nb");
  });

  it("keeps indentation on wrapped lines", () => {
    expect(wrapText("  one two three four", { width: 10, breakLongWords: false })).toBe("  one two\n  three\n  four");
  });

  it("measures width in visible characters", () => {
    expect(wrapText("🎉🎉🎉 🎉🎉🎉 🎉🎉🎉", { width: 7, breakLongWords: false })).toBe("🎉🎉🎉 🎉🎉🎉\n🎉🎉🎉");
  });
});

describe("engine", () => {
  it("routes every kind of job", () => {
    expect(runJob({ tool: "case", text: "hello world", id: "pascal" })).toEqual({ output: "HelloWorld" });
    expect(runJob({ tool: "reverse", text: "abc", by: "characters" }).output).toBe("cba");
    expect(runJob({ tool: "wrap", text: "a b c", options: { width: 1, breakLongWords: false } }).output).toBe("a\nb\nc");
    expect(runJob({ tool: "repeat", text: "x".repeat(6_000_000), times: 5, separator: "" }).note).toContain("Stopped at 1 repeats");
    expect(runJob({ tool: "diff", a: "a", b: "b", options: { mode: "line", ignoreCase: false, ignoreWhitespace: false, collapse: false } }).identical).toBe(false);
  });
});
