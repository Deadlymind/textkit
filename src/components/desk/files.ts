"use client";

import { plural, t } from "@/i18n";
import { copy, readableSize, toast } from "@/kit";
import { withEnds } from "@/lib/text/ends";
import { countGraphemes } from "@/lib/text/segment";

export const textFiles = ".txt,.md,.markdown,.csv,.tsv,.json,.log,.html,.htm,.xml,.yaml,.yml,.srt,.vtt,.ini,.conf,.sql,.js,.ts,.css,.py,.rtf,text/*";
const largest = 25_000_000;
/** What a text box still handles without a hitch. */
export const editableLength = 1_000_000;
export const shownLength = 300_000;

/** What a file has besides its words. It gets that back when it is saved. */
export interface FileForm {
  /** The line breaks of Windows. */
  crlf?: boolean;
  /** A byte order mark at the start. */
  mark?: boolean;
}

export interface TextFile {
  text: string;
  /** The file's name without its ending. */
  name: string;
  file: File;
  encoding?: string;
  mark?: boolean;
}

/**
 * Open the file window from a shortcut. Browsers do that only shortly after a click or a letter that
 * was typed, and do not count their own shortcuts: then a button takes over instead of silence.
 */
export function pickByKey(pick: () => void): void {
  if (navigator.userActivation && !navigator.userActivation.isActive) {
    toast(t("Your browser opens files only after a click."), { id: "pick", action: { label: t("Open file"), onClick: pick } });
  } else pick();
}

/** Read a file as text, or say why that does not work. */
export async function readTextFile(file: File, language: string): Promise<TextFile | null> {
  if (file.size > largest) {
    toast.error(t("{file} is {size}. The limit is {limit}.", { file: file.name, size: readableSize(file.size), limit: readableSize(largest) }));
    return null;
  }
  try {
    const { decodeText } = await import("@/lib/text/decode");
    const decoded = decodeText(new Uint8Array(await file.arrayBuffer()), language);
    if (!decoded) {
      toast.error(t("{file} does not look like a text file.", { file: file.name }), { description: t("Open it in the program that made it and save it as plain text first.") });
      return null;
    }
    return { ...decoded, name: file.name.replace(/\.[^.]+$/, ""), file };
  } catch {
    toast.error(t("Could not read {file}.", { file: file.name }));
    return null;
  }
}

export function sayOpened(opened: TextFile): void {
  toast.success(t("Opened {file} ({size})", { file: opened.file.name, size: readableSize(opened.file.size) }), {
    id: "opened",
    description: opened.encoding ? t("It was written in {encoding} and has been converted.", { encoding: opened.encoding }) : undefined,
  });
}

export async function pasteText(): Promise<string | null> {
  try {
    const text = await navigator.clipboard.readText();
    if (text) return text;
    toast(t("There is no text on the clipboard."));
  } catch {
    toast.error(t("Your browser did not allow reading the clipboard. Click in the box and press Ctrl+V."));
  }
  return null;
}

export function copyText(text: string): Promise<boolean> {
  // As the counter counts them, except in a text so long that nobody checks.
  return copy(text, plural(text.length > 100_000 ? text.length : countGraphemes(text), "Copied {count} character", "Copied {count} characters"));
}

export const textBlob = (text: string, { crlf, mark }: FileForm = {}): Blob => new Blob([mark ? "\ufeff" : "", withEnds(text, crlf ? "\r\n" : "\n")], { type: "text/plain;charset=utf-8" });

/** "minutes.txt" and "clean" make "minutes-clean"; a text without a name is one of ours. */
export const exportName = (name: string | null, about: string): string => `${name || "textkit"}-${about}`;
