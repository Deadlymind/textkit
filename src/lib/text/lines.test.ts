import { describe, expect, it } from "vitest";
import { defaultLineOptions, numberLines, processLines, removeDuplicateLines, shuffleLines, sortLines, type LineOptions } from "./lines";
import { firstNumber } from "./numbers";

const run = (text: string, options: Partial<LineOptions>) => processLines(text, { ...defaultLineOptions, ...options });

describe("sortLines", () => {
  it("sorts A to Z and Z to A", () => {
    expect(sortLines(["pear", "Apple", "banana"], "alpha", { ignoreCase: true })).toEqual(["Apple", "banana", "pear"]);
    expect(sortLines(["pear", "Apple", "banana"], "alpha", { ignoreCase: true, descending: true })).toEqual(["pear", "banana", "Apple"]);
  });

  it("sorts naturally, so 10 comes after 9", () => {
    expect(sortLines(["file10", "file9", "file1"], "alpha")).toEqual(["file1", "file10", "file9"]);
    expect(sortLines(["file10", "file9", "file1"], "natural")).toEqual(["file1", "file9", "file10"]);
  });

  it("sorts by length and keeps equal lines in order", () => {
    expect(sortLines(["ccc", "a", "bb", "dd"], "length")).toEqual(["a", "bb", "dd", "ccc"]);
    expect(sortLines(["ccc", "a", "bb", "dd"], "length", { descending: true })).toEqual(["ccc", "bb", "dd", "a"]);
  });

  it("measures length in visible characters", () => {
    expect(sortLines(["👨‍👩‍👧‍👦", "ab"], "length")).toEqual(["👨‍👩‍👧‍👦", "ab"]);
  });

  it("sorts by number and leaves lines without one at the end", () => {
    expect(sortLines(["10 apples", "no number", "-2.5 degrees", "1,000 items", "3"], "numeric")).toEqual([
      "-2.5 degrees",
      "3",
      "10 apples",
      "1,000 items",
      "no number",
    ]);
    expect(sortLines(["2", "x", "10"], "numeric", { descending: true })).toEqual(["10", "2", "x"]);
  });

  it("reads the first number in a line", () => {
    expect(firstNumber("Chapter 12: intro")).toBe(12);
    expect(firstNumber("1,234.5 total")).toBe(1234.5);
    expect(firstNumber("nothing")).toBeNaN();
  });

  it("shuffles the same way for the same seed", () => {
    const lines = Array.from({ length: 50 }, (_, i) => String(i));
    const once = shuffleLines(lines, 7);
    expect(once).toEqual(shuffleLines(lines, 7));
    expect(once).not.toEqual(lines);
    expect(once).not.toEqual(shuffleLines(lines, 8));
    expect(once.slice().sort()).toEqual(lines.slice().sort());
  });
});

describe("removeDuplicateLines", () => {
  const lines = ["Apple", "apple", " apple ", "Pear", "Apple"];

  it("removes exact duplicates", () => {
    expect(removeDuplicateLines(lines)).toEqual(["Apple", "apple", " apple ", "Pear"]);
  });

  it("can ignore case and spacing", () => {
    expect(removeDuplicateLines(lines, { ignoreCase: true })).toEqual(["Apple", " apple ", "Pear"]);
    expect(removeDuplicateLines(lines, { ignoreCase: true, ignoreWhitespace: true })).toEqual(["Apple", "Pear"]);
  });

  it("keeps the blank lines between paragraphs", () => {
    expect(removeDuplicateLines(["a", "", "b", "", "a"])).toEqual(["a", "", "b", ""]);
    expect(removeDuplicateLines(["a", "", "b", "", "a"], { keep: "last" })).toEqual(["", "b", "", "a"]);
  });

  it("can keep the last copy", () => {
    expect(removeDuplicateLines(["a", "b", "a", "c"], { keep: "last" })).toEqual(["b", "a", "c"]);
  });
});

describe("processLines", () => {
  it("returns the text unchanged when nothing is switched on", () => {
    expect(run("b\na\n\nb\n", {}).output).toBe("b\na\n\nb\n");
  });

  it("reports what happened", () => {
    const result = run("b\n\na\nb\n\n", { removeEmpty: true, dedupe: true, sortBy: "alpha" });
    expect(result).toEqual({ output: "a\nb\n", linesIn: 5, linesOut: 2, emptyRemoved: 2, duplicatesRemoved: 1 });
  });

  it("trims", () => {
    expect(run("  a  \n b", { trim: "both" }).output).toBe("a\nb");
    expect(run("  a  ", { trim: "start" }).output).toBe("a  ");
    expect(run("  a  ", { trim: "end" }).output).toBe("  a");
  });

  it("adds a prefix and suffix", () => {
    expect(run("a\nb", { prefix: "- ", suffix: ";" }).output).toBe("- a;\n- b;");
    expect(run("a\nb", { prefix: "\\t" }).output).toBe("\ta\n\tb");
  });

  it("numbers lines", () => {
    expect(run("a\nb", { number: true }).output).toBe("1. a\n2. b");
    expect(numberLines(Array.from({ length: 10 }, () => "x"), 1, ") ", true)[0]).toBe("01) x");
    expect(run("a\nb", { number: true, numberStart: 5, numberSeparator: "\\t" }).output).toBe("5\ta\n6\tb");
  });

  it("puts the sign of a negative number before the zeros", () => {
    expect(numberLines(["a", "b", "c"], -1, " ", true)).toEqual(["-1 a", "0 b", "1 c"]);
    expect(numberLines(Array.from({ length: 12 }, () => "x"), -1, " ", true)[0]).toBe("-01 x");
  });

  it("sorts by the rules of the chosen language", () => {
    expect(processLines("ö\nz\no", { ...defaultLineOptions, sortBy: "alpha" }, "de").output).toBe("o\nö\nz");
    expect(processLines("ö\nz\no", { ...defaultLineOptions, sortBy: "alpha" }, "sv").output).toBe("o\nz\nö");
  });

  it("reverses the order", () => {
    expect(run("1\n2\n3", { reverse: true }).output).toBe("3\n2\n1");
  });

  it("splits on a delimiter and joins with another", () => {
    expect(run("a, b,c", { split: true, splitDelimiter: ",", trim: "both" }).output).toBe("a\nb\nc");
    expect(run("a\nb\nc", { join: true, joinDelimiter: " | " }).output).toBe("a | b | c");
    expect(run("a;b;a", { split: true, splitDelimiter: ";", dedupe: true, join: true, joinDelimiter: ";" }).output).toBe("a;b");
  });

  it("understands Windows line endings", () => {
    expect(run("b\r\na\r\n", { sortBy: "alpha" }).output).toBe("a\nb\n");
  });

  it("handles empty input", () => {
    expect(run("", { sortBy: "alpha", number: true })).toMatchObject({ output: "", linesIn: 0, linesOut: 0 });
  });

  it("runs the steps in a fixed order", () => {
    const result = run(" b \n\n a \n b \n", { trim: "both", removeEmpty: true, dedupe: true, sortBy: "alpha", number: true, join: true, joinDelimiter: ", " });
    expect(result.output).toBe("1. a, 2. b");
  });
});
