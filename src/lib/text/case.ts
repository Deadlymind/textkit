import { splitLines } from "./segment";

export type CaseId =
  | "upper"
  | "lower"
  | "title"
  | "sentence"
  | "capitalize"
  | "camel"
  | "pascal"
  | "snake"
  | "kebab"
  | "constant"
  | "dot"
  | "alternating"
  | "inverse";

export interface CaseInfo {
  id: CaseId;
  /** Name written in its own case. */
  label: string;
  name: string;
  hint: string;
}

export const caseList: CaseInfo[] = [
  { id: "upper", label: "UPPER CASE", name: "Upper case", hint: "Every letter capitalised" },
  { id: "lower", label: "lower case", name: "Lower case", hint: "Every letter small" },
  { id: "title", label: "Title Case", name: "Title case", hint: "Headline style, small words stay lower" },
  { id: "sentence", label: "Sentence case", name: "Sentence case", hint: "Capital at the start of each sentence" },
  { id: "capitalize", label: "Capitalize Each Word", name: "Capitalised words", hint: "Capital on every word" },
  { id: "camel", label: "camelCase", name: "Camel case", hint: "Variables in JavaScript, Java, Swift" },
  { id: "pascal", label: "PascalCase", name: "Pascal case", hint: "Class and component names" },
  { id: "snake", label: "snake_case", name: "Snake case", hint: "Python, Ruby, database columns" },
  { id: "kebab", label: "kebab-case", name: "Kebab case", hint: "URLs, CSS classes, file names" },
  { id: "constant", label: "CONSTANT_CASE", name: "Constant case", hint: "Constants and environment variables" },
  { id: "dot", label: "dot.case", name: "Dot case", hint: "Config keys and namespaces" },
  { id: "alternating", label: "aLtErNaTiNg", name: "Alternating case", hint: "Every other letter capitalised" },
  { id: "inverse", label: "iNVERSE cASE", name: "Inverse case", hint: "Swaps capitals and small letters" },
];

const SMALL_WORDS = new Set([
  "a", "an", "and", "as", "at", "but", "by", "en", "for", "if", "in", "nor", "of", "on", "or", "per", "so", "the", "to",
  "up", "v", "via", "vs", "yet",
]);

const TITLE_ABBREVIATIONS = new Set(["mr", "mrs", "ms", "dr", "prof", "st", "jr", "sr", "vs", "no", "vol", "ft"]);

const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’]*/gu;
const LETTER = /\p{L}/u;

/** Turkish, Azeri and Lithuanian have capitals of their own: i becomes İ. Everything else follows Unicode. */
const upper = (text: string, language?: string) => (language ? text.toLocaleUpperCase(language) : text.toUpperCase());
const lower = (text: string, language?: string) => (language ? text.toLocaleLowerCase(language) : text.toLowerCase());

function upperFirst(word: string, language?: string): string {
  if (language === "nl" && /^ij/i.test(word)) return `IJ${word.slice(2)}`;
  const first = [...word][0] ?? "";
  // Letters that become two, like ß and ﬁ, give Ss and Fi at the start of a word, not SS and FI.
  const capital = upper(first, language);
  return (capital.length > 1 && first.length === 1 ? capital[0] + lower(capital.slice(1), language) : capital) + word.slice(first.length);
}

/** True when the letters in `text` are (almost) all capitals, so its capitalisation carries no meaning. */
function isShouting(text: string): boolean {
  let capitals = 0;
  let small = 0;
  for (const ch of text) {
    if (!LETTER.test(ch)) continue;
    if (ch !== ch.toLowerCase()) capitals += 1;
    else if (ch !== ch.toUpperCase()) small += 1;
  }
  return capitals > 0 && small <= capitals * 0.1;
}

/**
 * Headline-style capitals. Articles, short conjunctions and short prepositions stay lower case
 * unless they open or close the line or follow a colon. Words that already carry capitals of
 * their own (iPhone, NASA) and names_like_this are left alone unless the whole line is in capitals.
 */
