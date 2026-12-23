import { describe, expect, it } from "vitest";
import { countSentences } from "./sentences";
import { countWords } from "./count";
import { defaultLoremOptions, defaultRandomOptions, defaultSlugOptions, loremIpsum, randomText, slugify, slugifyLines } from "./generate";

describe("loremIpsum", () => {
  it("makes the requested number of words", () => {
    const text = loremIpsum({ ...defaultLoremOptions, unit: "words", count: 25 });
    expect(countWords(text)).toBe(25);
    expect(text.startsWith("Lorem ipsum dolor sit amet")).toBe(true);
  });

  it("makes the requested number of sentences", () => {
    const text = loremIpsum({ ...defaultLoremOptions, unit: "sentences", count: 7 });
    expect(countSentences(text)).toBe(7);
    expect(text.endsWith(".")).toBe(true);
  });

  it("makes the requested number of paragraphs", () => {
    const text = loremIpsum({ ...defaultLoremOptions, unit: "paragraphs", count: 4 });
    expect(text.split("\n\n")).toHaveLength(4);
  });

  it("can skip the classic opening", () => {
    expect(loremIpsum({ ...defaultLoremOptions, startWithLorem: false, seed: 3 }).startsWith("Lorem ipsum")).toBe(false);
  });

  it("wraps paragraphs in tags", () => {
    const text = loremIpsum({ ...defaultLoremOptions, count: 2, html: true });
    expect(text.split("\n")).toHaveLength(2);
    expect(text.split("\n").every((p) => p.startsWith("<p>") && p.endsWith("</p>"))).toBe(true);
  });

  it("is repeatable for a seed and different across seeds", () => {
    expect(loremIpsum({ ...defaultLoremOptions, seed: 5 })).toBe(loremIpsum({ ...defaultLoremOptions, seed: 5 }));
    expect(loremIpsum({ ...defaultLoremOptions, seed: 5 })).not.toBe(loremIpsum({ ...defaultLoremOptions, seed: 6 }));
  });

  it("clamps silly counts", () => {
    expect(countWords(loremIpsum({ ...defaultLoremOptions, unit: "words", count: 0 }))).toBe(1);
    expect(countWords(loremIpsum({ ...defaultLoremOptions, unit: "words", count: 1e9 }))).toBe(50_000);
    expect(countWords(loremIpsum({ ...defaultLoremOptions, unit: "words", count: Number.NaN }))).toBe(1);
  });
});

describe("slugify", () => {
  it("makes a URL slug", () => {
    expect(slugify("Crème Brûlée: A 10-Minute Guide!")).toBe("creme-brulee-a-10-minute-guide");
    expect(slugify("  Hello,   World  ")).toBe("hello-world");
    expect(slugify("Rock & Roll")).toBe("rock-and-roll");
    expect(slugify("Don't Stop")).toBe("dont-stop");
  });

  it("supports underscores and keeping capitals", () => {
    expect(slugify("Hello World", { ...defaultSlugOptions, separator: "_", lowercase: false })).toBe("Hello_World");
  });

  it("writes umlauts and signs the way the language of the title does", () => {
    expect(slugify("Größe & Übermut: 50 % mehr")).toBe("groesse-und-uebermut-50-prozent-mehr");
    expect(slugify("Der Käse und die Straße")).toBe("der-kaese-und-die-strasse");
    // The page is in English, the word could be from anywhere: the letters just lose their marks.
    expect(slugify("Zoë naïve")).toBe("zoe-naive");
    expect(slugify("Le pain & la crème pour tous")).toBe("le-pain-et-la-creme-pour-tous");
    // Nobody has to guess what "plus" is in Japanese.
    expect(slugify("紅茶とケーキ & コーヒー")).toBe("紅茶とケーキ-コーヒー");
  });

  it("takes the language from all titles together", () => {
    expect(slugifyLines("Käse\nDer Kuchen und die Katze\nÖl", defaultSlugOptions)).toBe("kaese\nder-kuchen-und-die-katze\noel");
  });

  it("keeps other alphabets unless ASCII only is on", () => {
    expect(slugify("Привет мир 2026")).toBe("привет-мир-2026");
    expect(slugify("Привет world 2026", { ...defaultSlugOptions, asciiOnly: true })).toBe("world-2026");
  });

  it("can drop small words", () => {
    expect(slugify("The Lord of the Rings", { ...defaultSlugOptions, removeStopWords: true })).toBe("lord-rings");
    expect(slugify("To Be or Not to Be", { ...defaultSlugOptions, removeStopWords: true })).toBe("to-be-or-not-to-be");
    expect(slugify("Don't Eat the Pie", { ...defaultSlugOptions, removeStopWords: true })).toBe("eat-pie");
    expect(slugify("Der Kuchen für die Katze", { ...defaultSlugOptions, removeStopWords: true }, "de")).toBe("kuchen-katze");
  });

  it("limits the length at a word boundary", () => {
    const options = { ...defaultSlugOptions, maxLength: 20 };
    expect(slugify("a very long title that keeps going", options)).toBe("a-very-long-title");
    expect(slugify("a very long title that keeps going", options).length).toBeLessThanOrEqual(20);
    expect(slugify("supercalifragilisticexpialidocious", { ...defaultSlugOptions, maxLength: 10 })).toBe("supercalif");
  });

  it("slugs every line", () => {
    expect(slugifyLines("First Post\n\nSecond Post!", defaultSlugOptions)).toBe("first-post\n\nsecond-post");
  });
});

describe("randomText", () => {
  it("makes lines of the requested length from the chosen characters", () => {
    const text = randomText({ ...defaultRandomOptions, length: 20, lines: 8, uppercase: false, digits: false });
    const lines = text.split("\n");
    expect(lines).toHaveLength(8);
    for (const line of lines) expect(line).toMatch(/^[a-z]{20}$/);
  });

  it("can use digits and symbols", () => {
    expect(randomText({ ...defaultRandomOptions, lowercase: false, uppercase: false, digits: true, length: 50, lines: 1 })).toMatch(/^\d{50}$/);
  });

  it("makes random words", () => {
    const text = randomText({ ...defaultRandomOptions, kind: "words", length: 6, lines: 3, uppercase: false });
    expect(text.split("\n").map((l) => l.split(" ").length)).toEqual([6, 6, 6]);
    expect(text).toMatch(/^[a-z \n]+$/);
  });

  it("adds spaces without doubling them or putting them at the ends", () => {
    const text = randomText({ ...defaultRandomOptions, spaces: true, length: 200, lines: 5 });
    for (const line of text.split("\n")) {
      expect(line).toHaveLength(200);
      expect(line).not.toMatch(/^ | $| {2}/);
    }
  });

  it("is repeatable for a seed", () => {
    expect(randomText({ ...defaultRandomOptions, seed: 9 })).toBe(randomText({ ...defaultRandomOptions, seed: 9 }));
    expect(randomText({ ...defaultRandomOptions, seed: 9 })).not.toBe(randomText({ ...defaultRandomOptions, seed: 10 }));
  });
});
