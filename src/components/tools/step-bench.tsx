"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useBase, useDesk } from "@/components/desk/desk";
import { exportName, shownLength } from "@/components/desk/files";
import { Sheet, type MarkLayer } from "@/components/desk/sheet";
import { useChain } from "@/components/desk/use-chain";
import { useJob, useSlow } from "@/components/desk/use-job";
import { StepPanel } from "@/components/options/panel";
import { t } from "@/i18n";
import { diagnostic, number } from "@/lib/presentation";
import type { Job } from "@/lib/text/engine";
import { truncateText } from "@/lib/text/transform";
import { doesNothing, type Stage, type Step, type StepOf, type StepOptions, type StepResults, type StepTool } from "@/lib/text/steps";
import type { ToolSlug } from "@/lib/tools";
import { useLocale } from "@/use-locale";
import { Actions } from "./actions";
import { Bench, type PaneSpec } from "./bench";
import { Changes, comparable } from "./changes";
import { PathBar } from "./path-bar";
import s from "./step-bench.module.css";
import { lengthOf, quickWords, textPane } from "./text-pane";
import { useTextIntake } from "./use-text";
import { ViewSwitch, type View } from "./view-switch";

type StepJob = Extract<Job, { tool: "step" }>;

export interface StepBenchState<T extends StepTool> {
  slug: ToolSlug;
  language: string;
  /** What the whole chain starts from. */
  base: string;
  /** What this step gets to work on. */
  text: string;
  /** How many steps are in front of this one. */
  before: number;
  /** How many of them are in the text already. */
  folded: number;
  sample: boolean;
  step: StepOf<T>;
  /** True while a step of the chain is open, instead of a new one being tried out. */
  editing: boolean;
  options: StepOptions[T];
  set: (change: Partial<StepOptions[T]>) => void;
  stages: readonly Stage[];
  result: StepResults[T] | null;
  pending: boolean;
  error: string | null;
}

const noSteps: readonly Step[] = [];

/**
 * One tool at work on the text of the desk: with its own options, or with those of a step that is open.
 * `demo` are options that show the tool off on its sample, until somebody chooses their own.
 */
export function useStepBench<T extends StepTool>(slug: ToolSlug, tool: T, demo?: StepOptions[T]): StepBenchState<T> {
  const language = useLocale();
  const desk = useDesk();
  const base = useBase(slug, language);
  const { steps, text: own, minutes } = desk.state;
  const at = steps.findIndex((step) => step.id === desk.editing && step.tool === tool);
  const kept = at >= 0 ? (steps[at] as unknown as StepOf<T>) : null;
  const before = useMemo(() => (at >= 0 ? steps.slice(0, at) : steps), [steps, at]);
  const chain = useChain("bench-text", base, before, language);
  // The rest of the chain is only worked out on its own while a step in the middle is open.
  const whole = useChain("bench-path", base, kept ? steps : noSteps, language);

  const { optionsOf } = desk;
  const sample = own === null && !minutes;
  const start = demo && sample && desk.state.options[tool] === undefined ? demo : undefined;
  const remembered = useMemo(() => start ?? optionsOf(tool), [start, optionsOf, tool]);
  const options = (kept ? kept.options : remembered) as StepOptions[T];
  const id = kept?.id ?? "live";
  const step = useMemo(() => ({ id, tool, options }) as unknown as StepOf<T>, [id, tool, options]);
  const job = useMemo<StepJob>(() => ({ tool: "step", text: chain.text, step: step as unknown as Step, language }), [chain.text, step, language]);
  const { result, pending, error } = useJob("bench-result", job);

  const set = (change: Partial<StepOptions[T]>) => {
    if (kept) desk.change<T>(kept.id, change);
    else desk.setOptions(tool, change as Parameters<typeof desk.setOptions<T>>[1], start as Parameters<typeof desk.setOptions<T>>[2]);
  };
  return {
    slug,
    language,
    base,
    text: chain.text,
    before: before.length,
    folded: chain.folded,
    sample,
    step,
    editing: kept !== null,
    options,
    set,
    stages: kept ? whole.stages : chain.stages,
    result: result as StepResults[T] | null,
    pending: pending || chain.pending,
    error: error ?? chain.error,
  };
}

/** "92 words, 14 fewer" */
export function lengthNote(before: string, after: string): string {
  const now = lengthOf(after);
  const was = quickWords(before);
  const is = quickWords(after);
  if (was === null || is === null || was === is) return now;
  return was > is ? t("{words}, {n} fewer", { words: now, n: number(was - is) }) : t("{words}, {n} more", { words: now, n: number(is - was) });
}

