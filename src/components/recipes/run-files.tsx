"use client";

import { Download, FileText, FolderOpen, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { answer } from "@/components/desk/engine-client";
import { textBlob, type FileForm, type TextFile } from "@/components/desk/files";
import { Button } from "@/components/ui/button";
import { plural, t } from "@/i18n";
import { fileName, readableSize, save, toast, useCommands } from "@/kit";
import { diagnostic, number } from "@/lib/presentation";
import { sampleFiles } from "@/lib/samples";
import { countWords } from "@/lib/text/count";
import { endsOf, evenEnds } from "@/lib/text/ends";
import type { Step } from "@/lib/text/steps";
import { useLocale } from "@/use-locale";
import s from "./recipes.module.css";

/** A file on the pile, read and with the line breaks every tool expects. */
export interface Pile extends FileForm {
  id: string;
  name: string;
  text: string;
  size: number;
}

interface Outcome {
  /** What led to it: another recipe, or a sample in another language, makes it stale. */
  steps: readonly Step[];
  text: string;
  language: string;
  output: string;
  before: number;
  after: number;
  error?: string;
}

export const mostFiles = 300;
const mostBytes = 150_000_000;

export const toPile = (opened: TextFile, id: string): Pile => ({ id, name: opened.file.name, text: evenEnds(opened.text), size: opened.file.size, crlf: endsOf(opened.text) === "\r\n", mark: opened.mark });

/** Whether so many files still fit into the memory of a browser tab; says so when they do not. */
export function roomFor(files: readonly { size: number }[]): boolean {
  if (files.length > mostFiles) {
    toast.error(t("That is {n} files. The limit is {limit} at a time.", { n: number(files.length), limit: number(mostFiles) }));
    return false;
  }
  if (files.reduce((sum, file) => sum + file.size, 0) > mostBytes) {
    toast.error(t("Together these files are larger than {limit}. Take fewer at a time.", { limit: readableSize(mostBytes) }));
    return false;
  }
  return true;
}

const pause = () => new Promise((resolve) => setTimeout(resolve, 0));

export function RunFiles({ name, steps, files, onPick, onClear }: {
  name: string;
  steps: readonly Step[];
  /** Null while nobody has brought any: then four sample files show what happens. */
  files: readonly Pile[] | null;
  onPick: () => void;
  onClear: () => void;
}) {
  const language = useLocale();
  const samples = useMemo<Pile[]>(() => sampleFiles(language).map((file, index) => ({ ...file, id: `sample-${index}`, size: new Blob([file.text]).size })), [language]);
  const pile = files ?? samples;
  const [outcomes, setOutcomes] = useState<ReadonlyMap<string, Outcome>>(new Map());
  const [packing, setPacking] = useState(false);

  const fits = useCallback((outcome: Outcome | undefined, file: Pile) => (outcome?.steps === steps && outcome.text === file.text && outcome.language === language ? outcome : undefined), [steps, language]);

  // One file after the other, and only those that have not been through these very steps.
  const known = useRef(new Map<string, Outcome>());
  useEffect(() => {
    const over = new AbortController();
    for (const id of [...known.current.keys()]) if (!pile.some((file) => file.id === id)) known.current.delete(id);
    const run = async () => {
      for (const file of pile) {
        if (fits(known.current.get(file.id), file)) continue;
        const reply = await answer("recipe-files", { tool: "chain", text: file.text, steps, language }, over.signal);
        if (over.signal.aborted) return;
        const output = reply.ok ? reply.result.output : "";
        const error = reply.ok ? reply.result.stages.find((stage) => stage.error)?.error : reply.error;
        known.current.set(file.id, { steps, text: file.text, language, output, before: countWords(file.text), after: countWords(output), error });
        setOutcomes(new Map(known.current));
        await pause();
        if (over.signal.aborted) return;
      }
    };
    void run();
    return () => over.abort();
  }, [pile, steps, language, fits]);

  const outcomeOf = (file: Pile) => fits(outcomes.get(file.id), file);
  const done = pile.filter((file) => outcomeOf(file));
  const good = done.filter((file) => !outcomeOf(file)?.error);
  const ready = done.length === pile.length && good.length > 0 && !packing;

  const saveAll = async () => {
    if (!ready) return;
    setPacking(true);
    try {
      const { zip } = await import("@/lib/text/zip");
      const entries = [];
      for (const file of good) {
        entries.push({ name: file.name, data: new Uint8Array(await textBlob(outcomeOf(file)?.output ?? "", file).arrayBuffer()) });
      }
      await pause();
      save(new Blob([zip(entries)], { type: "application/zip" }), fileName(name, "zip"));
    } catch {
      toast.error(t("The ZIP could not be made. Try fewer files at a time."));
    } finally {
      setPacking(false);
    }
  };
  useCommands([{ id: "zip", title: t("Save all as a ZIP"), group: t("Result"), keys: "mod+s", run: () => void saveAll(), when: ready }]);

  return (
    <div className={s.runFiles}>
      <p className={s.pile} role="status">
        <strong>{files ? plural(pile.length, "{count} file", "{count} files") : t("Four sample files")}</strong>{" "}
        {done.length < pile.length ? t("{n} of {total} done", { n: number(done.length), total: number(pile.length) }) : files ? t("all done, the originals stay as they are") : t("to see what the recipe does; drop your own here")}
      </p>
      {done.length < pile.length ? <progress max={pile.length} value={done.length} aria-label={t("Files done")} /> : null}
      <ul>
        {pile.map((file) => {
          const outcome = outcomeOf(file);
          return (
            <li key={file.id} data-wrong={outcome?.error ? true : undefined}>
              <FileText size={20} strokeWidth={1.9} aria-hidden="true" />
              <span className={s.file} translate="no">
                {file.name}
              </span>
              <span className={s.size}>{readableSize(file.size)}</span>
              <span className={s.outcome}>
                {!outcome
                  ? t("waiting")
                  : outcome.error
                    ? diagnostic(outcome.error)
                    : outcome.output === file.text
                      ? t("nothing to change")
                      : outcome.before === outcome.after
                        ? plural(outcome.after, "changed, {count} word as before", "changed, {count} words as before")
                        : plural(outcome.before, "{count} word, now {after}", "{count} words, now {after}", { after: number(outcome.after) })}
              </span>
              <Button kind="quiet" icon={Download} bare disabled={!outcome || Boolean(outcome.error)} aria-label={t("Save {file}", { file: file.name })} title={t("Save this file")} onClick={() => save(textBlob(outcome?.output ?? "", file), file.name)}>
                {t("Save this file")}
              </Button>
            </li>
          );
        })}
      </ul>
      <p className={s.buttons}>
        <Button kind="main" icon={Download} disabled={!ready} title={ready ? undefined : t("Wait until every file is done")} onClick={() => void saveAll()}>
          {packing ? t("Packing…") : t("Save all as a ZIP")}
        </Button>
        <Button icon={FolderOpen} onClick={onPick}>
          {files ? t("Add files") : t("Choose files")}
        </Button>
        {files ? (
          <Button kind="quiet" icon={Trash2} onClick={onClear}>
            {t("Clear the list")}
          </Button>
        ) : null}
      </p>
    </div>
  );
}
