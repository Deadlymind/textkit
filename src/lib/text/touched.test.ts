import { describe, expect, it } from "vitest";
import { cleanText, defaultCleanOptions, type CleanOptions } from "./clean";
import { defaultLineOptions, processLines, type LineOptions } from "./lines";
import { findTouched } from "./touched";

const off: CleanOptions = { ...defaultCleanOptions, removeInvisible: false, collapseSpaces: false, trimLines: false };
const cleaning = (text: string, options: Partial<CleanOptions>, language?: string) => findTouched(text, { id: "a", tool: "clean", options: { ...off, ...options } }, language);
const lines = (text: string, options: Partial<LineOptions>) => findTouched(text, { id: "a", tool: "lines", options: { ...defaultLineOptions, ...options } });
/** The words under the marks. */
const words = (text: string, layers: ReturnType<typeof findTouched>) => layers.map(({ places }) => places.map(({ from, to }) => text.slice(from, to)));
/** The text without what is marked. */
const without = (text: string, layers: ReturnType<typeof findTouched>) => {
  const gone = new Set(layers.flatMap(({ places }) => places.flatMap(({ from, to }) => Array.from({ length: to - from }, (_, index) => from + index))));
  return [...Array(text.length).keys()].filter((at) => !gone.has(at)).map((at) => text[at]).join("");
};

describe("what a clean-up touches", () => {
  const text = `  Café — “naïve”  “so” it's "it"\u200b …  a\u00a0b\tthe the end , 🎉 yes  \n  three\nlines\n\n \n\n  Done `;

  it("marks nothing when everything is off", () => {
    expect(cleaning(text, {})).toEqual([]);
  });
  const single: [string, Partial<CleanOptions>][] = [
    ["hidden characters", { removeInvisible: true }],
    ["curly quotes", { quotes: "straight" }],
    ["straight quotes", { quotes: "curly" }],
    ["dashes", { normalizeDashes: true }],
    ["accents", { removeAccents: true }],
    ["emoji", { stripEmoji: true }],
    ["wrapped lines", { lineBreaks: "unwrap" }],
    ["doubled words", { doubledWords: true }],
    ["gaps before commas", { punctuationSpaces: true }],
    ["wide gaps", { collapseSpaces: true }],
    ["the ends of lines", { trimLines: true }],
    ["the starts of lines", { trimIndents: true }],
    ["blank lines", { collapseBlankLines: true }],
  ];
  it.each(single)("marks as many places as it changes: %s", (_, options) => {
    const [step] = cleanText(text, { ...off, ...options }).steps;
    const places = cleaning(text, options).flatMap((layer) => layer.places);
    expect(step.count).toBeGreaterThan(0);
    expect(places).toHaveLength(step.count);
  });
  it("marks exactly what goes when nothing takes its place", () => {
    const options: Partial<CleanOptions> = { stripEmoji: true, doubledWords: true, punctuationSpaces: true, collapseBlankLines: true, trimLines: true, trimIndents: true };
    expect(without(text, cleaning(text, options))).toBe("Café — “naïve”  “so” it's \"it\"\u200b …  a\u00a0b\tthe end,  yes\nthree\nlines\n\nDone");
  });
  it("marks tags, comments, scripts and entities, but no ampersand that stays", () => {
    const html = "<p>Pie&nbsp;&amp; tea</p><!-- old --><script>x<1</script> R&D;";
    expect(words(html, cleaning(html, { stripHtml: true }))).toEqual([["<p>", "&nbsp;", "&amp;", "</p>", "<!-- old -->", "<script>x<1</script>", "<script>", "</script>"]]);
  });
  it("marks the line breaks that are joined, seen without the tags", () => {
    const html = "<p>One of the\ntwo pies</p>\n<p>Three\n- crumbs of the\n<b>third</b>\n</div>";
    const marked = (options: Partial<CleanOptions>) => cleaning(html, options).find(({ kind }) => kind === "hardWraps")?.places.map(({ from }) => html.slice(0, from).split("\n").length);
    expect(marked({ lineBreaks: "unwrap", stripHtml: true })).toEqual([1, 4]);
    expect(marked({ lineBreaks: "unwrap" })).toEqual([1, 2, 4, 5]);
    expect(marked({ lineBreaks: "remove" })).toEqual([1, 2, 3, 4, 5]);
  });
  it("stops at the limit", () => {
    expect(findTouched("a  b  c  d", { id: "a", tool: "clean", options: { ...off, collapseSpaces: true } }, "en", 2)[0].places).toHaveLength(2);
  });
});

describe("what the line tools touch", () => {
  const list = "Pear\n\n  fig \npear\nPear\n\n";

  it("marks the copies that go, with the same rules as the tool", () => {
    expect(words(list, lines(list, { dedupe: true }))).toEqual([["Pear"]]);
    expect(lines(list, { dedupe: true })[0].places).toEqual([{ from: 18, to: 22 }]);
    expect(lines(list, { dedupe: true, dedupeKeep: "last" })[0].places).toEqual([{ from: 0, to: 4 }]);
    expect(words(list, lines(list, { dedupe: true, dedupeIgnoreCase: true }))).toEqual([["pear", "Pear"]]);
  });
  it("marks blank lines and outer spaces that go", () => {
    const options: Partial<LineOptions> = { removeEmpty: true, trim: "both" };
    expect(without(list, lines(list, options))).toBe(processLines(list, { ...defaultLineOptions, ...options }).output);
    expect(words(list, lines(list, { trim: "end" }))).toEqual([[" "]]);
  });
  it("looks at the parts when lines are split first", () => {
    const row = "ham, egg, ham";
    expect(words(row, lines(row, { split: true, trim: "both", dedupe: true }))).toEqual([[" ", " "], [" ham"]]);
  });
  it("leaves other tools alone", () => {
    expect(findTouched("a  b", { id: "a", tool: "case", options: { to: "upper" } })).toEqual([]);
  });
});