export function toTitleCase(text: string, language?: string): string {
  return splitLines(text)
    .map((line) => {
      const shouting = isShouting(line);
      const matches = [...line.matchAll(WORD)];
      let out = "";
      let cursor = 0;
      matches.forEach((m, i) => {
        const word = m[0];
        const at = m.index ?? 0;
        const between = line.slice(cursor, at);
        out += between;
        cursor = at + word.length;
        const small = lower(word, language);
        // iPhone and NASA, and names out of a program, which hang together by underscores.
        const hasOwnCapitals = !shouting && (word.slice(1) !== word.slice(1).toLowerCase() || line[at - 1] === "_" || line[cursor] === "_");
        const previous = i > 0 ? matches[i - 1][0].toLowerCase() : "";
        // "Mr. and Mrs.", "vs. the", "U.S. and": the full stop belongs to an abbreviation, not to the end of a clause.
        const afterAbbreviation = between.startsWith(".") && (/^\p{L}$/u.test(previous) || TITLE_ABBREVIATIONS.has(previous));
        const opensClause = i === 0 || (!afterAbbreviation && /[:.!?—–]\s*["'“‘(]*$/.test(between));
        const isLast = i === matches.length - 1;
        if (hasOwnCapitals) out += word;
        else if (SMALL_WORDS.has(small) && !opensClause && !isLast) out += small;
        else out += upperFirst(small, language);
      });
      return out + line.slice(cursor);
    })
    .join("\n");
}

/** Capital at the start of every sentence and for the word "I". Acronyms survive unless the text is all capitals. */
export function toSentenceCase(text: string, language?: string): string {
  const shouting = isShouting(text);
  let startOfSentence = true;
  let out = "";
  let cursor = 0;
  for (const m of text.matchAll(WORD)) {
    const word = m[0];
    const at = m.index ?? 0;
    const between = text.slice(cursor, at);
    if (/[.!?…।॥۔؟]["'”’»)\]]*\s+["'“‘„«(\[¿¡]*$|[。！？]|[\r\n]\s*["'“‘„«(\[¿¡]*$/.test(between)) startOfSentence = true;
    out += between;
    cursor = at + word.length;
    const small = lower(word, language);
    const isAcronym = !shouting && word.length > 1 && word === word.toUpperCase() && word !== small;
    let next = isAcronym ? word : small;
    // The English "I". In other languages a lone i is a word like any other.
    if (/^i(?:['’](?:m|ll|ve|d))?$/.test(small) && (!language || language === "en" || small.length > 1)) next = upperFirst(small, language);
    if (startOfSentence) next = upperFirst(next, language);
    out += next;
    startOfSentence = false;
  }
  return out + text.slice(cursor);
}

export function capitalizeWords(text: string, language?: string): string {
  return text.replace(WORD, (word) => upperFirst(lower(word, language), language));
}

/** Break an identifier or phrase into its words: "parseHTTPResponse_v2" → parse, HTTP, Response, v2. */
export function splitWords(line: string): string[] {
  return line
    .replace(/['’]/g, "")
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .filter(Boolean);
}

/** Apply an identifier style to each line on its own, keeping indentation. */
function perLine(text: string, join: (words: string[]) => string): string {
  return splitLines(text)
    .map((line) => {
      const words = splitWords(line);
      if (words.length === 0) return line;
      const indent = /^\s*/.exec(line)?.[0] ?? "";
      return indent + join(words);
    })
    .join("\n");
}

const capitalWord = (w: string) => upperFirst(w.toLowerCase());

export function toAlternatingCase(text: string): string {
  let i = 0;
  let out = "";
  for (const ch of text) {
    if (LETTER.test(ch)) {
      out += i % 2 === 0 ? ch.toLowerCase() : ch.toUpperCase();
      i += 1;
    } else out += ch;
  }
  return out;
}

export function toInverseCase(text: string): string {
  let out = "";
  for (const ch of text) {
    const upper = ch.toUpperCase();
    out += ch === upper ? ch.toLowerCase() : upper;
  }
  return out;
}

/** Names for programs (camelCase and the like) never depend on the language. */
export function convertCase(text: string, id: CaseId, language?: string): string {
  switch (id) {
    case "upper":
      return upper(text, language);
    case "lower":
      return lower(text, language);
    case "title":
      return toTitleCase(text, language);
    case "sentence":
      return toSentenceCase(text, language);
    case "capitalize":
      return capitalizeWords(text, language);
    case "camel":
      return perLine(text, (w) => w.map((x, i) => (i === 0 ? x.toLowerCase() : capitalWord(x))).join(""));
    case "pascal":
      return perLine(text, (w) => w.map(capitalWord).join(""));
    case "snake":
      return perLine(text, (w) => w.map((x) => x.toLowerCase()).join("_"));
    case "kebab":
      return perLine(text, (w) => w.map((x) => x.toLowerCase()).join("-"));
    case "constant":
      return perLine(text, (w) => w.map((x) => x.toUpperCase()).join("_"));
    case "dot":
      return perLine(text, (w) => w.map((x) => x.toLowerCase()).join("."));
    case "alternating":
      return toAlternatingCase(text);
    case "inverse":
      return toInverseCase(text);
  }
}
