import { removeAccents } from "./clean";
import { guessLanguage } from "./language";
import { createRandom, splitLines } from "./segment";
import { stopWords } from "./stopwords";

const LOREM_WORDS = (
  "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna " +
  "aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis " +
  "aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat " +
  "cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum at vero eos accusamus iusto " +
  "odio dignissimos ducimus blanditiis praesentium voluptatum deleniti atque corrupti quos dolores quas molestias " +
  "excepturi obcaecati cupiditate provident similique mollitia animi dolorum fuga harum quidem rerum facilis " +
  "expedita distinctio nam libero tempore cum soluta nobis eligendi optio cumque nihil impedit quo minus quod " +
  "maxime placeat facere possimus omnis voluptas assumenda repellendus temporibus autem quibusdam officiis debitis " +
  "aut necessitatibus saepe eveniet voluptates repudiandae recusandae itaque earum hic tenetur sapiente delectus " +
  "reiciendis voluptatibus maiores alias perferendis doloribus asperiores repellat"
).split(" ");

const LOREM_OPENING = ["Lorem", "ipsum", "dolor", "sit", "amet", "consectetur", "adipiscing", "elit"];

export interface LoremOptions {
  unit: "words" | "sentences" | "paragraphs";
  count: number;
  /** Open with the classic "Lorem ipsum dolor sit amet…". */
  startWithLorem: boolean;
  /** Wrap each paragraph in <p> tags. */
  html: boolean;
  seed: number;
}

export const defaultLoremOptions: LoremOptions = { unit: "paragraphs", count: 3, startWithLorem: true, html: false, seed: 1 };

export const loremLimits = { words: 50_000, sentences: 5_000, paragraphs: 1_000 } as const;

function clampCount(value: number, max: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(max, Math.floor(value)));
}

export function loremIpsum(options: LoremOptions): string {
  const random = createRandom(options.seed);
  const pick = () => LOREM_WORDS[Math.floor(random() * LOREM_WORDS.length)];
  const count = clampCount(options.count, loremLimits[options.unit]);
  let first = options.startWithLorem;

  const words = (n: number): string[] => {
    const out: string[] = [];
    if (first) {
      out.push(...LOREM_OPENING.slice(0, n));
      first = false;
    }
    while (out.length < n) {
      const w = pick();
      if (w !== out[out.length - 1]) out.push(w);
    }
    return out;
  };
  const sentence = (): string => {
    const length = 6 + Math.floor(random() * 11);
    const list = words(length);
    // One or two commas in the longer sentences.
    for (let i = 3; i < list.length - 2; i++) {
      if (random() < 0.12) {
        list[i] += ",";
        i += 3;
      }
    }
    list[0] = list[0][0].toUpperCase() + list[0].slice(1);
    return `${list.join(" ")}.`;
  };
  const paragraph = (): string => {
    const sentences = 3 + Math.floor(random() * 4);
    return Array.from({ length: sentences }, sentence).join(" ");
  };

  if (options.unit === "words") {
    const list = words(count);
    list[0] = list[0][0].toUpperCase() + list[0].slice(1);
    const text = list.join(" ");
    return options.html ? `<p>${text}</p>` : text;
  }
  if (options.unit === "sentences") {
    const text = Array.from({ length: count }, sentence).join(" ");
    return options.html ? `<p>${text}</p>` : text;
  }
  const paragraphs = Array.from({ length: count }, paragraph);
  return options.html ? paragraphs.map((p) => `<p>${p}</p>`).join("\n") : paragraphs.join("\n\n");
}

export interface SlugOptions {
  separator: "-" | "_";
  lowercase: boolean;
  /** Drop letters outside a–z and 0–9 instead of keeping them. */
  asciiOnly: boolean;
  /** Leave out small words such as "the" and "of". */
  removeStopWords: boolean;
  /** 0 means no limit. */
  maxLength: number;
}

export const defaultSlugOptions: SlugOptions = { separator: "-", lowercase: true, asciiOnly: false, removeStopWords: false, maxLength: 0 };

