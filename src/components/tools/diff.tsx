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
import { changeStarts, formatDiff, type DiffOptions } from "@/lib/text/diff";
import type { Job } from "@/lib/text/engine";
import { Actions } from "./actions";
import { Bench } from "./bench";
import s from "./diff.module.css";
import { DiffView, PAGE, type Portion } from "./diff-view";
import { PathBar } from "./path-bar";
import { textPane, useWorkingText } from "./text-pane";
import { useTextIntake } from "./use-text";
import { Views } from "./view-switch";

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
    if (opened) desk.setOther(opened.text, { name: opened.name, mark: opened.mark });
  };
  const pasteSecond = async () => {
    const text = await pasteText();
    if (text) desk.setOther(text);
  };
  // From change to change. Another comparison starts from the top again.
  const table = useRef<HTMLDivElement>(null);
  const starts = useMemo(() => (result ? changeStarts(result) : []), [result]);
  const [visit, setVisit] = useState<{ of: typeof job; at: number } | null>(null);
  const [turned, setTurned] = useState<{ of: typeof job; portion: Portion } | null>(null);
  const stop = visit?.of === job ? visit : null;
  const portion = turned?.of === job ? turned.portion : { from: 0, to: PAGE };
  const jump = (by: 1 | -1) => {
    if (!starts.length) return;
    const at = stop ? (stop.at + by + starts.length) % starts.length : by > 0 ? 0 : starts.length - 1;
    setVisit({ of: job, at });
    // A very long comparison comes in portions, and the change may be in another one.
    if (starts[at] < portion.from || starts[at] >= portion.to) {
      const from = Math.max(0, starts[at] - 40);
      setTurned({ of: job, portion: { from, to: from + PAGE } });
    }
    setTimeout(() => {
      const place = table.current?.querySelector<HTMLElement>(`[data-hunk="${at}"]`);
      place?.scrollIntoView({ block: "center", behavior: glide() });
      place?.focus({ preventScroll: true });
    }, 0);
  };

  // Whole sentences: in many languages "added" changes with what was added.
  const added = (n: number) =>
    mode === "line"
      ? plural(n, "{count} line added", "{count} lines added")
      : mode === "word"
        ? plural(n, "{count} word added", "{count} words added")
        : plural(n, "{count} character added", "{count} characters added");
  const removed = (n: number) =>
    mode === "line"
      ? plural(n, "{count} line removed", "{count} lines removed")
      : mode === "word"
        ? plural(n, "{count} word removed", "{count} words removed")
        : plural(n, "{count} character removed", "{count} characters removed");
  // Two files can differ in what no line shows. Of a text that was pasted nobody knows how its lines ended.
  const ends = !stepped && state.name !== null && state.otherFile && left.includes("\n") && right.includes("\n") && Boolean(state.crlf) !== Boolean(state.otherFile.crlf);
  const unseen: string[] = [];
  if (!empty && result?.lastBreak) unseen.push(result.lastBreak === "a" ? t("Only the original ends with a line break.") : t("Only the changed text ends with a line break."));
  if (!empty && result && ends) unseen.push(state.crlf ? t("The original has the line breaks of Windows, the changed text has plain ones.") : t("The changed text has the line breaks of Windows, the original has plain ones."));
  const changes = starts.length + unseen.length;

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
            onType: stepped ? undefined : (typed) => desk.typeOther(typed),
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
              {/* The invisible joiner keeps a comma on the line of the word before it. */}
              <span className={s.added}>{added(result.stats.added)}</span>
              {"\u2060, "}
              <span className={s.gone}>{removed(result.stats.removed)}</span>
              {"\u2060, "}
              {result.others ? `${plural(result.others, "{count} change to punctuation or spaces", "{count} changes to punctuation or spaces")}, ` : null}
              {t("{percent} alike", { percent: percent(result.stats.similarity, result.stats.similarity === 100 ? 0 : 1) })}
            </>
          ) : null,
          answer: slow || wrong || empty || !result ? null : changes ? plural(changes, "{count} change", "{count} changes") : t("no differences"),
          natural: true,
          extra: (
            <>
              <Views
                views={[
                  { value: "split", label: t("Side by side") },
                  { value: "inline", label: t("Inline") },
                ]}
                view={inline ? "inline" : "split"}
                onView={(next) => set({ inline: next === "inline" })}
              />
              {starts.length && !empty ? (
                <div className={s.jump} role="group" aria-label={t("Changes")}>
                  {stop ? <span aria-live="polite">{t("{n} of {total}", { n: number(stop.at + 1), total: number(starts.length) })}</span> : null}
                  <Button kind="quiet" icon={ArrowUp} bare onClick={() => jump(-1)}>
                    {t("Previous change")}
                  </Button>
                  <Button kind="quiet" icon={ArrowDown} bare onClick={() => jump(1)}>
                    {t("Next change")}
                  </Button>
                </div>
              ) : null}
            </>
          ),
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
                  <strong>{unseen.length ? t("The words are the same.") : t("No differences.")}</strong>{" "}
                  {unseen.length ? unseen.join(" ") : ignoreCase || ignoreWhitespace ? t("The two texts are the same with the current ignore settings.") : t("The two texts are the same.")}
                </p>
              ) : (
                <>
                  {unseen.length ? <p className={s.say}>{unseen.join(" ")}</p> : null}
                  {result.approximate ? <p className={s.say}>{t("These texts are too different to line up in detail, so the middle is shown as one replaced block.")}</p> : null}
                  <DiffView result={result} starts={starts} inline={inline} portion={portion} onPortion={(next) => setTurned({ of: job, portion: next })} />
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
            <Group title={t("What to overlook")}>
              <Check label={t("Ignore case")} checked={ignoreCase} onChange={(next) => set({ ignoreCase: next })} />
              <Check label={t("Ignore whitespace")} checked={ignoreWhitespace} onChange={(next) => set({ ignoreWhitespace: next })} />
              <Check label={t("Hide unchanged text")} checked={collapse} onChange={(next) => set({ collapse: next })} />
            </Group>
            <Button icon={ArrowLeftRight} disabled={empty} onClick={() => desk.turn(right, left)}>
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
