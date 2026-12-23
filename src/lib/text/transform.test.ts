import { describe, expect, it } from "vitest";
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

  it("never exceeds the limit, not even for an ending that is longer", () => {
    expect(run("The quick brown fox", { limit: 2, ellipsis: "[cut]" })).toBe("Th");
    expect(run("The quick brown fox", { limit: 0 })).toBe("");
    expect(run("The quick brown fox", { limit: 3, ellipsis: "..." })).toBe("...");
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

describe("words and lines in every script", () => {
  it("shortens by the words that the counter counts", () => {
    const words = (text: string, limit: number) => truncateText(text, { ...defaultTruncateOptions, unit: "words", limit });
    expect(words("one two — three four", 3)).toBe("one two — three…");
    expect(words("我喜欢红茶和绿茶", 5)).toBe("我喜欢红茶…");
    expect(words("one two", 2)).toBe("one two");
    // The full stop is no third word, so nothing is missing.
    expect(words("one two.", 2)).toBe("one two.");
  });

  it("shortens between words, also where no gap shows them", () => {
    // "ฉัน|รัก|ภาษา|ไทย" has 11 signs, 8 of them before the last word.
    const short = truncateText("ฉันรักภาษาไทย", { ...defaultTruncateOptions, limit: 10, wordBoundary: true });
    expect(short).toBe("ฉันรักภาษา…");
    expect(truncateText("Pie and “tea” now", { ...defaultTruncateOptions, limit: 11, wordBoundary: true })).toBe("Pie and…");
  });

  it("keeps a number and its unit on one line", () => {
    expect(wrapText("It weighs 10\u00a0kg today", { width: 12, breakLongWords: false })).toBe("It weighs\n10\u00a0kg today");
  });

  it("only takes the gap where it breaks a line", () => {
    expect(wrapText("one  two   three four", { width: 14, breakLongWords: false })).toBe("one  two\nthree four");
    expect(wrapText("a tab\there and more of it", { width: 12, breakLongWords: false })).toBe("a tab\there\nand more of\nit");
  });

  it("breaks Chinese between characters, but never before a full stop", () => {
    expect(wrapText("我喜欢红茶。他喜欢绿茶。", { width: 5, breakLongWords: false })).toBe("我喜欢红\n茶。他喜欢\n绿茶。");
  });

  it("breaks Thai between words", () => {
    expect(wrapText("ฉันรักภาษาไทย", { width: 8, breakLongWords: false }).split("\n").join("")).toBe("ฉันรักภาษาไทย");
    expect(wrapText("ฉันรักภาษาไทย", { width: 6, breakLongWords: false })).toBe("ฉันรัก\nภาษา\nไทย");
  });

  it("changes nothing but line breaks", () => {
    const text = "  A  list, “with” 10\u00a0kg — of\ttea and 我喜欢红茶。  \n\n    code  here  \nend";
    for (const width of [1, 5, 9, 20])
      for (const breakLongWords of [true, false]) expect(wrapText(text, { width, breakLongWords }).replace(/\s+/g, "")).toBe(text.replace(/\s+/g, ""));
  });
});
