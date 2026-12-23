import { plural, t } from "@/i18n";
import { number } from "./presentation";
import { caseList } from "./text/case";
import type { CleanOptions } from "./text/clean";
import type { ExtractKind } from "./text/extract";
import type { CharacterName, HiddenKind } from "./text/hidden";
import type { LineOptions } from "./text/lines";
import type { Step } from "./text/steps";
import type { ReverseBy } from "./text/transform";

/** Steps in words, for the chain, for recipes and for what a button is about to do. */
export interface StepWords {
  /** What kind of step it is: "Clean up". */
  name: string;
  /** What it does with these options: "Double spaces, quotes". */
  detail: string;
  /** True when the detail holds something the visitor typed. */
  own?: boolean;
}

const cleanWords = (o: CleanOptions): string[] =>
  [
    o.stripHtml && t("HTML tags"),
    o.removeInvisible && t("hidden characters"),
    o.quotes === "straight" && t("straight quotes"),
    o.quotes === "curly" && t("curly quotes"),
    o.normalizeDashes && t("plain dashes"),
    o.removeAccents && t("no accents"),
    o.stripEmoji && t("no emoji"),
    o.lineBreaks === "unwrap" && t("lines joined up"),
    o.lineBreaks === "remove" && t("all on one line"),
    o.doubledWords && t("doubled words"),
    o.punctuationSpaces && t("gaps before commas"),
    o.collapseSpaces && t("double spaces"),
    o.trimLines && t("line ends"),
    o.trimIndents && t("line starts"),
    o.collapseBlankLines && t("wide gaps"),
  ].filter((entry) => typeof entry === "string");

const sortWords: Partial<Record<LineOptions["sortBy"], [up: string, down: string]>> = {
  alpha: ["A → Z", "Z → A"],
  natural: ["Natural", "Natural, reversed"],
  length: ["Shortest first", "Longest first"],
  numeric: ["Numbers, smallest first", "Numbers, largest first"],
  shuffle: ["Random shuffle", "Random shuffle"],
};

const lineWords = (o: LineOptions): string[] =>
  [
    o.split && t("split into lines"),
    o.trim !== "none" && t("trimmed"),
    o.removeEmpty && t("no empty lines"),
    o.dedupe && t("no doubled lines"),
    sortWords[o.sortBy] && t(sortWords[o.sortBy]?.[o.sortDescending ? 1 : 0] ?? ""),
    o.reverse && t("order reversed"),
    (o.prefix || o.suffix) && t("prefix and suffix"),
    o.number && t("numbered"),
    o.join && t("joined into one line"),
  ].filter((entry) => typeof entry === "string" && entry !== "") as string[];

export const extractWords: Record<ExtractKind, string> = { emails: "Email addresses", urls: "Links", numbers: "Numbers", hashtags: "Hashtags", mentions: "Mentions" };
export const reverseWords: Record<ReverseBy, string> = { characters: "All characters", "each-line": "Characters in each line", words: "Word order", lines: "Line order" };
export const hiddenWords: Record<HiddenKind, string> = {
  zeroWidth: "Without width",
  spaces: "Odd spaces",
  controls: "Control codes",
  direction: "Direction marks",
  lookAlikes: "Look-alike letters",
  styled: "Fancy letters",
};

/** What a character is called. */
export const nameOf = ({ text, letter = "", rare }: CharacterName): string => (rare ? text : t(text, { letter }));

const some = (words: string[]): string => {
  if (!words.length) return t("nothing switched on");
  return words.length > 2 ? t("{first} and {n} more", { first: words[0], n: number(words.length - 1) }) : words.join(", ");
};

const short = (text: string): string => (text.length > 14 ? `${text.slice(0, 13)}…` : text);

export function describeStep(step: Step): StepWords {
  switch (step.tool) {
    case "clean":
      return { name: t("Clean up"), detail: some(cleanWords(step.options)) };
    case "hidden":
      return { name: t("Hidden characters"), detail: step.options.lookAlikes && !step.options.zeroWidth ? t("look-alike letters") : t("found and replaced") };
    case "case":
      return { name: t("Case"), detail: t(caseList.find((entry) => entry.id === step.options.to)?.name ?? "") };
    case "lines":
      return { name: t("Lines"), detail: some(lineWords(step.options)) };
    case "replace":
      return step.options.find
        ? { name: t("Find & replace"), detail: step.options.replace ? `“${short(step.options.find)}” → “${short(step.options.replace)}”` : `“${short(step.options.find)}” → ×`, own: true }
        : { name: t("Find & replace"), detail: t("nothing to find yet") };
    case "extract":
      return { name: t("Extract"), detail: t(extractWords[step.options.kind]) };
    case "slug":
      return { name: t("Slugs"), detail: step.options.separator === "-" ? t("with hyphens") : t("with underscores") };
    case "reverse":
      return { name: t("Reverse"), detail: t(reverseWords[step.options.by]) };
    case "repeat":
      return { name: t("Repeat"), detail: plural(step.options.times, "{count} copy", "{count} copies") };
    case "truncate":
      return {
        name: t("Shorten"),
        detail: step.options.unit === "words" ? plural(step.options.limit, "to {count} word", "to {count} words") : plural(step.options.limit, "to {count} character", "to {count} characters"),
      };
    case "wrap":
      return { name: t("Wrap"), detail: t("at column {n}", { n: number(step.options.width) }) };
  }
}
