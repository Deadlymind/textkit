import { describe, expect, it } from "vitest";
import { readText } from "./findings";
import { defaultStepOptions, runChain, type Step } from "./steps";
import { tidy } from "./tidy";

describe("tidy", () => {
  const messy = "Bring  forks.\nBring  forks.\n\n“Now”, she said, and \"soon\", too.\nThe the\u200b end .\nThe end.";

  it("leaves nothing to fix, also what only shows after the first round", () => {
    const { output } = tidy(messy, [], "en");
    expect(readText(output).filter((finding) => finding.kind !== "addresses")).toEqual([]);
    expect(output).toBe('Bring forks.\n\n"Now", she said, and "soon", too.\nThe end.');
  });
  it("gives steps that lead to the same text", () => {
    const { steps, output } = tidy(messy, [], "en");
    expect(runChain(messy, steps, "en").output).toBe(output);
    expect(new Set(steps.map((step) => step.id)).size).toBe(steps.length);
  });
  it("goes on behind the steps that are already there", () => {
    const first: Step = { id: "own", tool: "case", options: { to: "upper" } };
    const { steps, output } = tidy("one  two", [first], "en");
    expect(steps[0]).toEqual(first);
    expect(output).toBe("ONE TWO");
  });
  it("has nothing to do with a clean text", () => {
    expect(tidy("All is well.", [], "en")).toEqual({ steps: [], output: "All is well." });
    const kept: Step = { id: "a", tool: "lines", options: defaultStepOptions.lines };
    expect(tidy("", [kept]).steps).toEqual([kept]);
  });
});
