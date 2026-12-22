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
    expect(findMatches("abc", { ...defaultReplaceOptions, find: "(", regex: true })).toEqual([]);
  });
});
