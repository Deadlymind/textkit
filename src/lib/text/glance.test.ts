import { describe, expect, it } from "vitest";
import { runJob } from "./engine";
import { glance, searchFor } from "./glance";

const text = [
  "minutes of  the pie club",
  "",
  "The pie was late. The pie was also cold, and nobody at all wanted a second slice of it.",
  "butter",
  "butter",
  "Write to mira@pie.example or tom@pie.example about the pie.",
].join("\n");

describe("glance", () => {
  const facts = glance(text, "en");
  it("counts what the tools would count", () => {
    // 5 + 4 + 15 + 2 + 8, an address is one word.
    expect(facts.words).toBe(34);
    // The blank one counts too, as in the counter.
    expect(facts.lines).toBe(6);
    expect(facts.repeatedLines).toBe(1);
    expect(facts.longestSentence).toBe(15);
    // Four in the sentences and two in the addresses, as a search for the word finds them.
    expect(facts.top).toEqual({ term: "pie", count: 6 });
    expect(runJob({ tool: "step", text, step: { id: "x", tool: "replace", options: searchFor("pie") } })).toMatchObject({ count: 6 });
  });
  it("knows how much would change with everything fixed", () => {
    expect(facts.troubles).toBe(2);
    // The double space in the first line, and the second butter.
    expect(facts.linesToChange).toBe(2);
  });
  it("shows the first line in other shapes", () => {
    expect(facts.title).toBe("Minutes of the Pie Club");
    expect(facts.slug).toBe("minutes-of-the-pie-club");
    expect(facts.reversed).toBe("bulc eip eht fo setunim");
  });
  it("prefers addresses, then links, then numbers", () => {
    expect(facts.found).toEqual({ kind: "emails", first: "mira@pie.example", total: 2 });
    expect(glance("See https://pie.example for 3 forks").found).toEqual({ kind: "urls", first: "https://pie.example", total: 1 });
    expect(glance("Bring 3 forks").found).toEqual({ kind: "numbers", first: "3", total: 1 });
    expect(glance("Bring forks").found).toBeNull();
  });
  it("names the first hidden character", () => {
    expect(glance("a\u200bb").hidden).toEqual({ name: { text: "Zero width space" }, total: 1 });
    expect(facts.hidden).toBeNull();
  });
  it("cuts a long first line between words", () => {
    const { title } = glance("one two three four five six seven eight nine ten eleven twelve");
    expect(title.length).toBeLessThanOrEqual(40);
    expect(title.endsWith("Eight")).toBe(true);
  });
  it("has nothing to say about an empty text", () => {
    expect(glance("")).toMatchObject({ words: 0, lines: 0, repeatedLines: 0, troubles: 0, linesToChange: 0, top: null, found: null, hidden: null, title: "", slug: "" });
  });
  it("answers through the engine too", () => {
    expect(runJob({ tool: "glance", text, language: "en" })).toEqual(facts);
  });
});
