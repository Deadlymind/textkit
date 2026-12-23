/** Lines that a program cut at a fixed width, as emails, PDFs and terminals do, and how to tell them from lines that are meant. */
import { guessLanguage } from "./language";
import { linesOf, type Line } from "./lines";
import type { Span } from "./sentences";
import { isStopWord } from "./stopwords";

/** List items, headings, quoted mail, tables and code. */
const STARTS_ANEW = /^\s*(?:(?:[-*+•‣◦▪]|\d{1,3}[.)]|[a-zA-Z][.)]|#{1,6})\s|[>|\ue000]|`{3}|~{3})/;
const STANDS_ALONE = /^\s*(?:#{1,6}\s|[>|\ue000]|`{3}|~{3}|[-=*_]{3,}\s*$)/;
/** Chinese and Japanese are written without gaps, so their lines are joined without one. The dot and the long mark of Japanese belong to no script. */
const NO_GAPS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}・ー\u3000-\u303f\uff00-\uffef]/u;
/** Their marks bring a gap of their own, also beside a word in Latin letters. */
const CLOSING_MARK = /[、。，．：；！？」』）】〉》〕]/u;
const OPENING_MARK = /[「『（【〈《〔、。，]/u;
const SENTENCE_END = /[.!?…:。！？：][\p{Pe}\p{Pf}"']*$/u;

/** Whether a Chinese or Japanese text writes 142级 and not 142 级. Only the text itself can tell. */
export function writesClose(text: string): boolean {
  const close = text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}][A-Za-z0-9]|[A-Za-z0-9][\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length ?? 0;
  return close > (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}] [A-Za-z0-9]|[A-Za-z0-9] [\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length ?? 0);
}

/** Whether two lines of Chinese or Japanese meet here. `close`: Latin letters and digits stand right beside the others, too. */
export function meetsWithoutGap(before: string, line: string, close = false): boolean {
  const last = before.slice(-1);
  const first = line.slice(0, 1);
  const [ends, begins] = [NO_GAPS.test(last), NO_GAPS.test(first)];
  if ((ends && begins) || (close && ((ends && /\w/.test(first)) || (begins && /\w/.test(last))))) return true;
  return CLOSING_MARK.test(last) || OPENING_MARK.test(first);
}

/** Whether a line could belong to the same paragraph as the one before it: neither is blank, a list item or indented on purpose. */
const couldGoOn = (line: string, before: string): boolean =>
  before.trim() !== "" && line.trim() !== "" && !STARTS_ANEW.test(line) && !/^(?:\t| {4,})/.test(line) && !STANDS_ALONE.test(before);

/**
 * The width at which lines were cut: that of the longest one. When it is alone with its length, as
 * a line with a link is, it is the longest that is not. `least` keeps an address block from setting it.
 */
function widthOf(lengths: readonly number[], least: number): number {
  const sorted = [...lengths].sort((a, b) => b - a);
  return sorted.find((length, index) => (index === 0 || length >= least) && (sorted[index + 1] ?? 0) >= length * 0.85) ?? sorted[0] ?? 0;
}

/** Little words that no line, title or list item ends with on purpose. */
const UNFINISHED: Record<string, string> = {
  en: "a an the and or nor of if as my your our their",
  de:
    "der die den dem des ein eine einen einem einer eines kein keine keinen jeder jede jedes jeden jedem diese dieser dieses diesen diesem " +
    "und oder im ins vom zum zur für von als dass mein meine dein deine sein seine ihre unser unsere",
  fr: "le la les un une des du de et ou à au aux dans par pour sur avec sans que qui ce cette mon ma mes",
  es: "el la los las un una unos unas de del y e o u a al en con por para sin que mi su",
  it: "il lo i gli le un uno una di del dello della dei degli delle a al allo alla ai agli alle da dal dalla in nel nella con per tra fra e ed o che",
  pt: "o a os as um uma uns umas de do da dos das e ou em no na nos nas por pelo pela para com sem que",
  nl: "de een van en of met voor te tot",
  pl: "i w z na do od o u po za ze oraz a lub",
  ru: "и в на с к о у за от до по из для или а но",
  uk: "і й в у на з до від за та або для а але",
  tr: "ve veya bir her en",
  id: "dan atau yang di ke dari untuk dengan pada oleh sebuah seperti tanpa",
  vi: "và của các những một với trong đã đang sẽ mà hoặc",
};
const unfinished = new Map(Object.entries(UNFINISHED).map(([language, words]) => [language, new Set(words.split(" "))]));

