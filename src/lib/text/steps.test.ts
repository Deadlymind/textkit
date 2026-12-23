import { describe, expect, it } from "vitest";
import { defaultCleanOptions } from "./clean";
import { findMatches, isQuick, runJob } from "./engine";
import { defaultLineOptions } from "./lines";
import { defaultReplaceOptions } from "./replace";
import { defaultStepOptions, doesNothing, hasPattern, runChain, runStep, stepTools, withStep, type Step } from "./steps";

const lower: Step = { id: "a", tool: "case", options: { to: "lower" } };
const sort: Step = { id: "b", tool: "lines", options: { ...defaultLineOptions, sortBy: "alpha" } };
const broken: Step = { id: "c", tool: "replace", options: { ...defaultReplaceOptions, find: "(", regex: true } };

describe("runChain", () => {
  it("hands the result of each step to the next", () => {
    const { output, stages } = runChain("Pear\nAPPLE pie", [lower, sort]);
    expect(output).toBe("apple pie\npear");
    expect(stages).toEqual([
      { id: "a", words: 3, characters: 14, changed: true },
      { id: "b", words: 3, characters: 14, changed: true },
    ]);
  });

  it("gives another result in another order", () => {
    const wrap: Step = { id: "w", tool: "lines", options: { ...defaultLineOptions, prefix: "Z " } };
    expect(runChain("B\na", [lower, wrap]).output).toBe("Z b\nZ a");
    expect(runChain("B\na", [wrap, lower]).output).toBe("z b\nz a");
  });

  it("skips a step that is switched off and carries on after one that cannot run", () => {
    expect(runChain("B\na", [{ ...lower, off: true }, sort]).output).toBe("a\nB");
    const { output, stages } = runChain("B\na", [broken, sort]);
    expect(output).toBe("a\nB");
    expect(stages[0].error).toBeTruthy();
  });

  it("gives the text back when there are no steps", () => {
    expect(runChain("pie", [])).toEqual({ output: "pie", stages: [] });
  });
});

describe("steps", () => {
  it("every tool runs with its default options", () => {
    for (const tool of stepTools) {
      const step = { id: "x", tool, options: defaultStepOptions[tool] } as Step;
      expect(typeof runStep("Write to sam@pie.example", step).output).toBe("string");
    }
  });

  it("knows a step that does nothing", () => {
    expect(doesNothing({ id: "x", tool: "lines", options: defaultLineOptions })).toBe(true);
    expect(doesNothing({ id: "x", tool: "replace", options: defaultReplaceOptions })).toBe(true);
    expect(doesNothing(sort)).toBe(false);
    expect(doesNothing(lower)).toBe(false);
  });
});

/** A small text that gives every tool something to do. */
const sheet = "“The  pie” was late.\nThe pie was late.\n\n- butter  \n- flour\n- butter\nWrite to sam@pie.example or call 030 1234 at 5 p.m. and ask for the the  menu.";

describe("a text from Windows", () => {
  it.each(stepTools)("%s gives it back with its own line ends, and else as any other text", (tool) => {
    const step = { id: "x", tool, options: defaultStepOptions[tool] } as Step;
    const plain = runStep(sheet, step).output;
    expect(runStep(sheet.replaceAll("\n", "\r\n"), step).output).toBe(plain.replaceAll("\n", "\r\n"));
  });
  it("is one when most of its line ends are, so that a stray one turns none of the others", () => {
    expect(runStep("b\nc\r\na\n", sort).output).toBe("a\nb\nc\n");
    expect(runStep("b\r\nc\na\r\n", sort).output).toBe("a\r\nb\r\nc\r\n");
  });
  it("comes back as it was, letter by letter, when there is nothing to do", () => {
    const mixed = "a\r\nb\nc\rd";
    expect(runStep(mixed, { id: "x", tool: "clean", options: defaultCleanOptions }).output).toBe(mixed);
    expect(runStep(mixed, { id: "x", tool: "lines", options: defaultLineOptions }).output).toBe(mixed);
  });
  it("lets a search find line breaks", () => {
    const replace: Step = { id: "x", tool: "replace", options: { ...defaultReplaceOptions, find: "\\n", replace: "; ", regex: true } };
    expect(runStep("a\r\nb\r\nc", replace)).toMatchObject({ output: "a; b; c", count: 2 });
  });
});

