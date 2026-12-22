"use client";

import { ArrowDown, ArrowLeftRight, ArrowUp, ClipboardPaste, Eraser, FolderOpen } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { pasteText, readTextFile, textFiles } from "@/components/desk/files";
import { useJob, useSlow } from "@/components/desk/use-job";
import o from "@/components/options/options.module.css";
import { Button } from "@/components/ui/button";
import { Check, Choice, Group } from "@/components/ui/fields";
import { locale, plural, t } from "@/i18n";
import { glide } from "@/lib/motion";
import { diagnostic, number, percent, statistic } from "@/lib/presentation";
import { changedSample } from "@/lib/samples";
import { formatDiff, type DiffOptions } from "@/lib/text/diff";
import type { Job } from "@/lib/text/engine";
import { Actions } from "./actions";
import { Bench } from "./bench";
import s from "./diff.module.css";
import { DiffView } from "./diff-view";
import { PathBar } from "./path-bar";
import { textPane, useWorkingText } from "./text-pane";
import { useTextIntake } from "./use-text";

/** How the parts that were left out are announced in a saved comparison. */
function marker(count: number, unit: "line" | "char") {
  if (locale() === "en") return unit === "char" ? `${number(count)} unchanged characters` : `${number(count)} unchanged line${count === 1 ? "" : "s"}`;
  return statistic(unit === "char" ? "Unchanged characters" : "Unchanged lines", count);
}

