![A sheet of paper with the minutes of a pie club. Double spaces, a repeated line and mixed quotes are highlighted, and beside each of them stands the button that fixes it.](.github/screenshot.jpg)

# TextKit

Put your text down, it tells you what it needs. TextKit reads a text, marks what stands out with a highlighter and puts the button that fixes it right beside it. Eleven tools go further from there, each step can be changed later, and a chain of steps can be kept as a recipe for the next hundred files.

**[textkit.deadlymind.com](https://textkit.deadlymind.com)** is free, needs no account and, after the first visit, works without a connection.

## What it does

The front page finds doubled lines and words, double spaces, mixed quotes, hidden and look-alike characters, hard-wrapped lines, wide gaps, stray HTML and text in capitals, and fixes them one by one or all at once.

| Tool | Address | |
| --- | --- | --- |
| Text cleaner | `/tools/text-cleaner/` | Spaces, line breaks, quotes, dashes, accents, doubled words, HTML tags, emoji |
| Word counter | `/tools/word-counter/` | Words, characters, sentences, reading time, length limits, keywords |
| Case converter | `/tools/case-converter/` | Thirteen styles from Title Case to `snake_case` |
| Line tools | `/tools/line-tools/` | Sort, remove duplicates, trim, number, prefix, split and join |
| Find and replace | `/tools/find-replace/` | Plain text or regular expressions with groups, every match in context |
| Text diff | `/tools/text-diff/` | By line, word or character, side by side or inline |
| Text extractors | `/tools/text-extractor/` | Emails, links, numbers, hashtags, mentions |
| Hidden character finder | `/tools/hidden-characters/` | Zero-width, non-breaking, control and look-alike characters, with their names |
| Readability checker | `/tools/readability/` | Every sentence as a bar, LIX and reading ease |
| Text transforms | `/tools/text-transform/` | Reverse, repeat, shorten, wrap |
| Text generators | `/tools/text-generator/` | Lorem ipsum, slugs, random text |

- **Chains.** The result of one tool is the text of the next. The steps stand above the sheets and can be opened, moved, switched off or taken out; everything after them is worked out anew. Undo and redo cover all of it.
- **Recipes.** A chain with a name runs on a new text or on up to 300 files at once, which come back as a ZIP. A recipe is shared as a link or as a small file.
- **Files.** Text files up to 25 MB, in UTF-8, UTF-16 or an old Windows encoding. The name, Windows line breaks and a byte order mark are given back on saving.
- **Twenty languages**, light and dark, a command palette (Ctrl K) and keyboard shortcuts (press `?` to see them).

## Privacy

The app is a folder of static files. There is no server that could receive a text, no account and no analytics. The only cookie remembers which of the two designs somebody has chosen. The text in progress, the recipes and the favourites are kept in the IndexedDB of the browser so that a reload loses nothing. With different texts in two tabs the later one comes back and the other one is offered. The privacy page lists what is kept at the moment and clears it with one button.

## Two designs

Two designs of this app live at the same address: the classic one, which visitors see first, and this new one. The button in the header changes between them, and a cookie remembers the choice. The branch `new-design` holds the finished state of the new design, [`main`](https://github.com/Deadlymind/textkit/tree/main) the classic one. `.github/workflows/publish.yml` on `main` builds both and publishes them together, and `src/design/` explains how the change works. The classic design keeps its text until the tab is closed. In that tab this one shows it too, without changing it, and stores it only once somebody works on it here.

## How it is built

Next.js (App Router, static export), React and TypeScript, with plain CSS modules and no component library. The type is Epilogue.

```
src/app/                  Pages, one folder per address
src/components/desk/      The text in progress and its steps, the sheet with its marks, the worker client
src/components/home/      The front page
src/components/tools/     The workspace all tools share, and the eleven tools
src/components/options/   The options of every kind of step, used by tools and recipes
src/components/recipes/   Recipes, one text or many files
src/lib/text/             The engine: pure functions with their unit tests
src/kit/                  Shared by all Loadout apps: palette, storage, files, sending work between apps
```

`src/lib/text/` never touches the page. `steps.ts` runs a chain, `findings.ts` reads a text for the front page, `engine.ts` is the one door to all of it. Short jobs run at once, long ones in a Web Worker, where a newer job replaces an older one and a regular expression that does not come to an end is stopped after eight seconds.

The page never stores the text it shows: it stores the text it started from and the steps. That is why a step in the middle can still be changed.

```bash
npm install
npm run dev         # http://localhost:3000
npm run check       # lint, types, unit tests and build
npm run build && npx playwright test   # the built site in a real browser
```

`npm run build` writes the finished site to `out/`, ready for any static host. Set `NEXT_PUBLIC_SITE_URL` to the address it will have; canonical links, the sitemap and the social cards use it. The build expects to be served from the root of a domain.

## Limits

- Above 1,000,000 characters the sheet shows the beginning and is read-only. Everything is still processed, copied and saved.
- Marks in the text are drawn up to 60,000 characters.
- Two very large texts with thousands of differences are compared roughly in the middle, and the page says so.
- Extractors recognise the usual shapes of addresses and links. They do not check that an address exists.
- The random text generator is made for test data, not for passwords.

TextKit is part of [Loadout](https://deadlymind.com/loadout), a set of free apps that work in the browser.
