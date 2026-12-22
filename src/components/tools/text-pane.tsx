"use client";

import type { RefObject } from "react";
import { useBase, useDesk, type Desk } from "@/components/desk/desk";
import { editableLength, shownLength } from "@/components/desk/files";
import { Sheet, type MarkKind, type MarkLayer } from "@/components/desk/sheet";
import { useChain } from "@/components/desk/use-chain";
import { plural, t } from "@/i18n";
import { number } from "@/lib/presentation";
import { countWords } from "@/lib/text/count";
import type { Stage } from "@/lib/text/steps";
import type { ToolSlug } from "@/lib/tools";
import { useLocale } from "@/use-locale";
import type { PaneSpec } from "./bench";
import s from "./text-pane.module.css";

export interface WorkingText {
  desk: Desk;
  language: string;
  /** What the chain starts from. */
  base: string;
  /** What it leads to: the text a tool works on. */
  text: string;
  stages: readonly Stage[];
  /** How many steps led to it. */
  folded: number;
  /** True while the tool shows its own sample. */
  sample: boolean;
  pending: boolean;
  error: string | null;
}

/** The text of the desk for a tool that looks at it without changing it: after every step of the chain. */
export function useWorkingText(slug: ToolSlug): WorkingText {
  const language = useLocale();
  const desk = useDesk();
  const base = useBase(slug, language);
  const { steps, text: own, minutes } = desk.state;
  const { text, stages, pending, error } = useChain("bench-text", base, steps, language);
  return { desk, language, base, text, stages, folded: steps.length, sample: own === null && !minutes, pending, error };
}

/** Words of a text, or null when counting them would take too long for every letter typed. */
export const quickWords = (text: string): number | null => (text.length > 400_000 ? null : countWords(text));

export function lengthOf(text: string): string {
  const count = quickWords(text);
  return count === null ? plural(text.length, "{count} character", "{count} characters") : plural(count, "{count} word", "{count} words");
}

interface TextSheetProps {
  name?: string;
  text: string;
  onType?: (text: string) => void;
  /** Another text altogether, pasted over one that is too long to type into. */
  onReplace?: (text: string) => void;
  layers?: readonly MarkLayer[];
  lit?: MarkKind | null;
  placeholder?: string;
  even?: boolean;
  field?: RefObject<HTMLTextAreaElement | null>;
  /** Take a dropped file for this sheet instead of the page. */
  onDrop?: (file: File) => void;
}

/** The sheet with the text that a tool works on. A very long text is shown in part and only read. */
export function TextSheet({ name, text, onType, placeholder, onDrop, ...sheet }: TextSheetProps) {
  const tooLong = text.length > editableLength;
  return (
    <div
      className={s.pane}
      onDrop={
        onDrop
          ? (event) => {
              const [file] = event.dataTransfer.files;
              if (!file) return;
              event.preventDefault();
              onDrop(file);
            }
          : undefined
      }
    >
      <Sheet
        {...sheet}
        className={s.sheet}
        label={name ?? t("Your text")}
        text={tooLong ? text.slice(0, shownLength) : text}
        onType={tooLong ? undefined : onType}
        placeholder={placeholder ?? t("Type or paste text here, or drop a text file…")}
      >
        {tooLong ? (
          <p className={s.below}>
            {t("Large text: {total} characters. The sheet shows the first {limit} and cannot be typed into. Everything is still read, fixed and saved.", { total: number(text.length), limit: number(shownLength) })}
          </p>
        ) : null}
      </Sheet>
    </div>
  );
}

/** The same with its heading and buttons, for the bench. */
export function textPane({ id = "text", note, strip, extra, ...sheet }: Omit<TextSheetProps, "field"> & Partial<Pick<PaneSpec, "id" | "note" | "strip" | "extra">>): PaneSpec {
  return { id, name: sheet.name ?? t("Text"), note: note ?? lengthOf(sheet.text), strip, extra, body: <TextSheet {...sheet} /> };
}
