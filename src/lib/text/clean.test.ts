import { describe, expect, it } from "vitest";
import { cleansNothing, cleanText, decodeEntities, defaultCleanOptions, findDoubledWords, findPunctuationSpaces, findTags, normalizeDashes, normalizeQuotes, removeAccents, removeInvisible, stripEmoji, stripHtml, unwrapLines, type CleanOptions } from "./clean";

const off: CleanOptions = {
  stripHtml: false,
  removeInvisible: false,
  quotes: "keep",
  normalizeDashes: false,
  removeAccents: false,
  stripEmoji: false,
  lineBreaks: "keep",
  doubledWords: false,
  punctuationSpaces: false,
  collapseSpaces: false,
  trimLines: false,
  trimIndents: false,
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

  it("understands a > inside a quoted attribute", () => {
    expect(stripHtml('<a title="a > b" href="#">link</a> and <img alt="5 > 3"> text').text).toBe("link and  text");
    // A quote that is never closed does not swallow the rest.
    expect(stripHtml('<p class="x>One</p><p>Two</p>').text).toBe("One\nTwo\n");
  });

  it("leaves addresses in angle brackets alone", () => {
    expect(stripHtml("Jane <jane@pie.example> <https://pie.example>").text).toBe("Jane <jane@pie.example> <https://pie.example>");
  });

  it.each(["Dear <name>, your <title> is ready", "List<String> a = new List<>()", "if a<b and c>d then", "Use <b> for bold and <i> for italics", "x <y> z", "Promise<void>"])("takes %s for what it is: a text", (text) => {
    expect(findTags(text)).toEqual([]);
    expect(stripHtml(text)).toEqual({ text, tags: 0 });
  });

  it.each([
    ["<b>bold</b>", "bold"],
    ['<img src="a.png">text', "text"],
    ["<input disabled>text", "text"],
    ["<note><to>Tove</to></note>", "Tove"],
    ["one<br>two<hr/>three", "one\ntwo\nthree"],
    ['<o:p x="1">a</o:p>', "a"],
  ])("takes the tags out of %s", (html, text) => {
    expect(stripHtml(html).text).toBe(text);
  });

  it("drops the indentation of the source and keeps that of the text", () => {
    expect(stripHtml("<ul>\n  <li>One</li>\n  <li>Two</li>\n</ul>").text.trim().split(/\n+/)).toEqual(["One", "Two"]);
    expect(stripHtml("<pre>\n  a\n    b\n</pre>").text).toBe("\n  a\n    b\n\n");
    expect(stripHtml("- list\n  - in a list<br>\n    code").text).toBe("- list\n  - in a list\n\n    code");
  });

  it("keeps the cells of a table apart, also when each has a line of its own", () => {
    expect(stripHtml("<table><tr>\n  <td>Pie</td>\n  <td>3</td>\n</tr></table>").text.trim()).toBe("Pie\t3");
  });

  it("leaves code alone", () => {
    const text = "Write `<b>bold</b>` or\n```\n<p>One</p>\n```\nand not that.";
    expect(findTags(text)).toEqual([]);
    expect(stripHtml(`${text} <b>Yes</b>`)).toEqual({ text: `${text} Yes`, tags: 2 });
  });

  it("reads the numbers old pages use for quotes and dashes", () => {
    expect(decodeEntities("it&#146;s &#147;fine&#148; &#150; &#x80;5")).toBe("it’s “fine” – €5");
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
    // क़ is one letter, and Ω here is the sign for ohm: neither has an accent.
    for (const text of ["日本語", "한국어", "हिन्दी", "Привет", "\u0958", "5 \u2126", "й ё ї ή"]) expect(removeAccents(text)).toBe(text);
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

  it("joins Chinese and Japanese lines without a gap", () => {
    expect(unwrapLines("今日はとても\n良い天気です。").text).toBe("今日はとても良い天気です。");
  });

  it("closes the gap in a word split by a hyphen", () => {
    expect(unwrapLines("a well-\nknown fact").text).toBe("a well-known fact");
    expect(unwrapLines("Vor-\nund Nachteile hat das").text).toBe("Vor- und Nachteile hat das");
    expect(unwrapLines("an up-\nto-date list").text).toBe("an up-to-date list");
  });

  it("puts a word together that was split at the end of a line", () => {
    // The whole word stands elsewhere in the text.
    expect(unwrapLines("The paragraph is long, and this para-\ngraph is short.").text).toBe("The paragraph is long, and this paragraph is short.");
    // In German only a split leaves a small letter behind the hyphen.
    expect(unwrapLines("Das ist ein sehr schöner Kuchen und die Obst-\ntorte ist es auch.").text).toBe("Das ist ein sehr schöner Kuchen und die Obsttorte ist es auch.");
    expect(unwrapLines("Donau\u00ad\ndampf").text).toBe("Donaudampf");
  });

  it("does not join what was never wrapped", () => {
    const letter = "Thank you for the pie, which we have eaten with great\npleasure and without a fork.\n\nKind regards\nMira Stone\n12 Oven Street\nPietown";
    expect(unwrapLines(letter).text).toBe(letter.replace("great\npleasure", "great pleasure"));
    const poem = "Two roads there were, and one was mine,\nThe other one was yours,\nWe ate a pie\nAnd wondered why\nThe rain came through the doors.";
    expect(unwrapLines(poem).text.split("\n").length).toBeGreaterThan(2);
  });
});

describe("cleanText", () => {
  it("returns the text untouched when every option is off", () => {
    expect(cleanText("  a\r\n\tb  ", off)).toEqual({ output: "  a\r\n\tb  ", steps: [] });
  });

  it("collapses spaces, trims lines and reduces blank lines", () => {
    expect(run("a   b  c", { collapseSpaces: true })).toBe("a b c");
    expect(run("  a  \n  b  ", { trimLines: true })).toBe("  a\n  b");
    expect(run("  a  \n  b  ", { trimIndents: true })).toBe("a  \nb  ");
    expect(run("a\n\n\n\nb\n\nc", { collapseBlankLines: true })).toBe("a\n\nb\n\nc");
  });

  it("leaves the indentation alone when only repeated spaces go", () => {
    expect(run("if x:\n    print(  1 )", { collapseSpaces: true })).toBe("if x:\n    print( 1 )");
  });

  it("keeps the columns of a table, made with tabs or with spaces", () => {
    expect(run("Pie\t\t3\nTea\t2\t1", { collapseSpaces: true, trimLines: true })).toBe("Pie\t\t3\nTea\t2\t1");
    const table = "Item        Price\n-----------------\nRent          800\nFood           95\nSome text  here";
    expect(run(table, { collapseSpaces: true })).toBe(table.replace("text  here", "text here"));
  });

  it("keeps lists in lists and code, with the usual options", () => {
    const text = "- one\n  - two\n\n```\nif x:\n    print( 1  )  \n```\n\nRun `a  b` twice.";
    expect(cleanText(text, { ...defaultCleanOptions, quotes: "curly", collapseBlankLines: true }).output).toBe(text);
  });

  it("keeps the gaps that belong into the text, with the usual options", () => {
    const text = "10\u202f000\u00a0€, «\u00a0très bien\u00a0» et 5\u00a0kg";
    expect(cleanText(text, defaultCleanOptions).output).toBe(text);
  });

  it("counts lines that hold only spaces as blank", () => {
    expect(run("a\n  \n\t\n\nb", { collapseBlankLines: true })).toBe("a\n\nb");
  });

  it("removes words typed twice, but not the ones that belong twice", () => {
    expect(run("Put the the pie in in the oven.", { doubledWords: true })).toBe("Put the pie in in the oven.");
    expect(run("I know that that pie had had the the best crust.", { doubledWords: true })).toBe("I know that that pie had had the best crust.");
    expect(findDoubledWords("yavaş yavaş gel", "tr")).toEqual([]);
    expect(run("We flew to Bora Bora. The The is a band.", { doubledWords: true })).toBe("We flew to Bora Bora. The is a band.");
    expect(run("one the the the end of it", { doubledWords: true })).toBe("one the end of it");
  });

  it("closes gaps before punctuation, the French ones only before commas and full stops", () => {
    expect(run("Pie , tea . Really ? The odds are 5 : 3 .", { punctuationSpaces: true })).toBe("Pie, tea. Really? The odds are 5 : 3.");
    expect(findPunctuationSpaces("Vraiment ? Oui , bien sûr !", "fr")).toHaveLength(1);
    // Too short to tell the language: in French these gaps are right.
    expect(run("Bonjour !", { punctuationSpaces: true })).toBe("Bonjour !");
  });

  it("curls quotes in the style of the text's own language", () => {
    expect(run('She said "yes" and it\'s the truth of the matter.', { quotes: "curly" })).toBe("She said “yes” and it’s the truth of the matter.");
    expect(run('Er sagte "ja" und das ist auch die Wahrheit für uns.', { quotes: "curly" })).toBe("Er sagte „ja“ und das ist auch die Wahrheit für uns.");
  });

  it("knows when it would change nothing", () => {
    expect(cleansNothing(off)).toBe(true);
    expect(cleansNothing(defaultCleanOptions)).toBe(false);
  });

  it("removes line breaks", () => {
    expect(run("a\nb\n\n  c  \n", { lineBreaks: "remove" })).toBe("a b c");
    expect(run("  a\n \n\n b", { lineBreaks: "remove" })).toBe("  a b");
    expect(run("今日は\n良い天気", { lineBreaks: "remove" })).toBe("今日は良い天気");
  });

  it("applies the default set", () => {
    expect(cleanText(" Hello\u200b   world \n\tnext\u00a0line ", defaultCleanOptions).output).toBe(" Hello world\n\tnext line");
  });

  it("combines steps and reports counts", () => {
    const result = cleanText("<p>“Héllo”   wörld 🎉</p>", {
      ...off,
      stripHtml: true,
      quotes: "straight",
      removeAccents: true,
      stripEmoji: true,
      collapseSpaces: true,
      trimLines: true,
    });
    expect(result.output).toBe('"Hello" world\n');
    expect(Object.fromEntries(result.steps.map((s) => [s.id, s.count]))).toMatchObject({
      stripHtml: 2,
      quotes: 2,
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
