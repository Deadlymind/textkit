"use client";

import { useTouched } from "@/components/desk/use-chain";
import { t } from "@/i18n";
import { cleansNothing, defaultCleanOptions, type CleanOptions } from "@/lib/text/clean";
import { StepBench, useStepBench } from "./step-bench";

/** What the sample needs. A text of one's own starts with the careful options. */
const thorough: CleanOptions = { ...defaultCleanOptions, stripHtml: true, lineBreaks: "unwrap", collapseBlankLines: true };

export function Cleaner() {
  const bench = useStepBench("text-cleaner", "clean", thorough);
  const layers = useTouched("cleaner-marks", bench.text, bench.step, bench.language);
  const same = bench.text !== "" && !bench.pending && bench.result?.output === bench.text;
  const note = cleansNothing(bench.options) ? t("nothing is switched on") : same ? t("already clean") : undefined;
  return <StepBench bench={bench} about="clean" layers={layers} textName={t("Messy text")} resultName={t("Clean text")} note={note} />;
}
