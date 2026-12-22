import { describe, expect, it } from "vitest";
import { analyzeText, countWords, defaultCountOptions, formatDuration, keywordDensity, getWords, smsInfo, xWeightedLength } from "./count";
import { countGraphemes, splitGraphemes, unescapeText } from "./segment";
import { countSentences } from "./sentences";

describe("graphemes", () => {
  it("counts plain text by length", () => {
    expect(countGraphemes("")).toBe(0);
    expect(countGraphemes("hello world")).toBe(11);
  });

  it("counts emoji, flags and joined sequences as one", () => {
    expect(countGraphemes("👍")).toBe(1);
    expect(countGraphemes("👍🏽")).toBe(1);
    expect(countGraphemes("🇫🇷")).toBe(1);
    expect(countGraphemes("👨‍👩‍👧‍👦")).toBe(1);
    expect(countGraphemes("a👨‍👩‍👧‍👦b")).toBe(3);
    expect(countGraphemes("1️⃣")).toBe(1);
  });

  it("counts a letter with a combining accent as one", () => {
    expect(countGraphemes("e\u0301")).toBe(1);
    expect(countGraphemes("cafe\u0301")).toBe(4);
    expect(countGraphemes("café")).toBe(4);
    expect(countGraphemes("naïve résumé")).toBe(12);
  });

  it("counts a Windows line break once", () => {
    expect(countGraphemes("a\r\nb")).toBe(3);
    expect(countGraphemes("é\r\né")).toBe(3);
  });

  it("splits into graphemes", () => {
    expect(splitGraphemes("abc")).toEqual(["a", "b", "c"]);
    expect(splitGraphemes("a👍🏽e\u0301")).toEqual(["a", "👍🏽", "e\u0301"]);
  });

  it("agrees with the segmenter on mixed text", () => {
    const text = "Größe 10 — “quoted” 日本語 text 🎉🎉 done\r\nnext";
    const expected = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].length;
    expect(countGraphemes(text)).toBe(expected);
  });

  it("reads typed escapes", () => {
    expect(unescapeText("a\\tb\\n")).toBe("a\tb\n");
    expect(unescapeText("\\\\n")).toBe("\\n");
  });
});

describe("words", () => {
  it("counts simple words", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
    expect(countWords("The quick brown fox")).toBe(4);
  });

  it("keeps contractions, hyphenated words and numbers together", () => {
    expect(getWords("Don't over-think it — it's 1,000 or 3.14.")).toEqual(["Don't", "over-think", "it", "it's", "1,000", "or", "3.14"]);
  });

  it("ignores punctuation and emoji", () => {
    expect(countWords("Hello, world! 🎉 ... ???")).toBe(2);
  });

  it("counts accented and non-Latin words", () => {
    expect(countWords("Привет мир")).toBe(2);
    expect(countWords("naïve café")).toBe(2);
  });

  it("counts each Chinese or Japanese character", () => {
    expect(countWords("你好世界")).toBe(4);
    expect(countWords("hello 世界")).toBe(3);
  });
});

