import { analyzeText, type CountOptions, type TextStats } from "./count";
import { diffTexts, type DiffOptions, type DiffResult } from "./diff";
import { findPlaces, type ExtractKind } from "./extract";
import { readText, type Finding } from "./findings";
import { loremIpsum, randomText, type LoremOptions, type RandomOptions } from "./generate";
import { glance, type Glance } from "./glance";
import { guessLanguage } from "./language";
import { readability, type ReadabilityResult } from "./readability";
import { buildPattern, type ReplaceOptions } from "./replace";
import type { Span } from "./sentences";
import { hasPattern, runChain, runStep, type ChainResult, type Step, type StepResults, type StepTool } from "./steps";
import { tidy, type TidyResult } from "./tidy";
import { findTouched, type Touched } from "./touched";

/**
 * One request to the text engine. The same `runJob` serves the page and the Web Worker, so every
 * tool behaves identically in both.
 */
export type Job =
  | { tool: "step"; text: string; step: Step; language?: string }
  | { tool: "chain"; text: string; steps: readonly Step[]; language?: string }
  | { tool: "count"; text: string; options: CountOptions }
  | { tool: "read"; text: string }
  | { tool: "touched"; text: string; step: Step; language?: string }
  | { tool: "tidy"; text: string; steps: readonly Step[]; language?: string }
  | { tool: "glance"; text: string; language?: string }
  | { tool: "readability"; text: string }
  | { tool: "matches"; text: string; options: ReplaceOptions }
  | { tool: "places"; text: string; kind: ExtractKind; language?: string }
  | { tool: "diff"; a: string; b: string; options: DiffOptions }
  | { tool: "lorem"; options: LoremOptions }
  | { tool: "random"; options: RandomOptions };

interface Results {
  step: StepResults[StepTool];
  chain: ChainResult;
  count: TextStats;
  read: Finding[];
  touched: Touched[];
  tidy: TidyResult;
  glance: Glance;
  readability: ReadabilityResult;
  matches: Span[];
  places: Span[];
  diff: DiffResult;
  lorem: { output: string };
  random: { output: string };
}

export type JobResult<J extends Job = Job> = Results[J["tool"]];

/** Marks on a sheet beyond this many help nobody and slow the page down. */
export const mostMarks = 2000;

/** Where a search finds something, for the marks in the text. */
export function findMatches(text: string, options: ReplaceOptions, limit = mostMarks): Span[] {
  const { pattern } = buildPattern(options);
  const places: Span[] = [];
  if (!pattern) return places;
  for (let match = pattern.exec(text); match && places.length < limit; match = pattern.exec(text)) {
    // Behind an empty match the search goes on after a whole character. In the middle of an emoji it would start over for ever.
    if (match[0] === "") pattern.lastIndex = match.index + (pattern.unicode && (text.codePointAt(match.index) ?? 0) > 0xffff ? 2 : 1);
    else places.push({ from: match.index, to: match.index + match[0].length });
  }
  return places;
}

function run(job: Job): Results[keyof Results] {
  switch (job.tool) {
    case "step":
      return runStep<StepTool>(job.text, job.step, job.language);
    case "chain":
      return runChain(job.text, job.steps, job.language);
    case "count":
      return analyzeText(job.text, job.options, guessLanguage(job.text) ?? "en");
    case "read":
      return readText(job.text, mostMarks);
    case "touched":
      return findTouched(job.text, job.step, job.language, mostMarks);
    case "tidy":
      return tidy(job.text, job.steps, job.language);
    case "glance":
      return glance(job.text, job.language);
    case "readability":
      return readability(job.text);
    case "matches":
      return findMatches(job.text, job.options);
    case "places":
      return findPlaces(job.text, job.kind, mostMarks, job.language);
    case "diff":
      return diffTexts(job.a, job.b, job.options);
    case "lorem":
      return { output: loremIpsum(job.options) };
    case "random":
      return { output: randomText(job.options) };
  }
}

export function runJob<J extends Job>(job: J): JobResult<J> {
  return run(job) as JobResult<J>;
}

const QUICK = 20_000;

/**
 * Whether a job is over within a few milliseconds, so that it may run in the page itself.
 * A pattern somebody typed never is: a careless one can take for ever even on a short text.
 */
export function isQuick(job: Job): boolean {
  switch (job.tool) {
    case "step":
      return job.text.length <= QUICK && !hasPattern([job.step]) && growth(job.step) * Math.max(1, job.text.length) <= QUICK * 4;
    case "chain":
      return job.text.length * Math.max(1, job.steps.length) <= QUICK * 4 && !hasPattern(job.steps) && job.steps.reduce((size, step) => size * growth(step), job.text.length) <= QUICK * 4;
    case "tidy":
      return job.text.length <= QUICK / 5 && !hasPattern(job.steps);
    case "glance":
      return job.text.length <= QUICK / 6;
    case "matches":
      return job.text.length <= QUICK && !job.options.regex;
    case "diff":
      return job.a.length + job.b.length <= 6000;
    case "lorem":
      return job.options.count <= (job.options.unit === "words" ? 5000 : 200);
    case "random":
      return job.options.length * job.options.lines <= QUICK;
    default:
      return job.text.length <= QUICK;
  }
}

const growth = (step: Step): number => (step.tool === "repeat" && !step.off ? Math.max(1, step.options.times) : 1);
