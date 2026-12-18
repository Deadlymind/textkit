import { describe, expect, it } from "vitest";
import { cleanText, decodeEntities, defaultCleanOptions, normalizeDashes, normalizeQuotes, removeAccents, removeInvisible, stripEmoji, stripHtml, unwrapLines, type CleanOptions } from "./clean";

const off: CleanOptions = {
  stripHtml: false,
  removeInvisible: false,
  normalizeQuotes: false,
  normalizeDashes: false,
  removeAccents: false,
  stripEmoji: false,
  lineBreaks: "keep",
  collapseSpaces: false,
  trimLines: false,
  collapseBlankLines: false,
};
const run = (text: string, options: Partial<CleanOptions>) => cleanText(text, { ...off, ...options }).output;

describe("stripHtml", () => {
  it("removes tags and keeps the text", () => {
    expect(stripHtml('<p>Hello <b>world</b> &amp; <a href="#">friends</a></p>').text).toBe("Hello world & friends\n");
  });

  it("turns breaks and block ends into line breaks", () => {
    expect(stripHtml("<h1>Title</h1><ul><li>One</li><li>Two</li></ul>line<br>next").text).toBe("Title\nOne\nTwo\n\nline\nnext");
  });

  it("drops scripts, styles and comments with their contents", () => {
    expect(stripHtml("a<script>alert('<b>')</script>b<style>p{color:red}</style>c<!-- note -->d").text).toBe("abcd");
  });

  it("leaves comparisons alone", () => {
    expect(stripHtml("if a < b and c > d").text).toBe("if a < b and c > d");
  });

  it("decodes entities", () => {
    expect(decodeEntities("&lt;div&gt; &quot;x&quot; &#39;y&#39; &#x1F600; &copy; &nbsp;&unknown;")).toBe("<div> \"x\" 'y' 😀 ©  &unknown;");
  });
});

describe("removeInvisible", () => {
  it("removes zero-width characters and control codes", () => {
    const { text, count } = removeInvisible("a\u200bb\ufeffc\u00add\u0000e\u200ef");
    expect(text).toBe("abcdef");
    expect(count).toBe(5);
  });

  it("turns non-breaking and odd spaces into plain spaces", () => {
    expect(removeInvisible("a\u00a0b\u2009c\u3000d").text).toBe("a b c d");
  });

  it("keeps tabs and line breaks", () => {
    expect(removeInvisible("a\tb\nc\r\nd").text).toBe("a\tb\nc\r\nd");
  });

  it("keeps the joiner inside emoji but removes stray ones", () => {
    expect(removeInvisible("👨‍👩‍👧").text).toBe("👨‍👩‍👧");
    expect(removeInvisible("pass\u200dword").text).toBe("password");
    expect(removeInvisible("a\u200cb").text).toBe("ab");
    expect(removeInvisible("می\u200cخواهم").text).toBe("می\u200cخواهم");
  });
});

describe("normalise punctuation", () => {
  it("straightens quotes", () => {
    expect(normalizeQuotes("“Hello” ‘world’ it’s «ok»").text).toBe("\"Hello\" 'world' it's \"ok\"");
  });

  it("replaces dashes and ellipses", () => {
    expect(normalizeDashes("2010–2020 — wait… −5").text).toBe("2010-2020 - wait... -5");
  });
});

describe("removeAccents", () => {
  it("removes Latin accents", () => {
    expect(removeAccents("Crème Brûlée, naïve façade, Ångström, Señor")).toBe("Creme Brulee, naive facade, Angstrom, Senor");
  });

  it("spells out letters with no plain form", () => {
    expect(removeAccents("Straße, Æon, Øre, Łódź")).toBe("Strasse, AEon, Ore, Lodz");
  });

  it("leaves other scripts intact", () => {
    for (const text of ["日本語", "한국어", "हिन्दी", "Привет"]) expect(removeAccents(text)).toBe(text);
  });
});

describe("stripEmoji", () => {
  it("removes emoji of every kind", () => {
    const { text, count } = stripEmoji("Hi 👋🏽 there 🇨🇦! Family: 👨‍👩‍👧‍👦 ok 1️⃣ ❤️ ✅");
    expect(text).toBe("Hi  there ! Family:  ok   ");
    expect(count).toBe(6);
  });

  it("keeps digits, symbols and letters", () => {
    expect(stripEmoji("Call #1 * 5 © 2026 ™ → 100%").text).toBe("Call #1 * 5 © 2026 ™ → 100%");
  });
});

describe("unwrapLines", () => {
  it("rejoins a wrapped paragraph and keeps paragraph breaks", () => {
    const wrapped = "This is a paragraph that was\nwrapped at a narrow\nwidth.\n\nSecond paragraph\nhere.";
    expect(unwrapLines(wrapped).text).toBe("This is a paragraph that was wrapped at a narrow width.\n\nSecond paragraph here.");
  });

  it("keeps list items on their own lines", () => {
    expect(unwrapLines("Shopping:\n- milk and\n  eggs\n- bread\n1. first\n2. second").text).toBe("Shopping:\n- milk and eggs\n- bread\n1. first\n2. second");
  });

  it("closes the gap in a word split by a hyphen", () => {
    expect(unwrapLines("a well-\nknown fact").text).toBe("a well-known fact");
  });
});

describe("cleanText", () => {
  it("returns the text untouched when every option is off", () => {
    expect(cleanText("  a\r\n\tb  ", off)).toEqual({ output: "  a\r\n\tb  ", steps: [] });
  });

  it("collapses spaces, trims lines and reduces blank lines", () => {
    expect(run("a   b\t\tc", { collapseSpaces: true })).toBe("a b c");
    expect(run("  a  \n  b  ", { trimLines: true })).toBe("a\nb");
    expect(run("a\n\n\n\nb\n\nc", { collapseBlankLines: true })).toBe("a\n\nb\n\nc");
  });

  it("removes line breaks", () => {
    expect(run("a\nb\n\n  c  \n", { lineBreaks: "remove" })).toBe("a b c");
  });

  it("applies the default set", () => {
    expect(cleanText(" Hello\u200b   world \r\n\tnext\u00a0line ", defaultCleanOptions).output).toBe("Hello world\nnext line");
  });

  it("combines steps and reports counts", () => {
    const result = cleanText("<p>“Héllo”   wörld 🎉</p>", {
      ...off,
      stripHtml: true,
      normalizeQuotes: true,
      removeAccents: true,
      stripEmoji: true,
      collapseSpaces: true,
      trimLines: true,
    });
    expect(result.output).toBe('"Hello" world\n');
    expect(Object.fromEntries(result.steps.map((s) => [s.id, s.count]))).toMatchObject({
      stripHtml: 2,
      normalizeQuotes: 2,
      removeAccents: 2,
      stripEmoji: 1,
    });
  });
});

describe("large inputs", () => {
  it("rejoins a very long wrapped paragraph in linear time", () => {
    const lines = Array.from({ length: 50_000 }, (_, i) => `line number ${i} of a wrapped paragraph`);
    const started = performance.now();
    const result = unwrapLines(lines.join("\n"));
    expect(result.count).toBe(49_999);
    expect(result.text.includes("\n")).toBe(false);
    expect(result.text.startsWith("line number 0 of a wrapped paragraph line number 1 ")).toBe(true);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});
