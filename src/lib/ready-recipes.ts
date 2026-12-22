import { defaultCleanOptions } from "./text/clean";
import { defaultHiddenOptions } from "./text/hidden";
import { defaultLineOptions } from "./text/lines";
import type { Step } from "./text/steps";
import type { ToolSlug } from "./tools";

/** Recipes that come with the app. They cannot be changed, only copied. */
export interface ReadyRecipe {
  id: string;
  name: string;
  about: string;
  /** The tool whose sample gives it something to do, or a page out of a PDF. */
  sample: ToolSlug | "pdf";
  steps: readonly Step[];
}

const clean = { ...defaultCleanOptions, removeInvisible: true, collapseSpaces: true, trimLines: true };

export const readyRecipes: readonly ReadyRecipe[] = [
  {
    id: "ready-pdf",
    name: "Pasted from a PDF",
    about: "Joins the lines that were cut at the page width and closes the gaps in between.",
    sample: "pdf",
    steps: [{ id: "pdf-1", tool: "clean", options: { ...clean, lineBreaks: "unwrap", punctuationSpaces: true, collapseBlankLines: true } }],
  },
  {
    id: "ready-list",
    name: "One tidy list",
    about: "Trims every line, drops empty and doubled ones, and sorts the rest from A to Z.",
    sample: "line-tools",
    steps: [{ id: "list-1", tool: "lines", options: { ...defaultLineOptions, trim: "both", removeEmpty: true, dedupe: true, dedupeIgnoreCase: true, sortBy: "alpha" } }],
  },
  {
    id: "ready-addresses",
    name: "Address list from an email",
    about: "Pulls out every email address once, in small letters, one per line.",
    sample: "text-extractor",
    steps: [
      { id: "addresses-1", tool: "extract", options: { kind: "emails", unique: true, ignoreCase: true, sort: true, separator: "\\n" } },
      { id: "addresses-2", tool: "case", options: { to: "lower" } },
    ],
  },
  {
    id: "ready-code",
    name: "Safe for code",
    about: "Straight quotes, plain dashes, and no character that only looks like another one.",
    sample: "hidden-characters",
    steps: [
      { id: "code-1", tool: "hidden", options: defaultHiddenOptions },
      { id: "code-2", tool: "clean", options: { ...defaultCleanOptions, removeInvisible: false, collapseSpaces: false, quotes: "straight", normalizeDashes: true, trimLines: false } },
    ],
  },
  {
    id: "ready-line",
    name: "Everything on one line",
    about: "Takes out all line breaks, for a form that accepts only one line.",
    sample: "line-tools",
    steps: [{ id: "line-1", tool: "clean", options: { ...clean, lineBreaks: "remove" } }],
  },
];
