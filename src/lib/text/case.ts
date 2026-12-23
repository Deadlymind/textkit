import { maskCode } from "./code";
import { findMarkup } from "./html";
import { guessLanguage } from "./language";
import { splitLines } from "./segment";
import { eachSentence, type Span } from "./sentences";
import { eachWord } from "./words";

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

/** Words that stay small in the middle of a headline, by language. Others have none: Every Word Gets A Capital There. */
const SMALL_WORDS: Record<string, string> = {
  en: "a an and as at but by en for if in nor of on or per so the to up v via vs yet",
  de: "der die das den dem des ein eine einen einem einer eines und oder aber als am an auf aus bei bis durch für gegen im in ins mit nach ohne um unter vom von vor zu zum zur",
  fr: "le la les un une des du de et ou à au aux en dans par pour sur sous avec sans ni que qui",
  es: "el la los las un una unos unas de del y e o u a al en con por para sin sobre ni que",
  it: "il lo la i gli le un uno una di del dello della dei degli delle a al allo alla ai agli alle da dal dalla in nel nella con su sul sulla per tra fra e ed o che",
  pt: "o a os as um uma uns umas de do da dos das e ou em no na nos nas por pelo pela para com sem sobre que",
  nl: "de het een van en of in op aan met voor te tot bij om uit naar door over onder",
  pl: "i w z na do od o u po za ze we oraz a lub",
  tr: "ve ile ya da de ki veya için",
  id: "dan di ke dari yang untuk pada dengan atau",
  ru: "и в на с к о у за от до по из для не или а но",
  uk: "і й в у на з до від за та або для не а але",
};
const smallWords = (language?: string): ReadonlySet<string> => new Set((SMALL_WORDS[language ?? "en"] ?? "").split(" "));

const TITLE_ABBREVIATIONS = new Set(["mr", "mrs", "ms", "dr", "prof", "st", "jr", "sr", "vs", "no", "vol", "ft"]);

const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’]*/gu;
const LETTER = /\p{L}/u;
/** example.com, notes.txt */
const NAME_WITH_DOTS = /(?<![\p{L}\p{N}_-])[\p{L}\p{N}_-]{2,}(?:\.[\p{L}\p{N}_-]{2,})+(?![\p{L}\p{N}])/gu;

/** The language whose rules the letters follow. The page's own is only asked when the text does not tell. */
const languageOf = (text: string, page?: string): string | undefined => (/[ıİğĞ]/.test(text) ? "tr" : (guessLanguage(text) ?? page));

/** Turkish has capitals of its own: i becomes İ. Everything else follows Unicode. */
const capital = (text: string, language?: string): string => (language ? text.toLocaleUpperCase(language) : text.toUpperCase());
const lower = (text: string, language?: string): string => (language ? text.toLocaleLowerCase(language) : text.toLowerCase());
/** Greek words in capitals have no accents. A capital at the start of a word keeps its own: Ώρα. */
const upper = (text: string, language?: string): string =>
  capital(text.replace(/\p{Script=Greek}[\p{Script=Greek}\p{M}]*/gu, (run) => run.toLocaleUpperCase("el")), language);

function upperFirst(word: string, language?: string): string {
  // The Dutch ij is one letter: IJsselmeer. The words that begin with it are few, so they show the language too.
  if (/^ij/i.test(word) && (language === "nl" || /^ij[dklmsvz]/i.test(word))) return `IJ${word.slice(2)}`;
  const first = [...word][0] ?? "";
  // Letters that become two, like ß and ﬁ, give Ss and Fi at the start of a word, not SS and FI.
  const big = capital(first, language);
  return (big.length > 1 && first.length === 1 ? big[0] + lower(big.slice(1), language) : big) + word.slice(first.length);
}

/** True when the letters in `text` are (almost) all capitals, so its capitalisation carries no meaning. A Japanese text with the word HTML is not. */
function isShouting(text: string): boolean {
  let capitals = 0;
  let small = 0;
  let others = 0;
  for (const ch of text) {
    if (!LETTER.test(ch)) continue;
    if (ch !== ch.toLowerCase()) capitals += 1;
    else if (ch !== ch.toUpperCase()) small += 1;
    else others += 1;
  }
  return capitals > 0 && small + others <= capitals * 0.1 + (others && 2);
}

/** iPhone, YouTube, McDonald: names that somebody spelled this way on purpose. */
const isSpelledSo = (word: string): boolean => /\p{Ll}/u.test(word) && /\p{Lu}/u.test(word.slice(1));

/** The text without its tags and entities, so that nobody gets <P> or &Nbsp; back. Every other character stays in its place. */
function hideMarkup(text: string): string {
  if (!/[<&]/.test(text)) return text;
  const parts: string[] = [];
  let at = 0;
  for (const { from, to } of findMarkup(text)) {
    if (from < at) continue;
    parts.push(text.slice(at, from), text.slice(from, to).replace(/[^\n]/g, " "));
    at = to;
  }
  parts.push(text.slice(at));
  return parts.join("");
}

