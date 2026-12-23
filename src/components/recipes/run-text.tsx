"use client";

import { ClipboardPaste, Copy, Download, Eraser, Wrench } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDesk } from "@/components/desk/desk";
import { copyText, exportName, pasteText, shownLength, textBlob } from "@/components/desk/files";
import { Sheet } from "@/components/desk/sheet";
import { useChain, type ChainRun } from "@/components/desk/use-chain";
import { useSlow } from "@/components/desk/use-job";
import { lengthNote } from "@/components/tools/step-bench";
import { lengthOf } from "@/components/tools/text-pane";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";
import { fileName, save, useCommands } from "@/kit";
import { diagnostic } from "@/lib/presentation";
import { recipeSample } from "@/lib/samples";
import { newId } from "@/lib/shelf";
import { evenEnds } from "@/lib/text/ends";
import type { Step } from "@/lib/text/steps";
import { homeOfStep, toolHref, type ToolSlug } from "@/lib/tools";
import { useLocale } from "@/use-locale";
import s from "./recipes.module.css";

const none: readonly Step[] = [];

export interface OneText {
  text: string;
  setText: (text: string | null) => void;
  run: ChainRun;
  sample: boolean;
  /** It is the text on the desk, with everything that belongs to it there. */
  fromDesk: boolean;
}

/**
 * The text a recipe is tried on: what was put here, else the text on the desk, else a sample that
 * gives the recipe something to do.
 */
export function useOneText(steps: readonly Step[], sample: ToolSlug | "pdf"): OneText {
  const language = useLocale();
  const { state } = useDesk();
  const [typed, setText] = useState<string | null>(null);
  const onDesk = useChain("recipe-desk", state.text ?? "", state.text === null ? none : state.steps, language).text;
  const text = typed ?? (state.text === null ? recipeSample(sample, language) : onDesk);
  const run = useChain("recipe-text", text, steps, language);
  return { text, setText, run, sample: typed === null && state.text === null, fromDesk: typed === null && state.text !== null };
}

export function RunText({ name, steps, one }: { name: string; steps: readonly Step[]; one: OneText }) {
  useLocale();
  const router = useRouter();
  const desk = useDesk();
  const { text, setText, run, sample, fromDesk } = one;
  const file = fileName(exportName(fromDesk ? desk.state.name : null, name), "txt");
  const download = () => save(textBlob(run.text, fromDesk ? desk.state : undefined), file);
  const useful = run.text !== "" && !run.error;
  const slow = useSlow(run.pending);
  useCommands([
    { id: "copy", title: t("Copy the result"), group: t("Result"), run: () => void copyText(run.text), when: useful },
    { id: "download", title: t("Download the result"), group: t("Result"), keys: "mod+s", run: download, when: useful },
  ]);
  const paste = async () => {
    const pasted = await pasteText();
    if (pasted) setText(evenEnds(pasted));
  };
  const toTools = () => {
    const kept = steps.map((step) => ({ ...step, id: newId() }));
    // The text on the desk stays there, and the recipe goes on where its steps end.
    if (!fromDesk) desk.put(text);
    desk.setSteps(fromDesk ? [...desk.state.steps, ...kept] : kept, text);
    desk.edit(kept.at(-1)?.id ?? null);
    router.push(toolHref(kept.length ? homeOfStep[kept[kept.length - 1].tool] : "text-cleaner"));
  };
  return (
    <div className={s.runText}>
      <section aria-label={t("Text")}>
        <h3>
          {t("Text")} <small>{sample ? t("a sample, paste your own over it") : lengthOf(text)}</small>
        </h3>
        <Sheet label={t("Your text")} text={text.slice(0, shownLength)} onType={text.length > shownLength ? undefined : setText} onReplace={setText} placeholder={t("Type or paste text here, or drop a text file…")} className={s.sheet} />
        <p>
          <Button icon={ClipboardPaste} onClick={() => void paste()}>
            {t("Paste a text")}
          </Button>
          <Button kind="quiet" icon={Eraser} onClick={() => setText("")}>
            {t("Clear")}
          </Button>
        </p>
      </section>
      <section aria-label={t("Result")}>
        <h3>
          {t("Result")} <small aria-live="polite">{slow ? t("Working…") : run.error ? "" : run.text === text ? t("the same as the text") : lengthNote(text, run.text)}</small>
        </h3>
        {run.error ? (
          <p className={s.wrong} role="alert">
            {diagnostic(run.error)}
          </p>
        ) : (
          <Sheet label={t("Result")} text={run.text.slice(0, shownLength)} placeholder={t("The result appears here.")} className={s.sheet} />
        )}
        <p>
          <Button kind="main" icon={Copy} disabled={!useful} onClick={() => void copyText(run.text)}>
            {t("Copy")}
          </Button>
          <Button icon={Download} disabled={!useful} onClick={download}>
            {t("Download")}
          </Button>
          <Button kind="quiet" icon={Wrench} onClick={toTools}>
            {t("Open in the tools")}
          </Button>
        </p>
      </section>
    </div>
  );
}
