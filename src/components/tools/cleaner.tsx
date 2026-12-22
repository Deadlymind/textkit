"use client";

import { useMemo } from "react";
import { useReading } from "@/components/desk/use-chain";
import { t } from "@/i18n";
import { cleansNothing, defaultCleanOptions, type CleanOptions } from "@/lib/text/clean";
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

/** What the sample needs. A text of one's own starts with the careful options. */
const thorough: CleanOptions = { ...defaultCleanOptions, stripHtml: true, lineBreaks: "unwrap", collapseBlankLines: true };

export function Cleaner() {
  const bench = useStepBench("text-cleaner", "clean", thorough);
  const { findings } = useReading("cleaner-marks", bench.text);
  const layers = useMemo(() => {
    const shown = marksOf(bench.options);
    return findings.filter(({ kind }) => shown[kind]).map(({ kind, places }) => ({ kind, places }));
  }, [findings, bench.options]);
  const same = bench.text !== "" && !bench.pending && bench.result?.output === bench.text;
  const note = cleansNothing(bench.options) ? t("nothing is switched on") : same ? t("already clean") : undefined;
  return <StepBench bench={bench} about="clean" layers={layers} textName={t("Messy text")} resultName={t("Clean text")} note={note} />;
}
