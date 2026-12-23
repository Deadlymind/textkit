import type { StepTool } from "./text/steps";

export type ToolSlug =
  | "word-counter"
  | "case-converter"
  | "line-tools"
  | "find-replace"
  | "text-diff"
  | "text-cleaner"
  | "text-generator"
  | "text-extractor"
  | "text-transform"
  | "hidden-characters"
  | "readability";

export interface ToolInfo {
  slug: ToolSlug;
  /** Short name used in navigation. */
  name: string;
  /** Page heading. */
  heading: string;
  /** <title> for the page. */
  title: string;
  /** Meta description. */
  description: string;
  /** One line shown in the index. */
  summary: string;
  /** Sentence shown under the page heading. */
  intro: string;
  /** Things the tool can do; listed below it and matched by the search box. */
  features: string[];
  /** Extra words the search box should match. */
  keywords: string[];
  /** Explanations shown below the tool. */
  details: { title: string; body: string }[];
}

export const tools: ToolInfo[] = [
  {
    slug: "text-cleaner",
    name: "Clean up",
    heading: "Text cleaner",
    title: "Text Cleaner: Remove Line Breaks, Extra Spaces and HTML",
    description:
      "Clean up messy text: collapse spaces, strip HTML tags, remove line breaks or fix hard-wrapped text, straighten quotes and dashes, remove accents, zero-width characters and emoji.",
    summary: "Fix spacing, line breaks, quotes, accents, hidden characters, HTML and emoji.",
    intro: "Tick what should be fixed. What a fix touches is highlighted in the text, and the result updates as you go.",
    features: ["Collapse spaces", "Strip HTML tags", "Remove line breaks", "Fix hard-wrapped text", "Straighten quotes", "Normalise dashes", "Remove accents", "Remove zero-width characters", "Strip emoji"],
    keywords: ["whitespace", "format", "sanitize", "unwrap", "pdf", "email", "smart quotes", "curly quotes", "diacritics", "invisible", "non-printing", "nbsp"],
    details: [
      {
        title: "Text copied from a PDF or an email",
        body: "“Fix hard-wrapped text” rejoins lines that were broken at a fixed width while keeping real paragraph breaks, list items and indented blocks. “Remove all line breaks” puts everything on a single line instead.",
      },
      {
        title: "Characters you cannot see",
        body: "Zero-width spaces, byte order marks, soft hyphens, direction marks and control codes cause searches to miss and code to fail. They are removed, and non-breaking spaces become ordinary ones, except where they belong, as in “10 kg”. The joiners that hold emoji and some scripts together are kept.",
      },
      {
        title: "Plain punctuation and letters",
        body: "Curly quotes become straight ones, en and em dashes become hyphens, and “…” becomes three dots, which is what most code, CSV files and old systems expect. Removing accents turns “crème brûlée” into “creme brulee” without touching non-Latin scripts.",
      },
    ],
  },
  {
    slug: "word-counter",
    name: "Counter",
    heading: "Word and character counter",
    title: "Word Counter and Character Counter",
    description:
      "Count words, characters with and without spaces, sentences, paragraphs and lines. See reading and speaking time, keyword density, and how your text fits post, SMS and SEO length limits.",
    summary: "Words, characters, sentences, reading time, keyword density and length limits.",
    intro: "Paste or type your text to count it as you go. Emoji and accented letters count as one character each.",
    features: ["Word count", "Character count", "Sentences and paragraphs", "Reading time", "Speaking time", "Keyword density", "Post and SMS limits"],
    keywords: ["count", "length", "letters", "twitter", "x", "sms", "meta description", "seo", "words per minute", "frequency"],
    details: [
      {
        title: "How characters are counted",
        body: "TextKit counts what you see. An emoji such as 👨‍👩‍👧‍👦, a flag, or a letter typed with a separate accent is stored as several code points, and many counters report each one. Here they count as one character, which is how most apps and social networks show a limit.",
      },
      {
        title: "Reading and speaking time",
        body: "Reading time assumes 238 words a minute, the average for silent reading of English non-fiction, and speaking time assumes 150. Both speeds can be changed, which is handy for timing a speech or a voice-over. In Chinese and Japanese, 17 characters take as long as 10 words.",
      },
      {
        title: "Length limits",
        body: "The limits panel shows how much room is left for common posts, page titles and meta descriptions. The X figure follows X's own rules (links count as 23, emoji as 2). The SMS figure tells you whether the message fits the standard 160-character alphabet or needs Unicode, and how many messages it will be split into.",
      },
    ],
  },
  {
    slug: "case-converter",
    name: "Case",
    heading: "Case converter",
    title: "Case Converter: UPPER, lower, Title, camelCase, snake_case",
    description:
      "Convert text to UPPER CASE, lower case, Title Case, Sentence case, camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, alternating or inverse case. Free and instant.",
    summary: "UPPER, lower, Title, Sentence, camelCase, snake_case, kebab-case and more.",
    intro: "Pick a style and your text is converted straight away. Every line is treated on its own for the programming styles.",
    features: ["UPPER CASE", "lower case", "Title Case", "Sentence case", "camelCase", "PascalCase", "snake_case", "kebab-case", "CONSTANT_CASE", "aLtErNaTiNg", "iNVERSE"],
    keywords: ["capitalize", "capital letters", "uppercase", "lowercase", "caps lock", "variable name", "headline"],
    details: [
      {
        title: "Title case with small-word rules",
        body: "Title Case capitalises the important words and keeps articles, short conjunctions and short prepositions (a, an, the, and, of, to, in…) in lower case, unless they open or close the line or follow a colon. Names that carry their own capitals, such as iPhone or NASA, are left alone.",
      },
      {
        title: "Sentence case that fixes caps lock",
        body: "Sentence case puts a capital at the start of every sentence and on the word “I”. Text typed in capitals is lowered first, and so are headlines. Anywhere else, names and acronyms such as NASA keep their capitals.",
      },
      {
        title: "Naming styles for code",
        body: "camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE and dot.case understand each other, so userFirstName becomes user_first_name and back again. Paste a list and every line is converted separately.",
      },
    ],
  },
  {
    slug: "line-tools",
    name: "Lines",
    heading: "Line tools",
    title: "Sort Lines, Remove Duplicate Lines and More",
    description:
      "Sort lines A–Z, naturally, by length or by number, shuffle them, remove duplicate and empty lines, trim, add a prefix or suffix, number lines, reverse the order, and split or join by a delimiter.",
    summary: "Sort, shuffle, deduplicate, trim, number, prefix, split and join lines.",
    intro: "Switch on the steps you need. They run from top to bottom, so you can trim, remove duplicates and sort in one go.",
    features: ["Sort A–Z and Z–A", "Natural sort", "Sort by length", "Numeric sort", "Random shuffle", "Remove duplicate lines", "Remove empty lines", "Trim", "Prefix and suffix", "Number lines", "Reverse order", "Split and join"],
    keywords: ["dedupe", "unique", "alphabetize", "alphabetical", "list", "comma separated", "csv", "delimiter", "randomize", "order"],
    details: [
      {
        title: "Sorting that understands numbers",
        body: "A plain A–Z sort puts file10 before file9. Natural sort reads the numbers inside each line and orders them the way a person would. Numeric sort goes by the first number on each line and leaves lines without a number at the end.",
      },
      {
        title: "Removing duplicates your way",
        body: "Duplicates can be matched exactly, or ignoring capital letters and extra spaces, and you choose whether the first or the last copy stays. Look for them in the whole text, in the same list or paragraph, or only right below each other. The order of the remaining lines is not disturbed.",
      },
      {
        title: "From a list to one line and back",
        body: "Split turns “a, b, c” into one item per line; join does the reverse with any delimiter you type. Use \\n for a line break and \\t for a tab in any of the delimiter boxes.",
      },
    ],
  },
  {
    slug: "find-replace",
    name: "Find & replace",
    heading: "Find and replace",
    title: "Find and Replace Text Online, with Regex",
    description:
      "Find and replace text online with plain text or regular expressions. Match case or whole words, use capture groups in the replacement, and preview every match before you copy the result.",
    summary: "Plain text or regex, case and whole-word options, with a preview of every match.",
    intro: "Type what to find and what to put in its place. The preview lists each match in context before you use the result.",
    features: ["Plain text search", "Regular expressions", "Match case", "Whole word", "Capture groups", "Match preview", "Delete matches"],
    keywords: ["regex", "regexp", "search", "substitute", "pattern", "bulk replace", "swap"],
    details: [
      {
        title: "Plain text by default",
        body: "In plain mode every character is taken literally, so you can search for a dot, a bracket or a dollar sign without escaping anything. Switch on “\\n and \\t” to search for line breaks and tabs.",
      },
      {
        title: "Regular expressions when you need them",
        body: "Regex mode uses your browser's JavaScript engine. The ^ and $ anchors match at every line, Unicode classes such as \\p{L} work, and the replacement understands $1, $<name> and $& as well as \\n and \\t.",
      },
      {
        title: "A preview you can trust",
        body: "The first 200 matches are listed with the line they are on, a little surrounding text and what each will become. The count above the list always covers every match in the text.",
      },
    ],
  },
  {
    slug: "text-diff",
    name: "Diff",
    heading: "Text diff",
    title: "Text Diff: Compare Two Texts Online",
    description:
      "Compare two texts and see what changed, by line, word or character. View the differences side by side or inline, and ignore case or whitespace. Nothing is uploaded.",
    summary: "Compare two texts by line, word or character, side by side or inline.",
    intro: "Paste the original and the changed version. What was added is highlighted, what was taken out is struck through.",
    features: ["Line diff", "Word diff", "Character diff", "Side by side", "Inline view", "Ignore case", "Ignore whitespace", "Hide unchanged text"],
    keywords: ["compare", "difference", "changes", "versions", "merge", "check", "contract", "code review"],
    details: [
      {
        title: "Three levels of detail",
        body: "Line mode suits code, lists and logs, and marks the changed words inside lines that were edited. Word mode is best for prose. Character mode finds the smallest possible change, which helps with typos, IDs and keys.",
      },
      {
        title: "Ignore what does not matter",
        body: "Ignore case treats “Hello” and “hello” as the same. Ignore whitespace overlooks indentation, extra spaces and blank lines, so reformatted text does not light up as changed. When you compare by words, line breaks do not count either.",
      },
      {
        title: "Private by design",
        body: "Both texts stay in this browser. The comparison runs on your device, so contracts, source code and drafts are never sent anywhere.",
      },
    ],
  },
  {
    slug: "text-extractor",
    name: "Extractors",
    heading: "Text extractors",
    title: "Extract Emails, URLs, Numbers and Hashtags from Text",
    description:
      "Pull every email address, link, number, hashtag or @mention out of a block of text. Results are deduplicated and can be sorted and joined with any separator.",
    summary: "Pull out all emails, URLs, numbers, hashtags or mentions, deduplicated.",
    intro: "Paste any text, choose what to look for, and get a clean list.",
    features: ["Extract emails", "Extract URLs", "Extract numbers", "Extract hashtags", "Extract mentions", "Remove duplicates", "Sort results"],
    keywords: ["email addresses", "links", "scrape", "parse", "find all", "list", "harvest", "phone", "digits"],
    details: [
      {
        title: "What counts as a match",
        body: "Emails need a name, an @ and a domain with a dot. Links are anything starting with http://, https://, ftp:// or www., with the punctuation that ends a sentence trimmed off. Numbers include decimals, negatives and thousands separators, as in 1,234.5 or 1.234,5.",
      },
      {
        title: "One of each",
        body: "With “Remove duplicates” on, every value appears once in the order it was first seen. Capital letters are ignored when comparing unless you say otherwise, so Sam@Example.com and sam@example.com are the same address.",
      },
      {
        title: "Ready to paste",
        body: "Choose how the list is joined: one per line, or separated by commas, semicolons, spaces or tabs, to drop it straight into an email client, a spreadsheet or a query.",
      },
    ],
  },
  {
    slug: "hidden-characters",
    name: "Hidden characters",
    heading: "Hidden character finder",
    title: "Hidden Character Finder: Zero-Width Spaces and Look-Alike Letters",
    description:
      "Find and remove characters you cannot see: zero-width spaces, non-breaking spaces, control codes, direction marks, invisible tags and look-alike letters from other alphabets, each with its name and code point.",
    summary: "Zero-width spaces, odd spaces, control codes and look-alike letters, by name.",
    intro: "Every character that hides in your text is marked where it stands, with its Unicode name and what takes its place.",
    features: ["Zero-width characters", "Non-breaking spaces", "Control codes", "Direction marks", "Look-alike letters", "Fancy Unicode letters", "Hidden messages in tag characters", "Names and code points"],
    keywords: ["invisible", "zero width", "zwsp", "nbsp", "bom", "homoglyph", "phishing", "cyrillic", "unicode", "watermark", "u+200b", "non-printing", "soft hyphen"],
    details: [
      {
        title: "Why text hides things",
        body: "Web pages, word processors and chat apps leave marks behind that take no room on screen: zero-width spaces, soft hyphens, byte order marks. A search then misses a word that is plainly there, a password fails, and code refuses to run.",
      },
      {
        title: "Letters that only look right",
        body: "The Cyrillic а and the Latin a look the same and are two different letters. Swapping one for the other makes a false web address look real. A letter is called false when the rest of its word belongs to another alphabet, so real Russian or Greek words are left alone.",
      },
      {
        title: "What is left as it is",
        body: "The joiners inside emoji, the marks that Persian or Hindi words need, and non-breaking spaces before French punctuation or inside numbers belong there. They stay unless you say otherwise.",
      },
    ],
  },
  {
    slug: "readability",
    name: "Readability",
    heading: "Readability checker",
    title: "Readability Checker with Sentence Lengths",
    description:
      "See how easy a text is to read. Every sentence becomes a bar, so the long ones stand out, with average and longest sentence, share of long words, LIX and a reading ease score in eight languages.",
    summary: "Every sentence as a bar, the long ones marked, with LIX and reading ease.",
    intro: "Each bar is one sentence. Pick a tall one to see where it is in your text.",
    features: ["Sentence length bars", "Mark long sentences", "Average and longest sentence", "Share of long words", "LIX", "Reading ease"],
    keywords: ["flesch", "lix", "long sentences", "plain language", "grade", "easy to read", "style", "editing"],
    details: [
      {
        title: "Bars instead of a grade",
        body: "A single score does not tell you what to change. The bars do: a row of equal heights sounds monotonous, and a tower is a sentence that most readers will start twice.",
      },
      {
        title: "Two formulas, both old and open",
        body: "LIX adds the words per sentence to the share of words longer than six letters: below 40 is easy, above 50 is hard. Reading ease follows Flesch and the versions of it made for German, Spanish, French, Italian, Dutch, Portuguese and Russian. The language is recognised from the text.",
      },
      {
        title: "What the numbers cannot see",
        body: "They count, and nothing more. A short sentence can still be nonsense and a long one can be clear. Use them to find the places worth a second look.",
      },
    ],
  },
  {
    slug: "text-transform",
    name: "Transforms",
    heading: "Text transforms",
    title: "Reverse Text, Repeat Text, Truncate and Word Wrap",
    description:
      "Reverse text by character, word or line, repeat a text up to 100,000 times, truncate with an ellipsis at a word boundary, and wrap text at a column width.",
    summary: "Reverse, repeat, truncate with an ellipsis, and wrap at a column.",
    intro: "Four small jobs that come up all the time. Emoji and accented letters stay in one piece.",
    features: ["Reverse text", "Reverse words", "Repeat text", "Truncate with ellipsis", "Word wrap at a column"],
    keywords: ["backwards", "mirror", "flip", "duplicate", "shorten", "cut", "limit", "line length", "80 columns", "hard wrap"],
    details: [
      {
        title: "Reverse",
        body: "Flip the whole text, the letters of each line, the order of the words, or the order of the lines. Characters built from several code points, such as emoji with skin tones, are kept whole instead of being scrambled.",
      },
      {
        title: "Truncate",
        body: "Shorten text to a number of characters or words and add an ellipsis where it was cut. Cutting at a word boundary avoids half words, and the ellipsis can count towards the limit so the result never runs over.",
      },
      {
        title: "Wrap and repeat",
        body: "Wrap breaks long lines at a column such as 72 or 80, keeping existing line breaks and indentation. Repeat copies a text as many times as you ask, with any separator in between.",
      },
    ],
  },
  {
    slug: "text-generator",
    name: "Generators",
    heading: "Text generators",
    title: "Lorem Ipsum Generator, Slug Generator and Random Text",
    description:
      "Generate lorem ipsum by words, sentences or paragraphs, turn titles into clean URL slugs, and make random text for testing. Free, instant and offline-friendly.",
    summary: "Lorem ipsum, URL slugs from titles, and random text for testing.",
    intro: "Placeholder text for designs, clean slugs for URLs, and random strings for tests.",
    features: ["Lorem ipsum words", "Lorem ipsum sentences", "Lorem ipsum paragraphs", "Slug from a title", "Random letters and digits", "Random words"],
    keywords: ["placeholder", "dummy text", "filler", "url", "permalink", "seo", "string", "mock data", "sample"],
    details: [
      {
        title: "Lorem ipsum in any amount",
        body: "Ask for an exact number of words, sentences or paragraphs. The text can open with the classic “Lorem ipsum dolor sit amet”, and paragraphs can be wrapped in <p> tags ready to paste into HTML.",
      },
      {
        title: "Slugs that are safe in a URL",
        body: "A slug is the readable part of a web address. Accents are removed, punctuation is dropped, “&” becomes the word for it, such as “and”, and words are joined with hyphens or underscores. Paste several titles to get one slug per line, and set a maximum length to keep them short.",
      },
      {
        title: "Random text for testing",
        body: "Fill a form, a database column or a layout with random characters or random words of a set length. The generator is fast rather than secret, so do not use it for passwords.",
      },
    ],
  },
];

/** The page on which the options of a step are shown. */
export const homeOfStep: Record<StepTool, ToolSlug> = {
  clean: "text-cleaner",
  hidden: "hidden-characters",
  case: "case-converter",
  lines: "line-tools",
  replace: "find-replace",
  extract: "text-extractor",
  slug: "text-generator",
  reverse: "text-transform",
  repeat: "text-transform",
  truncate: "text-transform",
  wrap: "text-transform",
};

export function isToolSlug(value: unknown): value is ToolSlug {
  return tools.some((tool) => tool.slug === value);
}

/** Names that show what they mean by the way they are written. They are the same in every language. */
export const spelledOut: ReadonlySet<string> = new Set(["camelCase", "PascalCase", "snake_case", "kebab-case", "CONSTANT_CASE"]);

export function getTool(slug: ToolSlug): ToolInfo {
  const tool = tools.find((t) => t.slug === slug);
  if (!tool) throw new Error(`Unknown tool: ${slug}`);
  return tool;
}

export function toolHref(slug: ToolSlug): `/tools/${ToolSlug}/` {
  return `/tools/${slug}/`;
}