/** German writes ä as ae where there are no dots. Everywhere else the letter just loses its marks. */
const UMLAUTS: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", Ä: "Ae", Ö: "Oe", Ü: "Ue" };
const plainLetters = (text: string, language: string): string =>
  removeAccents(language === "de" ? text.normalize("NFC").replace(/[äöüÄÖÜ]/g, (letter) => UMLAUTS[letter]) : text);

/** What the signs & % and + are called. In other languages they are left out. */
const SIGNS: Record<string, readonly [and: string, percent: string, plus: string]> = {
  en: ["and", "percent", "plus"],
  de: ["und", "prozent", "plus"],
  fr: ["et", "pour cent", "plus"],
  es: ["y", "por ciento", "mas"],
  it: ["e", "per cento", "piu"],
  pt: ["e", "por cento", "mais"],
  nl: ["en", "procent", "plus"],
  pl: ["i", "procent", "plus"],
};

/** ß is only used in German, and a title is often too short to tell by its words. */
const languageOf = (text: string, page: string): string => (/ß/.test(text) ? "de" : (guessLanguage(text) ?? page));

const plain = new Map<string, ReadonlySet<string>>();
/** The common words the way they look in a slug: "don't" is "dont" and "für" is "fuer" there. */
function plainStopWords(language: string): ReadonlySet<string> {
  let words = plain.get(language);
  if (!words) {
    words = new Set([...stopWords(language)].map((word) => plainLetters(word, language).replace(/'/g, "")));
    plain.set(language, words);
  }
  return words;
}

/** "Crème Brûlée: A 10-Minute Guide!" → "creme-brulee-a-10-minute-guide". The page's language counts when the title does not show its own. */
export function slugify(title: string, options: SlugOptions = defaultSlugOptions, page = "en", language = languageOf(title, page)): string {
  const [and, percent, plus] = SIGNS[language] ?? ["", "", ""];
  let text = plainLetters(title, language)
    .replace(/['’`´]/g, "")
    .replace(/&/g, ` ${and} `)
    .replace(/@/g, language === "en" ? " at " : " ")
    .replace(/\+/g, ` ${plus} `)
    .replace(/%/g, ` ${percent} `);
  if (options.lowercase) text = text.toLowerCase();
  let words = text.split(options.asciiOnly ? /[^A-Za-z0-9]+/ : /[^\p{L}\p{N}\p{M}]+/u).filter(Boolean);
  if (options.removeStopWords) {
    const small = plainStopWords(language);
    const kept = words.filter((w) => !small.has(w.toLowerCase()));
    if (kept.length > 0) words = kept;
  }
  let slug = words.join(options.separator);
  if (options.maxLength > 0 && slug.length > options.maxLength) {
    // Cut at a word boundary when one is close enough, so the slug does not end mid-word.
    const cut = slug.slice(0, options.maxLength);
    const boundary = cut.lastIndexOf(options.separator);
    const endsOnWord = slug[options.maxLength] === options.separator;
    slug = !endsOnWord && boundary > options.maxLength * 0.5 ? cut.slice(0, boundary) : cut;
    while (slug.endsWith(options.separator)) slug = slug.slice(0, -1);
  }
  return slug;
}

/** One slug per line of input; blank lines stay blank. */
export function slugifyLines(text: string, options: SlugOptions, page = "en"): string {
  // All titles together show the language better than a single one.
  const language = languageOf(text, page);
  return splitLines(text)
    .map((line) => (line.trim() ? slugify(line, options, page, language) : ""))
    .join("\n");
}

const RANDOM_WORDS = (
  "able acid aged also area army away baby back ball band bank base bath bear beat bell belt best bird blue boat " +
  "body bone book born both bowl burn busy cake calm camp card care case cash cast cell chip city club coal coat " +
  "code cold come cook cool copy core cost crew crop dark data dawn days deal deep deer desk dial diet dirt dish " +
  "door down draw drop drum dust duty each earn east easy edge ever face fact fair fall farm fast fear feed feel " +
  "file fill film find fine fire firm fish five flag flat flow food foot form four free fuel full fund gain game " +
  "gate gear gift girl glad goal gold golf good gray grow hair half hall hand hard head hear heat help here high " +
  "hill hold home hope host hour huge idea iron item join jump keep kind king lake lamp land lane last late lead " +
  "leaf left life lift like line link list live loan lock long look loop lost loud love luck made mail main make " +
  "many mark meal meet menu mild mile milk mind mine moon more move much name near neat neck need news next nice " +
  "nine none nose note once only open over pace pack page pair palm park part past path peak pick pine pink plan " +
  "play plot pool port post pure push race rail rain rate read real rest rice rich ride ring rise road rock role " +
  "roof room root rope rose rule safe sail salt same sand save seat seed seek sell send ship shop show side sign " +
  "silk site size skin slow snow soft soil song soon sort soup star stay step stop sure swim tail take tale talk " +
  "tall tank task team tell tent term test text than that then thin tide time tiny tone tool town tree trip true " +
  "tune turn type unit upon used user vast very view vote wait walk wall warm wash wave weak wear week well west " +
  "wide wild wind wine wing wire wise wish wood word work yard year zero zone"
).split(" ");

export interface RandomOptions {
  /** Localized words are supplied by the caller, including when running in a worker. */
  vocabulary?: string[];
  language?: string;
  kind: "characters" | "words";
  /** Characters or words per line. */
  length: number;
  /** Number of lines to produce. */
  lines: number;
  lowercase: boolean;
  uppercase: boolean;
  digits: boolean;
  symbols: boolean;
  spaces: boolean;
  seed: number;
}

export const defaultRandomOptions: RandomOptions = {
  kind: "characters",
  length: 32,
  lines: 5,
  lowercase: true,
  uppercase: true,
  digits: true,
  symbols: false,
  spaces: false,
  seed: 1,
};

export const randomLimits = { length: 10_000, lines: 1_000, total: 2_000_000 } as const;

/** Random filler text for tests and mock-ups. The generator is predictable, so never use it for passwords. */
export function randomText(options: RandomOptions): string {
  const random = createRandom(options.seed);
  const length = clampCount(options.length, randomLimits.length);
  const lines = Math.min(clampCount(options.lines, randomLimits.lines), Math.max(1, Math.floor(randomLimits.total / length)));
  const out: string[] = [];
  if (options.kind === "words") {
    const vocabulary = options.vocabulary?.length ? options.vocabulary : RANDOM_WORDS;
    for (let i = 0; i < lines; i++) {
      const words: string[] = [];
      for (let j = 0; j < length; j++) words.push(vocabulary[Math.floor(random() * vocabulary.length)]);
      let line = words.join(" ");
      if (options.uppercase && !options.lowercase) line = line.toLocaleUpperCase(options.language ?? "en");
      else if (options.uppercase) line = line[0].toLocaleUpperCase(options.language ?? "en") + line.slice(1);
      out.push(line);
    }
    return out.join("\n");
  }
  let alphabet = "";
  if (options.lowercase) alphabet += "abcdefghijklmnopqrstuvwxyz";
  if (options.uppercase) alphabet += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if (options.digits) alphabet += "0123456789";
  if (options.symbols) alphabet += "!@#$%^&*()-_=+[]{};:,.?/";
  if (alphabet === "") alphabet = "abcdefghijklmnopqrstuvwxyz";
  if (options.spaces) alphabet += "      ";
  for (let i = 0; i < lines; i++) {
    let line = "";
    while (line.length < length) {
      const ch = alphabet[Math.floor(random() * alphabet.length)];
      // No space at either end and no double spaces.
      if (ch === " " && (line.length === 0 || line.length === length - 1 || line.endsWith(" "))) continue;
      line += ch;
    }
    out.push(line);
  }
  return out.join("\n");
}
