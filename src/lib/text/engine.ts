import { convertCase, type CaseId } from "./case";
import { cleanText, type CleanOptions, type CleanResult } from "./clean";
import { analyzeText, type CountOptions, type TextStats } from "./count";
import { diffTexts, type DiffOptions, type DiffResult } from "./diff";
import { extract, type ExtractOptions, type ExtractResult } from "./extract";
import { loremIpsum, randomText, slugifyLines, type LoremOptions, type RandomOptions, type SlugOptions } from "./generate";
import { processLines, type LineOptions, type LineResult } from "./lines";
import { findAndReplace, type ReplaceOptions, type ReplaceResult } from "./replace";
import { repeatText, reverseText, truncateText, wrapText, type ReverseBy, type TruncateOptions, type WrapOptions } from "./transform";

/**
 * One request to the text engine. The same `runJob` function serves the Web Worker and the
 * main-thread fallback, so every tool behaves identically in both.
 */
export type Job =
  | { tool: "count"; text: string; options: CountOptions }
  | { tool: "case"; text: string; id: CaseId }
  | { tool: "lines"; text: string; options: LineOptions }
  | { tool: "replace"; text: string; options: ReplaceOptions }
  | { tool: "diff"; a: string; b: string; options: DiffOptions }
  | { tool: "clean"; text: string; options: CleanOptions }
  | { tool: "lorem"; options: LoremOptions }
  | { tool: "slug"; text: string; options: SlugOptions }
  | { tool: "random"; options: RandomOptions }
  | { tool: "extract"; text: string; options: ExtractOptions }
  | { tool: "reverse"; text: string; by: ReverseBy }
  | { tool: "repeat"; text: string; times: number; separator: string }
  | { tool: "truncate"; text: string; options: TruncateOptions }
  | { tool: "wrap"; text: string; options: WrapOptions };

export interface TextOutput {
  output: string;
  /** Extra detail a tool wants to report, such as a clamped repeat count. */
  note?: string;
  limitedRepeats?: number;
}

interface Results {
  count: TextStats;
  case: TextOutput;
  lines: LineResult;
  replace: ReplaceResult;
  diff: DiffResult;
  clean: CleanResult;
  lorem: TextOutput;
  slug: TextOutput;
  random: TextOutput;
  extract: ExtractResult;
  reverse: TextOutput;
  repeat: TextOutput;
  truncate: TextOutput;
  wrap: TextOutput;
}

export type JobResult<J extends Job = Job> = Results[J["tool"]];

function run(job: Job): Results[keyof Results] {
  switch (job.tool) {
    case "count":
      return analyzeText(job.text, job.options);
    case "case":
      return { output: convertCase(job.text, job.id) };
    case "lines":
      return processLines(job.text, job.options);
    case "replace":
      return findAndReplace(job.text, job.options);
    case "diff":
      return diffTexts(job.a, job.b, job.options);
    case "clean":
      return cleanText(job.text, job.options);
    case "lorem":
      return { output: loremIpsum(job.options) };
    case "slug":
      return { output: slugifyLines(job.text, job.options) };
    case "random":
      return { output: randomText(job.options) };
    case "extract":
      return extract(job.text, job.options);
    case "reverse":
      return { output: reverseText(job.text, job.by) };
    case "repeat": {
      const { output, times } = repeatText(job.text, job.times, job.separator);
      return { output, limitedRepeats: times < job.times && job.text ? times : undefined, note: times < job.times && job.text ? `Stopped at ${times.toLocaleString("en-US")} repeats to keep the result under 10 million characters.` : undefined };
    }
    case "truncate":
      return { output: truncateText(job.text, job.options) };
    case "wrap":
      return { output: wrapText(job.text, job.options) };
  }
}

export function runJob<J extends Job>(job: J): JobResult<J> {
  return run(job) as JobResult<J>;
}

/** Characters of input a job carries, used to decide whether it is worth a trip to the worker. */
export function jobSize(job: Job): number {
  if (job.tool === "diff") return job.a.length + job.b.length;
  if ("text" in job) return job.text.length;
  return 0;
}
