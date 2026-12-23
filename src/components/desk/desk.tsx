"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useClassicWork, useCommands, useDraft, useHistory } from "@/kit";
import { pieClub, sampleFor } from "@/lib/samples";
import { newId, soundSteps } from "@/lib/shelf";
import { defaultCountOptions, type CountOptions } from "@/lib/text/count";
import { defaultDiffOptions, type DiffOptions } from "@/lib/text/diff";
import { endsOf, evenEnds } from "@/lib/text/ends";
import { defaultLoremOptions, defaultRandomOptions, type LoremOptions, type RandomOptions } from "@/lib/text/generate";
import { defaultStepOptions, withStep, type Step, type StepOptions, type StepTool } from "@/lib/text/steps";
import type { ToolSlug } from "@/lib/tools";
import { CLASSIC, classicText, isNews, takeOver, type ClassicText } from "./classic-text";
import { deskFlag } from "./desk-wait";
import type { FileForm } from "./files";

/** The options of the tools that report on a text or make one instead of changing it. */
export interface OtherOptions {
  count: CountOptions;
  diff: DiffOptions & { inline: boolean };
  lorem: LoremOptions;
  random: RandomOptions;
  readability: { long: number };
  /** Which of its jobs a page with several of them shows. */
  transform: { by: "reverse" | "repeat" | "truncate" | "wrap" };
  generator: { make: "lorem" | "slug" | "random" };
}
export type ToolOptions = StepOptions & OtherOptions;

export const defaultToolOptions: ToolOptions = {
  ...defaultStepOptions,
  // Something to see at first sight: a tool that opens with everything switched off explains nothing.
  lines: { ...defaultStepOptions.lines, trim: "both", removeEmpty: true, dedupe: true, dedupeIgnoreCase: true, sortBy: "alpha" },
  count: defaultCountOptions,
  diff: { ...defaultDiffOptions, inline: false },
  lorem: defaultLoremOptions,
  random: defaultRandomOptions,
  readability: { long: 25 },
  transform: { by: "reverse" },
  generator: { make: "lorem" },
};

/**
 * Everything on the desk. The text people see is never stored: it is the text it started from,
 * run through the steps. That is why steps can be changed, moved and taken back at any time.
 */
export interface DeskState extends FileForm {
  /** Where the text starts; null while every tool still shows its own sample. */
  text: string | null;
  /** The minutes from the front page are on the desk, in place of the samples of the tools. */
  minutes?: boolean;
  /** The name of the opened file without its ending. */
  name: string | null;
  steps: readonly Step[];
  /** The second text of the comparison; null while it shows its sample. */
  other: string | null;
  /** The file it came from, if it is one. */
  otherFile?: FileForm & { name: string };
  /** The options of each tool the way they were left. */
  options: Partial<ToolOptions>;
  /** The text is that of the classic design, and nobody has worked on it here yet. Never part of what is stored. */
  lent?: boolean;
  /** Somebody asked for the samples, so no text of the classic design takes their place. */
  samples?: boolean;
}

const blank: DeskState = { text: null, name: null, steps: [], other: null, options: {} };
/** The name under which the desk is kept in this browser. */
export const DRAFT = "desk";

