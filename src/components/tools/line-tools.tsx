"use client";

import { useMemo } from "react";
import { useReading } from "@/components/desk/use-chain";
import { plural, t } from "@/i18n";
import { number } from "@/lib/presentation";
import { StepBench, useStepBench } from "./step-bench";

export function LineTools() {
  const bench = useStepBench("line-tools", "lines");
  const { options, result } = bench;
  const { findings } = useReading("lines-marks", bench.text);
  const layers = useMemo(() => (options.dedupe ? findings.filter(({ kind }) => kind === "doubledLines").map(({ kind, places }) => ({ kind, places })) : []), [findings, options.dedupe]);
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
