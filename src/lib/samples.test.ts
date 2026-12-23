import { readdirSync, readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { setDictionary } from "../i18n";
import { recipeSample, sampleFor } from "./samples";
import { cleanText, defaultCleanOptions, unwrapLines } from "./text/clean";

const folder = "public/locales";
const languages = ["en", ...readdirSync(folder).map((file) => file.replace(".json", ""))];

/** The first text a visitor sees in a tool has to show what the tool does, in every language. */
describe.each(languages)("the samples in %s", (language) => {
  const speak = () => setDictionary(language, language === "en" ? {} : JSON.parse(readFileSync(`${folder}/${language}.json`, "utf8")));
  afterAll(() => setDictionary("en", {}));

  it("have a paragraph that the cleaner puts together", () => {
    speak();
    const parts = sampleFor("text-cleaner", language).split("\n\n");
    const cleaned = unwrapLines(parts.join("\n\n")).text.split("\n\n");
    expect(parts[1]).toContain("\n");
    expect(cleaned[1]).not.toContain("\n");
    expect(cleaned.filter((part, index) => index !== 1 && part !== parts[index])).toEqual([]);
  });

  it("have a page of a book that comes back as it was printed", () => {
    speak();
    const clean = (text: string) => cleanText(text, { ...defaultCleanOptions, lineBreaks: "unwrap" }).output;
    expect(clean(recipeSample("pdf", language))).toBe(clean(sampleFor("word-counter", language)));
  });
});
