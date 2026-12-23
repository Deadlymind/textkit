# TextKit

**Live site: [textkit.deadlymind.com](https://textkit.deadlymind.com)**

A free set of online text tools that runs entirely in the browser: count, convert, sort, replace, compare, clean, generate, extract and transform text. There is no backend, database, authentication, analytics or paid API. Text is processed on the user's device and never uploaded.

## Two designs

Two designs of this app live at the same address: the classic one, which visitors see first, and the new one. The button in the header changes between them, and a cookie remembers the choice. This branch holds the classic design; the new one is in the branch [`new-design`](https://github.com/Deadlymind/textkit/tree/new-design). `.github/workflows/publish.yml` builds both and publishes them together, and `src/design/` explains how the change works.

## Features

Nine tools, each on its own page with its own URL, title and description, plus a searchable index at `/tools/`.

- **Word and character counter** (`/tools/word-counter/`): words, characters with and without spaces, sentences, paragraphs, lines, reading and speaking time, keyword density, and length limits for posts, SMS messages (GSM-7 and Unicode segments), meta titles and descriptions. Characters are counted by grapheme, so an emoji or an accented letter counts once.
- **Case converter** (`/tools/case-converter/`): UPPER, lower, Title Case with small-word rules, Sentence case, camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, dot.case, alternating and inverse.
- **Line tools** (`/tools/line-tools/`): sort A–Z, Z–A, natural, by length or numeric, shuffle, remove duplicates (ignore case or spaces, keep the first or the last), remove empty lines, trim, add a prefix or suffix, number lines, reverse the order, and split or join by a delimiter. The steps run in one pass, top to bottom.
- **Find and replace** (`/tools/find-replace/`): plain text or regular expressions with capture groups, match case, whole words, `\n` and `\t` escapes, and a preview of every match in context.
- **Text diff** (`/tools/text-diff/`): compare two texts by line, word or character, side by side or inline, ignoring case or whitespace, with unchanged parts collapsed.
- **Text cleaner** (`/tools/text-cleaner/`): collapse spaces, strip HTML, rejoin hard-wrapped lines or remove line breaks, straighten quotes and dashes, remove accents, remove zero-width and other non-printing characters, and strip emoji.
- **Text generators** (`/tools/text-generator/`): lorem ipsum by words, sentences or paragraphs, URL slugs (one per line), and random characters or words.
- **Text extractors** (`/tools/text-extractor/`): pull out emails, URLs, numbers, hashtags and mentions, deduplicated and optionally sorted.
- **Text transforms** (`/tools/text-transform/`): reverse (characters, words, lines), repeat, truncate with an ellipsis, and wrap at a column.

Every tool can:

- take text typed, pasted, or opened from a text file (button or drag and drop, up to 25 MB);
- copy the result or download it as a file;
- **send the result to another tool**, so the tools chain: clean, then sort, then count;
- keep the text while you move between tools (it stays in the tab's `sessionStorage`, up to 500,000 characters);
- handle a few megabytes of text without freezing, because the work runs in a Web Worker.

Also included: landing page, FAQ (with FAQPage JSON-LD), privacy policy, light and dark mode, Open Graph image, `sitemap.xml`, `robots.txt` and a web manifest.

## Tech stack

Next.js 16 (App Router, static export) · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · Lucide icons · next-themes · Sonner · Vitest

## Getting started

Requirements: Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Some links to try: http://localhost:3000/tools/ for the index, http://localhost:3000/tools/case-converter/?case=snake or http://localhost:3000/tools/text-generator/?mode=slug to open a tool in a given mode.

### Scripts

| Script              | What it does                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `npm run dev`       | Starts the development server                                        |
| `npm run build`     | Builds the static site into `out/`, then runs the export fix below   |
| `npm start`         | Serves `out/` locally (runs `npx serve`)                             |
| `npm run lint`      | Runs ESLint                                                          |
| `npm run typecheck` | Generates route types and runs `tsc --noEmit`                        |
| `npm test`          | Runs the unit tests of the text library (Vitest)                     |
| `npm run check`     | Runs lint, type check, tests and build together                      |

## Configuration

| Variable               | Purpose                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL` | Your production URL, for example `https://textkit.example.com`. Used for canonical URLs, Open Graph, the sitemap and robots.txt. Defaults to `http://localhost:3000`. **Set it at build time.** |

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.com npm run build
```

On Windows PowerShell:

```powershell
$env:NEXT_PUBLIC_SITE_URL="https://your-domain.com"; npm run build
```

## Deployment

`next.config.ts` sets `output: "export"`, so `npm run build` produces a fully static site in `out/` that any static host can serve. The site uses trailing slashes (`/tools/word-counter/` maps to `/tools/word-counter/index.html`), so no rewrites are needed.

### Vercel

1. Import the repository in Vercel. The Next.js preset is detected automatically.
2. Add the `NEXT_PUBLIC_SITE_URL` environment variable.
3. Deploy. Vercel serves the static export.

### Netlify

- Build command: `npm run build`
- Publish directory: `out`
- Environment variable: `NEXT_PUBLIC_SITE_URL`

### Cloudflare Pages

- Framework preset: None
- Build command: `npm run build`
- Build output directory: `out`
- Environment variables: `NEXT_PUBLIC_SITE_URL`, and `NODE_VERSION=20` if needed

### GitHub Pages

Deploy the `out/` folder, for example with the `actions/upload-pages-artifact` and `actions/deploy-pages` actions after running `npm ci && npm run build`. Add an empty `out/.nojekyll` file so the `_next` folder is served.

The site expects to be served from the root of a domain (a custom domain or a `username.github.io` repository). To serve it from a project subpath such as `/textkit`, add `basePath: "/textkit"` to `next.config.ts`, include the subpath in `NEXT_PUBLIC_SITE_URL`, and update the absolute paths in `src/app/manifest.ts` and the sitemap link in `src/components/site/site-footer.tsx`.

### Any other static host (S3, nginx, Apache, …)

Upload the contents of `out/`. Serve `404.html` for unknown paths. For nginx:

```nginx
location / {
  try_files $uri $uri/ $uri.html =404;
}
error_page 404 /404.html;
```

### Building on Windows

Next.js 16.5 writes the per-page prefetch files of a static export with Windows path separators, which breaks client-side navigation (the next page stays empty). `scripts/fix-export.mjs` runs automatically after `npm run build` and renames those files. It does nothing on macOS and Linux, where the export is already correct.

## Project structure

```
src/
  app/
    (site)/               Pages that share the header and footer
      page.tsx            Landing page
      tools/page.tsx      Tool index with search
      tools/<slug>/       One page per tool
      faq/, privacy/
    layout.tsx            Root layout, metadata, fonts, theme and toasts
    sitemap.ts, robots.ts, manifest.ts, icon.svg, not-found.tsx
  components/
    tool/                 The nine tools and what they share: text panels, option
                          controls, the shared text store and the worker client
    tools/                Tool index (search)
    landing/              Landing page start box
    site/                 Header, footer, logo, theme toggle
    ui/                   shadcn/ui components
  lib/
    text/                 The text library: pure functions with unit tests
      count.ts            Words, characters, sentences, limits, keyword density
      case.ts             Case conversion
      lines.ts            Sort, deduplicate, trim, number, join and split lines
      replace.ts          Find and replace, match preview
      diff.ts             Line, word and character diff (Myers)
      clean.ts            Clean-up steps
      generate.ts         Lorem ipsum, slugs, random text
      extract.ts          Emails, URLs, numbers, hashtags, mentions
      transform.ts        Reverse, repeat, truncate, wrap
      segment.ts          Grapheme and line helpers, seeded random numbers
      engine.ts           One entry point that runs any job
      engine.worker.ts    The Web Worker around it
    tools.ts              Tool list: slugs, titles, descriptions, page copy
    faq.ts, site.ts
scripts/
  fix-export.mjs          Post-build fix for static exports built on Windows
  make-og.mjs             Regenerates public/og.png (uses sharp, installed with Next.js)
public/og.png             Open Graph image
```

Everything in `src/lib/text/` is a pure function of its input and options, with no DOM access, so the same code runs in the worker, on the main thread as a fallback, and in the tests. Each tool page sends a job to the worker and shows the newest result; a job that is superseded by newer input is dropped, and a slow one is cancelled by restarting the worker.

## Privacy

Nothing a user types, pastes or opens is sent anywhere. The app is static HTML, CSS and JavaScript. Files are read with the browser File API, and downloads are generated locally. Two things are stored in the browser: the light or dark theme preference in `localStorage`, and the text being worked on in `sessionStorage`, so that it follows the user from one tool to the next. The session copy is removed when the tab is closed.

## Limitations

- Built for text up to a few megabytes. Above 1,000,000 characters the input box shows a read-only preview of the first 300,000 characters (the whole text is still processed), and results longer than 300,000 characters are shown in part; copy and download always include everything.
- Text longer than 500,000 characters is not kept in `sessionStorage`, so it does not survive a page reload.
- The diff is exact for ordinary edits. For two very large texts with thousands of differences it falls back to an approximate comparison, and says so.
- Regular expressions use the JavaScript flavour. A pattern that takes too long is stopped after 30 seconds.
- Word, sentence and reading-time figures are estimates based on spaces and punctuation, so they are less accurate for languages written without spaces between words.
- Extractors match common shapes of emails, URLs and numbers; they do not validate that an address exists.
