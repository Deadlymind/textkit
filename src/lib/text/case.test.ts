import { describe, expect, it } from "vitest";
import { caseList, convertCase, splitWords, toSentenceCase, toTitleCase } from "./case";

describe("simple cases", () => {
  it("upper and lower", () => {
    expect(convertCase("Hello World", "upper")).toBe("HELLO WORLD");
    expect(convertCase("Hello World", "lower")).toBe("hello world");
  });

  it("capitalises every word", () => {
    expect(convertCase("the QUICK brown fox", "capitalize")).toBe("The Quick Brown Fox");
    expect(convertCase("it's o'clock", "capitalize")).toBe("It's O'clock");
  });

  it("alternates and inverts", () => {
    expect(convertCase("hello world", "alternating")).toBe("hElLo WoRlD");
    expect(convertCase("Hello World", "inverse")).toBe("hELLO wORLD");
  });

  it("lists every case once", () => {
    expect(new Set(caseList.map((c) => c.id)).size).toBe(caseList.length);
  });
});

describe("title case", () => {
  it("keeps small words lower in the middle", () => {
    expect(toTitleCase("the lord of the rings")).toBe("The Lord of the Rings");
    expect(toTitleCase("a tale of two cities")).toBe("A Tale of Two Cities");
  });

  it("capitalises the first and last word whatever they are", () => {
    expect(toTitleCase("what are you waiting for")).toBe("What Are You Waiting For");
  });

  it("capitalises after a colon", () => {
    expect(toTitleCase("star wars: a new hope")).toBe("Star Wars: A New Hope");
  });

  it("leaves brand names and acronyms alone", () => {
    expect(toTitleCase("using an iPhone at NASA")).toBe("Using an iPhone at NASA");
  });

  it("leaves names out of a program alone, unless the whole line is in capitals", () => {
    expect(toTitleCase("rename user_first_name to full name")).toBe("Rename user_first_name to Full Name");
    expect(toTitleCase("RENAME USER_NAME")).toBe("Rename User_Name");
  });

  it("fixes text that is all capitals", () => {
    expect(toTitleCase("THE LORD OF THE RINGS")).toBe("The Lord of the Rings");
  });

  it("handles each line and hyphenated words", () => {
    expect(toTitleCase("state-of-the-art design\nsecond line")).toBe("State-of-the-Art Design\nSecond Line");
  });
});

describe("the language of the text", () => {
  it("counts, not the one of the page", () => {
    expect(convertCase("istanbul ılık", "upper", "en")).toBe("İSTANBUL ILIK");
    expect(convertCase("it is fine here", "upper", "tr")).toBe("IT IS FINE HERE");
    expect(convertCase("IT IS FINE HERE", "lower", "tr")).toBe("it is fine here");
  });

  it("knows the Dutch ij, the Greek accents and the final sigma", () => {
    expect(convertCase("ijsselmeer en ijs", "capitalize", "nl")).toBe("IJsselmeer En IJs");
    expect(convertCase("ώρα καλή", "upper")).toBe("ΩΡΑ ΚΑΛΗ");
    expect(convertCase("ΣΟΦΟΣ ΟΔΥΣΣΕΥΣ", "lower")).toBe("σοφος οδυσσευς");
    expect(convertCase("ΣΟΦΟΣ ΟΔΥΣΣΕΥΣ", "inverse")).toBe("σοφος οδυσσευς");
  });

  it("turns a German ß around and back again", () => {
    expect(convertCase("Straße", "upper")).toBe("STRASSE");
    expect(convertCase("Straße", "inverse")).toBe("sTRAẞE");
    expect(convertCase("sTRAẞE", "inverse")).toBe("Straße");
  });
});

describe("what keeps its own letters", () => {
  it("are names, links and addresses", () => {
    expect(convertCase("new iPhone from YouTube", "capitalize")).toBe("New iPhone From YouTube");
    expect(convertCase("mail mira@pieclub.example or see https://pieclub.example/Menu", "title")).toBe("Mail mira@pieclub.example or See https://pieclub.example/Menu");
    expect(convertCase("open `read_me` in the menu", "title")).toBe("Open `read_me` in the Menu");
  });

  it("are the names in a sentence, and the nouns of a German one", () => {
    expect(convertCase("we met at 5 p.m. and ate pie with Mira. tom was late.", "sentence")).toBe("We met at 5 p.m. and ate pie with Mira. Tom was late.");
    expect(convertCase("das Haus der Familie ist groß. der Garten auch.", "sentence")).toBe("Das Haus der Familie ist groß. Der Garten auch.");
    expect(convertCase("The Quick Brown Fox Jumps", "sentence")).toBe("The quick brown fox jumps");
    expect(convertCase("1. first\n2. second", "sentence")).toBe("1. First\n2. Second");
  });
});

