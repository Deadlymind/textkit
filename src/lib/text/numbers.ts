import type { Span } from "./sentences";

/** Numbers the way people write them: 1,234.56 and 1.234,56, 1 234,5, 1'234.50, −7, .5 and 1e6. */

/** The mark before the decimals. */
export type DecimalMark = "." | ",";

const D = "\\p{Nd}";
/** A minus belongs to its number unless something stands right before it: item-12, 2020–2021. "1990 –1995" is a span too. */
const SIGN = `(?:(?<![\\p{L}\\p{N}])(?:[-−]|(?<!\\p{N}\\s{1,3})–))?`;
/** Behind a number that ends here no further part may follow, as in a date or a version. */
const ENDS = `(?![.,\\u066b\\u066c]?${D})`;
const grouped = (gap: string, decimals: string) => `${D}{1,3}(?:${gap}${D}{3})+(?!${D})(?:${decimals}${D}+)?${ENDS}`;
/** 3.5.2026 and v1.2.3 are three numbers each. */
const CHAIN = `(?<=${D}[.,])${D}+|${D}+(?=(?:[.,]${D}+){2})`;
const EXPONENT = `(?:[eE][-+−]?${D}+(?![\\p{L}\\p{N}]))?`;

function build(mark: DecimalMark): RegExp {
  const whole = [
    grouped(",", "\\."),
    grouped("\\.", ","),
    `${D}{1,3}(?:([\\u00a0\\u202f\\u2009'’])${D}{3})(?:\\1${D}{3})*(?!${D})(?:[.,]${D}+)?${ENDS}`,
    `${D}{1,3}(?:\\u066c${D}{3})+(?!${D})(?:\\u066b${D}+)?`,
    // Typed with the space bar the gap could also stand between two numbers: only 10 000 and 1 234,50 are clear.
    `${D}{1,3}(?: ${D}{3})*(?: 000)(?: ${D}{3})*(?!${D})(?:[.,]${D}+)?${ENDS}`,
    `${D}{1,3}(?: ${D}{3})+,${D}{1,2}${ENDS}`,
    CHAIN,
    // With a point before the decimals, "1,2" is two numbers.
    `${D}+(?:[.${mark === "," ? "," : ""}\\u066b]${D}+)?${EXPONENT}`,
  ];
  return new RegExp(`${SIGN}(?:${whole.join("|")})|(?:(?<![\\p{L}\\p{N}])[-−])?(?<![\\p{L}\\p{N}.,])\\.${D}+`, "gu");
}
const patterns: Record<DecimalMark, RegExp> = { ".": build("."), ",": build(",") };

const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;
/** Numbers that can be read in one way only. 12.30 is left out: it is also a time. */
const COMMAS = /(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+,\d+|\d{1,3}(?:[\u00a0\u202f ]\d{3})+,\d+|\d{1,3}(?:\.\d{3}){2,}|\d+,(?:\d{1,2}|\d{4,}))(?![.,]?\d)/g;
const POINTS = /(?<![\d.,])(?:\d{1,3}(?:,\d{3})+\.\d+|\d{1,3}(?:,\d{3}){2,}|\d+\.(?:\d{1,2}|\d{4,}))(?![.,]?\d)/g;
const TIMES = /(?<![\d.,])(?:[01]?\d|2[0-3])\.[0-5]\d(?![.,]?\d)/g;

/** How a text writes its decimals: what its clear numbers say, else what is usual in the language. */
export function decimalMark(text: string, language = "en"): DecimalMark {
  let usual: DecimalMark = ".";
  try {
    if (new Intl.NumberFormat(language).format(1.5).includes(",")) usual = ",";
  } catch {
    // An unknown language: the point.
  }
  const commas = count(text, COMMAS);
  const points = count(text, POINTS) - (usual === "," ? count(text, TIMES) : 0);
  if (commas === points) return usual;
  return commas > points ? "," : ".";
}

/** Where the numbers are. */
export function findNumbers(text: string, mark: DecimalMark, limit = Infinity): Span[] {
  const places: Span[] = [];
  const pattern = patterns[mark];
  pattern.lastIndex = 0;
  for (let match = pattern.exec(text); match && places.length < limit; match = pattern.exec(text)) places.push({ from: match.index, to: match.index + match[0].length });
  return places;
}

/** The first digit of every alphabet that has its own: Arabic, Persian, Hindi, Bengali, Thai, full width. */
const ZEROS = [0x660, 0x6f0, 0x966, 0x9e6, 0xe50, 0xff10];
const plainDigits = (text: string) =>
  text.replace(/(?![0-9])\p{Nd}/gu, (digit) => {
    const code = digit.codePointAt(0) ?? 0;
    const zero = ZEROS.find((first) => code >= first && code <= first + 9);
    return zero === undefined ? digit : String(code - zero);
  });

/** What a number is worth. "1.234" depends on how the text writes its decimals, most others speak for themselves. */
export function numberValue(written: string, mark: DecimalMark): number {
  const bare = plainDigits(written).replace(/^[−–]/, "-").replace(/−/g, "-").replace(/\u066b/g, ".");
  const open = bare.replace(/[\u00a0\u202f\u2009'’\u066c ]/g, "");
  const gaps = open !== bare;
  const commas = count(open, /,/g);
  const points = count(open, /\./g);
  let plain = open;
  if (commas && points) plain = open.lastIndexOf(",") > open.lastIndexOf(".") ? open.replace(/\./g, "").replace(",", ".") : open.replace(/,/g, "");
  else if (commas > 1 || points > 1) plain = open.replace(/[.,]/g, "");
  else if (commas === 1) plain = mark === "." && !gaps && /^-?\d{1,3},\d{3}$/.test(open) ? open.replace(",", "") : open.replace(",", ".");
  else if (points === 1 && mark === "," && !gaps && /^-?\d{1,3}\.\d{3}$/.test(open)) plain = open.replace(".", "");
  return Number(plain);
}

/** The value of the first number in a line, NaN when there is none. A minus may stand before the currency: -€12.00. */
export function firstNumber(line: string, mark: DecimalMark = "."): number {
  const [place] = findNumbers(line, mark, 1);
  if (!place) return Number.NaN;
  const value = numberValue(line.slice(place.from, place.to), mark);
  return /(?<![\p{L}\p{N}])[-−–]\p{Sc}\s?$/u.test(line.slice(0, place.from)) ? -value : value;
}