/** The end of a sentence. Addresses, titles, names and commands have none, and neither do Thai and its neighbours. */
const HAS_SENTENCE = /[。！？]|[.!?…؟।۔][\p{Pe}\p{Pf}"']*(?:\s|$)/u;
const NO_STOPS = /[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const LIST_ITEM = /^\s*(?:[-*+•‣◦▪]|\d{1,3}[.)])\s/;

/** Whether a line cannot be all there is: it stops inside a word, or at a word such as "the" behind some others. */
function stopsShort(end: string, line: string, language: () => string): boolean {
  const last = end.slice(-1);
  if (last === "\u00ad") return true;
  // In a list of first halves, "pre-" and "anti-" also stand above each other.
  if (last === "-" || last === "\u2010") return /\p{L}.$/u.test(end) && /^\p{Ll}/u.test(line) && !/^\S+[-\u2010]$/.test(line);
  const word = end.slice(end.lastIndexOf(" ") + 1).toLowerCase();
  return (unfinished.get(language())?.has(word) ?? false) && /\S\s+\S+\s+\S+$/.test(end);
}

/** Whether a German line stops at a small word and the next one begins with a noun, not with "Der" or "Und" as in a poem. */
const goesOnWithNoun = (end: string, line: string): boolean => /(?:^|\s)["„“(]*\p{Ll}\S*$/u.test(end) && !isStopWord(/^\p{L}+/u.exec(line)?.[0] ?? "", "de");

/** Lines without a gap between them. */
interface Block {
  /** The width at which its lines were cut. */
  width: number;
  /** How many breaks it has, those that had no room for the next word, and whether that is so to the letter. */
  size: number;
  full: number[];
  exact: boolean;
  /** How many of these breaks surely lie in mid-sentence, how many seem to, how many follow a comma, and how many could. */
  sure: number;
  likely: number;
  pause: number;
  open: number;
}

/**
 * Which lines go on where the line before them stopped. A line was cut when its successor's first
 * word had no room on it any more. But a list, an address and a poem have a longest line as well,
 * so there also have to be sentences that go on from line to line. `ends` holds the last words of
 * each line where they differ from its first ones, as in HTML.
 */
export function joinedLines(starts: readonly string[], ends: readonly string[] = starts): boolean[] {
  const pairs = starts.map((line, index) => index > 0 && couldGoOn(line, ends[index - 1]));
  const dense = starts.some((line) => NO_GAPS.test(line));
  const least = dense ? 14 : 30;
  const lengths = ends.map((line) => line.trimEnd().length);
  const usual = widthOf(
    pairs.flatMap((pair, index) => (pair || pairs[index + 1] ? [lengths[index]] : [])),
    least,
  );
  // A small letter says that a sentence goes on, unless the whole text is written in small ones.
  const capitals = usual >= least * 2 || starts.some((line) => /^\P{L}*\p{Lu}/u.test(line));
  const sample = starts.slice(0, 500).join("\n").slice(0, 6000);
  const oneCase = !/\p{Ll}/u.test(sample) || (sample.match(/\p{Lo}/gu)?.length ?? 0) * 2 > (sample.match(/\p{L}/gu)?.length ?? 0);
  let own: string | undefined;
  const language = () => (own ??= guessLanguage(sample) ?? "en");

  const signOf = (before: string, line: string, long: boolean): "sure" | "likely" | "pause" | "open" | undefined => {
    const end = before.slice(-60);
    if (stopsShort(end, line, language)) return "sure";
    const comma = /[,;،、，；]/.test(end.slice(-1));
    if (!comma && !/[\p{L}\p{M}\p{N}]/u.test(end.slice(-1))) return undefined;
    if (/^(?:https?:|www\.)/.test(line)) return "open";
    const goesOn = /^\p{Ll}/u.test(line) ? capitals : /^\p{L}/u.test(line) && (oneCase || /^[\p{Lo}\p{Lm}]/u.test(line));
    if (goesOn) return comma && !long ? "pause" : "likely";
    return !comma && /^\p{Lu}/u.test(line) && language() === "de" && goesOnWithNoun(end, line) ? "likely" : "open";
  };

  const blocks: Block[] = [];
  for (let index = 1; index < pairs.length; index += 1) {
    if (!pairs[index]) continue;
    let last = index;
    while (pairs[last + 1]) last += 1;
    // A paragraph from elsewhere brings a width of its own. Two lines are too few to show one.
    const width = last > index ? Math.min(usual, Math.max(...lengths.slice(index - 1, last + 1))) : usual;
    const block: Block = { width, size: 0, full: [], exact: true, sure: 0, likely: 0, pause: 0, open: 0 };
    for (; pairs[index]; index += 1) {
      block.size += 1;
      const before = ends[index - 1].trimEnd();
      const line = starts[index].trimStart();
      const needed = before.length + (meetsWithoutGap(before, line) ? 1 : 1 + (/^\S+/.exec(line)?.[0].length ?? 0));
      if (needed <= width) block.exact = false;
      // Printed lines are not all of one length: a little room may be left.
      if (needed > width || needed >= width * (SENTENCE_END.test(before) && !/^\p{Ll}/u.test(line) ? 0.9 : 0.75)) block.full.push(index);
    }
    for (let at = 0, next = 0; at < block.full.length; at = next) {
      // The lines that would become one: without a full stop anywhere they are no sentences.
      while (block.full[next] === block.full[at] + next - at) next += 1;
      const run = block.full.slice(at, next);
      const [first] = run;
      const sentence =
        HAS_SENTENCE.test(ends[first - 1]) ||
        run.some((one) => HAS_SENTENCE.test(starts[one]) || (starts !== ends && HAS_SENTENCE.test(ends[one]))) ||
        (LIST_ITEM.test(starts[first - 1]) && /^\s/.test(starts[first])) ||
        (run.length > 1 && NO_STOPS.test(starts[first]));
      for (const one of run) {
        // No list and no poem has lines as long as this.
        const sign = signOf(ends[one - 1].trimEnd(), starts[one].trimStart(), width >= least * 2);
        if (sign && (sentence || sign === "sure")) block[sign] += 1;
      }
    }
    blocks.push(block);
  }

  // In a paragraph most lines are full, in a list one or two. Without small letters there is less to go by, so it takes more there.
  const enough = ({ size, full, sure, likely, pause }: Block) =>
    sure + likely > 0 && sure + likely >= (full.length - (sure ? pause : 0)) * 0.3 && full.length * (oneCase ? 2 : 3) >= size;
  /** Poems and lists are narrow, too. There it takes more: every line goes on, or none had room for one letter more. */
  const narrow = ({ size, full, exact, likely }: Block) => size === full.length && (likely === size ? size > 1 || dense : exact && size > 2);
  const plain = (block: Block) => enough(block) && (block.sure > 0 || block.width >= (oneCase ? least : 38) || narrow(block));
  // Once a paragraph was surely cut at this width, so were the others: a title of two lines, or two sentences of which the first fills its line.
  const known = blocks.filter(plain);
  const filled = ({ size, full: [index], exact }: Block) =>
    size === 1 &&
    exact &&
    known.some(({ width }) => lengths[index - 1] <= width * 1.05) &&
    (/^\s*\p{Ll}/u.test(starts[index]) || (SENTENCE_END.test(ends[index - 1].trimEnd()) && SENTENCE_END.test(ends[index].trimEnd()) && /^\s*\p{L}/u.test(starts[index])));
  const joined = starts.map(() => false);
  for (const block of blocks)
    if (plain(block) || (known.length > 0 && (enough(block) || filled(block) || (block.full.length === 1 && block.open + block.pause > 0)))) for (const index of block.full) joined[index] = true;
  return joined;
}

/** The line breaks that a program put into the middle of sentences. None when it could be meant that way. */
export function hardWraps(lines: readonly Line[]): Span[] {
  // A block of code is one long line here, and says nothing about the others.
  if (lines.length < 3 || lines.some(({ text }) => text.length > 120 && !text.startsWith("\ue000"))) return [];
  const texts = lines.map((line) => line.text);
  const breaks: Span[] = [];
  let language: string | undefined;
  let certain = 0;
  joinedLines(texts).forEach((joined, index) => {
    if (!joined) return;
    const before = texts[index - 1].trimEnd();
    breaks.push({ from: lines[index - 1].to, to: lines[index].from });
    if (before.length < 38 || !/[\p{Ll}\p{N},;–—-]$/u.test(before)) return;
    // A small letter goes on in mid-sentence, and nobody ends a line with "the" on purpose.
    if (/^\s*["'“‘(]?\p{Ll}/u.test(texts[index])) certain += 1;
    else if (isStopWord(/\S+$/.exec(before)?.[0] ?? "", (language ??= guessLanguage(texts.join(" ")) ?? "en"))) certain += 1;
  });
  return certain > 1 && certain >= breaks.length * 0.4 ? breaks : [];
}

/** Where a text was cut at a fixed width, by the place of the line break. No sentence ends there. */
export function wrapPlaces(text: string): ReadonlySet<number> {
  if (!text.includes("\n")) return new Set();
  const lines = linesOf(text);
  const joined = joinedLines(lines.map((line) => line.text));
  return new Set(lines.flatMap((_, index) => (joined[index] ? [lines[index - 1].to] : [])));
}
