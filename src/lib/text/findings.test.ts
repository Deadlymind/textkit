import { describe, expect, it } from "vitest";
import { curlFix, findingKinds, fixesFor, fixes, readText, toStep, type FindingKind } from "./findings";
import { runChain, runStep, withStep, type Step } from "./steps";

const kinds = (text: string) => Object.fromEntries(readText(text).map((finding) => [finding.kind, finding.count]));
const pieces = (text: string, kind: FindingKind) =>
  (readText(text).find((finding) => finding.kind === kind)?.places ?? []).map(({ from, to }) => text.slice(from, to));

const wrapped = [
  "This paragraph was broken by a program that",
  "thinks a line is over after some forty or so",
  "letters, whatever the sentence has to say about it.",
].join("\n");

/** One text for every kind of finding. */
const examples: Record<FindingKind, string> = {
  html: "<p>Pie &amp; <b>tea</b></p>",
  hidden: "Lemon\u200b tart and\u00a0tea",
  lookAlikes: "Send it to p\u0430ypal now",
  capitals: "THE PIE CLUB MEETS EVERY THURSDAY AT SEVEN. BRING A FORK.",
  hardWraps: wrapped,
  punctuationSpaces: "Bring forks , plates and tea .",
  doubledWords: "Who ate the the pie?",
  doubleSpaces: "One  pie, two   forks",
  mixedQuotes: `A “real” pie, not a "fake" one`,
  blankGaps: "One\n\n\n\nTwo\n \n\t\nThree",
  lineEnds: "butter  \nflour\t\nsugar",
  doubledLines: "butter\nflour\nbutter\n butter ",
  addresses: "mira@pie.example, tom@pie.example",
};

describe("readText", () => {
  it.each(findingKinds)("notices %s, and its own fix settles it", (kind) => {
    const text = examples[kind];
    const finding = readText(text).find((entry) => entry.kind === kind);
    expect(finding).toBeDefined();
    expect(finding?.count).toBeGreaterThan(0);
    if (kind === "addresses") return;
    const { output } = runStep(text, toStep(fixes[kind], "x"));
    expect(output).not.toBe(text);
    expect(readText(output).some((entry) => entry.kind === kind)).toBe(false);
  });

  it("counts and places them", () => {
    expect(kinds("butter\nflour\nbutter\nbutter")).toEqual({ doubledLines: 2 });
    expect(pieces("One  pie, two   forks", "doubleSpaces")).toEqual(["  ", "   "]);
    expect(pieces("Who ate the the pie?", "doubledWords")).toEqual([" the"]);
    expect(pieces("Send it to p\u0430ypal", "lookAlikes")).toEqual(["\u0430"]);
    expect(pieces("mira@pie.example, tom@pie.example", "addresses")).toEqual(["mira@pie.example", "tom@pie.example"]);
  });

  it("has nothing to say about a tidy text", () => {
    expect(readText("Everything is in order here.\n\nThe pie is “good”, it’s warm, and nobody complains.")).toEqual([]);
    expect(readText("")).toEqual([]);
    expect(readText("  \n ")).toEqual([]);
  });

  it("does not meddle with programs and tables", () => {
    expect(kinds("function a() {\n    return  1;\n}\nfunction b() {\n    return  1;\n}")).toEqual({});
    expect(kinds("name\tprice\npie\t3\npie\t3")).toEqual({});
  });

  it("does not take a list for a paragraph that was broken", () => {
    expect(kinds("butter\na very long line about the flour that we need\nsugar\nand salt")).toEqual({});
  });

  it("finds quotes only when both kinds are there", () => {
    expect(kinds("He said “yes”")).toEqual({});
    expect(kinds('He is 6\' tall and said “yes”, it is 5" long')).toEqual({});
  });

  it("offers both ways out of mixed quotes", () => {
    const text = `A “real” pie, not a "fake" one, and it's the best of them`;
    expect(runStep(text, toStep(fixes.mixedQuotes, "x")).output).toBe(`A "real" pie, not a "fake" one, and it's the best of them`);
    expect(runStep(text, toStep(curlFix, "x")).output).toBe("A “real” pie, not a “fake” one, and it’s the best of them");
  });

  it("stays quick on a long text", () => {
    const text = "Nobody had eaten the rhubarb pie.  Everybody had “heard” a \"noise\".\n".repeat(4000);
    const started = performance.now();
    const found = readText(text, 100);
    expect(performance.now() - started).toBeLessThan(3000);
    expect(found.find((finding) => finding.kind === "doubledLines")).toMatchObject({ count: 3999 });
    expect(found.every((finding) => finding.places.length <= 100)).toBe(true);
  });
});

describe("fixing everything", () => {
  it("leaves nothing to find and only a few steps", () => {
    const text = `Minutes  of the the pie club\n\n\n\nbutter  \nflour\nbutter\nIt\u200b was “good” , "really".`;
    let steps: Step[] = [];
    let now = text;
    let id = 0;
    for (let round = 0; round < 3; round++) {
      for (const fix of fixesFor(readText(now))) {
        id += 1;
        steps = withStep(text, steps, toStep(fix, `s${id}`));
        now = runChain(text, steps).output;
      }
    }
    expect(now).toBe('Minutes of the pie club\n\nbutter\nflour\nIt was "good", "really".');
    expect(readText(now)).toEqual([]);
    expect(steps.map((step) => step.tool)).toEqual(["hidden", "clean", "lines"]);
  });
});
