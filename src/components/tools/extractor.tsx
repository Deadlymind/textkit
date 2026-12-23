"use client";

import { useCallback, useMemo } from "react";
import { useDesk } from "@/components/desk/desk";
import { useJob } from "@/components/desk/use-job";
import { plural, t } from "@/i18n";
import { number } from "@/lib/presentation";
import type { Job } from "@/lib/text/engine";
import type { ExtractKind } from "@/lib/text/extract";
import { carry } from "@/lib/text/marks";
import { StepBench, useStepBench } from "./step-bench";
import { useAddress } from "./use-address";

const none: Record<ExtractKind, string> = {
  emails: "No email addresses found in this text.",
  urls: "No links found in this text.",
  numbers: "No numbers found in this text.",
  hashtags: "No hashtags found in this text.",
  mentions: "No mentions found in this text.",
};
const isKind = (value: string): value is ExtractKind => Object.hasOwn(none, value);

export function Extractor() {
  const { setOptions, edit, ready } = useDesk();
  const bench = useStepBench("text-extractor", "extract");
  const { text, options, result } = bench;
  const { kind } = options;
  const apply = useCallback(
    (value: string) => {
      if (!isKind(value)) return;
      edit(null);
      setOptions("extract", { kind: value });
    },
    [edit, setOptions],
  );
  useAddress("type", kind, "emails", apply, ready);
  const job = useMemo<Extract<Job, { tool: "places" }>>(() => ({ tool: "places", text, kind, language: bench.language }), [text, kind, bench.language]);
  const marks = useJob("extract-marks", job);
  const layers = useMemo(() => (marks.result && marks.of ? [{ kind: "place" as const, places: carry(marks.result, marks.of.text, text) }] : []), [marks.result, marks.of, text]);
  const found = result?.total ?? 0;
  const unique = result && options.unique && result.items.length !== found ? `, ${t("{n} unique", { n: number(result.items.length) })}` : "";
  return (
    <StepBench
      bench={bench}
      about={kind}
      layers={layers}
      views={["plain"]}
      textName={t("Text to search")}
      resultName={t("Found")}
      resultPlaceholder={text.trim() && result ? t(none[kind]) : t("Everything that matches is listed here.")}
      note={found ? `${plural(found, "{count} place", "{count} places")}${unique}` : ""}
      answer={text.trim() && result && !found ? t("nothing found") : undefined}
    />
  );
}
