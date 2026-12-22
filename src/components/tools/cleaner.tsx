"use client";

import { useMemo } from "react";
import { useReading } from "@/components/desk/use-chain";
import { t } from "@/i18n";
import { cleansNothing, type CleanOptions } from "@/lib/text/clean";
import type { FindingKind } from "@/lib/text/findings";
import { StepBench, useStepBench } from "./step-bench";

/** Which marks a switch lights up. */
const marksOf = (o: CleanOptions): Partial<Record<FindingKind, boolean>> => ({
  html: o.stripHtml,
  hidden: o.removeInvisible,
  hardWraps: o.lineBreaks === "unwrap",
  punctuationSpaces: o.punctuationSpaces,
  doubledWords: o.doubledWords,
  doubleSpaces: o.collapseSpaces,
  mixedQuotes: o.quotes !== "keep",
  blankGaps: o.collapseBlankLines && o.lineBreaks !== "remove",
  lineEnds: o.trimLines,
});

export function Cleaner() {
  const bench = useStepBench("text-cleaner", "clean");
  const { findings } = useReading("cleaner-marks", bench.text);
  const layers = useMemo(() => {
    const shown = marksOf(bench.options);
    return findings.filter(({ kind }) => shown[kind]).map(({ kind, places }) => ({ kind, places }));
  }, [findings, bench.options]);
  const same = bench.text !== "" && !bench.pending && bench.result?.output === bench.text;
  const note = cleansNothing(bench.options) ? t("Nothing is switched on, so the text is unchanged.") : same ? t("Already clean: none of the chosen fixes found anything to change.") : undefined;
  return <StepBench bench={bench} about="clean" layers={layers} textName={t("Messy text")} resultName={t("Clean text")} note={note} />;
}
