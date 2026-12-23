"use client";

import { useCallback } from "react";
import { useDesk } from "@/components/desk/desk";
import { Choice } from "@/components/ui/fields";
import { t } from "@/i18n";
import { Glimpse, StepBench, useStepBench } from "./step-bench";
import { useAddress } from "./use-address";

const modes = ["reverse", "repeat", "truncate", "wrap"] as const;
type Mode = (typeof modes)[number];
const names: Record<Mode, string> = { reverse: "Reverse", repeat: "Repeat", truncate: "Truncate", wrap: "Wrap" };
const isMode = (value: string | undefined): value is Mode => modes.some((mode) => mode === value);

export function Transforms() {
  const desk = useDesk();
  const { setOptions, edit, ready } = desk;
  const open: string | undefined = desk.state.steps.find((step) => step.id === desk.editing)?.tool;
  const mode = isMode(open) ? open : desk.optionsOf("transform").by;
  const bench = useStepBench("text-transform", mode);
  const apply = useCallback(
    (value: string) => {
      if (!isMode(value)) return;
      edit(null);
      setOptions("transform", { by: value });
    },
    [edit, setOptions],
  );
  useAddress("mode", mode, "reverse", apply, ready);
  return (
    <StepBench
      key={mode}
      bench={bench}
      about={mode}
      views={["plain"]}
      evenResult={mode === "wrap"}
      answer={mode === "wrap" ? null : <Glimpse text={bench.result?.output ?? ""} />}
      lead={<Choice label={t("Do this")} value={mode} options={modes.map((value) => ({ value, label: t(names[value]) }))} onChange={apply} columns={2} />}
    />
  );
}