/** Links, addresses and file names. They stop working with other capitals. */
function fixedNames(text: string): Span[] {
  const places: Span[] = [];
  if (/[@/]|www\./i.test(text))
    eachWord(text, (from, to, kind) => {
      if (kind === "address") places.push({ from, to });
    });
  for (const pattern of [NAME_WITH_DOTS, /(?<![\p{L}\p{N}])(?:https?|ftp):\/\/(?=[\s,.;)]|$)/giu]) for (const { index, 0: name } of text.matchAll(pattern)) places.push({ from: index, to: index + name.length });
  return places.sort((a, b) => a.from - b.from);
}

interface Word {
  word: string;
  at: number;
}

/** The words of a text that have capitals to change: not those in links, addresses, file names and code. */
function wordsOf(text: string): Word[] {
  const seen = maskCode(hideMarkup(text));
  const names = fixedNames(seen);
  let next = 0;
  const words: Word[] = [];
  for (const { index: at, 0: word } of seen.matchAll(WORD)) {
    while (next < names.length && names[next].to <= at) next += 1;
    if (!(names[next]?.from <= at)) words.push({ word, at });
  }
  return words;
}

/**
 * Headline-style capitals. Articles, short conjunctions and short prepositions stay lower case
 * unless they open or close the line or follow a colon. Words that already carry capitals of
 * their own (iPhone, NASA) and names_like_this are left alone unless the whole line is in capitals.
 */
