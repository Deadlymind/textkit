import { toolHref, tools, type ToolInfo } from "./tools";

/** Which of its jobs a page should open with, for features of pages that have several. */
const openWith: Record<string, string> = {
  "UPPER CASE": "?case=upper",
  "lower case": "?case=lower",
  "Title Case": "?case=title",
  "Sentence case": "?case=sentence",
  camelCase: "?case=camel",
  PascalCase: "?case=pascal",
  snake_case: "?case=snake",
  "kebab-case": "?case=kebab",
  CONSTANT_CASE: "?case=constant",
  aLtErNaTiNg: "?case=alternating",
  iNVERSE: "?case=inverse",
  "Extract emails": "?type=emails",
  "Extract URLs": "?type=urls",
  "Extract numbers": "?type=numbers",
  "Extract hashtags": "?type=hashtags",
  "Extract mentions": "?type=mentions",
  "Reverse text": "?mode=reverse",
  "Reverse words": "?mode=reverse",
  "Repeat text": "?mode=repeat",
  "Truncate with ellipsis": "?mode=truncate",
  "Word wrap at a column": "?mode=wrap",
  "Lorem ipsum words": "?mode=lorem",
  "Lorem ipsum sentences": "?mode=lorem",
  "Lorem ipsum paragraphs": "?mode=lorem",
  "Slug from a title": "?mode=slug",
  "Random letters and digits": "?mode=random",
  "Random words": "?mode=random",
};

/** A line in the index of everything the app can do. */
export interface Entry {
  words: string;
  tool: ToolInfo;
  href: string;
  /** The tool itself rather than one of the things it does. */
  main: boolean;
}

export const entries: readonly Entry[] = tools.flatMap((tool) => [
  { words: tool.heading, tool, href: toolHref(tool.slug), main: true },
  ...tool.features.map((words) => ({ words, tool, href: `${toolHref(tool.slug)}${openWith[words] ?? ""}`, main: false })),
]);