/** The first words of a result, for tools whose answer is the text itself. */
export function Glimpse({ text }: { text: string }) {
  const [line] = text.slice(0, 400).trimStart().split("\n", 1);
  return (
    <span data-user-content="" dir="auto">
      {truncateText(line, { limit: 24, unit: "characters", ellipsis: "…", countEllipsis: true, wordBoundary: true, perLine: false })}
    </span>
  );
}

/** The frame shared by all tools that change a text: text, options, result and the chain they belong to. */
export function StepBench<T extends StepTool>({ bench, lead, about, layers, textName, resultName, placeholder, resultPlaceholder, evenResult, views = ["plain", "changes"], list, listName, note, answer }: {
  bench: StepBenchState<T>;
  /** Above the options, such as a choice between several jobs of one page. */
  lead?: ReactNode;
  /** What the download is called after its first part: "clean" makes "textkit-clean.txt". */
  about: string;
  layers?: readonly MarkLayer[];
  textName?: string;
  resultName?: string;
  placeholder?: string;
  resultPlaceholder?: string;
  evenResult?: boolean;
  views?: readonly View[];
  /** A view of its own, such as the table of hidden characters. */
  list?: ReactNode;
  listName?: string;
  /** What to say about the result instead of its length. */
  note?: string;
  /** The same for phones, where it stands beside the text while the result is out of sight. */
  answer?: ReactNode;
}) {
  const desk = useDesk();
  const { strip, field, put } = useTextIntake();
  const { slug, text, base, before, folded, editing, result, error, pending } = bench;
  // The union of all steps and the step of one tool are the same thing here, only the compiler cannot tell.
  const step = bench.step as unknown as Step;
  const [chosen, setView] = useState<View>(views[0]);
  const output = result?.output ?? "";
  const canCompare = text.length + output.length <= comparable * 2;
  const view = chosen === "changes" && !canCompare ? "plain" : chosen;
  const open = views.filter((one) => one !== "changes" || canCompare);
  const place = before + 1;

  const keep = () => {
    if (editing || doesNothing(step)) return;
    desk.edit(desk.add(step, base));
  };
  const onContinue = () => {
    if (!editing && !doesNothing(step)) desk.add(step, base);
    desk.edit(null);
  };

  const slow = useSlow(pending);
  const said = note ?? (output ? lengthNote(text, output) : "");
  const resultPane: PaneSpec = {
    id: "result",
    name: resultName ?? t("Result"),
    note: slow ? (
      t("Working…")
    ) : editing ? (
      <>
        <span>{said ? `${t("after step {n}", { n: place })},` : t("after step {n}", { n: place })}</span> <span>{said}</span>
      </>
    ) : (
      said
    ),
    answer: slow || error ? null : (answer ?? note),
    extra: open.length > 1 ? <ViewSwitch views={open} view={view} listName={listName} onView={setView} /> : null,
    body: error ? (
      <p className={s.error} role="alert">
        {diagnostic(error)}
      </p>
    ) : view === "changes" ? (
      <Changes before={text} after={output} />
    ) : view === "list" ? (
      list
    ) : (
      <Sheet label={resultName ?? t("Result")} text={output.slice(0, shownLength)} placeholder={resultPlaceholder ?? t("The result appears here.")} even={evenResult}>
        {output.length > shownLength ? <p className={s.below}>{t("Showing the first {limit} of {total} characters. Copy and download include everything.", { limit: number(shownLength), total: number(output.length) })}</p> : null}
      </Sheet>
    ),
  };

  return (
    <>
      {field}
      <PathBar base={base} stages={bench.stages} live={step} editing={editing} onKeep={keep} />
      <Bench
        sheets={[
          textPane({
            name: textName,
            note: editing ? t("before step {n}", { n: place }) : bench.sample ? t("a sample, paste your own over it") : undefined,
            text,
            onType: (typed) => desk.type(typed, folded),
            onReplace: put,
            strip,
            layers,
            placeholder,
          }),
        ]}
        result={resultPane}
        optionsName={editing ? t("Step {n}", { n: place }) : t("What to do")}
        options={
          <div className={s.panel}>
            {lead}
            <StepPanel step={bench.step} onChange={bench.set} result={result} />
          </div>
        }
        actions={<Actions slug={slug} output={error ? "" : output} file={`${exportName(desk.state.name, about)}.txt`} form={desk.state} onContinue={onContinue} />}
      />
    </>
  );
}