describe("what sentence case leaves as it is", () => {
  it.each([
    ["words of other scripts", "HTML と CSS を Web Worker で使う。Ctrl+V で貼り付け。"],
    ["Latin names in a Japanese line", "標準の入力 API、Clipboard API、File API で読み込みます。"],
    ["what follows an address", "Priya.Nair@example.com has the list. http:// is old, and so is www. in front of a name."],
    ["who said it, behind a dash", "«Правда?» — спросила она."],
    ["a greeting and a signature beside sentences", "Dear Tom,\nNobody knows who had the last piece of the pie.\nMira Oven"],
    ["tags and entities", "<p>The pie is gone.</p>\n<ul><li>Forks&nbsp;and plates</li></ul>"],
  ])("%s", (_, text) => {
    expect(convertCase(text, "sentence")).toBe(text);
  });

  it("changes the words around them", () => {
    expect(convertCase("<p>the pie is gone.</p> <b>who</b> had it?", "sentence")).toBe("<p>The pie is gone.</p> <b>Who</b> had it?");
    expect(convertCase("<b>a short story</b>", "title")).toBe("<b>A Short Story</b>");
    expect(convertCase("The Oven That Would Not Close\nA Short History Of The Fork", "sentence")).toBe("The oven that would not close\nA short history of the fork");
  });
});

describe("languages", () => {
  it("gives a Turkish i its dot", () => {
    expect(convertCase("istanbul ılık", "upper", "tr")).toBe("İSTANBUL ILIK");
    expect(convertCase("iyi bir gün", "title", "tr")).toBe("İyi Bir Gün");
    expect(convertCase("istanbul", "upper", "en")).toBe("ISTANBUL");
  });

  it("capitalises both letters of a Dutch ij", () => {
    expect(convertCase("ijs en ijzer", "capitalize", "nl")).toBe("IJs En IJzer");
  });

  it("starts sentences after the marks of other scripts and after opening quotes", () => {
    expect(toSentenceCase("¿qué tal? «bien», dijo. ¡vale!", "es")).toBe("¿Qué tal? «Bien», dijo. ¡Vale!");
    expect(toSentenceCase("first line\n“second” line")).toBe("First line\n“Second” line");
  });

  it("names for programs do not depend on the language", () => {
    expect(convertCase("item id", "constant", "tr")).toBe("ITEM_ID");
  });
});

describe("sentence case", () => {
  it("capitalises the first word of each sentence", () => {
    expect(toSentenceCase("hello WORLD. this is fine! is it? yes")).toBe("Hello WORLD. This is fine! Is it? Yes");
  });

  it("lowers text that is all capitals", () => {
    expect(toSentenceCase("HELLO WORLD. THIS IS LOUD.")).toBe("Hello world. This is loud.");
  });

  it("keeps the word I capitalised", () => {
    expect(toSentenceCase("when i go, i'm happy")).toBe("When I go, I'm happy");
  });

  it("starts again after a line break", () => {
    expect(toSentenceCase("first line\nsecond line")).toBe("First line\nSecond line");
  });
});

describe("identifier cases", () => {
  it("splits identifiers into words", () => {
    expect(splitWords("parseHTTPResponse_v2")).toEqual(["parse", "HTTP", "Response", "v2"]);
    expect(splitWords("  hello-world foo.bar  ")).toEqual(["hello", "world", "foo", "bar"]);
    expect(splitWords("don't stop")).toEqual(["dont", "stop"]);
  });

  const input = "Hello world, it's XMLHttpRequest";
  it.each([
    ["camel", "helloWorldItsXmlHttpRequest"],
    ["pascal", "HelloWorldItsXmlHttpRequest"],
    ["snake", "hello_world_its_xml_http_request"],
    ["kebab", "hello-world-its-xml-http-request"],
    ["constant", "HELLO_WORLD_ITS_XML_HTTP_REQUEST"],
    ["dot", "hello.world.its.xml.http.request"],
  ] as const)("%s", (id, expected) => {
    expect(convertCase(input, id)).toBe(expected);
  });

  it("converts between identifier styles", () => {
    expect(convertCase("user_first_name", "camel")).toBe("userFirstName");
    expect(convertCase("userFirstName", "snake")).toBe("user_first_name");
    expect(convertCase("user-first-name", "constant")).toBe("USER_FIRST_NAME");
  });

  it("converts each line on its own and keeps blank lines and indentation", () => {
    expect(convertCase("first name\n\n  last name", "snake")).toBe("first_name\n\n  last_name");
  });

  it("handles accented letters", () => {
    expect(convertCase("crème brûlée", "pascal")).toBe("CrèmeBrûlée");
  });
});
