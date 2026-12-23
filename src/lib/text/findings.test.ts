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

  it.each([
    ["the end of a block of code", "```\none\n```\n\ntext\n\n```\ntwo\n```"],
    ["rulers", "One\n\n---\n\nTwo\n\n---\n\nThree"],
    ["the refrain of a song", "Row the boat along the river\nGently past the willow\nRow the boat along the river\nLife is but a pillow"],
    ["answers in a dialogue", "“Is it ready?”\n“No.”\n“And now?”\n“No.”"],
    ["equal rows of a table", "| pie | 3 |\n| tea | 2 |\n| pie | 3 |"],
    ["the gaps of French quotes", "Il a dit : « très bien » et il est parti avec nous."],
    ["a gap that French wants", "Bonjour !"],
    ["a name with the same word twice", "We flew to Bora Bora and to Baden Baden."],
    ["brackets that are no tags", "Dear <name>, a List<String> holds a<b and c>d."],
    ["no-break spaces between a number and its unit", "It weighs 10\u00a0kg and costs 1\u202f000\u00a0€."],
    ["the marks around a phone number in Arabic", "اتصل على \u202a+44 20 7946 0958\u202c غدا"],
    ["an apostrophe beside German quotes", "Sie sagte „ja“, und das war's auch schon für uns."],
    ["columns made with spaces", "Rent        800\nFood         95\nTrain        49"],
    ["spaces that break a line in Markdown", "# Pie\n\nTwo roads  \nand one pie"],
    ["an address block and a poem", "Kind regards\nMira Stone\n12 Oven Street\nPietown"],
  ])("has nothing to say about %s", (_, text) => {
    expect(kinds(text)).toEqual({});
  });

  it("finds a copy right below its twin in every text, and further down only in a list", () => {
    expect(kinds("The pie was late.\nThe pie was late.\nThe tea was not.\nThe pie was late.")).toEqual({ doubledLines: 1 });
    expect(kinds("- butter\n- flour\n- butter\n- milk")).toEqual({ doubledLines: 1 });
  });

  it("finds broken lines beside a long block of code", () => {
    const code = `\n\n\`\`\`\n${"const pie = bake();\n".repeat(20)}\`\`\`\n`;
    expect(kinds(`${wrapped}${code}`)).toEqual({ hardWraps: 2 });
  });

  it("does not take a list for a paragraph that was broken", () => {
    expect(kinds("butter\na very long line about the flour that we need\nsugar\nand salt")).toEqual({});
  });

  it("finds quotes only when both kinds are there", () => {
    expect(kinds("He said “yes”")).toEqual({});
    expect(kinds('He is 6\' tall and said “yes”, it is 5" long')).toEqual({});
  });

  it("follows the marks there are more of, and says so in its fix", () => {
    const text = "“One”, “two” and \"three\".";
    const finding = readText(text).find((entry) => entry.kind === "mixedQuotes");
    expect(finding).toMatchObject({ count: 2, fix: curlFix });
    expect(finding && runStep(text, toStep(finding.fix, "x")).output).toBe("“One”, “two” and “three”.");
    // Straight marks would take a German or French text its own.
    const german = "„Eins“, \"zwei\", \"drei\" und \"vier\" sind auch die Zahlen, die wir mit dem Kuchen haben.";
    expect(readText(german).find((entry) => entry.kind === "mixedQuotes")?.fix).toEqual(curlFix);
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

describe("what is counted", () => {
  const messy = `Minutes  of the the pie club\n\n\n\nbutter  \nflour\nbutter\nIt\u200b was “good” , "really" and “late”.\n<p>Yes</p>`;
  const { places } = { places: readText(messy) };
  it.each(places.filter(({ kind }) => kind !== "addresses").map((finding) => [finding.kind, finding] as const))("is what the fix changes: %s", (_, finding) => {
    const { output } = runStep(messy, toStep(finding.fix, "x"));
    // Settled, and nothing else has moved: whatever else there was to say is still there, as often as before.
    const rest = (text: string) => Object.entries(kinds(text)).filter(([kind]) => kind !== finding.kind);
    expect(rest(output)).toEqual(rest(messy));
  });
});

describe("fixing everything", () => {
  it("changes nothing in a text that has nothing wrong with it", () => {
    const text = "# Notes\n\n- one\n  - two\n\n```\nif x:\n    print(  1  )\n```\n\n| a | b |\n|---|---|\n| 1 | 1 |\n| 1 | 1 |\n\nIl a dit : « très bien » !";
    expect(fixesFor(readText(text))).toEqual([]);
  });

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
