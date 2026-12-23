"use client";

import { ClipboardPaste, Copy, Download, FolderOpen, Redo2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chain } from "@/components/desk/chain";
import { useBase, useDesk } from "@/components/desk/desk";
import { answer } from "@/components/desk/engine-client";
import { copyText, editableLength, exportName, pasteText, pickByKey, readTextFile, sayOpened, shownLength, textBlob, textFiles } from "@/components/desk/files";
import { SaveRecipe } from "@/components/desk/save-recipe";
import { Sheet, showPlace, type MarkKind } from "@/components/desk/sheet";
import { useChain, useReading } from "@/components/desk/use-chain";
import { useJob } from "@/components/desk/use-job";
import { Button, ButtonLink } from "@/components/ui/button";
import { plural, t } from "@/i18n";
import { save, useCommands, useIntake } from "@/kit";
import { calm, glide } from "@/lib/motion";
import { noteOn } from "@/lib/notes";
import { diagnostic, duration, number } from "@/lib/presentation";
import { newId } from "@/lib/shelf";
import { defaultCountOptions } from "@/lib/text/count";
import type { Job } from "@/lib/text/engine";
import { curlFix, curls, fixes, toStep, type Finding, type FindingKind, type Fix } from "@/lib/text/findings";
import { runChain } from "@/lib/text/steps";
import { useLocale } from "@/use-locale";
import { Leaders } from "./leaders";
import s from "./proof.module.css";
import { Ticker } from "./ticker";

const WIPE = 330;

type CountJob = Extract<Job, { tool: "count" }>;

/**
 * The front page is the app: a sheet with a text on it, what stands out in that text, and next to
 * every finding the button that settles it with the real tool.
 */
