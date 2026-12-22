import type { StepOptions, StepResults, StepTool } from "@/lib/text/steps";

export interface PanelProps<T extends StepTool> {
  options: StepOptions[T];
  onChange: (change: Partial<StepOptions[T]>) => void;
  /** What the step did with the text at hand, for the numbers next to the switches. */
  result?: StepResults[T] | null;
}

/** A new order or a new text each time it is asked for. */
export const freshSeed = (): number => Math.floor(Math.random() * 0x7fffffff) + 1;
