"use client";

import { useCallback } from "react";
import { useDesk } from "@/components/desk/desk";
import { caseList, type CaseId } from "@/lib/text/case";
import { Glimpse, StepBench, useStepBench } from "./step-bench";
import { useAddress } from "./use-address";

const isCase = (value: string): value is CaseId => caseList.some((style) => style.id === value);

export function CaseConverter() {
  const { setOptions, edit, ready } = useDesk();
  const bench = useStepBench("case-converter", "case");
  const apply = useCallback(
    (value: string) => {
      if (!isCase(value)) return;
      edit(null);
      setOptions("case", { to: value });
    },
    [edit, setOptions],
  );
  useAddress("case", bench.options.to, "title", apply, ready);
  return <StepBench bench={bench} about={`${bench.options.to}-case`} views={["plain"]} answer={<Glimpse text={bench.result?.output ?? ""} />} />;
}
