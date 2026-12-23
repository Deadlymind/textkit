import { describe, expect, it } from "vitest";
import { defaultExtractOptions, extract, findAll } from "./extract";
import { decimalMark, firstNumber, numberValue } from "./numbers";

/** Texts with the numbers that a reader sees in them. */
const read: [text: string, numbers: string[]][] = [
  ["Es kostet 1.234,56 Euro oder 3,5 mal so viel, am 3.5.2026.", ["1.234,56", "3,5", "3", "5", "2026"]],
  ["Es sind −7 Grad, nachts –12,5 Grad.", ["−7", "–12,5"]],
  ["1\u202f234,5 kg", ["1\u202f234,5"]],
  ["1'234.50 CHF", ["1'234.50"]],
  ["v1.2.3 is out", ["1", "2", "3"]],
  ["Paid 1,250.50 for 3 items at -4.5 degrees, ref 2020-2021, v2", ["1,250.50", "3", "-4.5", "2020", "2021", "2"]],
  ["10 9 1,000 -3 2.5", ["10", "9", "1,000", "-3", "2.5"]],
  ["10 000 € et 1 234,50 €", ["10 000", "1 234,50"]],
  ["(1990 –1995)", ["1990", "1995"]],
  [".5 and 1e6 and 2.5E-3", [".5", "1e6", "2.5E-3"]],
  ["٣٫٥ كجم", ["٣٫٥"]],
  ["9 100 200", ["9", "100", "200"]],
  ["in 2020 500 people", ["2020", "500"]],
  ["1,2,3", ["1", "2", "3"]],
  ["Seite 12, 13 und 14", ["12", "13", "14"]],
  ["Er kam auf Platz 3. Dann ging er.", ["3"]],
  ["192.168.1.1", ["192", "168", "1", "1"]],
];

describe("numbers", () => {
  it.each(read)("%s", (text, numbers) => {
    expect(findAll(text, "numbers")).toEqual(numbers);
  });

  it("sorts German prices by what they are worth", () => {
    const text = "1.000.000 Euro\n1.200,00 Euro\n3,5\n3,25\n900,50";
    expect(extract(text, { ...defaultExtractOptions, kind: "numbers", sort: true }).items).toEqual(["3,25", "3,5", "900,50", "1.200,00", "1.000.000"]);
  });

  it("knows which mark stands before the decimals: by the numbers, else by the language", () => {
    expect(decimalMark("3,5 and 1.200", "en")).toBe(",");
    expect(decimalMark("um 12.30 Uhr kostet es 1.200 Euro", "de")).toBe(",");
    expect(decimalMark("1.200", "en")).toBe(".");
    expect(numberValue("1.234", ",")).toBe(1234);
    expect(numberValue("1,234", ",")).toBe(1.234);
    expect(numberValue("1,234", ".")).toBe(1234);
  });

  it("reads the first number of a line", () => {
    const lines: [string, number][] = [["−3", -3], ["-€12.00", -12], ["1,234.5 total", 1234.5], ["item-12", 12], ["1e6", 1_000_000], ["१२", 12], ["1'234.50", 1234.5], [".5", 0.5]];
    for (const [line, value] of lines) expect(firstNumber(line), line).toBe(value);
    expect(firstNumber("none here")).toBeNaN();
  });
});
