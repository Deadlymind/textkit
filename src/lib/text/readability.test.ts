import { describe, expect, it } from "vitest";
import { guessLanguage } from "./language";
import { countSyllables, readability, skyline } from "./readability";

describe("guessLanguage", () => {
  it("knows a language by its small words", () => {
    expect(guessLanguage("Who has eaten the pie that was on the table?")).toBe("en");
    expect(guessLanguage("Wer hat den Kuchen gegessen, der auf dem Tisch stand?")).toBe("de");
    expect(guessLanguage("Qui a mangé la tarte qui était sur la table ?")).toBe("fr");
    expect(guessLanguage("¿Quién se ha comido la tarta que estaba en la mesa?")).toBe("es");
    expect(guessLanguage("Кто съел пирог, который был на столе и в печи?")).toBe("ru");
    expect(guessLanguage("Хто з'їв пиріг, який був на столі і в печі?")).toBe("uk");
  });

  it("knows some by their script and gives up on short texts", () => {
    expect(guessLanguage("テーブルの上のパイを食べたのは誰ですか")).toBe("ja");
    expect(guessLanguage("谁吃了桌子上的馅饼")).toBe("zh");
    expect(guessLanguage("누가 파이를 먹었나요")).toBe("ko");
    expect(guessLanguage("Pie")).toBeNull();
    expect(guessLanguage("12 34 56")).toBeNull();
  });
});

describe("countSyllables", () => {
  it("counts English syllables", () => {
    const expected: Record<string, number> = { pie: 1, time: 1, table: 2, wanted: 2, asked: 1, rhubarb: 2, minutes: 2, volcano: 3, opened: 2, everybody: 5, station: 2, the: 1 };
    for (const [word, count] of Object.entries(expected)) expect([word, countSyllables(word)]).toEqual([word, count]);
  });

  it("counts the syllables of other languages", () => {
    expect(countSyllables("Donnerstag", "de")).toBe(3);
    expect(countSyllables("jueves", "es")).toBe(2);
    expect(countSyllables("aéreo", "es")).toBe(4);
    expect(countSyllables("пирог", "ru")).toBe(2);
    expect(countSyllables("fourchette", "fr")).toBe(2);
  });
});

describe("readability", () => {
  const text = "The oven is hot. We put the pie in and we wait for the clock to tell us that it is done. Then we eat.";
  const result = readability(text);

  it("measures every sentence and says where it is", () => {
    expect(result.sentences.map((sentence) => sentence.words)).toEqual([4, 18, 3]);
    expect(text.slice(result.sentences[2].from, result.sentences[2].to)).toBe("Then we eat.");
    expect(result).toMatchObject({ total: 3, words: 25, longest: 18, median: 4, cut: false });
    expect(result.average).toBeCloseTo(25 / 3);
  });

  it("finds short words and sentences easy", () => {
    expect(result.lix).toBeCloseTo(25 / 3);
    expect(result.ease?.language).toBe("en");
    expect(result.ease?.score).toBeGreaterThan(90);
  });

  it("finds long words and sentences hard", () => {
    const hard = readability(
      "The aforementioned organisational restructuring necessitates considerable additional administrative documentation of all the responsibilities that were previously distributed among the participating departmental representatives.",
    );
    expect(hard.lix).toBeGreaterThan(60);
    expect(hard.ease?.score).toBeLessThan(10);
  });

  it("does not invent scores", () => {
    expect(readability("")).toMatchObject({ total: 0, lix: null, ease: null });
    expect(readability("今日はとても良い天気です。散歩に行きましょう。")).toMatchObject({ total: 2, lix: null, ease: null });
    expect(readability("Pie.").ease).toBeNull();
  });

  it("groups thousands of sentences into columns", () => {
    const { sentences } = readability("One two. One two three. ".repeat(500));
    const columns = skyline(sentences, 100);
    expect(columns.length).toBeLessThanOrEqual(100);
    expect(columns[0]).toEqual({ first: 0, last: 9, words: 3 });
    expect(columns.at(-1)?.last).toBe(sentences.length - 1);
  });
});
