import { t } from "../i18n";
import { wrapText } from "./text/transform";
import type { ToolSlug } from "./tools";

/** Texts to work on when nobody has brought one yet. All of them were written for TextKit; the people and addresses are made up. */

const prose = `The lighthouse keeper's notebook

Every evening at six, Mara climbed the 142 steps to the lamp room. She didn't mind the climb; it gave her time to think. From the gallery she could see the whole bay, the fishing boats coming home, and, on a clear day, the hills thirty miles away.

"Light at dusk, log at dawn," her grandmother used to say. So each morning Mara wrote down the weather, the ships she had counted and anything odd she had seen. Most days there was nothing odd at all. Then, on the 3rd of March, a boat with no lights passed the point at midnight 🌊.

She wrote it down, of course. What else is a notebook for?`;

const list = `banana
Apple
cherry
  apple
date

Banana
file10.txt
file2.txt
file1.txt
elderberry
cherry
42 grapes
7 figs
100 limes`;

const messy = `<p>Hello   there,&nbsp;and   welcome to the\u200b <b>spring</b> newsletter!</p>

This paragraph was copied from an email, so every
line was cut at a fixed width and the sentences
no longer flow the way they were written.

It also has “curly quotes”, an em dash — like this — and an ellipsis…
Café menus, naïve résumés and a little emoji 🎉 round it off.



   Thanks for reading!   `;

const contacts = `Team offsite notes (draft 3)

Venue is confirmed for 14 March, 09:30. Budget is 4,250.00 for 18 people, roughly 236.11 each.
Questions go to priya.nair@example.com or the events desk at events@northwind.example.org.
Booking page: https://offsite.example.com/book?ref=spring-2026 (closes Friday).
Map and parking: www.example.net/venues/harbour-hall.

Sam (sam.okafor@example.com) is collecting dietary needs. Priya.Nair@example.com has the room list.
Share photos with #offsite2026 and #TeamNorthwind, and tag @northwind_hq or @priya.
Old thread for reference: http://intranet.example.com/t/1182, ticket #4471.`;

const original = `Release notes, version 2.3

- Added dark mode to the settings page
- Fixed a crash when opening empty files
- Search is now case sensitive by default
- Export supports CSV and JSON

Thanks to everyone who reported bugs this month.
Known issue: large files may load slowly.`;

const changed = `Release notes, version 2.4

- Added dark mode to the settings page
- Fixed a crash when opening empty or locked files
- Search is now case insensitive by default
- Export supports CSV, JSON and XML
- New keyboard shortcut for quick search

Thanks to everyone who reported bugs this month.`;

const titles = `10 Tips for Writing Cleaner Code in 2026
Crème Brûlée: A Beginner's Guide
What's New in Version 2.0? (Full Changelog)
Rock & Roll Hall of Fame — The Complete List`;

const orders = `2026-01-15  ORDER-1042  shipped   alice@example.com
2026-01-16  ORDER-1043  pending   bob@example.com
2026-02-02  ORDER-1051  shipped   carol@example.com
2026-02-09  ORDER-1060  returned  dave@example.com
2026-03-21  ORDER-1077  shipped   erin@example.com`;

/** A whole text is one translation, looked up without its line breaks; the translations have their own. */
function whole(text: string, language: string): string {
  if (language === "en") return text;
  const key = text.replace(/\s+/g, " ").trim();
  const translated = t(key);
  return translated === key ? text : translated;
}

/** The Chinese and the Japanese translation break the lines of the copied email behind a comma. A program cuts them anywhere. */
const cutLikeAnEmail = (text: string): string =>
  text
    .split("\n\n")
    .map((part, index) => (index === 1 ? wrapText(part.replaceAll("\n", ""), { width: 16, breakLongWords: true }) : part))
    .join("\n\n");

/** Put a second space where the given gaps are, counted from the first word. */
function doubleGaps(text: string, language: string, ...gaps: number[]): string {
  let n = -1;
  // Chinese and Japanese put no gaps between words: there the spaces come in behind the punctuation.
  if (language === "zh" || language === "ja") {
    return text.replace(/[、。，：](?=.)/gu, (mark) => {
      n += 1;
      return n < gaps.length ? `${mark}  ` : mark;
    });
  }
  return text.replace(/ /g, () => {
    n += 1;
    return gaps.includes(n) ? "  " : " ";
  });
}
const straight = (text: string) => text.replace(/[“”„«»]/g, '"');
/** Type one word twice, the way tired fingers do. */
function doubleWord(text: string, index: number): string {
  const words = text.split(" ");
  if (words.length <= index + 1) return text;
  return [...words.slice(0, index + 1), ...words.slice(index)].join(" ");
}