describe("a chain", () => {
  const with_ = (options: Partial<typeof defaultCleanOptions>): Step => ({ id: "c", tool: "clean", options: { ...defaultCleanOptions, ...options } });
  const pool: Step[] = [
    ...stepTools.map((tool) => ({ id: tool, tool, options: defaultStepOptions[tool] }) as Step),
    with_({ quotes: "curly", doubledWords: true, lineBreaks: "unwrap" }),
    with_({ stripHtml: true, removeAccents: true, trimIndents: true, collapseBlankLines: true }),
    sort,
    { id: "r", tool: "replace", options: { ...defaultReplaceOptions, find: "(\\w+) (\\w+)", replace: "$2 $1", regex: true } },
    { id: "u", tool: "case", options: { to: "sentence" } },
  ];
  it("is the same as its tools one after another, whatever the order", () => {
    let seed = 7;
    const next = (most: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % most;
    };
    for (const text of [sheet, sheet.replaceAll("\n", "\r\n")])
      for (let round = 0; round < 60; round++) {
        const steps = Array.from({ length: 2 + next(4) }, () => pool[next(pool.length)]);
        // Three hundred copies of three hundred copies prove nothing more.
        const chain = steps.filter((step, index) => step.tool !== "repeat" || index === 0);
        const single = chain.reduce((now, step) => runStep(now, step, "en").output, text);
        expect(runChain(text, chain, "en").output).toBe(single);
      }
  });
});

describe("withStep", () => {
  const clean = (options: Partial<typeof defaultCleanOptions>, id: string): Step => ({
    id,
    tool: "clean",
    options: { ...defaultCleanOptions, removeInvisible: false, collapseSpaces: false, trimLines: false, ...options },
  });

  it("makes one step of two cleanings when that comes to the same", () => {
    const steps = withStep("a  “b” ", [clean({ collapseSpaces: true }, "1")], clean({ quotes: "straight" }, "2"));
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ id: "1", options: { collapseSpaces: true, quotes: "straight" } });
  });

  it("keeps them apart when the order matters", () => {
    // Accents first and then curly quotes is not the same as both at once for this text.
    const text = "a  b\n\n\n\nc";
    const first = clean({ lineBreaks: "remove" }, "1");
    const second = clean({ lineBreaks: "unwrap" }, "2");
    expect(runChain(text, withStep(text, [first], second)).output).toBe(runChain(text, [first, second]).output);
  });

  it("never joins with a step that is switched off, or with another tool", () => {
    expect(withStep("a  b", [{ ...clean({ collapseSpaces: true }, "1"), off: true } as Step], clean({ trimLines: true }, "2"))).toHaveLength(2);
    expect(withStep("a  b", [lower], sort)).toHaveLength(2);
  });
});

describe("engine", () => {
  it("routes every kind of job", () => {
    expect(runJob({ tool: "step", text: "hello world", step: { id: "x", tool: "case", options: { to: "pascal" } } }).output).toBe("HelloWorld");
    expect(runJob({ tool: "chain", text: "B\na", steps: [lower, sort] }).output).toBe("a\nb");
    expect(runJob({ tool: "read", text: "a  b" })).toHaveLength(1);
    expect(runJob({ tool: "readability", text: "One. Two." }).total).toBe(2);
    expect(runJob({ tool: "places", text: "a@b.example", kind: "emails" })).toEqual([{ from: 0, to: 11 }]);
    expect(runJob({ tool: "diff", a: "a", b: "b", options: { mode: "line", ignoreCase: false, ignoreWhitespace: false, collapse: false } }).identical).toBe(false);
    expect(runJob({ tool: "lorem", options: { unit: "words", count: 2, startWithLorem: true, html: false, seed: 1 } }).output).toBe("Lorem ipsum");
    expect(runJob({ tool: "step", text: "x".repeat(6_000_000), step: { id: "x", tool: "repeat", options: { times: 5, separator: "" } } })).toMatchObject({ times: 1 });
  });

  it("never runs a typed pattern in the page itself", () => {
    expect(isQuick({ tool: "step", text: "a", step: lower })).toBe(true);
    expect(isQuick({ tool: "step", text: "a", step: broken })).toBe(false);
    expect(isQuick({ tool: "chain", text: "a", steps: [lower, broken] })).toBe(false);
    expect(hasPattern([{ ...broken, off: true }])).toBe(false);
    expect(isQuick({ tool: "step", text: "a".repeat(1_000_000), step: lower })).toBe(false);
    expect(isQuick({ tool: "step", text: "a".repeat(1000), step: { id: "x", tool: "repeat", options: { times: 100_000, separator: "" } } })).toBe(false);
  });

  it("marks where a search finds something", () => {
    expect(findMatches("pie and Pie", { ...defaultReplaceOptions, find: "pie" })).toEqual([{ from: 0, to: 3 }, { from: 8, to: 11 }]);
    expect(findMatches("abc", { ...defaultReplaceOptions, find: "x*", regex: true })).toEqual([]);
    // In front of an emoji the search used to start over for ever.
    expect(findMatches("a😀bx", { ...defaultReplaceOptions, find: "x*", regex: true })).toEqual([{ from: 4, to: 5 }]);
    expect(findMatches("abc", { ...defaultReplaceOptions, find: "(", regex: true })).toEqual([]);
  });
});