describe("sentences", () => {
  it("counts sentences ending in different marks", () => {
    expect(countSentences("One. Two! Three? Four…")).toBe(4);
    expect(countSentences("No terminator")).toBe(1);
    expect(countSentences("")).toBe(0);
  });

  it("does not split on abbreviations, initials or decimals", () => {
    expect(countSentences("Dr. Smith paid $3.50 to J. K. Rowling, e.g. yesterday.")).toBe(1);
  });

  it("treats line breaks as sentence ends", () => {
    expect(countSentences("A heading\nA sentence follows. And another")).toBe(3);
  });

  it("does not count stray punctuation", () => {
    expect(countSentences("Wait... ... what?!")).toBe(2);
  });

  it("knows how sentences end in other scripts", () => {
    expect(countSentences("كيف حالك؟ أنا بخير. شكرا!")).toBe(3);
    expect(countSentences("یہ ایک جملہ ہے۔ یہ دوسرا ہے۔")).toBe(2);
    expect(countSentences("यह एक वाक्य है। यह दूसरा है॥")).toBe(2);
    expect(countSentences("今日は晴れです。「本当？」はい！")).toBe(3);
  });

  it("knows shortened words of other languages, and lets etc. end a sentence", () => {
    expect(countSentences("Das ist z.B. Obst bzw. Gemüse. Gut.")).toBe(2);
    expect(countSentences("Bring plates, forks etc. Then sit down.")).toBe(2);
    expect(countSentences("Bring plates, forks etc. and sit down.")).toBe(1);
  });

  it("reads a long run of dots once", () => {
    const started = performance.now();
    expect(countSentences(`${".".repeat(100_000)}x`)).toBe(1);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

describe("analyzeText", () => {
  const stats = analyzeText("Hello world.\n\nSecond paragraph here, with more words. Done!\n");

  it("reports the headline numbers", () => {
    expect(stats.words).toBe(9);
    expect(stats.characters).toBe(60);
    expect(stats.charactersNoSpaces).toBe(50);
    expect(stats.sentences).toBe(3);
    expect(stats.paragraphs).toBe(2);
    // The final line break ends the third line; it does not start a fourth.
    expect(stats.lines).toBe(3);
    expect(stats.longestWord).toBe("paragraph");
  });

  it.each(["\n", "\r\n", "\r"])("counts blank lines and treats a final %j as a terminator", (eol) => {
    expect(analyzeText("one" + eol).lines).toBe(1);
    expect(analyzeText("one" + eol + eol).lines).toBe(2);
    expect(analyzeText(["one", "", "two"].join(eol)).lines).toBe(3);
  });

  it("works out reading and speaking time", () => {
    const long = analyzeText("word ".repeat(476), { ...defaultCountOptions, readingWpm: 238, speakingWpm: 119 });
    expect(long.readingSeconds).toBeCloseTo(120);
    expect(long.speakingSeconds).toBeCloseTo(240);
  });

  it("handles empty text", () => {
    const empty = analyzeText("");
    expect(empty).toMatchObject({ characters: 0, words: 0, sentences: 0, paragraphs: 0, lines: 0, bytes: 0 });
  });

  it("counts UTF-8 bytes", () => {
    expect(analyzeText("aé€😀").bytes).toBe(1 + 2 + 3 + 4);
  });

  it("counts emoji once in the character totals", () => {
    const s = analyzeText("hi 👨‍👩‍👧‍👦 🇯🇵");
    expect(s.characters).toBe(6);
    expect(s.charactersNoSpaces).toBe(4);
  });
});

describe("keywordDensity", () => {
  const words = getWords("The cat sat on the mat. The cat ran. A dog sat.");

  it("ranks single words and can skip stop words", () => {
    const rows = keywordDensity(words, { keywordSize: 1, excludeStopWords: true, minWordLength: 2 });
    expect(rows.slice(0, 2)).toEqual([
      { term: "cat", count: 2, percent: (2 / 12) * 100 },
      { term: "sat", count: 2, percent: (2 / 12) * 100 },
    ]);
    expect(rows.find((r) => r.term === "the")).toBeUndefined();
  });

  it("includes stop words when asked", () => {
    const rows = keywordDensity(words, { keywordSize: 1, excludeStopWords: false, minWordLength: 1 });
    expect(rows[0]).toMatchObject({ term: "the", count: 3 });
  });

  it("leaves out the common words of the language the text is in", () => {
    const german = getWords("Der Kuchen und der Tee und die Torte.");
    expect(keywordDensity(german, { keywordSize: 1, excludeStopWords: true, minWordLength: 2 }, 40, "de").map((row) => row.term)).toEqual(["kuchen", "tee", "torte"]);
  });

  it("finds repeated phrases", () => {
    const rows = keywordDensity(words, { keywordSize: 2, excludeStopWords: false, minWordLength: 1 });
    expect(rows[0]).toMatchObject({ term: "the cat", count: 2 });
  });
});

describe("limits", () => {
  it("sizes a GSM text message", () => {
    expect(smsInfo("Hello")).toEqual({ encoding: "GSM-7", units: 5, segments: 1, perSegment: 160 });
    expect(smsInfo("a".repeat(161))).toMatchObject({ encoding: "GSM-7", segments: 2, perSegment: 153 });
    expect(smsInfo("€")).toMatchObject({ encoding: "GSM-7", units: 2 });
  });

  it("switches to Unicode for emoji and other alphabets", () => {
    expect(smsInfo("Hi 😀")).toEqual({ encoding: "Unicode", units: 5, segments: 1, perSegment: 70 });
    expect(smsInfo("я".repeat(71))).toMatchObject({ encoding: "Unicode", segments: 2, perSegment: 67 });
  });

  it("weighs a post the way X does", () => {
    expect(xWeightedLength("hello")).toBe(5);
    expect(xWeightedLength("hi 😀")).toBe(5);
    expect(xWeightedLength("see https://example.com/a/very/long/path?with=query")).toBe(4 + 23);
    expect(xWeightedLength("日本")).toBe(4);
    // A keycap is one emoji; a plain © is an ordinary character; the full stop after a link is not part of it.
    expect(xWeightedLength("1️⃣")).toBe(2);
    expect(xWeightedLength("© 2026")).toBe(6);
    expect(xWeightedLength("Look: https://example.com/a.")).toBe(6 + 23 + 1);
  });

  it("formats durations", () => {
    expect(formatDuration(0)).toBe("0 sec");
    expect(formatDuration(45)).toBe("45 sec");
    expect(formatDuration(80)).toBe("1 min 20 sec");
    expect(formatDuration(120)).toBe("2 min");
    expect(formatDuration(3900)).toBe("1 hr 5 min");
  });
});
