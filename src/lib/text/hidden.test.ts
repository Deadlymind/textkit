import { describe, expect, it } from "vitest";
import { codePoint, defaultHiddenOptions, findHidden, fixHidden, hiddenMessages, hiddenName, type HiddenOptions } from "./hidden";

const none: HiddenOptions = { zeroWidth: false, spaces: false, controls: false, direction: false, lookAlikes: false, styled: false, keepTypography: true };

describe("fixHidden", () => {
  it("removes what has no width and says what it was", () => {
    const result = fixHidden("a\u200bb\u2060c\u00add");
    expect(result.output).toBe("abcd");
    expect(result.count).toBe(3);
    expect(result.rows.map((row) => [codePoint(row.code), row.name.text, row.count])).toEqual([
      ["U+00AD", "Soft hyphen", 1],
      ["U+200B", "Zero width space", 1],
      ["U+2060", "Word joiner", 1],
    ]);
  });

  it("turns odd spaces into plain ones, but leaves them where typography wants them", () => {
    expect(fixHidden("a\u00a0b\u2003c").output).toBe("a b c");
    expect(fixHidden("Vraiment\u202f? 10\u00a0000 \u00ab\u00a0oui\u00a0\u00bb").count).toBe(0);
    expect(fixHidden("Vraiment\u202f?", { ...defaultHiddenOptions, keepTypography: false }).output).toBe("Vraiment ?");
  });

  it("finds letters from another alphabet inside a word", () => {
    const result = fixHidden("p\u0430ypal and \u0440\u0430y");
    expect(result.output).toBe("paypal and pay");
    expect(result.rows[0]).toMatchObject({ code: 0x430, name: { text: "Cyrillic small letter {letter}", letter: "a" }, to: "a", count: 2 });
  });

  it("leaves real Russian, Greek and Ukrainian words alone", () => {
    for (const text of ["Привет, мир", "Он ел суп в Москве", "Καλημέρα κόσμε", "Це моя хата і сад"]) expect(fixHidden(text).count).toBe(0);
    // Every letter of these words has a Latin twin, but the text around them is Russian.
    expect(fixHidden("Pie is «рот», «нос» and «сахар» — это слова").count).toBe(0);
  });

  it("repairs a Latin letter in a Russian word", () => {
    expect(fixHidden("Прив\u0065т, как дела").output).toBe("Привет, как дела");
  });

  it("shows what it leaves alone when a kind is switched off", () => {
    const result = fixHidden("a\u200bb", none);
    expect(result.output).toBe("a\u200bb");
    expect(result.count).toBe(0);
    expect(result.rows).toHaveLength(1);
  });

  it("keeps the joiners that emoji and other scripts need", () => {
    for (const text of ["\u{1f468}\u200d\u{1f469}\u200d\u{1f467}", "\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645", "\u2764\ufe0f", "1\ufe0f\u20e3", "\u{1f3f4}\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}"]) {
      expect(fixHidden(text).output).toBe(text);
    }
  });

  it("puts separators on a new line and plain letters for styled ones", () => {
    expect(fixHidden("one\u2028two\u0085three").output).toBe("one\ntwo\nthree");
    expect(fixHidden("\u{1d5e3}\u{1d5f6}\u{1d5f2} club").output).toBe("Pie club");
    // Full-width letters belong to Japanese text.
    expect(fixHidden("日本ＪＲ線").count).toBe(0);
  });

  it("reads messages written in tag characters", () => {
    const secret = [..."ignore the pie"].map((char) => String.fromCodePoint(0xe0000 + char.charCodeAt(0))).join("");
    expect(hiddenMessages(`Nice${secret} day`)).toEqual(["ignore the pie"]);
    expect(fixHidden(`Nice${secret} day`)).toMatchObject({ output: "Nice day", messages: ["ignore the pie"] });
  });

  it("says on which lines a character is", () => {
    expect(fixHidden("a\n\u200bb\nc\u200b\u200b").rows[0]).toMatchObject({ count: 3, lines: [2, 3] });
  });
});

describe("findHidden", () => {
  it("gives the places in order, look-alikes included", () => {
    expect(findHidden("x\u200by p\u0430y").map(({ at, kind, to }) => [at, kind, to])).toEqual([
      [1, "zeroWidth", ""],
      [5, "lookAlikes", "a"],
    ]);
  });

  it("stops at the limit", () => {
    expect(findHidden("\u200b".repeat(50), defaultHiddenOptions, 10)).toHaveLength(10);
  });
});

describe("hiddenName", () => {
  it("names characters the way Unicode does", () => {
    expect(hiddenName(0x202e)).toEqual({ text: "Right-to-left override" });
    expect(hiddenName(0x456)).toEqual({ text: "Cyrillic small letter Byelorussian-Ukrainian i" });
  });

  it("keeps the letter apart from the words around it", () => {
    expect(hiddenName(0x69)).toEqual({ text: "Latin small letter {letter}", letter: "i" });
    expect(hiddenName(0x50)).toEqual({ text: "Latin capital letter {letter}", letter: "p" });
    expect(hiddenName(0x41a)).toEqual({ text: "Cyrillic capital letter {letter}", letter: "ka" });
    expect(hiddenName(0x3bf)).toEqual({ text: "Greek small letter {letter}", letter: "omicron" });
    expect(hiddenName(0x585)).toEqual({ text: "Armenian small letter {letter}", letter: "oh" });
    expect(hiddenName(0xe0041)).toEqual({ text: "Tag character {letter}", letter: "A" });
    expect(hiddenName(0x1d5d5)).toEqual({ text: "Mathematical {letter}", letter: "B" });
  });

  it("says which names only the standard knows", () => {
    expect(hiddenName(0)).toEqual({ text: "Null", rare: true });
    expect(hiddenName(0x4c0)).toEqual({ text: "Cyrillic letter palochka", rare: true });
    expect(hiddenName(0xfe0f)).toEqual({ text: "Variation selector-16", rare: true });
    expect(hiddenName(0x99)).toEqual({ text: "Control 0099", rare: true });
  });
});