/**
 * The minutes on the front page. Every sentence is translated on its own and clean; the mistakes
 * are put in here, so that the sheet has the same things to find in every language.
 */
export function pieClub(language: string): string {
  const noise = doubleGaps(t("Nobody had eaten the rhubarb pie. Everybody had “heard a noise”."), language, 5);
  const butter = t("butter");
  const [first = "", ...rest] = t("Minutes of the Thursday Pie Club").split(" ");
  return [
    // A zero-width space behind the first word, as a web page leaves it.
    [`${first}\u200b`, ...rest].join(" "),
    "",
    doubleGaps(t("Mira opened the meeting at seven and asked who had eaten the rhubarb pie."), language, 1, 4, 8),
    noise,
    noise,
    doubleGaps(straight(t("Tom wants a “proper” oven. The old one has two moods, off and volcano.")), language, 2, 6, 11),
    doubleGaps(doubleWord(t("The lemon tart won the vote, seven to six, after a second slice."), 4), language, 7, 10),
    doubleGaps(t("Next week: bring forks, and this time bring them back."), language, 3, 6),
    "",
    t("Shopping list"),
    butter,
    t("flour"),
    butter,
    t("rhubarb, if anybody is selling"),
    butter,
    t("a fire blanket"),
    "",
    // The і in Tom's address is a Cyrillic letter: his post would go to somebody else.
    t("Excuses go to {addresses}.", { addresses: "mira@pieclub.example, tom@p\u0456eclub.example, oven@pieclub.example" }),
    "",
  ].join("\n");
}

/** What a page of the tools shows until it gets a text. */
export function sampleFor(slug: ToolSlug, language: string): string {
  switch (slug) {
    case "text-cleaner":
      return language === "zh" || language === "ja" ? cutLikeAnEmail(whole(messy, language)) : whole(messy, language);
    case "word-counter":
    case "readability":
    case "text-transform":
      return whole(prose, language);
    case "case-converter":
      return [
        t("the lemon tart that came in from the cold"),
        t("WHO LEFT THE OVEN ON?"),
        t("notes on pie, tea and the art of leaving early"),
        "userFirstName",
        "parseHTTPResponse_v2",
      ].join("\n");
    case "line-tools":
      return whole(list, language);
    case "find-replace":
      return whole(orders, language);
    case "text-diff":
      return whole(original, language);
    case "text-extractor":
      return whole(contacts, language);
    case "text-generator":
      return whole(titles, language);
    case "hidden-characters":
      return hiddenSample();
  }
}

/** The page of a book as it comes out of a PDF: cut at the page width, with holes where the lines were stretched. */
function fromPdf(language: string): string {
  const lines = wrapText(whole(prose, language), { width: language === "zh" || language === "ja" ? 15 : 32, breakLongWords: language === "zh" || language === "ja" }).split("\n");
  return lines.map((line, index) => (index % 3 === 2 ? line.replace(" ", "  ") : line)).join("\n");
}

export const recipeSample = (sample: ToolSlug | "pdf", language: string): string => (sample === "pdf" ? fromPdf(language) : sampleFor(sample, language));

/** A few files that give every recipe something to do. */
export const sampleFiles = (language: string): { name: string; text: string }[] => [
  { name: "minutes.txt", text: pieClub(language) },
  { name: "lighthouse.txt", text: fromPdf(language) },
  { name: "guests.txt", text: whole(list, language) },
  { name: "offsite-notes.txt", text: whole(contacts, language) },
];

export const changedSample = (language: string): string => whole(changed, language);

function hiddenSample(): string {
  const secret = Array.from("eat more pie", (char) => String.fromCodePoint(0xe0000 + char.charCodeAt(0))).join("");
  return [
    t("This looks like an ordinary message. It is not.").replace(/ /g, (gap, at: number) => (at % 3 ? gap : "\u00a0")),
    "",
    t("Please sign in at {address} to keep your fork.", { address: "https://p\u0456eclub.example" }),
    t("Your password is {word}.", { word: "rhu\u200bbarb\u00ad42" }),
    "",
    `${t("Kind regards,")}${secret}`,
    `\u202a${t("The Pie Club")}\u202c`,
  ].join("\n");
}