export interface Desk {
  state: DeskState;
  /** True once a draft of an earlier visit has been read, or there was none. */
  ready: boolean;
  savedAt: number | null;
  /** The step of the chain whose options are open, if it still exists. */
  editing: string | null;
  edit: (id: string | null) => void;
  optionsOf: <K extends keyof ToolOptions>(tool: K) => ToolOptions[K];
  /** `start` are the options to begin from while none have been chosen yet; otherwise it is the usual ones. */
  setOptions: <K extends keyof ToolOptions>(tool: K, change: Partial<ToolOptions[K]>, start?: ToolOptions[K]) => void;
  /**
   * Typing: the text now starts from what was typed. The first `folded` steps, those that led to the
   * text somebody typed into, are part of it from now on. A burst of typing is undone at once.
   * `other` is the second text of the comparison as it stands, in case it was only a sample so far.
   */
  type: (text: string, folded: number, other?: string) => void;
  /** Another text altogether, from a file, the clipboard or a tool. */
  put: (text: string, name?: string | null, mark?: boolean) => void;
  /** Another text for a chain that stays as it is. */
  swap: (text: string, name?: string | null, mark?: boolean) => void;
  /** Typing into the second text of the comparison. */
  typeOther: (text: string) => void;
  /** Another second text altogether. */
  setOther: (text: string | null, file?: { name: string; mark?: boolean }) => void;
  /** The two texts of the comparison as they stand, each in the place of the other. */
  turn: (text: string, other: string) => void;
  /** Take the sheet of the front page along to a tool. */
  takeMinutes: () => void;
  /**
   * Add a step at the end and get its id. `from` is the text on the sheet, for when it is still a sample.
   * With a language given it may become one with the step before, when that comes to the same.
   */
  add: (step: Omit<Step, "id">, from: string, language?: string) => string;
  change: <T extends StepTool>(id: string, options: Partial<StepOptions[T]>) => void;
  remove: (id: string) => void;
  move: (id: string, by: -1 | 1) => void;
  toggle: (id: string) => void;
  /** Put a whole chain in place of the present one. */
  setSteps: (steps: readonly Step[], from: string) => void;
  startOver: () => void;
  /** Everything off the desk and out of the storage of the browser, for good. */
  forget: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const Context = createContext<Desk | null>(null);

export function useDesk(): Desk {
  const desk = useContext(Context);
  if (!desk) throw new Error("useDesk needs a DeskProvider around it");
  return desk;
}

/** Text boxes know one kind of line break only. */
const fromWindows = (text: string) => endsOf(text) === "\r\n";
const even = (text: string, mark = false) => ({ text: evenEnds(text), crlf: fromWindows(text), mark });

/** Nobody has put anything on it. */
const bare = (state: DeskState) => state.text === null && !state.minutes && state.other === null && !state.steps.length;
const untouched = (state: DeskState) => bare(state) && !Object.keys(state.options).length;

export function DeskProvider({ children }: { children: ReactNode }) {
  const { value: own, set, undo, redo, canUndo, canRedo, reset } = useHistory<DeskState>(blank);
  const [opened, setOpened] = useState<string | null>(null);
  // Set by the first thing somebody does: a draft that is read later must not wipe it out.
  const touched = useRef(false);
  // Once that draft has been read, another one only comes because somebody asked for the version of another tab.
  const opening = useRef(true);

  // A desk that nobody has used leaves nothing behind. One that was emptied is kept like any other: another tab
  // may have put its text there in the meantime, which is then set aside and not thrown away.
  const empty = untouched(own);
  const draft = useMemo(() => (empty && !canUndo && !canRedo ? null : { state: own, opened }), [empty, canUndo, canRedo, own, opened]);
  const { savedAt, ready, forget } = useDraft(DRAFT, draft, (saved) => {
    if (touched.current && opening.current) return;
    reset({ ...blank, ...saved.state, samples: undefined, steps: soundSteps(saved.state.steps) });
    setOpened(saved.opened);
  });

  // A text from the classic design takes the place of the samples. It is only lent: that design keeps it until the
  // tab is closed, so none of it is stored here before somebody works on it.
  const loan = useMemo(() => {
    const found = ready ? classicText() : null;
    return found && isNews(found) ? found : null;
  }, [ready]);
  const lend = useCallback((now: DeskState): DeskState => (loan && bare(now) && !now.samples ? { ...now, ...loan, lent: true } : now), [loan]);
  const state = useMemo(() => lend(own), [lend, own]);
  const lent = Boolean(state.lent);
  const wasLent = useRef(false);
  useEffect(() => {
    if (!loan || wasLent.current === lent) return;
    // Worked on or put away, the same text does not come a second time. With all of that undone it does.
    takeOver(lent ? null : loan);
    wasLent.current = lent;
  }, [loan, lent]);
  useEffect(() => {
    if (ready) opening.current = false;
  }, [ready]);
  useEffect(() => {
    if (!ready) return;
    delete document.documentElement.dataset.desk;
    try {
      if (empty) localStorage.removeItem(deskFlag);
      else localStorage.setItem(deskFlag, "1");
    } catch {
      // Without storage there is nothing to come back to either.
    }
  }, [ready, empty]);

  const change = useCallback(
    (next: (now: DeskState) => DeskState, label?: string) => {
      touched.current = true;
      set((now) => {
        const before = lend(now);
        const after = next(before);
        return after === before ? now : { ...after, lent: undefined };
      }, label);
    },
    [set, lend],
  );
  // With a text on the desk that is newer over there, a message offers it.
  useClassicWork(CLASSIC, {
    ready,
    empty: false,
    read: () => {
      // An empty desk shows it already, and the very same text is no news.
      const found = bare(own) ? null : classicText();
      return found && !(found.text === own.text && (found.other ?? own.other) === own.other) ? JSON.stringify(found) : null;
    },
    open: (found) => {
      const { text, other } = JSON.parse(found) as ClassicText;
      change((now) => ({ ...now, ...even(text), name: null, minutes: undefined, steps: [], ...(other === null ? {} : { other, otherFile: undefined }) }));
      setOpened(null);
    },
  });

  const actions = useMemo(
    () => ({
      forget: () => {
        touched.current = true;
        reset({ ...blank, samples: true });
        setOpened(null);
        void forget();
      },
      edit: (id: string | null) => {
        touched.current = true;
        setOpened(id);
      },
      setOptions: <K extends keyof ToolOptions>(tool: K, options: Partial<ToolOptions[K]>, start?: ToolOptions[K]) => {
        touched.current = true;
        // Not a change of the text: one that is only lent stays so.
        set((now) => {
          const before: ToolOptions[K] = { ...defaultToolOptions[tool], ...(now.options[tool] ?? start) };
          const same = (Object.keys(options) as (keyof ToolOptions[K])[]).every((key) => Object.is(before[key], options[key]));
          return same ? now : { ...now, options: { ...now.options, [tool]: { ...before, ...options } } };
        }, `options:${tool}:${Object.keys(options).join()}`);
      },
      type: (text: string, folded: number, other?: string) => change((now) => ({ ...now, text, steps: folded ? now.steps.slice(folded) : now.steps, other: now.other ?? other ?? null }), "typing"),
      put: (text: string, name: string | null = null, mark = false) => {
        change((now) => ({ ...now, ...even(text, mark), name, steps: [] }));
        setOpened(null);
      },
      swap: (text: string, name: string | null = null, mark = false) => change((now) => ({ ...now, ...even(text, mark), name })),
      typeOther: (other: string) => change((now) => ({ ...now, other }), "typing-second"),
      setOther: (other: string | null, file?: { name: string; mark?: boolean }) =>
        change((now) => ({ ...now, other: other === null ? null : evenEnds(other), otherFile: other !== null && file ? { ...file, crlf: fromWindows(other) } : undefined })),
      turn: (text: string, other: string) => {
        change(({ name, crlf, mark, otherFile, ...now }) => ({
          ...now,
          text,
          other,
          steps: [],
          name: otherFile?.name ?? null,
          crlf: otherFile?.crlf,
          mark: otherFile?.mark,
          otherFile: name === null ? undefined : { name, crlf, mark },
        }));
        setOpened(null);
      },
      takeMinutes: () => change((now) => (now.text === null && !now.minutes ? { ...now, minutes: true } : now)),
      add: (step: Omit<Step, "id">, from: string, language?: string) => {
        const id = newId();
        const added = { ...step, id } as Step;
        change((now) => {
          const text = now.text ?? from;
          return { ...now, text, steps: language ? withStep(text, now.steps, added, language) : [...now.steps, added] };
        });
        return id;
      },
      change: <T extends StepTool>(id: string, options: Partial<StepOptions[T]>) =>
        change(
          (now) => ({ ...now, steps: now.steps.map((step) => (step.id === id ? ({ ...step, options: { ...step.options, ...options } } as unknown as Step) : step)) }),
          `step:${id}:${Object.keys(options).join()}`,
        ),
      remove: (id: string) => change((now) => ({ ...now, steps: now.steps.filter((step) => step.id !== id) })),
      move: (id: string, by: -1 | 1) =>
        change((now) => {
          const at = now.steps.findIndex((step) => step.id === id);
          const to = at + by;
          if (at < 0 || to < 0 || to >= now.steps.length) return now;
          const steps = [...now.steps];
          [steps[at], steps[to]] = [steps[to], steps[at]];
          return { ...now, steps };
        }),
      toggle: (id: string) => change((now) => ({ ...now, steps: now.steps.map((step) => (step.id === id ? { ...step, off: !step.off } : step)) })),
      setSteps: (steps: readonly Step[], from: string) => change((now) => ({ ...now, text: now.text ?? from, steps })),
      startOver: () => {
        // Where the samples are on show already there is nothing to do, and nothing to undo.
        change((now) => (bare(now) ? now : { ...blank, options: now.options, samples: true }));
        setOpened(null);
      },
    }),
    [change, set, reset, forget],
  );

  const optionsOf = useCallback(<K extends keyof ToolOptions>(tool: K): ToolOptions[K] => ({ ...defaultToolOptions[tool], ...state.options[tool] }), [state.options]);
  const editing = opened !== null && state.steps.some((step) => step.id === opened) ? opened : null;

  useCommands([
    { id: "undo", title: "Undo", group: "Edit", keys: "mod+z", run: undo, when: canUndo },
    { id: "redo", title: "Redo", group: "Edit", keys: ["mod+shift+z", "mod+y"], run: redo, when: canRedo },
  ]);

  const desk = useMemo<Desk>(
    () => ({ state, ready, savedAt, editing, optionsOf, undo, redo, canUndo, canRedo, ...actions }),
    [state, ready, savedAt, editing, optionsOf, undo, redo, canUndo, canRedo, actions],
  );
  return <Context value={desk}>{children}</Context>;
}

/**
 * The text that the chain starts from: the visitor's own, or a sample in the language of the page.
 * Without a tool it is the sample of the front page.
 */
export function useBase(slug: ToolSlug | null, language: string): string {
  const { state } = useDesk();
  const { text, minutes } = state;
  return useMemo(() => text ?? (minutes || slug === null ? pieClub(language) : sampleFor(slug, language)), [text, minutes, slug, language]);
}
