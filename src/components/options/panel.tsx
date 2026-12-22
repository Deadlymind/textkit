"use client";

import type { ComponentType } from "react";
import type { StepOf, StepOptions, StepResults, StepTool } from "@/lib/text/steps";
import { useLocale } from "@/use-locale";
import { CasePanel } from "./case";
import { CleanPanel } from "./clean";
import { ExtractPanel } from "./extract";
import { HiddenPanel } from "./hidden";
import { LinesPanel } from "./lines";
import { ReplacePanel } from "./replace";
import { SlugPanel } from "./slug";
import { RepeatPanel, ReversePanel, TruncatePanel, WrapPanel } from "./transform";
import type { PanelProps } from "./types";

const panels: { [T in StepTool]: ComponentType<PanelProps<T>> } = {
  clean: CleanPanel,
  hidden: HiddenPanel,
  case: CasePanel,
  lines: LinesPanel,
  replace: ReplacePanel,
  extract: ExtractPanel,
  slug: SlugPanel,
  reverse: ReversePanel,
  repeat: RepeatPanel,
  truncate: TruncatePanel,
  wrap: WrapPanel,
};

/** The options of any step, the same on a tool page and in a recipe. */
export function StepPanel<T extends StepTool>({ step, onChange, result }: { step: StepOf<T>; onChange: (change: Partial<StepOptions[T]>) => void; result?: StepResults[T] | null }) {
  useLocale();
  // The table pairs every tool with its own panel; only the compiler cannot see that from here.
  const Panel = panels[step.tool as T] as ComponentType<PanelProps<T>>;
  return <Panel options={step.options as StepOptions[T]} onChange={onChange} result={result} />;
}