export function Diff() {
  const work = useWorkingText("text-diff");
  const { desk, language, base, stages, folded, sample } = work;
  const { state } = desk;
  const { strip, field, put } = useTextIntake();
  const second = useRef<HTMLInputElement>(null);
  const { optionsOf } = desk;
  const { inline, ...options } = useMemo(() => optionsOf("diff"), [optionsOf]);
  const set = (change: Partial<DiffOptions & { inline: boolean }>) => desk.setOptions("diff", change);

  // Without a second text of the visitor's own there is still something worth comparing: the text
  // before and after its steps, the front page with everything fixed, or the two samples.
  const { steps, other } = state;
  const stepped = other === null && steps.length > 0;
  const minutes = other === null && !stepped && !sample && state.text === null;
  const tidyJob = useMemo<Extract<Job, { tool: "tidy" }> | null>(() => (minutes ? { tool: "tidy", text: base, steps: [], language } : null), [minutes, base, language]);
  const fixed = useJob("diff-tidy", tidyJob);
  const left = stepped ? base : work.text;
  const right = other ?? (stepped ? work.text : sample ? changedSample(language) : minutes ? (fixed.result?.output ?? "") : "");

  const { mode, ignoreCase, ignoreWhitespace, collapse } = options;
  const job = useMemo<Extract<Job, { tool: "diff" }>>(() => ({ tool: "diff", a: left, b: right, options: { mode, ignoreCase, ignoreWhitespace, collapse } }), [left, right, mode, ignoreCase, ignoreWhitespace, collapse]);
  const { result, pending, error } = useJob("diff", job);
  const empty = !left && !right;
  const output = result && !empty ? formatDiff(result, marker) : "";
  const wrong = error ?? work.error;
  const slow = useSlow(pending || work.pending);

  const openSecond = async (file: File) => {
    const opened = await readTextFile(file, language);
    if (opened) desk.setOther(opened.text);
  };
  const pasteSecond = async () => {
    const text = await pasteText();
    if (text) desk.setOther(text);
  };
  // From change to change. Another comparison starts from the top again.
  const table = useRef<HTMLDivElement>(null);
  const [visit, setVisit] = useState<{ of: typeof job; at: number; total: number } | null>(null);
  const stop = visit?.of === job ? visit : null;
  const jump = (by: 1 | -1) => {
    const places = [...(table.current?.querySelectorAll<HTMLElement>("[data-hunk]") ?? [])];
    if (!places.length) return;
    const at = stop ? (stop.at + by + places.length) % places.length : by > 0 ? 0 : places.length - 1;
    setVisit({ of: job, at, total: places.length });
    places[at].scrollIntoView({ block: "center", behavior: glide() });
    places[at].focus({ preventScroll: true });
  };

  const unit = (n: number) =>
    mode === "line" ? plural(n, "{count} line", "{count} lines") : mode === "word" ? plural(n, "{count} word", "{count} words") : plural(n, "{count} character", "{count} characters");

  return (
    <>
      {field}
      <input
        ref={second}
        type="file"
        hidden
        accept={textFiles}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          // The same file can then be picked twice in a row.
          event.currentTarget.value = "";
          if (file) void openSecond(file);
        }}
      />
      <PathBar base={base} stages={stages} />
      <Bench
        layout="compare"
        sheets={[
          textPane({
            name: t("Original"),
            note: stepped ? t("before the steps") : undefined,
            text: left,
            // What was only a sample on the other side has to stay there while this side is typed into.
            onType: (typed) => (stepped ? desk.type(typed, 0) : desk.type(typed, folded, right)),
            onReplace: put,
            strip,
            placeholder: t("The first version. Type, paste, or drop a text file…"),
          }),
          textPane({
            id: "other",
            name: t("Changed"),
            note: stepped ? t("after the steps") : minutes ? t("with everything fixed") : undefined,
            text: right,
            onType: stepped ? undefined : (typed) => desk.setOther(typed, "typing-second"),
            onReplace: (pasted) => desk.setOther(pasted),
            onDrop: (file) => void openSecond(file),
            strip: (
              <>
                <Button kind="quiet" icon={ClipboardPaste} onClick={() => void pasteSecond()}>
                  {t("Paste")}
                </Button>
                <Button kind="quiet" icon={FolderOpen} onClick={() => second.current?.click()}>
                  {t("Open file")}
                </Button>
                {other !== null && steps.length ? (
                  <Button kind="quiet" onClick={() => desk.setOther(null)}>
                    {t("Compare before and after the steps")}
                  </Button>
                ) : (
                  <Button kind="quiet" icon={Eraser} onClick={() => desk.setOther("")}>
                    {t("Clear")}
                  </Button>
                )}
              </>
            ),
            placeholder: t("The second version…"),
          }),
        ]}
        result={{
          id: "result",
          name: t("Differences"),
          note: slow ? (
            t("Working…")
          ) : result && !empty && !result.identical ? (
            <>
              <span className={s.added}>{t("{what} added", { what: unit(result.stats.added) })}</span>, <span className={s.gone}>{t("{what} removed", { what: unit(result.stats.removed) })}</span>, {t("{percent} alike", { percent: percent(result.stats.similarity, result.stats.similarity === 100 ? 0 : 1) })}
            </>
          ) : null,
          natural: true,
          extra:
            result && !empty && !result.identical ? (
              <div className={s.jump} role="group" aria-label={t("Changes")}>
                {stop ? <span aria-live="polite">{t("{n} of {total}", { n: number(stop.at + 1), total: number(stop.total) })}</span> : null}
                <Button kind="quiet" icon={ArrowUp} bare onClick={() => jump(-1)}>
                  {t("Change before")}
                </Button>
                <Button kind="quiet" icon={ArrowDown} bare onClick={() => jump(1)}>
                  {t("Next change")}
                </Button>
              </div>
            ) : null,
          body: (
            <div ref={table} className={s.sheet}>
              {wrong ? (
                <p className={s.wrong} role="alert">
                  {diagnostic(wrong)}
                </p>
              ) : empty || !result ? (
                <p className={s.say}>{empty ? t("Add a text on each side to see what changed between them.") : ""}</p>
              ) : result.identical ? (
                <p className={s.say}>
                  <strong>{t("No differences.")}</strong> {ignoreCase || ignoreWhitespace ? t("The two texts are the same with the current ignore settings.") : t("The two texts are the same.")}
                </p>
              ) : (
                <>
                  {result.approximate ? <p className={s.say}>{t("These texts are too different to line up in detail, so the middle is shown as one replaced block.")}</p> : null}
                  <DiffView key={`${mode}-${inline}`} result={result} inline={inline} />
                </>
              )}
            </div>
          ),
        }}
        optionsName={t("How to compare")}
        options={
          <div className={o.panel}>
            <Choice
              label={t("Compare by")}
              value={mode}
              options={[
                { value: "line", label: t("Lines") },
                { value: "word", label: t("Words") },
                { value: "char", label: t("Characters") },
              ]}
              onChange={(next) => set({ mode: next })}
            />
            <Choice
              label={t("Layout")}
              value={inline ? "inline" : "split"}
              options={[
                { value: "split", label: t("Side by side") },
                { value: "inline", label: t("Inline") },
              ]}
              onChange={(next) => set({ inline: next === "inline" })}
            />
            <Group title={t("What to overlook")}>
              <Check label={t("Ignore case")} checked={ignoreCase} onChange={(next) => set({ ignoreCase: next })} />
              <Check label={t("Ignore whitespace")} checked={ignoreWhitespace} onChange={(next) => set({ ignoreWhitespace: next })} />
              <Check label={t("Hide unchanged text")} checked={collapse} onChange={(next) => set({ collapse: next })} />
            </Group>
            <Button icon={ArrowLeftRight} disabled={empty} onClick={() => desk.compare(right, left)}>
              {t("Swap the two texts")}
            </Button>
          </div>
        }
        actions={
          <Actions
            slug="text-diff"
            output={output}
            file={state.name ? `${state.name}-diff.txt` : "textkit-diff.txt"}
            about={t("The comparison goes along as a text. To take your own text along, use the tabs above.")}
            onContinue={() => desk.put(output)}
          />
        }
      />
    </>
  );
}
