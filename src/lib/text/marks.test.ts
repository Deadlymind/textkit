import { describe, expect, it } from "vitest";
import { carry, flatten } from "./marks";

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
