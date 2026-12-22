import { locale, t } from "@/i18n";

/** Example texts loaded by the Sample buttons. All of it was written for TextKit. */

export const proseSample = `The lighthouse keeper's notebook

Every evening at six, Mara climbed the 142 steps to the lamp room. She didn't mind the climb; it gave her time to think. From the gallery she could see the whole bay, the fishing boats coming home, and, on a clear day, the hills thirty miles away.

"Light at dusk, log at dawn," her grandmother used to say. So each morning Mara wrote down the weather, the ships she had counted and anything odd she had seen. Most days there was nothing odd at all. Then, on the 3rd of March, a boat with no lights passed the point at midnight 🌊.

She wrote it down, of course. What else is a notebook for?`;

export const listSample = `banana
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

export const messySample = `<p>Hello   there,&nbsp;and   welcome to the\u200b <b>spring</b> newsletter!</p>

This paragraph was copied from an email, so every
line was cut at a fixed width and the sentences
no longer flow the way they were written.

It also has “curly quotes”, an em dash — like this — and an ellipsis…
Café menus, naïve résumés and a little emoji 🎉 round it off.



   Thanks for reading!   `;

export const contactsSample = `Team offsite notes (draft 3)

Venue is confirmed for 14 March, 09:30. Budget is 4,250.00 for 18 people, roughly 236.11 each.
Questions go to priya.nair@example.com or the events desk at events@northwind.example.org.
Booking page: https://offsite.example.com/book?ref=spring-2026 (closes Friday).
Map and parking: www.example.net/venues/harbour-hall.

Sam (sam.okafor@example.com) is collecting dietary needs. Priya.Nair@example.com has the room list.
Share photos with #offsite2026 and #TeamNorthwind, and tag @northwind_hq or @priya.
Old thread for reference: http://intranet.example.com/t/1182, ticket #4471.`;

export const diffSampleOriginal = `Release notes, version 2.3

- Added dark mode to the settings page
- Fixed a crash when opening empty files
- Search is now case sensitive by default
- Export supports CSV and JSON

Thanks to everyone who reported bugs this month.
Known issue: large files may load slowly.`;

export const diffSampleChanged = `Release notes, version 2.4

- Added dark mode to the settings page
- Fixed a crash when opening empty or locked files
- Search is now case insensitive by default
- Export supports CSV, JSON and XML
- New keyboard shortcut for quick search

Thanks to everyone who reported bugs this month.`;

export const titlesSample = `10 Tips for Writing Cleaner Code in 2026
Crème Brûlée: A Beginner's Guide
What's New in Version 2.0? (Full Changelog)
Rock & Roll Hall of Fame — The Complete List`;

export const replaceSample = `2026-01-15  ORDER-1042  shipped   alice@example.com
2026-01-16  ORDER-1043  pending   bob@example.com
2026-02-02  ORDER-1051  shipped   carol@example.com
2026-02-09  ORDER-1060  returned  dave@example.com
2026-03-21  ORDER-1077  shipped   erin@example.com`;

const samples: Record<string, string> = {
  prose: proseSample, list: listSample, messy: messySample, contacts: contactsSample,
  original: diffSampleOriginal, changed: diffSampleChanged, titles: titlesSample, replace: replaceSample,
};

export function sampleId(text: string) {
  return Object.keys(samples).find((key) => samples[key] === text) ?? "";
}

export function sampleText(id: string) {
  return Object.hasOwn(samples, id) ? samples[id] : undefined;
}

export function localizeSample(text: string, lang = locale()) {
  if (lang === "en") return text;
  // Keep the original layout for English and when a locale file is incomplete.
  const key = text.replace(/\s+/g, " ").trim();
  const translated = t(key);
  return translated === key ? text : translated;
}
