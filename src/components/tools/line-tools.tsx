"use client";

import { useTouched } from "@/components/desk/use-chain";
import { plural, t } from "@/i18n";
import { number } from "@/lib/presentation";
import { StepBench, useStepBench } from "./step-bench";

export function LineTools() {
  const bench = useStepBench("line-tools", "lines");
  const { result } = bench;
  const layers = useTouched("lines-marks", bench.text, bench.step, bench.language);
  return (
    <StepBench
      bench={bench}
      about="lines"
      layers={layers}
      textName={t("Your lines")}
      placeholder={t("One item per line. Type, paste, or drop a text file…")}
      note={result ? plural(result.linesIn, "{count} line, now {after}", "{count} lines, now {after}", { after: number(result.linesOut) }) : ""}
    />
  );
}
