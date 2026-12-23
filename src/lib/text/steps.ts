import { convertCase, type CaseId } from "./case";
import { cleansNothing, cleanText, defaultCleanOptions, type CleanOptions, type CleanResult } from "./clean";
import { countWords } from "./count";
import { endsOf, evenEnds, withEnds } from "./ends";
import { defaultExtractOptions, extract, type ExtractOptions, type ExtractResult } from "./extract";
import { defaultSlugOptions, slugifyLines, type SlugOptions } from "./generate";
import { defaultHiddenOptions, fixHidden, hiddenKinds, type HiddenOptions, type HiddenResult } from "./hidden";
import { defaultLineOptions, processLines, type LineOptions, type LineResult } from "./lines";
import { defaultReplaceOptions, findAndReplace, type ReplaceOptions, type ReplaceResult } from "./replace";
import { countGraphemes } from "./segment";
import { defaultTruncateOptions, defaultWrapOptions, repeatText, reverseText, truncateText, wrapText, type ReverseBy, type TruncateOptions, type WrapOptions } from "./transform";

/**
 * A step is one tool with its options, as plain data: it can be undone, moved, saved in a recipe,
 * sent as a file and run on another text. A chain is a list of steps, each working on the result
 * of the one before.
 */
export interface StepOptions {
  clean: CleanOptions;
  hidden: HiddenOptions;
  case: { to: CaseId };
  lines: LineOptions;
  replace: ReplaceOptions;
  extract: ExtractOptions;
  slug: SlugOptions;
  reverse: { by: ReverseBy };
  repeat: { times: number; separator: string };
  truncate: TruncateOptions;
  wrap: WrapOptions;
}

export type StepTool = keyof StepOptions;
export type StepOf<T extends StepTool> = { [K in T]: { id: string; tool: K; options: StepOptions[K]; /** Skipped for now, but still in the chain. */ off?: boolean } }[T];
export type Step = StepOf<StepTool>;

export interface StepResults {
  clean: CleanResult;
  hidden: HiddenResult;
  case: { output: string };
  lines: LineResult;
  replace: ReplaceResult;
  extract: ExtractResult;
  slug: { output: string };
  reverse: { output: string };
  repeat: { output: string; times: number };
  truncate: { output: string };
  wrap: { output: string };
}

export const defaultStepOptions: StepOptions = {
  clean: defaultCleanOptions,
  hidden: defaultHiddenOptions,
  case: { to: "title" },
  lines: defaultLineOptions,
  replace: defaultReplaceOptions,
  extract: defaultExtractOptions,
  slug: defaultSlugOptions,
  reverse: { by: "characters" },
  repeat: { times: 3, separator: "\\n" },
  truncate: defaultTruncateOptions,
  wrap: defaultWrapOptions,
};

export const stepTools = Object.keys(defaultStepOptions) as StepTool[];

/** `language` is the language of the page: it decides about sorting, capitals and quotation marks. */
export function runStep<T extends StepTool>(text: string, step: StepOf<T>, language?: string): StepResults[T] {
  return run(text, step as Step, language) as StepResults[T];
}

/** The one place where a tool gets a text: here a text from Windows keeps its line ends. */
function run(text: string, step: Step, language?: string): StepResults[StepTool] {
  const even = evenEnds(text);
  const result = apply(even, step, language);
  if (even === text) return result;
  return { ...result, output: result.output === even ? text : withEnds(result.output, endsOf(text)) };
}

function apply(text: string, step: Step, language?: string): StepResults[StepTool] {
  switch (step.tool) {
    case "clean":
      return cleanText(text, step.options, language);
    case "hidden":
      return fixHidden(text, step.options);
    case "case":
      return { output: convertCase(text, step.options.to, language) };
    case "lines":
      return processLines(text, step.options, language);
    case "replace":
      return findAndReplace(text, step.options);
    case "extract":
      return extract(text, step.options, language);
    case "slug":
      return { output: slugifyLines(text, step.options, language) };
    case "reverse":
      return { output: reverseText(text, step.options.by) };
    case "repeat":
      return repeatText(text, step.options.times, step.options.separator);
    case "truncate":
      return { output: truncateText(text, step.options) };
    case "wrap":
      return { output: wrapText(text, step.options) };
  }
}

/** Whether a step cannot change any text: nothing is switched on, or nothing to look for was typed. */
export function doesNothing(step: Step): boolean {
  switch (step.tool) {
    case "clean":
      return cleansNothing(step.options);
    case "hidden":
      return hiddenKinds.every((kind) => !step.options[kind]);
    case "lines": {
      const o = step.options;
      return !(o.split || o.trim !== "none" || o.removeEmpty || o.dedupe || o.sortBy !== "none" || o.reverse || o.prefix || o.suffix || o.number || o.join);
    }
    case "replace":
      return step.options.find === "";
    case "repeat":
      return step.options.times <= 1;
    default:
      return false;
  }
}

/** What a chain did at one of its steps. */
export interface Stage {
  id: string;
  words: number;
  characters: number;
  changed: boolean;
  /** Why the step could not run. The text then goes on as it was. */
  error?: string;
}

export interface ChainResult {
  output: string;
  stages: Stage[];
}

export function runChain(text: string, steps: readonly Step[], language?: string): ChainResult {
  let output = text;
  const stages: Stage[] = [];
  for (const step of steps) {
    const before = output;
    let error: string | undefined;
    if (!step.off) {
      const result = run(before, step, language);
      if ("error" in result && result.error) error = result.error;
      else output = result.output;
    }
    stages.push({ id: step.id, words: countWords(output), characters: countGraphemes(output), changed: output !== before, ...(error ? { error } : {}) });
  }
  return { output, stages };
}

/** Whether a chain holds a pattern somebody typed: those can take for ever and never run in the page itself. */
export const hasPattern = (steps: readonly Step[]): boolean => steps.some((step) => step.tool === "replace" && step.options.regex && !step.off);

/** The tools that do several things at once, and what their options look like when they do none of them. */
const RESTING: Partial<Record<StepTool, (key: string, value: unknown) => boolean>> = {
  clean: (_, value) => value === false || value === "keep",
  hidden: (_, value) => value === false,
  lines: (key, value) => value === defaultLineOptions[key as keyof LineOptions],
};

/**
 * Add a step to a chain. Two cleanings in a row become one when that gives the very same text,
 * so that fixing things one by one does not end in a row of ten chips.
 */
export function withStep(text: string, steps: readonly Step[], step: Step, language?: string): Step[] {
  const last = steps.at(-1);
  const resting = RESTING[step.tool];
  if (last && !last.off && last.tool === step.tool && resting && text.length < 200_000 && !hasPattern(steps)) {
    const options: Record<string, unknown> = { ...last.options };
    for (const [key, value] of Object.entries(step.options)) if (!resting(key, value)) options[key] = value;
    const joined = { ...last, options } as unknown as Step;
    const before = runChain(text, steps.slice(0, -1), language).output;
    const apart = run(run(before, last, language).output, step, language).output;
    if (run(before, joined, language).output === apart) return [...steps.slice(0, -1), joined];
  }
  return [...steps, step];
}
