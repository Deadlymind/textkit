import { describe, expect, it } from "vitest";
import { defaultExtractOptions, extract, findAll, findPlaces, type ExtractOptions } from "./extract";

const run = (text: string, options: Partial<ExtractOptions>) => extract(text, { ...defaultExtractOptions, ...options });

describe("emails", () => {
  it("finds addresses and removes duplicates", () => {
    const text = "Write to Jo.Bloggs+news@example.co.uk, or <admin@test.io>. Again: JO.BLOGGS+news@example.co.uk; not @handle or a@b";
    const result = run(text, { kind: "emails" });
    expect(result.items).toEqual(["Jo.Bloggs+news@example.co.uk", "admin@test.io"]);
    expect(result.total).toBe(3);
    expect(result.output).toBe("Jo.Bloggs+news@example.co.uk\nadmin@test.io");
  });

  it("can keep duplicates and tell case apart", () => {
    expect(run("a@x.com A@x.com a@x.com", { kind: "emails", unique: false }).items).toHaveLength(3);
    expect(run("a@x.com A@x.com a@x.com", { kind: "emails", ignoreCase: false }).items).toEqual(["a@x.com", "A@x.com"]);
  });

  it("does not swallow a sentence's full stop", () => {
    expect(findAll("Mail me at sam@example.com.", "emails")).toEqual(["sam@example.com"]);
  });
});

describe("places", () => {
  it("says where the matches are", () => {
    const text = "Mail sam@example.com, or see https://example.com.";
    expect(findPlaces(text, "emails").map(({ from, to }) => text.slice(from, to))).toEqual(["sam@example.com"]);
    expect(findPlaces(text, "urls").map(({ from, to }) => text.slice(from, to))).toEqual(["https://example.com"]);
  });

  it("reads a very long run of letters once", () => {
    const started = performance.now();
    expect(findAll("a".repeat(200_000), "emails")).toEqual([]);
    expect(findAll("a.".repeat(100_000), "emails")).toEqual([]);
    expect(performance.now() - started).toBeLessThan(1500);
  });
});

describe("urls", () => {
  it("finds links and trims trailing punctuation", () => {
    const text = "See https://example.com/a?b=1&c=2, http://test.org. Also (www.site.io/page) and https://en.wikipedia.org/wiki/Text_(literary_theory).";
    expect(findAll(text, "urls")).toEqual([
      "https://example.com/a?b=1&c=2",
      "http://test.org",
      "www.site.io/page",
      "https://en.wikipedia.org/wiki/Text_(literary_theory)",
    ]);
  });

  it("keeps only the brackets that belong to the link", () => {
    expect(findAll("(see https://example.com/a_(b)) and [https://example.com/c]", "urls")).toEqual(["https://example.com/a_(b)", "https://example.com/c"]);
  });

  it("finds links inside Chinese and Japanese text", () => {
    expect(findAll("请看https://example.com/a。谢谢", "urls")).toEqual(["https://example.com/a"]);
  });

  it("ignores email domains and plain words", () => {
    expect(findAll("mail joe@www.example.com or read the docs", "urls")).toEqual([]);
  });
});

describe("numbers", () => {
  it("finds integers, decimals, negatives and thousands", () => {
    expect(findAll("Paid 1,250.50 for 3 items at -4.5 degrees, ref 2020-2021, v2", "numbers")).toEqual(["1,250.50", "3", "-4.5", "2020", "2021", "2"]);
  });

  it("sorts numbers by value", () => {
    expect(run("10 9 1,000 -3 2.5", { kind: "numbers", sort: true }).items).toEqual(["-3", "2.5", "9", "10", "1,000"]);
  });
});

describe("hashtags and mentions", () => {
  it("finds hashtags but not numbers or anchors in links", () => {
    expect(findAll("Loving #TextKit and #dev_tools! Issue #42, page.html#section #日本語 #2026goals", "hashtags")).toEqual(["#TextKit", "#dev_tools", "#日本語", "#2026goals"]);
  });

  it("finds mentions but not email addresses", () => {
    expect(findAll("Thanks @alice and @bob_smith. Mail carol@example.com, cc @dave.", "mentions")).toEqual(["@alice", "@bob_smith", "@dave"]);
  });
});

describe("output", () => {
  it("joins with the chosen separator", () => {
    expect(run("#a #b #c", { kind: "hashtags", separator: ", " }).output).toBe("#a, #b, #c");
    expect(run("#a #b", { kind: "hashtags", separator: "\\t" }).output).toBe("#a\t#b");
  });

  it("sorts text naturally", () => {
    expect(run("#b10 #a #b9", { kind: "hashtags", sort: true }).items).toEqual(["#a", "#b9", "#b10"]);
  });

  it("returns nothing for text with no matches", () => {
    expect(run("nothing here", { kind: "emails" })).toEqual({ items: [], total: 0, output: "" });
  });
});