export function Proof() {
  const language = useLocale();
  const router = useRouter();
  const desk = useDesk();
  const { state } = desk;
  const base = useBase(null, language);
  const chain = useChain("sheet", base, state.steps, language);
  const { text } = chain;
  const { findings } = useReading("sheet-reading", text);
  const countJob = useMemo<CountJob>(() => ({ tool: "count", text, options: defaultCountOptions }), [text]);
  const { result: stats } = useJob("sheet-count", countJob);

  const [lit, setLit] = useState<FindingKind | null>(null);
  const [leaving, setLeaving] = useState<ReadonlySet<MarkKind> | null>(null);
  const [said, setSaid] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const notes = useRef<HTMLUListElement>(null);
  const turn = useRef<Partial<Record<FindingKind, number>>>({});
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);

  // Notes stand in the order of the text, addresses last: they are not a mistake.
  const listed = useMemo(() => {
    const at = (finding: Finding) => (finding.kind === "addresses" ? Number.POSITIVE_INFINITY : (finding.places[0]?.from ?? 0));
    return [...findings].sort((a, b) => at(a) - at(b));
  }, [findings]);
  const wrong = listed.filter((finding) => finding.kind !== "addresses");
  const layers = useMemo(() => findings.map(({ kind, places }) => ({ kind, places })), [findings]);

  /** What happens once the marks are wiped out. The next click makes it happen at once, typing and undo call it off. */
  const waiting = useRef<{ timers: number[]; then: () => void } | null>(null);
  const stop = useCallback(() => {
    const show = waiting.current;
    waiting.current = null;
    show?.timers.forEach(window.clearTimeout);
    setLeaving(null);
    return show?.then;
  }, []);
  const hurry = useCallback(() => stop()?.(), [stop]);
  useEffect(() => () => hurry(), [hurry]);
  const wipe = (kinds: readonly MarkKind[], then: () => void) => {
    hurry();
    if (calm() || !kinds.length) return then();
    const each = Math.min(150, 900 / kinds.length);
    const timers = kinds.map((_, index) => window.setTimeout(() => setLeaving(new Set(kinds.slice(0, index + 1))), index * each));
    timers.push(window.setTimeout(hurry, (kinds.length - 1) * each + WIPE));
    waiting.current = { timers, then };
  };
  /** The button that was pressed is gone with its note: go on with the next one. */
  const keepFocus = () =>
    window.setTimeout(() => {
      if (document.activeElement === document.body) (notes.current?.querySelector("button") ?? field.current)?.focus({ preventScroll: true });
    }, 50);

  const settle = (finding: Finding, fix: Fix = finding.fix) => {
    field.current?.closest("[data-sheet]")?.querySelector(`[data-kinds~="${finding.kind}"]`)?.scrollIntoView({ block: "nearest", behavior: glide() });
    setLit(null);
    wipe([finding.kind], () => {
      desk.add(fix, base, language);
      setSaid(t("Done: {what}.", { what: noteOn(finding).title }));
      keepFocus();
    });
  };

  const settleAll = async () => {
    hurry();
    setLit(null);
    const reply = await answer("sheet-fixing", { tool: "tidy", text: base, steps: state.steps, language });
    // On a long text there is time to type in between: then this answer is about a text that is gone.
    if (!reply.ok || latest.current !== state) return;
    const plan = reply.result.steps.map((step) => (step.id.startsWith("tidy-") ? { ...step, id: newId() } : step));
    wipe(
      wrong.map(({ kind }) => kind),
      () => {
        desk.setSteps(plan, base);
        setSaid(t("Everything is fixed."));
        keepFocus();
      },
    );
  };

  const show = (finding: Finding) => {
    const { places, kind } = finding;
    const at = (turn.current[kind] ?? -1) + 1;
    const place = places[at % places.length];
    turn.current[kind] = at % places.length;
    showPlace(field.current, place.from, place.to);
  };

  const put = (next: string, name?: string | null, mark?: boolean) => {
    stop();
    desk.put(next, name, mark);
  };
  const undo = () => (leaving ? stop() : desk.undo());
  const paste = async () => {
    const pasted = await pasteText();
    if (pasted) put(pasted);
  };
  const { pick, field: files, dragging } = useIntake({
    accept: textFiles,
    dropText: t("Drop the text file here"),
    onFiles: async ([file]) => {
      const opened = await readTextFile(file, language);
      if (!opened) return;
      put(opened.text, opened.name, opened.mark);
      sayOpened(opened);
    },
  });
  const download = () => save(textBlob(text, state), `${exportName(state.name, "clean")}.txt`);
  const openCleaner = () => {
    if (state.text === null) desk.takeMinutes();
    desk.edit(null);
  };

  useCommands([
    // While the marks are still being wiped out, undo means: leave them.
    // Only there while it is needed: in the list of shortcuts these keys belong to "Undo".
    ...(leaving === null ? [] : [{ id: "stop", title: "", keys: "mod+z", run: () => stop(), onlyKeys: true }]),
    { id: "open", title: t("Open a text file"), group: t("Text"), keys: "mod+o", run: () => pickByKey(pick) },
    { id: "save", title: t("Download the text"), group: t("Text"), keys: "mod+s", run: download, when: text !== "" },
    { id: "fix", title: t("Fix everything"), group: t("Edit"), keys: "mod+enter", run: () => void settleAll(), when: wrong.length > 0 },
    { id: "new", title: t("Clear the sheet"), group: t("Edit"), run: () => put("") },
  ]);

  const tooLong = text.length > editableLength;
  const steps = state.steps;
  return (
    <section className={s.proof} aria-label={t("Your text")} data-dragging={dragging || undefined} data-desk-part="">
      {files}
      <div className={s.side}>
        <p className={s.count}>
          <span className={s.number}>
            <Ticker value={stats?.words ?? 0} />
          </span>{" "}
          {stats?.words === 1 ? t("word") : t("words")}
        </p>
        <ul className={s.more}>
          <li>{plural(stats?.characters ?? 0, "{count} character", "{count} characters")}</li>
          <li>{plural(stats?.sentences ?? 0, "{count} sentence", "{count} sentences")}</li>
          <li>{t("{time} to read", { time: duration(stats?.readingSeconds ?? 0) })}</li>
        </ul>
        <div className={s.tools}>
          <Button icon={ClipboardPaste} onClick={() => void paste()}>
            {t("Paste a text")}
          </Button>
          <Button icon={FolderOpen} onClick={pick}>
            {t("Open file")}
          </Button>
          <span className={s.pair}>
            <Button kind="quiet" icon={Undo2} bare disabled={!desk.canUndo && !leaving} title={desk.canUndo ? t("Undo") : t("Nothing to undo yet")} onClick={undo}>
              {t("Undo")}
            </Button>
            <Button kind="quiet" icon={Redo2} bare disabled={!desk.canRedo} title={desk.canRedo ? t("Redo") : t("Nothing to redo")} onClick={desk.redo}>
              {t("Redo")}
            </Button>
            <Button kind="quiet" icon={Copy} bare disabled={!text} onClick={() => void copyText(text)}>
              {t("Copy")}
            </Button>
            <Button kind="quiet" icon={Download} bare disabled={!text} onClick={download}>
              {t("Download")}
            </Button>
          </span>
        </div>
      </div>

      <Sheet
        className={s.sheet}
        label={t("Your text")}
        text={tooLong ? text.slice(0, shownLength) : text}
        onType={
          tooLong
            ? undefined
            : (typed) => {
                stop();
                desk.type(typed, chain.folded);
              }
        }
        onReplace={put}
        layers={layers}
        lit={lit}
        leaving={leaving}
        entrance={!desk.canUndo && !desk.canRedo}
        placeholder={t("Type or paste text here, or drop a text file…")}
        field={field}
      >
        {chain.error ? (
          <p className={s.long} role="alert">
            {diagnostic(chain.error)}
          </p>
        ) : null}
        {tooLong ? (
          <p className={s.long}>
            {t("Large text: {total} characters. The sheet shows the first {limit} and cannot be typed into. Everything is still read, fixed and saved.", { total: number(text.length), limit: number(shownLength) })}
          </p>
        ) : null}
      </Sheet>

      <div className={s.margin}>
        <Leaders field={field} notes={notes} findings={listed} lit={lit} />
        {wrong.length ? (
          <div className={s.lead}>
            <h2>{plural(wrong.length, "{count} thing to fix", "{count} things to fix")}</h2>
            <Button kind="main" onClick={() => void settleAll()}>
              {t("Fix everything")}
            </Button>
          </div>
        ) : text.trim() ? (
          <div className={s.lead}>
            <h2>{steps.length ? t("Nothing left to fix.") : t("Nothing to fix in this text.")}</h2>
            {/* Whoever has fixed a text wants to have it. */}
            {steps.length ? (
              <Button kind="main" icon={Copy} onClick={() => void copyText(text)}>
                {t("Copy the text")}
              </Button>
            ) : null}
            <ButtonLink kind={steps.length ? undefined : "main"} href="/tools/text-cleaner/" onClick={openCleaner}>
              {t("Open in the text cleaner")}
            </ButtonLink>
          </div>
        ) : (
          <div className={s.lead}>
            <h2>{t("An empty sheet.")}</h2>
            <p>{t("Put a text on it, and what it needs appears here.")}</p>
            <Button onClick={desk.startOver}>{t("Bring the sample back")}</Button>
          </div>
        )}
        <ul ref={notes} className={s.notes}>
          {listed.map((finding) => {
            const { title, action } = noteOn(finding);
            return (
              <li key={finding.kind} data-note={finding.kind} data-leaving={leaving?.has(finding.kind) || undefined} onPointerEnter={() => setLit(finding.kind)} onPointerLeave={() => setLit(null)} onFocus={() => setLit(finding.kind)} onBlur={() => setLit(null)}>
                <button type="button" className={s.title} onClick={() => show(finding)} title={t("Show it in the text")}>
                  <span className="marker">{title}</span>
                </button>
                <span className={s.actions}>
                  {finding.kind === "addresses" ? (
                    <Button
                      onClick={() => {
                        const step = toStep(finding.fix, "copy");
                        void copyText(runChain(text, [step], language).output);
                      }}
                    >
                      {action}
                    </Button>
                  ) : (
                    <Button onClick={() => settle(finding)}>{action}</Button>
                  )}
                  {finding.kind === "mixedQuotes" ? (
                    // The text has more of one kind, so that one comes first. This is the other one.
                    <Button onClick={() => settle(finding, curls(finding.fix) ? fixes.mixedQuotes : curlFix)}>{curls(finding.fix) ? t("Straighten them") : t("Curl them all")}</Button>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
        {steps.length ? (
          <div className={s.done}>
            <h3>{t("What was done")}</h3>
            <Chain stages={chain.stages} vertical />
            <span className={s.actions}>
              <SaveRecipe steps={steps} />
              {wrong.length ? (
                <Button
                  onClick={() => {
                    openCleaner();
                    router.push("/tools/text-cleaner/");
                  }}
                >
                  {t("Open in the text cleaner")}
                </Button>
              ) : null}
            </span>
          </div>
        ) : null}
      </div>
      <p className="sr" role="status">
        {said}
      </p>
    </section>
  );
}
