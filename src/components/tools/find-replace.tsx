"use client";

import { useMemo } from "react";
import { useJob } from "@/components/desk/use-job";
import { plural, t } from "@/i18n";
import { number } from "@/lib/presentation";
import type { Job } from "@/lib/text/engine";
import { carry } from "@/lib/text/marks";
import { defaultReplaceOptions, type ReplaceOptions, type ReplaceResult } from "@/lib/text/replace";
import s from "./lists.module.css";
import { StepBench, useStepBench } from "./step-bench";

/** Shown with the sample: turns the dates around. */
const demo: ReplaceOptions = { ...defaultReplaceOptions, find: "(\\d{4})-(\\d{2})-(\\d{2})", replace: "$3/$2/$1", regex: true };

function Matches({ result, options, pending }: { result: ReplaceResult | null; options: ReplaceOptions; pending: boolean }) {
  if (!result?.matches.length) {
    return (
      <div className={s.list}>
        <p className={s.empty}>
          {result?.error
            ? t("Fix the pattern to see its matches.")
            : !options.find
              ? t("Type something to find and each match is listed here with the text around it.")
              : pending
                ? t("Searching…")
                : t("No matches. Check the spelling, or switch off “Match case” and “Whole words only”.")}
        </p>
      </div>
    );
  }
  return (
    // The keyboard has to reach a box that scrolls.
    <div className={s.list} tabIndex={0} role="region" aria-label={t("Matches")}>
      <ol className={s.matches}>
        {result.matches.map((match, index) => (
          <li key={index}>
            <span>{t("Line {n}", { n: number(match.line) })}</span>
            <span translate="no" dir="auto">
              {match.before}
              <del>{match.match}</del>
              {match.replacement ? <ins>{match.replacement}</ins> : null}
              {match.after}
            </span>
          </li>
        ))}
      </ol>
      {result.count > result.matches.length ? (
        <p className={s.empty}>{t("Showing the first {shown} of {total} matches. All of them are replaced in the result.", { shown: number(result.matches.length), total: number(result.count) })}</p>
      ) : null}
    </div>
  );
}

export function FindReplace() {
  const bench = useStepBench("find-replace", "replace", demo);
  const { text, options, result, pending } = bench;
  const job = useMemo<Extract<Job, { tool: "matches" }> | null>(() => (options.find ? { tool: "matches", text, options } : null), [text, options]);
  const marks = useJob("replace-marks", job);
  const layers = useMemo(() => (marks.result && marks.of ? [{ kind: "match" as const, places: carry(marks.result, marks.of.text, text) }] : []), [marks.result, marks.of, text]);
  return (
    <StepBench
      bench={bench}
      about="replaced"
      layers={layers}
      views={["plain", "changes", "list"]}
      listName={t("Matches")}
      list={<Matches result={result} options={options} pending={pending} />}
      note={options.find && result && !result.error ? plural(result.count, "{count} match replaced", "{count} matches replaced") : ""}
      answer={result?.error ? t("This pattern does not work") : undefined}
    />
  );
}
