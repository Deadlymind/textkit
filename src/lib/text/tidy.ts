import { fixesFor, readText, toStep } from "./findings";
import { runChain, withStep, type Step } from "./steps";

export interface TidyResult {
  /** The given steps and, behind them, the ones that settle everything. New ones have ids that start with "tidy-". */
  steps: Step[];
  output: string;
}

/** Fix everything that stands out, after the steps that a text has already gone through. */
export function tidy(base: string, steps: readonly Step[], language?: string): TidyResult {
  let plan = [...steps];
  let output = runChain(base, steps, language).output;
  // One fix can bring up the next: a doubled word taken out here makes two lines the same there.
  for (let round = 0; round < 3; round++) {
    const todo = fixesFor(readText(output, 1)).map((fix, index) => toStep(fix, `tidy-${round}-${index}`));
    if (!todo.length) break;
    for (const step of todo) plan = withStep(base, plan, step, language);
    output = runChain(output, todo, language).output;
  }
  return { steps: plan, output };
}