export function toTitleCase(text: string, language?: string): string {
  const own = languageOf(text, language);
  const small = smallWords(own);
  const words = wordsOf(text);
  const bare = hideMarkup(text);
  const parts: string[] = [];
  let cursor = 0;
  let line = { from: 0, to: -1, shouting: false };
  words.forEach(({ word, at }, i) => {
    const first = at > line.to;
    if (first) {
      const from = text.lastIndexOf("\n", at) + 1;
      const end = text.indexOf("\n", at);
      const to = end < 0 ? text.length : end;
      line = { from, to, shouting: isShouting(text.slice(from, to)) };
    }
    const end = at + word.length;
    const little = lower(word, own);
    // iPhone and NASA, and names out of a program, which hang together by underscores.
    const hasOwnCapitals = !line.shouting && (word.slice(1) !== word.slice(1).toLowerCase() || text[at - 1] === "_" || text[end] === "_");
    const before = first ? undefined : words[i - 1];
    const between = bare.slice(before ? before.at + before.word.length : line.from, at);
    const previous = before?.word.toLowerCase() ?? "";
    // "Mr. and Mrs.", "vs. the", "U.S. and": the full stop belongs to an abbreviation, not to the end of a clause.
    const afterAbbreviation = between.startsWith(".") && (/^\p{L}$/u.test(previous) || TITLE_ABBREVIATIONS.has(previous));
    const opensClause = (first && !/[\p{L}\p{N}]/u.test(between)) || (!afterAbbreviation && /[:.!?—–]\s*["'“‘„«(]*$/.test(between));
    const isLast = !/[\p{L}\p{N}\ue000\ue001]/u.test(bare.slice(end, line.to));
    parts.push(text.slice(cursor, at), hasOwnCapitals ? word : small.has(little) && !opensClause && !isLast ? little : upperFirst(little, own));
    cursor = end;
  });
  parts.push(text.slice(cursor));
  return parts.join("");
}

/** Longer words that headlines leave small as well. */
const LITTLE = new Set(["with", "from", "into", "over", "onto", "than", "that", "upon"]);

/** The Way Headlines Are Written: no longer word begins with a small letter, and at least half of all words with a capital. Scripts without capitals have no such thing. */
function isHeadline(words: readonly Word[]): boolean {
  const lettered = words.filter(({ word }) => LETTER.test(word));
  if (lettered.some(({ word }) => /(?![ªº])\p{Lo}/u.test(word))) return false;
  const small = lettered.some(({ word }, i) => i > 0 && word.length > 3 && /^\p{Ll}/u.test(word) && !LITTLE.has(word) && !isSpelledSo(word));
  return !small && lettered.filter(({ word }) => /^\p{Lu}/u.test(word)).length * 2 >= lettered.length && lettered.slice(1).some(({ word }) => /^\p{Lu}\p{Ll}/u.test(word));
}

/**
 * Capital at the start of every sentence and for the word "I". Everything else becomes small in a
 * text in capitals and in a headline. In an ordinary text it stays, so that names keep theirs, and
 * in German the nouns do in every text.
 */
export function toSentenceCase(text: string, language?: string): string {
  const own = languageOf(text, language);
  const shouting = isShouting(text);
  const little = shouting ? lower(text, own) : text;
  const starts: number[] = [];
  const bare = hideMarkup(text);
  eachSentence(little.length === text.length ? hideMarkup(little) : bare, (from) => starts.push(from), true);
  const words = wordsOf(text);
  // Beside ordinary sentences, a short line in capitals is a name: "Mira Oven", "Dear Tom".
  let ordinary = false;
  for (let i = 0, last = 0; i < words.length && !ordinary; i = last) {
    const end = text.indexOf("\n", words[i].at);
    while (last < words.length && (end < 0 || words[last].at < end)) last += 1;
    ordinary = last - i > 3 && !isHeadline(words.slice(i, last));
  }
  const english = !own || own === "en";
  const parts: string[] = [];
  let cursor = 0;
  let next = 0;
  let opens = false;
  let line = { to: -1, lowers: false, shouting: false };
  words.forEach(({ word, at }, i) => {
    if (at > line.to) {
      const end = text.indexOf("\n", at);
      const to = end < 0 ? text.length : end;
      let last = i;
      while (last < words.length && words[last].at < to) last += 1;
      const here = words.slice(i, last);
      const letters = here.reduce((sum, one) => sum + one.word.length, 0);
      const loud = shouting || (here.length > 1 && letters > 12 && isShouting(text.slice(at, to)));
      line = { to, shouting: loud, lowers: loud || (own !== "de" && (here.length > 3 || !ordinary) && isHeadline(here)) };
    }
    while (next < starts.length && starts[next] <= at) {
      // A sentence that begins with an address or with code has begun already.
      opens = !/[\p{L}\p{N}]/u.test(bare.slice(starts[next], at));
      next += 1;
    }
    const end = at + word.length;
    const small = lower(word, own);
    const isAcronym = !line.shouting && word.length > 1 && word === word.toUpperCase() && word !== small;
    const fixed = isAcronym || (!line.shouting && isSpelledSo(word));
    let result = line.lowers && !fixed ? small : word;
    // The English "I". In other languages a lone i is a word like any other.
    if (english && /^i(?:['’](?:m|ll|ve|d))?$/.test(small)) result = upperFirst(small, own);
    if (opens && !(isSpelledSo(word) && !line.shouting)) result = upperFirst(result, own);
    // "1. first", "a) first": the capital goes to the word behind the marker.
    opens = opens && /^(?:\d{1,3}|\p{L})$/u.test(word) && /^[.)]\s/.test(text.slice(end, end + 2)) && /^[\s>#*+(-]*$/.test(text.slice(text.lastIndexOf("\n", at - 1) + 1, at));
    parts.push(text.slice(cursor, at), opens ? word : result);
    cursor = end;
  });
  parts.push(text.slice(cursor));
  return parts.join("");
}

export function capitalizeWords(text: string, language?: string): string {
  const own = languageOf(text, language);
  const parts: string[] = [];
  let cursor = 0;
  for (const { word, at } of wordsOf(text)) {
    parts.push(text.slice(cursor, at), isSpelledSo(word) ? word : upperFirst(lower(word, own), own));
    cursor = at + word.length;
  }
  parts.push(text.slice(cursor));
  return parts.join("");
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

/** One letter turned around. ß has a capital of its own, and letters that would become two stay as they are. */
function flip(letter: string, big: boolean, language?: string): string {
  if (letter === "ß" || letter === "ẞ") return big ? "ẞ" : "ß";
  const turned = big ? capital(letter, language) : lower(letter, language);
  return turned.length === letter.length ? turned : letter;
}
/** A sigma at the end of a Greek word has a shape of its own. */
const withSigmas = (text: string): string => text.replace(/(?<=[\p{L}\p{M}])σ(?![\p{L}\p{M}])/gu, "ς");

export function toAlternatingCase(text: string, language?: string): string {
  const own = languageOf(text, language);
  let i = 0;
  let out = "";
  for (const ch of text) {
    if (LETTER.test(ch)) {
      out += flip(ch, i % 2 === 1, own);
      i += 1;
    } else out += ch;
  }
  return withSigmas(out);
}

export function toInverseCase(text: string, language?: string): string {
  const own = languageOf(text, language);
  let out = "";
  for (const ch of text) out += LETTER.test(ch) ? flip(ch, ch === lower(ch, own), own) : ch;
  return withSigmas(out);
}

/** Names for programs (camelCase and the like) never depend on the language. */
export function convertCase(text: string, id: CaseId, language?: string): string {
  switch (id) {
    case "upper":
      return upper(text, languageOf(text, language));
    case "lower":
      return lower(text, languageOf(text, language));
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
      return toAlternatingCase(text, language);
    case "inverse":
      return toInverseCase(text, language);
  }
}
