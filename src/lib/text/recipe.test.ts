import { describe, expect, it } from "vitest";
import { defaultCleanOptions } from "./clean";
import { checkOptions, readRecipe, writeRecipe } from "./recipe";
import { runChain, type Step } from "./steps";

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

describe("checkOptions", () => {
  it("puts the default in place of anything missing, wrong or unknown", () => {
    expect(checkOptions("case", { to: "shouty" })).toEqual({ to: "title" });
    expect(checkOptions("wrap", { width: 1e9, breakLongWords: "yes", extra: 1 })).toEqual({ width: 10_000, breakLongWords: false });
    expect(checkOptions("truncate", { limit: Number.NaN })).toMatchObject({ limit: 100 });
    expect(checkOptions("clean", null)).toEqual(defaultCleanOptions);
    expect(checkOptions("repeat", { times: -4, separator: 5 })).toEqual({ times: 1, separator: "\\n" });
  });
});
