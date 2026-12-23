import { describe, expect, it } from "vitest";
import { curlQuotes, curlyQuotes, mixedQuotes, normalizeQuotes } from "./quotes";

describe("normalizeQuotes", () => {
  it("takes the gap inside French quotes with it", () => {
    expect(normalizeQuotes("Il dit «\u00a0oui\u00a0» puis « non ».").text).toBe('Il dit "oui" puis "non".');
  });

  it("does not eat the gap after German quotes that point inwards", () => {
    expect(normalizeQuotes("Ein »Wort« und mehr").text).toBe('Ein "Wort" und mehr');
  });

  it("lists the same places it changes", () => {
    const text = "“a” ‘b’ « c »";
    expect(curlyQuotes(text)).toHaveLength(normalizeQuotes(text).count);
  });
});

describe("curlQuotes", () => {
  it("opens and closes, also inside each other", () => {
    expect(curlQuotes(`He said "she told me 'no' twice".`).text).toBe("He said “she told me ‘no’ twice”.");
    expect(curlQuotes(`("quoted") "Again," he said.`).text).toBe("(“quoted”) “Again,” he said.");
  });

  it("knows apostrophes from quotes", () => {
    expect(curlQuotes("it's the dogs' rock 'n' roll of the '90s").text).toBe("it’s the dogs’ rock ’n’ roll of the ’90s");
  });

  it("leaves feet and inches alone", () => {
    expect(curlQuotes(`She is 5'10" tall`).text).toBe(`She is 5'10" tall`);
  });

  it("uses the marks of the language", () => {
    expect(curlQuotes(`"Ja", sagte er.`, "de").text).toBe("„Ja“, sagte er.");
    expect(curlQuotes(`Il dit "oui".`, "fr").text).toBe("Il dit «\u00a0oui\u00a0».");
    expect(curlQuotes(`"Да", сказал он.`, "ru").text).toBe("«Да», сказал он.");
  });

  it("starts again after a paragraph with a quote that was never closed", () => {
    expect(curlQuotes('"Open\n\n"Next" one').text).toBe("“Open\n\n“Next” one");
  });

  it("changes nothing the second time", () => {
    const once = curlQuotes(`"It's 'fine'," she said.`).text;
    expect(curlQuotes(once)).toEqual({ text: once, count: 0 });
  });
});

describe("mixed marks", () => {
  it("only counts marks for the same thing", () => {
    expect(mixedQuotes("“Yes”, it's fine")).toBeNull();
    expect(mixedQuotes("“Yes” or 'no'")).toBeNull();
    expect(mixedQuotes("it’s here and it's there")).toMatchObject({ to: "straight" });
  });

  it("leaves code out", () => {
    expect(mixedQuotes("“Type” `echo \"hi\"` now")).toBeNull();
    expect(curlQuotes(`"Type" \`echo "hi"\` now`).text).toBe("“Type” `echo \"hi\"` now");
  });
});
