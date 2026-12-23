import { describe, expect, it } from "vitest";
import { buildPattern, defaultReplaceOptions, expandTemplate, findAndReplace, type ReplaceOptions } from "./replace";

const run = (text: string, options: Partial<ReplaceOptions>) => findAndReplace(text, { ...defaultReplaceOptions, ...options });

describe("plain text", () => {
  it("replaces every occurrence, ignoring case by default", () => {
    const result = run("Cat cat CAT concat", { find: "cat", replace: "dog" });
    expect(result.output).toBe("dog dog dog condog");
    expect(result.count).toBe(4);
  });

  it("can match case", () => {
    expect(run("Cat cat CAT", { find: "cat", replace: "dog", caseSensitive: true }).output).toBe("Cat dog CAT");
  });

  it("can match whole words only", () => {
    const result = run("cat concat cat's category", { find: "cat", replace: "dog", wholeWord: true });
    expect(result.output).toBe("dog concat dog's category");
    expect(result.count).toBe(2);
  });

  it("knows where a word ends in Hindi, and that Chinese has no edges to look for", () => {
    // क is a letter of its own only once: in कि and की it carries a vowel.
    expect(run("कि क की", { find: "क", replace: "x", wholeWord: true })).toMatchObject({ output: "कि x की", count: 1 });
    expect(run("红茶和绿茶", { find: "茶", replace: "x", wholeWord: true }).count).toBe(2);
    expect(run("naïve cafe\u0301 cafe", { find: "cafe", replace: "x", wholeWord: true }).output).toBe("naïve cafe\u0301 x");
    expect(run("It costs $5 or $50", { find: "$5", replace: "x", wholeWord: true }).output).toBe("It costs x or $50");
  });

  it("treats special characters literally", () => {
    expect(run("a.b a+b (a) $1 a-b", { find: "a.b", replace: "x" }).output).toBe("x a+b (a) $1 a-b");
    expect(run("1+1=2", { find: "1+1", replace: "$&$1" }).output).toBe("$&$1=2");
    expect(run("a-b [c]", { find: "-", replace: "+" }).output).toBe("a+b [c]");
    expect(run("a-b [c]", { find: "[c]", replace: "d" }).output).toBe("a-b d");
  });

  it("reads escapes only when asked", () => {
    expect(run("a\tb", { find: "\\t", replace: ", " }).output).toBe("a\tb");
    expect(run("a\tb", { find: "\\t", replace: "\\n", escapes: true }).output).toBe("a\nb");
  });

  it("does nothing with an empty search", () => {
    expect(run("abc", { find: "", replace: "x" })).toEqual({ output: "abc", count: 0, matches: [], error: undefined });
  });

  it("can delete", () => {
    expect(run("a, b, c", { find: ", ", replace: "" }).output).toBe("abc");
  });
});

describe("regular expressions", () => {
  it("supports groups in the replacement", () => {
    expect(run("2026-12-18", { regex: true, find: "(\\d+)-(\\d+)-(\\d+)", replace: "$3/$2/$1" }).output).toBe("18/12/2026");
    expect(run("John Smith", { regex: true, find: "(?<first>\\w+) (?<last>\\w+)", replace: "$<last>, $<first>" }).output).toBe("Smith, John");
  });

  it("anchors work per line", () => {
    expect(run("a\nb\nc", { regex: true, find: "^", replace: "> " }).output).toBe("> a\n> b\n> c");
    expect(run("a  \nb ", { regex: true, find: "\\s+$", replace: "" }).output).toBe("a\nb");
  });

  it("reads \\n and \\t in the replacement", () => {
    expect(run("a,b", { regex: true, find: ",", replace: "\\n" }).output).toBe("a\nb");
  });

  it.each([
    ["(unclosed", "openGroup"],
    ["closed)", "closeGroup"],
    ["[a-z", "openClass"],
    ["[z-a]", "range"],
    ["*", "repeat"],
    ["a{3,1}", "order"],
    ["(?<a>x)(?<a>y)", "groupName"],
    ["\\p{Pie}", "property"],
    ["a\\", "ending"],
    ["unmatched[", "openClass"],
  ])("says what is wrong with %s instead of throwing", (find, error) => {
    expect(run("abc", { regex: true, find, replace: "" })).toMatchObject({ output: "abc", count: 0, error });
  });

  it("accepts escapes that strict mode rejects", () => {
    expect(buildPattern({ ...defaultReplaceOptions, regex: true, find: "a\\-b" }).pattern).toBeInstanceOf(RegExp);
    expect(run("a-b", { regex: true, find: "a\\-b", replace: "ok" }).output).toBe("ok");
  });

  it("understands Unicode classes", () => {
    expect(run("héllo wörld", { regex: true, find: "\\p{L}+", replace: "X" }).output).toBe("X X");
  });

  it("combines whole word with a pattern", () => {
    expect(run("cat cats bobcat", { regex: true, find: "cats?", replace: "X", wholeWord: true }).output).toBe("X X bobcat");
  });

  it("handles matches of zero length", () => {
    expect(run("abc", { regex: true, find: "", replace: "-" }).output).toBe("abc");
    expect(run("abc", { regex: true, find: "(?=b)", replace: "-" }).output).toBe("a-bc");
    expect(run("a😀b", { regex: true, find: "x*", replace: "-" })).toMatchObject({ output: "-a-😀-b-", count: 4 });
  });
});

describe("preview", () => {
  it("lists matches with their line and context", () => {
    const result = run("first line\nthe cat sat\nanother cat", { find: "cat", replace: "dog" });
    expect(result.matches).toEqual([
      { line: 2, before: "the ", match: "cat", after: " sat", replacement: "dog" },
      { line: 3, before: "another ", match: "cat", after: "", replacement: "dog" },
    ]);
  });

  it("caps the preview but still counts everything", () => {
    const result = run("a".repeat(1000), { find: "a", replace: "b" });
    expect(result.count).toBe(1000);
    expect(result.matches).toHaveLength(200);
    expect(result.output).toBe("b".repeat(1000));
  });

  it("shows the expanded replacement", () => {
    const result = run("x=1", { regex: true, find: "(\\w)=(\\d)", replace: "$2=$1" });
    expect(result.matches[0].replacement).toBe("1=x");
  });
});

describe("expandTemplate", () => {
  it("matches the built-in behaviour", () => {
    const input = "say hello world now";
    const pattern = /(h\w+) (?<second>w\w+)/;
    for (const template of ["$1-$2", "[$&]", "$$1", "$`|$'", "$<second>", "$3", "$01", "$10"]) {
      const m = pattern.exec(input)!;
      const ours = input.slice(0, m.index) + expandTemplate(template, m[0], m.slice(1), m.groups, m.index, input) + input.slice(m.index + m[0].length);
      expect(ours, template).toBe(input.replace(pattern, template));
    }
  });
});
