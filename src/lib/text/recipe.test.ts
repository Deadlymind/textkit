import { describe, expect, it } from "vitest";
import { defaultCleanOptions } from "./clean";
import { checkOptions, readRecipe, readRecipeLink, writeRecipe, writeRecipeLink } from "./recipe";
import { defaultStepOptions, runChain, stepTools, type Step } from "./steps";

const ids = () => {
  let n = 0;
  return () => `new${(n += 1)}`;
};
const steps: Step[] = [
  { id: "a", tool: "clean", options: { ...defaultCleanOptions, quotes: "straight" } },
  { id: "b", tool: "case", options: { to: "sentence" }, off: true },
];

describe("recipes as files", () => {
  it("come back the way they were saved", () => {
    const read = readRecipe(writeRecipe({ name: "Tidy", steps }), ids());
    expect(read).toEqual({ recipe: { id: "new3", name: "Tidy", steps: [{ ...steps[0], id: "new1" }, { ...steps[1], id: "new2" }] } });
    if ("recipe" in read) expect(runChain("“a”  b", read.recipe.steps).output).toBe('"a" b');
  });

  it("say what is wrong with a file", () => {
    expect(readRecipe("not json", ids())).toEqual({ problem: "not-json" });
    expect(readRecipe('{"name":"x"}', ids())).toEqual({ problem: "not-a-recipe" });
    expect(readRecipe("null", ids())).toEqual({ problem: "not-a-recipe" });
    expect(readRecipe('{"format":"textkit-recipe","steps":[]}', ids())).toEqual({ problem: "empty" });
    expect(readRecipe('{"format":"textkit-recipe","steps":[{"tool":"teleport"}]}', ids())).toEqual({ problem: "unknown-step" });
    expect(readRecipe('{"format":"textkit-recipe","steps":[{"tool":"toString"}]}', ids())).toEqual({ problem: "unknown-step" });
  });

  it("read a file that starts with a byte order mark", () => {
    expect(readRecipe(`\ufeff${writeRecipe({ name: "Tidy", steps })}`, ids())).toMatchObject({ recipe: { name: "Tidy" } });
  });
});

describe("recipes as links", () => {
  it("come back the way they were sent", () => {
    const every = stepTools.map((tool, index) => ({ id: `s${index}`, tool, options: defaultStepOptions[tool] }) as Step);
    for (const [name, given] of [["Tidy “quotes” 🥧", steps], ["", every]] as const) {
      const link = writeRecipeLink({ name, steps: given });
      expect(link).toMatch(/^[\w-]+$/);
      const read = readRecipeLink(link ?? "", ids());
      expect(read?.name).toBe(name);
      expect(read?.steps.map(({ id: _, ...rest }) => rest)).toEqual(given.map(({ id: _, ...rest }) => rest));
      const text = "“One”  two\r\ntwo\r\n";
      expect(runChain(text, read?.steps ?? []).output).toBe(runChain(text, given).output);
    }
  });

  it("are not made when they would be too long to send", () => {
    expect(writeRecipeLink({ name: "Long", steps: [{ id: "x", tool: "replace", options: { ...defaultStepOptions.replace, find: "a".repeat(6000) } }] })).toBeNull();
  });

  it("say so when they are broken or hold something else", () => {
    const link = writeRecipeLink({ name: "Tidy", steps }) ?? "";
    for (const wrong of ["", "%%%", link.slice(0, -5), link.slice(3), btoa("[1]"), btoa("[2,\"x\",[[\"case\",{}]]]"), btoa('[1,"x",[["teleport",{}]]]'), btoa('[1,"x",[["toString",{}]]]'), btoa('[1,"x",[7]]'), btoa('[1,"x",[]]')])
      expect(readRecipeLink(wrong, ids())).toBeNull();
  });

  it("leave the usual options out, so these must stay what they are: change them, and LINK in recipe.ts goes up by one", () => {
    expect(defaultStepOptions).toEqual({
      clean: { stripHtml: false, removeInvisible: true, quotes: "keep", normalizeDashes: false, removeAccents: false, stripEmoji: false, lineBreaks: "keep", doubledWords: false, punctuationSpaces: false, collapseSpaces: true, trimLines: true, trimIndents: false, collapseBlankLines: false },
      hidden: { zeroWidth: true, spaces: true, controls: true, direction: true, lookAlikes: true, styled: true, keepTypography: true },
      case: { to: "title" },
      lines: { split: false, splitDelimiter: ",", trim: "none", removeEmpty: false, dedupe: false, dedupeIgnoreCase: false, dedupeIgnoreWhitespace: false, dedupeKeep: "first", dedupeWithin: "text", sortBy: "none", sortDescending: false, sortIgnoreCase: true, seed: 1, reverse: false, prefix: "", suffix: "", number: false, numberStart: 1, numberSeparator: ". ", numberPad: false, join: false, joinDelimiter: ", " },
      replace: { find: "", replace: "", regex: false, caseSensitive: false, wholeWord: false, escapes: false },
      extract: { kind: "emails", unique: true, ignoreCase: true, sort: false, separator: "\\n" },
      slug: { separator: "-", lowercase: true, asciiOnly: false, removeStopWords: false, maxLength: 0 },
      reverse: { by: "characters" },
      repeat: { times: 3, separator: "\\n" },
      truncate: { limit: 100, unit: "characters", ellipsis: "…", countEllipsis: true, wordBoundary: true, perLine: false },
      wrap: { width: 80, breakLongWords: false },
    });
  });
});

describe("steps from before", () => {
  it("go on trimming both ends of a line", () => {
    const { trimIndents: _, ...old } = { ...defaultCleanOptions, trimLines: true };
    expect(checkOptions("clean", old)).toMatchObject({ trimLines: true, trimIndents: true });
    expect(checkOptions("clean", { ...old, trimLines: false })).toMatchObject({ trimLines: false, trimIndents: false });
    expect(checkOptions("clean", { ...old, trimIndents: false })).toMatchObject({ trimLines: true, trimIndents: false });
  });
  it("go on looking for copies in the whole text", () => {
    expect(checkOptions("lines", { dedupe: true })).toMatchObject({ dedupe: true, dedupeWithin: "text" });
  });
});

describe("checkOptions", () => {
  it("puts the default in place of anything missing, wrong or unknown", () => {
    expect(checkOptions("case", { to: "shouty" })).toEqual({ to: "title" });
    expect(checkOptions("wrap", { width: 1e9, breakLongWords: "yes", extra: 1 })).toEqual({ width: 10_000, breakLongWords: false });
    expect(checkOptions("truncate", { limit: Number.NaN })).toMatchObject({ limit: 100 });
    expect(checkOptions("clean", null)).toEqual(defaultCleanOptions);
    expect(checkOptions("repeat", { times: -4, separator: 5 })).toEqual({ times: 1, separator: "\\n" });
  });
});
