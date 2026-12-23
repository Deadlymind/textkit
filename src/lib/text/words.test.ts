import { describe, expect, it } from "vitest";
import { bareWord, countWords, eachWord, getWords, type WordKind } from "./words";

/** Texts with their number of words, counted by hand. */
const counted: [text: string, words: number][] = [
  ["Read https://www.example.com/wiki/Pie_(food)?lang=en before lunch.", 4],
  ["mira@pieclub.example, tom@pieclub.example, oven@pieclub.example and more people", 6],
  ["Doors 12:30, trains 9:05 and 15/01/2026", 6],
  ["1\u00a0234\u00a0567 people", 2],
  ["1\u202f234,50 €", 1],
  ["१,००,००० रुपये", 2],
  ["١٬٢٣٤٫٥٦ ريال", 2],
  ["AT&T", 1],
  ["می\u200cخواهم بروم", 2],
  ["क्\u200dष", 1],
  ["Donau\u00addampf", 1],
  ["pass\u200bword", 1],
  ["10–20 pages", 2],
  ["Don't over-think it — it's 1,000 or 3.14.", 7],
  ["T\u2011Shirt it´s 2½", 3],
  ["salt & pepper", 2],
  ["see github.com/deadlymind/textkit now", 3],
  ["and/or", 2],
  ["你好世界", 4],
  ["hello 世界", 3],
  ["www.example.com.", 1],
  ["(see https://a.example/b).", 2],
  ["https://a.example/x，然后", 3],
  ["__init__ user_name", 2],
  ["C++ and .NET", 3],
  ["¿Qué? ¡Sí!", 2],
  ["wait…what", 2],
  ["London–Paris", 2],
  ["Rock ’n’ roll", 3],
  ["col·legi", 1],
  ["Smith@home", 2],
  ["🎉 ok 👍", 1],
  ["l’homme qu’il", 2],
  ["ラーメン", 4],
];

describe("words", () => {
  it.each(counted)("%s", (text, words) => {
    expect(countWords(text)).toBe(words);
  });

  it("finds the words of scripts without gaps", () => {
    // I - love - language - Thai
    expect(getWords("ฉันรักภาษาไทย")).toEqual(["ฉัน", "รัก", "ภาษา", "ไทย"]);
    expect(getWords("红茶 tea")).toEqual(["红", "茶", "tea"]);
  });

  it("says what kind each one is, and stops when told to", () => {
    const seen: [string, WordKind][] = [];
    const text = "Tea 茶 at https://pie.example/menu, now";
    eachWord(text, (from, to, kind) => {
      seen.push([text.slice(from, to), kind]);
      return seen.length < 4;
    });
    expect(seen).toEqual([["Tea", "word"], ["茶", "sign"], ["at", "word"], ["https://pie.example/menu", "address"]]);
  });

  it("compares words without the marks nobody sees", () => {
    expect(bareWord("le\u200bmon")).toBe("lemon");
    expect(bareWord("Dampf\u00adschiff")).toBe("Dampfschiff");
    // This one belongs to its word.
    expect(bareWord("می\u200cخواهم")).toBe("می\u200cخواهم");
  });

  it("stays quick with runs that never end", () => {
    const started = performance.now();
    for (const run of ["a", "a.", "a-", "1,", "x/", "www."]) countWords(`${run.repeat(100_000)}@/`);
    expect(performance.now() - started).toBeLessThan(3000);
  });
});
