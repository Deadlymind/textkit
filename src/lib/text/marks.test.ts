import { describe, expect, it } from "vitest";
import { carry, flatten, partsOf } from "./marks";

describe("flatten", () => {
  it("leaves separate marks alone", () => {
    expect(
      flatten(
        [
          { kind: "a", places: [{ from: 1, to: 3 }] },
          { kind: "b", places: [{ from: 5, to: 6 }] },
        ],
        10,
      ),
    ).toEqual([
      { from: 1, to: 3, kinds: ["a"] },
      { from: 5, to: 6, kinds: ["b"] },
    ]);
  });
  it("cuts a mark inside another one into three pieces", () => {
    expect(
      flatten(
        [
          { kind: "line", places: [{ from: 0, to: 10 }] },
          { kind: "gap", places: [{ from: 4, to: 6 }] },
        ],
        10,
      ),
    ).toEqual([
      { from: 0, to: 4, kinds: ["line"] },
      { from: 4, to: 6, kinds: ["line", "gap"] },
      { from: 6, to: 10, kinds: ["line"] },
    ]);
  });
  it("keeps marks that touch apart and drops what lies outside the text", () => {
    expect(
      flatten(
        [
          {
            kind: "a",
            places: [
              { from: 0, to: 2 },
              { from: 2, to: 4 },
              { from: 9, to: 12 },
              { from: 20, to: 22 },
            ],
          },
        ],
        10,
      ),
    ).toEqual([
      { from: 0, to: 2, kinds: ["a"] },
      { from: 2, to: 4, kinds: ["a"] },
      { from: 9, to: 10, kinds: ["a"] },
    ]);
  });
});

describe("carry", () => {
  const marks = [
    { from: 0, to: 2 },
    { from: 6, to: 8 },
  ];
  it("moves the marks behind an insertion", () => {
    expect(carry(marks, "aa bb cc", "aa XXbb cc")).toEqual([
      { from: 0, to: 2 },
      { from: 8, to: 10 },
    ]);
  });
  it("drops a mark whose words were changed", () => {
    expect(carry(marks, "aa bb cc", "aa bb cXc")).toEqual([{ from: 0, to: 2 }]);
  });
  it("survives an emptied text", () => {
    expect(carry(marks, "aa bb cc", "")).toEqual([]);
    expect(carry(marks, "aa bb cc", "aa bb cc")).toEqual(marks);
  });
});

describe("partsOf", () => {
  const paragraph = (index: number) => `${"word ".repeat(30 + (index % 7) * 10)}${index}`;
  const text = Array.from({ length: 40 }, (_, index) => paragraph(index)).join("\n\n");
  const gaps = [...text.matchAll(/word \d+|\n+/g)].map(({ index, 0: found }) => ({ from: index, to: index + found.length }));
  const pieces = flatten([{ kind: "gap", places: gaps }, { kind: "all", places: [{ from: 10, to: text.length - 10 }] }], text.length);

  it("leaves nothing out and puts every mark where it was", () => {
    const parts = partsOf(text, pieces);
    expect(parts.length).toBeGreaterThan(5);
    expect(parts.map((part) => part.text).join("")).toBe(text);
    const drawn = (list: readonly { from: number; to: number; kinds: string[] }[], words: string) => list.map(({ from, to, kinds }) => `${kinds.join("+")}:${words.slice(from, to)}`).join("");
    // A mark across a cut comes in two pieces: without the seams both read the same.
    const plain = (out: string) => out.replace(/(?:gap\+all|all\+gap|gap|all):/g, "");
    expect(plain(parts.map((part) => drawn(part.pieces, part.text)).join(""))).toBe(plain(drawn(pieces, text)));
    for (const part of parts) for (const { from, to } of part.pieces) expect(from >= 0 && to > from && to <= part.text.length).toBe(true);
  });

  it("begins each part with a paragraph, so that typing into one leaves the others alone", () => {
    const before = partsOf(text, []).map((part) => part.text);
    const after = partsOf(text.replace("word word", "word wo rd"), []).map((part) => part.text);
    for (const part of before) expect(part.startsWith("word")).toBe(true);
    expect(after.filter((part) => !before.includes(part))).toHaveLength(1);
  });

  it("also cuts a text without blank lines, and one without any lines not at all", () => {
    expect(partsOf("a line of words\n".repeat(1000), []).length).toBeGreaterThan(5);
    expect(partsOf("word ".repeat(1000), [])).toHaveLength(1);
    expect(partsOf("", [])).toEqual([{ text: "", pieces: [], before: 0 }]);
  });
});
